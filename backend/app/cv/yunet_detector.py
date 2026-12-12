from __future__ import annotations

from pathlib import Path
import threading
import time
from typing import List
import cv2
import numpy as np

from app.schemas import BoundingBox, MethodDetectionResult


class YuNetFaceDetector:
    """OpenCV YuNet ONNX face detector with confidence scoring and graceful fallback."""

    def __init__(self, model_path: Path | str) -> None:
        self.model_path = Path(model_path)
        self._detector: cv2.FaceDetectorYN | None = None
        self._unavailable_reason: str | None = None
        self._lock = threading.Lock()
        self._load()

    def _load(self) -> None:
        if not hasattr(cv2, "FaceDetectorYN"):
            self._unavailable_reason = "OpenCV build does not support FaceDetectorYN."
            return
        if not self.model_path.exists():
            self._unavailable_reason = f"YuNet ONNX model file not found at {self.model_path.name}."
            return
        if self.model_path.stat().st_size == 0:
            self._unavailable_reason = f"YuNet ONNX model file {self.model_path.name} is empty."
            return
        try:
            detector = cv2.FaceDetectorYN.create(
                model=str(self.model_path),
                config="",
                input_size=(320, 320),
                score_threshold=0.6,
                nms_threshold=0.3,
                top_k=5000,
            )
            if detector is None:
                self._unavailable_reason = "OpenCV returned an uninitialized YuNet detector."
                return
            self._detector = detector
            self._unavailable_reason = None
        except cv2.error as exc:
            self._unavailable_reason = f"Failed to initialize YuNet model: {exc}"
            self._detector = None

    @property
    def is_available(self) -> bool:
        return self._detector is not None

    def status(self) -> dict[str, object]:
        return {
            "available": self.is_available,
            "model_path": self.model_path.name,
            "reason": self._unavailable_reason,
        }

    def detect(
        self,
        bgr_image: np.ndarray,
        score_threshold: float = 0.6,
        nms_threshold: float = 0.3,
    ) -> MethodDetectionResult:
        if not self.is_available or self._detector is None:
            return MethodDetectionResult(
                method="yunet",
                available=False,
                unavailable_reason=self._unavailable_reason or "YuNet model unavailable.",
                face_count=0,
                processing_time_ms=0.0,
                average_confidence=None,
                boxes=[],
            )

        score_threshold = max(0.05, min(0.99, float(score_threshold)))
        nms_threshold = max(0.05, min(0.95, float(nms_threshold)))
        img_h, img_w = bgr_image.shape[:2]

        start = time.perf_counter()
        with self._lock:
            self._detector.setInputSize((img_w, img_h))
            self._detector.setScoreThreshold(score_threshold)
            self._detector.setNMSThreshold(nms_threshold)
            _, faces = self._detector.detect(bgr_image)
        elapsed_ms = round((time.perf_counter() - start) * 1000.0, 2)

        boxes: List[BoundingBox] = []
        confidences: List[float] = []

        if faces is not None and len(faces) > 0:
            for row in faces:
                raw_x, raw_y, raw_w, raw_h = row[0], row[1], row[2], row[3]
                score = float(row[-1])
                cx = max(0, min(int(round(raw_x)), img_w - 1))
                cy = max(0, min(int(round(raw_y)), img_h - 1))
                cw = max(1, min(int(round(raw_w)), img_w - cx))
                ch = max(1, min(int(round(raw_h)), img_h - cy))
                clamped_score = round(max(0.0, min(1.0, score)), 4)

                boxes.append(
                    BoundingBox(
                        x=cx,
                        y=cy,
                        width=cw,
                        height=ch,
                        confidence=clamped_score,
                        detector="yunet",
                    )
                )
                confidences.append(clamped_score)

        boxes.sort(key=lambda b: (b.confidence or 0.0), reverse=True)
        avg_conf = round(sum(confidences) / len(confidences), 4) if confidences else None

        return MethodDetectionResult(
            method="yunet",
            available=True,
            face_count=len(boxes),
            processing_time_ms=elapsed_ms,
            average_confidence=avg_conf,
            boxes=boxes,
        )
