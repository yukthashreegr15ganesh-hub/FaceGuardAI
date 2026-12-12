from __future__ import annotations

from io import BytesIO
from pathlib import Path
import sys

import numpy as np
from PIL import Image
import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.config import Settings
from app.main import create_app


@pytest.fixture
def test_settings(tmp_path: Path) -> Settings:
    return Settings(
        app_env="testing",
        yunet_model_path=str(BACKEND_DIR / "models" / "face_detection_yunet_2023mar.onnx"),
        database_path=str(tmp_path / "test_faceguard.db"),
        output_dir=str(tmp_path / "outputs"),
        temp_dir=str(tmp_path / "temp"),
        max_upload_size_mb=2,
        max_image_dimension=1024,
    )


@pytest.fixture
def client(test_settings: Settings) -> TestClient:
    app = create_app(app_settings=test_settings)
    with TestClient(app) as test_client:
        yield test_client


def make_image_bytes(
    width: int = 320,
    height: int = 240,
    fmt: str = "PNG",
    mode: str = "RGB",
    color=(180, 200, 220),
    exif_orientation: int | None = None,
) -> bytes:
    img = Image.new(mode, (width, height), color)
    buf = BytesIO()
    save_kwargs = {"format": fmt}
    if exif_orientation is not None and fmt == "JPEG":
        exif = img.getexif()
        exif[274] = exif_orientation
        save_kwargs["exif"] = exif.tobytes()
    img.save(buf, **save_kwargs)
    return buf.getvalue()
