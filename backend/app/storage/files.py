from __future__ import annotations

from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
import re
from typing import Iterator
import uuid


UUID_RE = re.compile(
    r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
    re.IGNORECASE,
)


def sanitize_display_filename(raw_name: str | None) -> str:
    """Extract a safe basename for display/metadata without directory components."""
    base = Path(raw_name or "image.png").name
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", base).strip("._")
    if not cleaned:
        cleaned = "image.png"
    return cleaned[:120]


def validate_detection_id(detection_id: str) -> str:
    """Validate detection_id as a canonical UUID4 string to block path traversal."""
    if not UUID_RE.match(detection_id or ""):
        raise ValueError("Invalid detection ID format.")
    return detection_id.lower()


class SecureFileStore:
    """Manages ephemeral temporary uploads and bounded annotated image outputs."""

    def __init__(self, temp_dir: Path, output_dir: Path, retention_hours: int = 24) -> None:
        self.temp_dir = temp_dir.resolve()
        self.output_dir = output_dir.resolve()
        self.retention_hours = max(1, retention_hours)
        self.temp_dir.mkdir(parents=True, exist_ok=True)
        self.output_dir.mkdir(parents=True, exist_ok=True)

    @contextmanager
    def temporary_upload(self, suffix: str, content: bytes) -> Iterator[Path]:
        """Write raw upload bytes to an isolated temp path and always delete it on exit."""
        safe_suffix = re.sub(r"[^.A-Za-z0-9]", "", suffix or ".bin")[:10]
        if not safe_suffix.startswith("."):
            safe_suffix = f".{safe_suffix}"
        temp_path = (self.temp_dir / f"tmp_{uuid.uuid4().hex}{safe_suffix}").resolve()
        if temp_path.parent != self.temp_dir:
            raise ValueError("Resolved temp path escapes temp directory.")
        try:
            temp_path.write_bytes(content)
            yield temp_path
        finally:
            if temp_path.exists():
                temp_path.unlink(missing_ok=True)

    def _safe_output_path(self, detection_id: str) -> Path:
        valid_id = validate_detection_id(detection_id)
        target = (self.output_dir / f"{valid_id}.png").resolve()
        if target.parent != self.output_dir:
            raise ValueError("Resolved output path escapes output directory.")
        return target

    def save_output(self, detection_id: str, png_bytes: bytes) -> Path:
        path = self._safe_output_path(detection_id)
        path.write_bytes(png_bytes)
        return path

    def get_output_path(self, detection_id: str) -> Path | None:
        path = self._safe_output_path(detection_id)
        return path if path.exists() and path.is_file() else None

    def delete_output(self, detection_id: str) -> bool:
        path = self._safe_output_path(detection_id)
        if path.exists():
            path.unlink(missing_ok=True)
            return True
        return False

    def cleanup_expired(self) -> int:
        """Delete generated outputs older than retention_hours and stray temp files."""
        removed = 0
        cutoff = datetime.now(timezone.utc) - timedelta(hours=self.retention_hours)
        for directory in (self.output_dir, self.temp_dir):
            if not directory.exists():
                continue
            for item in directory.iterdir():
                if not item.is_file():
                    continue
                mtime = datetime.fromtimestamp(item.stat().st_mtime, tz=timezone.utc)
                if directory == self.temp_dir or mtime < cutoff:
                    item.unlink(missing_ok=True)
                    removed += 1
        return removed
