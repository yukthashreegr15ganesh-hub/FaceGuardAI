from __future__ import annotations

from dataclasses import dataclass
from io import BytesIO
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError

from app.schemas import ImageMetadata


ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}
MAX_PIXEL_COUNT = 64_000_000


class ImageValidationError(ValueError):
    """Raised when an uploaded image fails security or format validation."""


@dataclass
class PreprocessedImage:
    bgr_image: np.ndarray
    metadata: ImageMetadata


def validate_filename_extension(filename: str) -> str:
    """Validate extension safely without trusting path components."""
    safe_name = Path(filename or "upload").name
    ext = Path(safe_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise ImageValidationError(
            f"Unsupported file extension '{ext or 'none'}'. Allowed: JPG, JPEG, PNG, WEBP."
        )
    return safe_name


def preprocess_image_bytes(
    raw_bytes: bytes,
    filename: str,
    max_upload_bytes: int,
    max_dimension: int = 2048,
    min_dimension: int = 16,
) -> PreprocessedImage:
    """Validate, EXIF-correct, normalize color space, and safely resize image bytes."""
    if not raw_bytes:
        raise ImageValidationError("Uploaded image file is empty.")

    if len(raw_bytes) > max_upload_bytes:
        max_mb = max_upload_bytes / (1024 * 1024)
        raise ImageValidationError(
            f"Image exceeds maximum allowed size of {max_mb:.1f} MB."
        )

    validate_filename_extension(filename)

    # First pass: structural verification
    try:
        with Image.open(BytesIO(raw_bytes)) as verify_img:
            verify_img.verify()
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError, Image.DecompressionBombError) as exc:
        raise ImageValidationError("Invalid or corrupted image file.") from exc

    # Second pass: full pixel decode and normalization
    try:
        with Image.open(BytesIO(raw_bytes)) as img:
            img_format = (img.format or "").upper()
            if img_format not in ALLOWED_FORMATS:
                raise ImageValidationError(
                    f"Unsupported image format '{img_format or 'unknown'}'. Allowed: JPEG, PNG, WEBP."
                )

            img.load()
            width, height = img.size
            if width < min_dimension or height < min_dimension:
                raise ImageValidationError(
                    f"Image dimensions ({width}x{height}) are too small. Minimum is {min_dimension}x{min_dimension}."
                )
            if width * height > MAX_PIXEL_COUNT:
                raise ImageValidationError("Image resolution exceeds safe processing limits.")

            exif_data = img.getexif()
            orientation = exif_data.get(274, 1) if exif_data else 1
            exif_transposed = orientation != 1

            if exif_transposed:
                img = ImageOps.exif_transpose(img)

            orig_width, orig_height = img.size

            # Handle transparency cleanly by compositing onto white background before RGB conversion
            if img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info):
                rgba = img.convert("RGBA")
                background = Image.new("RGB", rgba.size, (255, 255, 255))
                background.paste(rgba, mask=rgba.split()[3])
                rgb_img = background
            else:
                rgb_img = img.convert("RGB")

            was_resized = False
            longest_side = max(orig_width, orig_height)
            if longest_side > max_dimension:
                scale = max_dimension / float(longest_side)
                new_w = max(min_dimension, int(round(orig_width * scale)))
                new_h = max(min_dimension, int(round(orig_height * scale)))
                rgb_img = rgb_img.resize((new_w, new_h), Image.Resampling.LANCZOS)
                was_resized = True

            proc_width, proc_height = rgb_img.size
            rgb_array = np.asarray(rgb_img, dtype=np.uint8)
            bgr_array = cv2.cvtColor(rgb_array, cv2.COLOR_RGB2BGR)

            metadata = ImageMetadata(
                original_width=orig_width,
                original_height=orig_height,
                processed_width=proc_width,
                processed_height=proc_height,
                format=img_format,
                was_resized=was_resized,
                exif_transposed=exif_transposed,
            )
            return PreprocessedImage(bgr_image=bgr_array, metadata=metadata)
    except ImageValidationError:
        raise
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError, Image.DecompressionBombError) as exc:
        raise ImageValidationError("Failed to decode image pixels.") from exc
