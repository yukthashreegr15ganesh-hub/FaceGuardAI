from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Optional

from app.cv.annotator import draw_bounding_boxes, encode_png_bytes, encode_png_data_uri
from app.cv.haar_detector import HaarFaceDetector
from app.cv.preprocessor import preprocess_image_bytes
from app.cv.yunet_detector import YuNetFaceDetector
from app.schemas import BoundingBox, DetectionMethod, ImageMetadata, MethodDetectionResult


class DetectorUnavailableError(RuntimeError):
    """Raised when the specifically requested detector cannot be loaded."""


@dataclass
class EngineOutput:
    method: DetectionMethod
    face_count: int
    average_confidence: Optional[float]
    processing_time_ms: float
    image_metadata: ImageMetadata
    boxes: List[BoundingBox]
    comparison: Optional[Dict[str, MethodDetectionResult]]
    annotated_png_bytes: bytes
    annotated_data_uri: str


class FaceDetectionEngine:
    """Coordinates preprocessing, Haar/YuNet face detection, comparison, and rendering."""

    def __init__(
        self,
        yunet_model_path: Path | str,
        haar_cascade_path: str | None = None,
        max_upload_bytes: int = 10 * 1024 * 1024,
        max_dimension: int = 2048,
        min_dimension: int = 16,
    ) -> None:
        self.max_upload_bytes = max_upload_bytes
        self.max_dimension = max_dimension
        self.min_dimension = min_dimension
        self.haar = HaarFaceDetector(cascade_path=haar_cascade_path)
        self.yunet = YuNetFaceDetector(model_path=yunet_model_path)

    def detector_statuses(self) -> Dict[str, Dict[str, object]]:
        return {
            "haar": self.haar.status(),
            "yunet": self.yunet.status(),
        }

    def run_detection(
        self,
        raw_bytes: bytes,
        filename: str,
        method: DetectionMethod = DetectionMethod.YUNET,
        score_threshold: float = 0.6,
        scale_factor: float = 1.1,
        min_neighbors: int = 5,
    ) -> EngineOutput:
        preprocessed = preprocess_image_bytes(
            raw_bytes=raw_bytes,
            filename=filename,
            max_upload_bytes=self.max_upload_bytes,
            max_dimension=self.max_dimension,
            min_dimension=self.min_dimension,
        )
        bgr = preprocessed.bgr_image

        if method == DetectionMethod.HAAR:
            haar_res = self.haar.detect(
                bgr,
                scale_factor=scale_factor,
                min_neighbors=min_neighbors,
            )
            if not haar_res.available:
                raise DetectorUnavailableError(haar_res.unavailable_reason or "Haar detector unavailable.")
            boxes = haar_res.boxes
            face_count = haar_res.face_count
            avg_conf = None
            total_ms = haar_res.processing_time_ms
            comparison = None

        elif method == DetectionMethod.YUNET:
            yunet_res = self.yunet.detect(bgr, score_threshold=score_threshold)
            if not yunet_res.available:
                raise DetectorUnavailableError(yunet_res.unavailable_reason or "YuNet detector unavailable.")
            boxes = yunet_res.boxes
            face_count = yunet_res.face_count
            avg_conf = yunet_res.average_confidence
            total_ms = yunet_res.processing_time_ms
            comparison = None

        else:  # DetectionMethod.COMPARE
            yunet_res = self.yunet.detect(bgr, score_threshold=score_threshold)
            haar_res = self.haar.detect(
                bgr,
                scale_factor=scale_factor,
                min_neighbors=min_neighbors,
            )
            if not yunet_res.available and not haar_res.available:
                raise DetectorUnavailableError("Both YuNet and Haar detectors are unavailable.")

            # Primary boxes come from YuNet if available, plus Haar boxes overlaid for visual comparison
            boxes = [*yunet_res.boxes, *haar_res.boxes]
            primary = yunet_res if yunet_res.available else haar_res
            face_count = primary.face_count
            avg_conf = yunet_res.average_confidence if yunet_res.available else None
            total_ms = round(yunet_res.processing_time_ms + haar_res.processing_time_ms, 2)
            comparison = {
                "yunet": yunet_res,
                "haar": haar_res,
            }

        annotated = draw_bounding_boxes(bgr, boxes)
        png_bytes = encode_png_bytes(annotated)
        data_uri = encode_png_data_uri(png_bytes)

        return EngineOutput(
            method=method,
            face_count=face_count,
            average_confidence=avg_conf,
            processing_time_ms=total_ms,
            image_metadata=preprocessed.metadata,
            boxes=boxes,
            comparison=comparison,
            annotated_png_bytes=png_bytes,
            annotated_data_uri=data_uri,
        )
