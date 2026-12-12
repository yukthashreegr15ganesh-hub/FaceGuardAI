from __future__ import annotations

import base64
from typing import Iterable
import cv2
import numpy as np

from app.schemas import BoundingBox


# BGR color palette matching FaceGuard AI UI (Cyan for YuNet, Purple for Haar)
DETECTOR_COLORS = {
    "yunet": (212, 182, 6),    # #06B6D4
    "haar": (237, 58, 124),    # #7C3AED
}


def draw_bounding_boxes(bgr_image: np.ndarray, boxes: Iterable[BoundingBox]) -> np.ndarray:
    """Render clean bounding boxes and confidence labels onto a copy of the image."""
    annotated = bgr_image.copy()
    img_h, img_w = annotated.shape[:2]
    thickness = max(2, int(round(min(img_h, img_w) / 320)))
    font_scale = max(0.45, min(0.8, min(img_h, img_w) / 900.0))

    for idx, box in enumerate(boxes, start=1):
        color = DETECTOR_COLORS.get(box.detector, (212, 182, 6))
        x1, y1 = box.x, box.y
        x2, y2 = min(img_w - 1, box.x + box.width), min(img_h - 1, box.y + box.height)

        cv2.rectangle(annotated, (x1, y1), (x2, y2), color, thickness)

        # Corner accents for crisp studio aesthetic
        corner_len = max(8, min(20, min(box.width, box.height) // 4))
        accent_thickness = thickness + 1
        cv2.line(annotated, (x1, y1), (x1 + corner_len, y1), color, accent_thickness)
        cv2.line(annotated, (x1, y1), (x1, y1 + corner_len), color, accent_thickness)
        cv2.line(annotated, (x2, y1), (x2 - corner_len, y1), color, accent_thickness)
        cv2.line(annotated, (x2, y1), (x2, y1 + corner_len), color, accent_thickness)
        cv2.line(annotated, (x1, y2), (x1 + corner_len, y2), color, accent_thickness)
        cv2.line(annotated, (x1, y2), (x1, y2 - corner_len), color, accent_thickness)
        cv2.line(annotated, (x2, y2), (x2 - corner_len, y2), color, accent_thickness)
        cv2.line(annotated, (x2, y2), (x2, y2 - corner_len), color, accent_thickness)

        if box.confidence is not None:
            label = f"{box.detector.upper()} #{idx} {int(round(box.confidence * 100))}%"
        else:
            label = f"{box.detector.upper()} #{idx}"

        (text_w, text_h), baseline = cv2.getTextSize(
            label, cv2.FONT_HERSHEY_SIMPLEX, font_scale, 1
        )
        pad_x, pad_y = 6, 4
        label_top = max(0, y1 - text_h - pad_y * 2)
        label_bottom = label_top + text_h + pad_y * 2
        label_right = min(img_w - 1, x1 + text_w + pad_x * 2)

        cv2.rectangle(annotated, (x1, label_top), (label_right, label_bottom), color, -1)
        cv2.putText(
            annotated,
            label,
            (x1 + pad_x, label_bottom - pad_y - baseline // 2),
            cv2.FONT_HERSHEY_SIMPLEX,
            font_scale,
            (255, 255, 255),
            1,
            cv2.LINE_AA,
        )

    return annotated


def encode_png_bytes(bgr_image: np.ndarray) -> bytes:
    success, buffer = cv2.imencode(".png", bgr_image)
    if not success:
        raise RuntimeError("Failed to encode annotated image to PNG.")
    return buffer.tobytes()


def encode_png_data_uri(png_bytes: bytes) -> str:
    b64 = base64.b64encode(png_bytes).decode("ascii")
    return f"data:image/png;base64,{b64}"
