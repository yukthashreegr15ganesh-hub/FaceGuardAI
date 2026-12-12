from __future__ import annotations

from contextlib import asynccontextmanager
import logging
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router
from app.config import Settings, settings as default_settings
from app.cv.engine import FaceDetectionEngine
from app.storage.database import DetectionDatabase
from app.storage.files import SecureFileStore


logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("faceguard")


def create_app(app_settings: Settings | None = None) -> FastAPI:
    cfg = app_settings or default_settings

    engine = FaceDetectionEngine(
        yunet_model_path=cfg.resolved_yunet_model_path,
        max_upload_bytes=cfg.max_upload_bytes,
        max_dimension=cfg.max_image_dimension,
        min_dimension=cfg.min_image_dimension,
    )
    db = DetectionDatabase(db_path=cfg.resolved_database_path)
    file_store = SecureFileStore(
        temp_dir=cfg.resolved_temp_dir,
        output_dir=cfg.resolved_output_dir,
        retention_hours=cfg.output_retention_hours,
    )

    @asynccontextmanager
    async def lifespan(application: FastAPI):
        removed = application.state.file_store.cleanup_expired()
        logger.info(
            "FaceGuard AI started. Detectors=%s | Cleaned expired files=%d",
            application.state.engine.detector_statuses(),
            removed,
        )
        yield
        application.state.file_store.cleanup_expired()

    app = FastAPI(
        title=cfg.app_name,
        version=cfg.app_version,
        description=(
            "Privacy-first Computer Vision API for human face detection using OpenCV "
            "Haar Cascade and YuNet. Performs localization only—no facial recognition or "
            "biometric identity inference."
        ),
        lifespan=lifespan,
    )

    app.state.settings = cfg
    app.state.engine = engine
    app.state.db = db
    app.state.file_store = file_store

    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origin_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
        allow_headers=["*"],
    )

    app.include_router(router)
    return app


app = create_app()
