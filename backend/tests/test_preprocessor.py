from __future__ import annotations

import pytest

from app.cv.preprocessor import ImageValidationError, preprocess_image_bytes
from tests.conftest import make_image_bytes


def test_preprocess_valid_formats():
    for ext, fmt in [("sample.jpg", "JPEG"), ("sample.jpeg", "JPEG"), ("sample.png", "PNG"), ("sample.webp", "WEBP")]:
        raw = make_image_bytes(320, 240, fmt=fmt)
        res = preprocess_image_bytes(raw, ext, max_upload_bytes=2 * 1024 * 1024)
        assert res.bgr_image.shape == (240, 320, 3)
        assert res.metadata.format == fmt
        assert res.metadata.was_resized is False


def test_preprocess_rgba_png_composited():
    raw = make_image_bytes(120, 100, fmt="PNG", mode="RGBA", color=(100, 150, 200, 128))
    res = preprocess_image_bytes(raw, "alpha.png", max_upload_bytes=2 * 1024 * 1024)
    assert res.bgr_image.shape == (100, 120, 3)


def test_preprocess_exif_orientation_transposed():
    # Orientation 6 rotates a 300x200 image to 200x300
    raw = make_image_bytes(300, 200, fmt="JPEG", exif_orientation=6)
    res = preprocess_image_bytes(raw, "rotated.jpg", max_upload_bytes=2 * 1024 * 1024)
    assert res.metadata.exif_transposed is True
    assert res.metadata.processed_width == 200
    assert res.metadata.processed_height == 300


def test_preprocess_resizes_large_image():
    raw = make_image_bytes(2400, 1200, fmt="PNG")
    res = preprocess_image_bytes(raw, "large.png", max_upload_bytes=5 * 1024 * 1024, max_dimension=1024)
    assert res.metadata.was_resized is True
    assert res.metadata.processed_width == 1024
    assert res.metadata.processed_height == 512


def test_preprocess_rejects_empty_and_corrupted_and_invalid():
    with pytest.raises(ImageValidationError, match="empty"):
        preprocess_image_bytes(b"", "empty.jpg", max_upload_bytes=1024 * 1024)

    with pytest.raises(ImageValidationError, match="Unsupported file extension"):
        preprocess_image_bytes(b"hello", "payload.txt", max_upload_bytes=1024 * 1024)

    with pytest.raises(ImageValidationError, match="Invalid or corrupted"):
        preprocess_image_bytes(b"not-a-real-jpeg", "fake.jpg", max_upload_bytes=1024 * 1024)

    tiny = make_image_bytes(8, 8, fmt="PNG")
    with pytest.raises(ImageValidationError, match="too small"):
        preprocess_image_bytes(tiny, "tiny.png", max_upload_bytes=1024 * 1024, min_dimension=16)

    raw = make_image_bytes(400, 400, fmt="PNG")
    with pytest.raises(ImageValidationError, match="maximum allowed size"):
        preprocess_image_bytes(raw, "big.png", max_upload_bytes=10)
