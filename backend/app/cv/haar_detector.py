from __future__ import annotations

from pathlib import Path
import time
from typing import List
import cv2
import numpy as np

from app.schemas import BoundingBox, MethodDetectionResult


class HaarFaceDetector:
    """OpenCV Haar Cascade frontal face detector."""

    def __init__(self, cascade_path: str | None = None) -> None:
        default_path = Path(cv2.data.haarcascades) / "haarcascade_frontalface_default.xml"
        self.cascade_path = Path(cascade_path) if cascade_path else default_path
        self._classifier: cv2.CascadeClassifier | None = None
        self._unavailable_reason: str | None = None
        self._load()

    def _load(self) -> None:
        if not self.cascade_path.exists():
            self._unavailable_reason = f"Haar cascade XML not found at {self.cascade_path}"
            return
        classifier = cv2.CascadeClassifier(str(self.cascade_path))
        if classifier.empty():
            self._unavailable_reason = f"Failed to load Haar cascade XML from {self.cascade_path}"
            return
        self._classifier = classifier
        self._unavailable_reason = None

    @property
    def is_available(self) -> bool:
        return self._classifier is not None

    def status(self) -> dict[str, object]:
        return {
            "available": self.is_available,
            "model_path": self.cascade_path.name,
            "reason": self._unavailable_reason,
        }

    def detect(
        self,
        bgr_image: np.ndarray,
        scale_factor: float = 1.1,
        min_neighbors: int = 5,
        min_face_size: int = 30,
    ) -> MethodDetectionResult:
        if not self.is_available or self._classifier is None:
            return MethodDetectionResult(
                method="haar",
                available=False,
                unavailable_reason=self._unavailable_reason or "Haar Cascade unavailable.",
                face_count=0,
                processing_time_ms=0.0,
                average_confidence=None,
                boxes=[],
            )

        scale_factor = max(1.01, min(2.0, float(scale_factor)))
        min_neighbors = max(1, min(20, int(min_neighbors)))
        min_face_size = max(16, int(min_face_size))

        start = time.perf_counter()
        gray = cv2.cvtColor(bgr_image, cv2.COLOR_BGR2GRAY)
        gray = cv2.equalizeHist(gray)

        raw_faces = self._classifier.detectMultiScale(
            gray,
            scaleFactor=scale_factor,
            minNeighbors=min_neighbors,
            minSize=(min_face_size, min_face_size),
            flags=cv2.CASCADE_SCALE_IMAGE,
        )
        elapsed_ms = round((time.perf_counter() - start) * 1000.0, 2)

        img_h, img_w = bgr_image.shape[:2]
        boxes: List[BoundingBox] = []
        if len(raw_faces) > 0:
            for (x, y, w, h) in raw_faces:
                cx = max(0, min(int(x), img_w - 1))
                cy = max(0, min(int(y), img_h - 1))
                cw = max(1, min(int(w), img_w - cx))
                ch = max(1, min(int(h), img_h - cy))
                boxes.append(
                    BoundingBox(
                        x=cx,
                        y=cy,
                        width=cw,
                        height=ch,
                        confidence=None,
                        detector="haar",
                    )
                )

        boxes.sort(key=lambda b: (b.y, b.x))
        return MethodDetectionResult(
            method="haar",
            available=True,
            face_count=len(boxes),
            processing_time_ms=elapsed_ms,
            average_confidence=None,
            boxes=boxes,
        )
