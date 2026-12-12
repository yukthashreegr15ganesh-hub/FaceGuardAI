from __future__ import annotations

from datetime import datetime, timezone
import logging
from pathlib import Path
import time
from typing import List
import uuid
from fastapi import APIRouter, File, Form, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import FileResponse

from app.config import settings
from app.cv.engine import DetectorUnavailableError
from app.cv.preprocessor import ImageValidationError
from app.schemas import (
    BatchDetectionResponse,
    BatchItemResult,
    DetectionMethod,
    DetectionResponse,
    HealthResponse,
    HistoryListResponse,
    StatsResponse,
)
from app.storage.files import sanitize_display_filename, validate_detection_id


logger = logging.getLogger("faceguard.api")

router = APIRouter()


def _process_single_image(
    request: Request,
    raw_bytes: bytes,
    raw_filename: str | None,
    method: DetectionMethod,
    score_threshold: float,
    scale_factor: float,
    min_neighbors: int,
    include_image_base64: bool,
) -> DetectionResponse:
    engine = request.app.state.engine
    db = request.app.state.db
    file_store = request.app.state.file_store

    safe_filename = sanitize_display_filename(raw_filename)
    suffix = "." + safe_filename.rsplit(".", 1)[-1] if "." in safe_filename else ".bin"

    # Write to isolated temp file and scrub immediately after reading/processing
    with file_store.temporary_upload(suffix=suffix, content=raw_bytes) as temp_path:
        loaded_bytes = temp_path.read_bytes()
        result = engine.run_detection(
            raw_bytes=loaded_bytes,
            filename=safe_filename,
            method=method,
            score_threshold=score_threshold,
            scale_factor=scale_factor,
            min_neighbors=min_neighbors,
        )

    detection_id = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc).isoformat()
    file_store.save_output(detection_id, result.annotated_png_bytes)

    db.insert_detection(
        detection_id=detection_id,
        created_at=created_at,
        filename=safe_filename,
        method=result.method,
        face_count=result.face_count,
        average_confidence=result.average_confidence,
        processing_time_ms=result.processing_time_ms,
        image_metadata=result.image_metadata,
        boxes=result.boxes,
        comparison=result.comparison,
    )

    return DetectionResponse(
        detection_id=detection_id,
        created_at=created_at,
        filename=safe_filename,
        method=result.method,
        face_count=result.face_count,
        average_confidence=result.average_confidence,
        processing_time_ms=result.processing_time_ms,
        image_metadata=result.image_metadata,
        boxes=result.boxes,
        comparison=result.comparison,
        annotated_image_base64=result.annotated_data_uri if include_image_base64 else None,
        download_url=f"/api/v1/detection/{detection_id}/download",
    )


@router.get("/health", response_model=HealthResponse, tags=["System"])
def health_check(request: Request) -> HealthResponse:
    engine = request.app.state.engine
    return HealthResponse(
        status="ok",
        app_name=settings.app_name,
        version=settings.app_version,
        detectors=engine.detector_statuses(),
    )


@router.post(
    "/api/v1/detection/image",
    response_model=DetectionResponse,
    status_code=status.HTTP_200_OK,
    tags=["Detection"],
)
async def detect_image(
    request: Request,
    file: UploadFile = File(...),
    method: DetectionMethod = Form(DetectionMethod.YUNET),
    score_threshold: float = Form(0.6, ge=0.05, le=0.99),
    scale_factor: float = Form(1.1, ge=1.01, le=2.0),
    min_neighbors: int = Form(5, ge=1, le=20),
    include_image_base64: bool = Form(True),
) -> DetectionResponse:
    raw_bytes = await file.read()
    try:
        return _process_single_image(
            request=request,
            raw_bytes=raw_bytes,
            raw_filename=file.filename,
            method=method,
            score_threshold=score_threshold,
            scale_factor=scale_factor,
            min_neighbors=min_neighbors,
            include_image_base64=include_image_base64,
        )
    except ImageValidationError as exc:
        logger.warning("Image validation rejected (%s): %s", file.filename, exc)
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except DetectorUnavailableError as exc:
        logger.error("Requested detector unavailable: %s", exc)
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc


