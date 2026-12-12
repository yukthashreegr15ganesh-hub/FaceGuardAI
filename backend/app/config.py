from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Application configuration loaded from environment or defaults."""

    app_name: str = "FaceGuard AI"
    app_version: str = "1.0.0"
    app_env: str = "development"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    max_upload_size_mb: int = 10
    max_image_dimension: int = 2048
    min_image_dimension: int = 16
    output_retention_hours: int = 24
    max_batch_files: int = 15

    yunet_model_path: str = "models/face_detection_yunet_2023mar.onnx"
    database_path: str = "runtime/faceguard.db"
    output_dir: str = "runtime/outputs"
    temp_dir: str = "runtime/temp"

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> List[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_size_mb * 1024 * 1024

    def resolve_path(self, raw_path: str) -> Path:
        candidate = Path(raw_path)
        if candidate.is_absolute():
            return candidate
        return (BASE_DIR / candidate).resolve()

    @property
    def resolved_yunet_model_path(self) -> Path:
        return self.resolve_path(self.yunet_model_path)

    @property
    def resolved_database_path(self) -> Path:
        return self.resolve_path(self.database_path)

    @property
    def resolved_output_dir(self) -> Path:
        return self.resolve_path(self.output_dir)

    @property
    def resolved_temp_dir(self) -> Path:
        return self.resolve_path(self.temp_dir)


settings = Settings()
