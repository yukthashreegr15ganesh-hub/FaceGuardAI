from __future__ import annotations

import json
from pathlib import Path
import sqlite3
from typing import Dict, List, Optional, Tuple

from app.schemas import (
    BoundingBox,
    DetectionMethod,
    DetectionResponse,
    HistoryEntry,
    ImageMetadata,
    MethodDetectionResult,
    MethodDistributionItem,
    RecentActivityItem,
    StatsResponse,
)


class DetectionDatabase:
    """SQLite store for non-biometric face detection metadata and real analytics."""

    def __init__(self, db_path: Path) -> None:
        self.db_path = db_path.resolve()
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path), timeout=10.0)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_schema(self) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS detections (
                    detection_id TEXT PRIMARY KEY,
                    created_at TEXT NOT NULL,
                    filename TEXT NOT NULL,
                    method TEXT NOT NULL,
                    face_count INTEGER NOT NULL,
                    average_confidence REAL,
                    processing_time_ms REAL NOT NULL,
                    processed_width INTEGER NOT NULL,
                    processed_height INTEGER NOT NULL,
                    metadata_json TEXT NOT NULL,
                    boxes_json TEXT NOT NULL,
                    comparison_json TEXT
                )
                """
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_detections_created_at ON detections(created_at DESC)"
            )
            conn.commit()

    def insert_detection(
        self,
        detection_id: str,
        created_at: str,
        filename: str,
        method: DetectionMethod,
        face_count: int,
        average_confidence: Optional[float],
        processing_time_ms: float,
        image_metadata: ImageMetadata,
        boxes: List[BoundingBox],
        comparison: Optional[Dict[str, MethodDetectionResult]],
    ) -> None:
        metadata_json = image_metadata.model_dump_json()
        boxes_json = json.dumps([box.model_dump() for box in boxes])
        comparison_json = (
            json.dumps({k: v.model_dump() for k, v in comparison.items()})
            if comparison is not None
            else None
        )
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO detections (
                    detection_id, created_at, filename, method, face_count,
                    average_confidence, processing_time_ms, processed_width,
                    processed_height, metadata_json, boxes_json, comparison_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    detection_id,
                    created_at,
                    filename,
                    method.value,
                    face_count,
                    average_confidence,
                    processing_time_ms,
                    image_metadata.processed_width,
                    image_metadata.processed_height,
                    metadata_json,
                    boxes_json,
                    comparison_json,
                ),
            )
            conn.commit()

    def list_history(
        self,
        limit: int = 50,
        offset: int = 0,
        has_download_fn=None,
    ) -> Tuple[List[HistoryEntry], int]:
        limit = max(1, min(200, limit))
        offset = max(0, offset)
        with self._connect() as conn:
            total = conn.execute("SELECT COUNT(*) FROM detections").fetchone()[0]
            rows = conn.execute(
                """
                SELECT detection_id, created_at, filename, method, face_count,
                       average_confidence, processing_time_ms, processed_width,
                       processed_height
                FROM detections
                ORDER BY created_at DESC
                LIMIT ? OFFSET ?
                """,
                (limit, offset),
            ).fetchall()

        entries = [
            HistoryEntry(
                detection_id=row["detection_id"],
                created_at=row["created_at"],
                filename=row["filename"],
                method=row["method"],
                face_count=row["face_count"],
                average_confidence=row["average_confidence"],
                processing_time_ms=row["processing_time_ms"],
                processed_width=row["processed_width"],
                processed_height=row["processed_height"],
                has_download=bool(has_download_fn(row["detection_id"])) if has_download_fn else True,
            )
            for row in rows
        ]
        return entries, int(total)

    def get_detection(self, detection_id: str) -> Optional[DetectionResponse]:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM detections WHERE detection_id = ?",
                (detection_id,),
            ).fetchone()
        if row is None:
            return None

        metadata = ImageMetadata.model_validate_json(row["metadata_json"])
        boxes = [BoundingBox.model_validate(item) for item in json.loads(row["boxes_json"])]
        comparison = None
        if row["comparison_json"]:
            raw_comp = json.loads(row["comparison_json"])
            comparison = {
                key: MethodDetectionResult.model_validate(val)
                for key, val in raw_comp.items()
            }

        return DetectionResponse(
            detection_id=row["detection_id"],
            created_at=row["created_at"],
            filename=row["filename"],
            method=DetectionMethod(row["method"]),
            face_count=row["face_count"],
            average_confidence=row["average_confidence"],
            processing_time_ms=row["processing_time_ms"],
            image_metadata=metadata,
            boxes=boxes,
            comparison=comparison,
            annotated_image_base64=None,
            download_url=f"/api/v1/detection/{row['detection_id']}/download",
        )

    def delete_detection(self, detection_id: str) -> bool:
        with self._connect() as conn:
            cursor = conn.execute(
                "DELETE FROM detections WHERE detection_id = ?",
                (detection_id,),
            )
            conn.commit()
            return cursor.rowcount > 0

    def get_stats(self) -> StatsResponse:
        with self._connect() as conn:
            agg = conn.execute(
                """
                SELECT
                    COUNT(*) AS total_images,
                    COALESCE(SUM(face_count), 0) AS total_faces,
                    COALESCE(AVG(face_count), 0.0) AS avg_faces,
                    COALESCE(AVG(processing_time_ms), 0.0) AS avg_ms
                FROM detections
                """
            ).fetchone()

            method_rows = conn.execute(
                """
                SELECT method, COUNT(*) AS count, COALESCE(SUM(face_count), 0) AS faces
                FROM detections
                GROUP BY method
                ORDER BY count DESC
                """
            ).fetchall()

            recent_rows = conn.execute(
                """
                SELECT detection_id, created_at, filename, method, face_count, processing_time_ms
                FROM detections
                ORDER BY created_at DESC
                LIMIT 10
                """
            ).fetchall()

        return StatsResponse(
            total_images_processed=int(agg["total_images"]),
            total_faces_detected=int(agg["total_faces"]),
            average_faces_per_image=round(float(agg["avg_faces"]), 2),
            average_processing_time_ms=round(float(agg["avg_ms"]), 2),
            method_distribution=[
                MethodDistributionItem(
                    method=row["method"],
                    count=int(row["count"]),
                    faces_detected=int(row["faces"]),
                )
                for row in method_rows
            ],
            recent_activity=[
                RecentActivityItem(
                    detection_id=row["detection_id"],
                    created_at=row["created_at"],
                    filename=row["filename"],
                    method=row["method"],
                    face_count=int(row["face_count"]),
                    processing_time_ms=float(row["processing_time_ms"]),
                )
                for row in recent_rows
            ],
        )