@router.post(
    "/api/v1/detection/batch",
    response_model=BatchDetectionResponse,
    status_code=status.HTTP_200_OK,
    tags=["Detection"],
)
async def detect_batch(
    request: Request,
    files: List[UploadFile] = File(...),
    method: DetectionMethod = Form(DetectionMethod.YUNET),
    score_threshold: float = Form(0.6, ge=0.05, le=0.99),
    scale_factor: float = Form(1.1, ge=1.01, le=2.0),
    min_neighbors: int = Form(5, ge=1, le=20),
) -> BatchDetectionResponse:
    if not files:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one image file must be uploaded.",
        )
    if len(files) > settings.max_batch_files:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Batch limit exceeded. Maximum {settings.max_batch_files} files per batch.",
        )

    batch_start = time.perf_counter()
    results: List[BatchItemResult] = []
    succeeded = 0
    failed = 0
    total_faces = 0

    for upload in files:
        safe_name = sanitize_display_filename(upload.filename)
        raw_bytes = await upload.read()
        try:
            detection = _process_single_image(
                request=request,
                raw_bytes=raw_bytes,
                raw_filename=safe_name,
                method=method,
                score_threshold=score_threshold,
                scale_factor=scale_factor,
                min_neighbors=min_neighbors,
                include_image_base64=True,
            )
            results.append(
                BatchItemResult(filename=safe_name, status="success", detection=detection)
            )
            succeeded += 1
            total_faces += detection.face_count
        except (ImageValidationError, DetectorUnavailableError) as exc:
            results.append(
                BatchItemResult(filename=safe_name, status="error", error=str(exc))
            )
            failed += 1

    total_ms = round((time.perf_counter() - batch_start) * 1000.0, 2)
    return BatchDetectionResponse(
        total_files=len(files),
        succeeded=succeeded,
        failed=failed,
        total_faces=total_faces,
        total_processing_time_ms=total_ms,
        results=results,
    )


@router.get(
    "/api/v1/detection/history",
    response_model=HistoryListResponse,
    tags=["History"],
)
def get_detection_history(
    request: Request,
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
) -> HistoryListResponse:
    db = request.app.state.db
    file_store = request.app.state.file_store
    items, total = db.list_history(
        limit=limit,
        offset=offset,
        has_download_fn=lambda did: file_store.get_output_path(did) is not None,
    )
    return HistoryListResponse(items=items, total=total)


@router.get(
    "/api/v1/detection/{detection_id}",
    response_model=DetectionResponse,
    tags=["History"],
)
def get_detection_detail(request: Request, detection_id: str) -> DetectionResponse:
    try:
        valid_id = validate_detection_id(detection_id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    db = request.app.state.db
    file_store = request.app.state.file_store
    record = db.get_detection(valid_id)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Detection record not found.")

    output_path = file_store.get_output_path(valid_id)
    if output_path is not None:
        from app.cv.annotator import encode_png_data_uri
        record.annotated_image_base64 = encode_png_data_uri(output_path.read_bytes())

    return record


@router.get(
    "/api/v1/detection/{detection_id}/download",
    tags=["History"],
)
def download_annotated_image(request: Request, detection_id: str) -> FileResponse:
    try:
        valid_id = validate_detection_id(detection_id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    db = request.app.state.db
    file_store = request.app.state.file_store
    record = db.get_detection(valid_id)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Detection record not found.")

    output_path = file_store.get_output_path(valid_id)
    if output_path is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Annotated output image is no longer cached.")

    download_stem = Path(record.filename).stem or "detection"
    return FileResponse(
        path=output_path,
        media_type="image/png",
        filename=f"faceguard_{download_stem}_{valid_id[:8]}.png",
    )


@router.delete(
    "/api/v1/detection/{detection_id}",
    status_code=status.HTTP_200_OK,
    tags=["History"],
)
def delete_detection(request: Request, detection_id: str) -> dict[str, object]:
    try:
        valid_id = validate_detection_id(detection_id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    db = request.app.state.db
    file_store = request.app.state.file_store

    deleted_db = db.delete_detection(valid_id)
    deleted_file = file_store.delete_output(valid_id)

    if not deleted_db and not deleted_file:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Detection record not found.")

    return {"deleted": True, "detection_id": valid_id}


@router.get(
    "/api/v1/stats",
    response_model=StatsResponse,
    tags=["Analytics"],
)
def get_stats(request: Request) -> StatsResponse:
    db = request.app.state.db
    return db.get_stats()
