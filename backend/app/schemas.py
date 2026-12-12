from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field


class DetectionMethod(str, Enum):
    HAAR = "haar"
    YUNET = "yunet"
    COMPARE = "compare"


class BoundingBox(BaseModel):
    """Normalized and pixel-space face bounding box without identity data."""

    x: int = Field(..., ge=0)
    y: int = Field(..., ge=0)
    width: int = Field(..., gt=0)
    height: int = Field(..., gt=0)
    confidence: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    detector: str


class MethodDetectionResult(BaseModel):
    method: str
    available: bool = True
    unavailable_reason: Optional[str] = None
    face_count: int = Field(..., ge=0)
    processing_time_ms: float = Field(..., ge=0.0)
    average_confidence: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    boxes: List[BoundingBox] = Field(default_factory=list)


class ImageMetadata(BaseModel):
    original_width: int
    original_height: int
    processed_width: int
    processed_height: int
    format: str
    was_resized: bool
    exif_transposed: bool


class DetectionResponse(BaseModel):
    detection_id: str
    created_at: str
    filename: str
    method: DetectionMethod
    face_count: int = Field(..., ge=0)
    average_confidence: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    processing_time_ms: float = Field(..., ge=0.0)
    image_metadata: ImageMetadata
    boxes: List[BoundingBox] = Field(default_factory=list)
    comparison: Optional[dict[str, MethodDetectionResult]] = None
    annotated_image_base64: Optional[str] = None
    download_url: str


class BatchItemResult(BaseModel):
    filename: str
    status: str
    detection: Optional[DetectionResponse] = None
    error: Optional[str] = None


class BatchDetectionResponse(BaseModel):
    total_files: int
    succeeded: int
    failed: int
    total_faces: int
    total_processing_time_ms: float
    results: List[BatchItemResult]


class HistoryEntry(BaseModel):
    detection_id: str
    created_at: str
    filename: str
    method: str
    face_count: int
    average_confidence: Optional[float] = None
    processing_time_ms: float
    processed_width: int
    processed_height: int
    has_download: bool


class HistoryListResponse(BaseModel):
    items: List[HistoryEntry]
    total: int


class MethodDistributionItem(BaseModel):
    method: str
    count: int
    faces_detected: int


class RecentActivityItem(BaseModel):
    detection_id: str
    created_at: str
    filename: str
    method: str
    face_count: int
    processing_time_ms: float


class StatsResponse(BaseModel):
    total_images_processed: int
    total_faces_detected: int
    average_faces_per_image: float
    average_processing_time_ms: float
    method_distribution: List[MethodDistributionItem]
    recent_activity: List[RecentActivityItem]


class HealthResponse(BaseModel):
    status: str
    app_name: str
    version: str
    detectors: dict[str, dict[str, object]]
