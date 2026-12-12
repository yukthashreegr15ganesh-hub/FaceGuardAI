# FaceGuard AI – REST API Documentation

Base URL (local development): `http://127.0.0.1:8000`  
Interactive Swagger UI: `/docs` | ReDoc: `/redoc`

---

## 1. `GET /health`
Returns server status and availability of both OpenCV face detectors (`haar`, `yunet`).

**Response `200 OK`**
```json
{
  "status": "ok",
  "app_name": "FaceGuard AI",
  "version": "1.0.0",
  "detectors": {
    "haar": { "available": true, "model_path": "haarcascade_frontalface_default.xml", "reason": null },
    "yunet": { "available": true, "model_path": "face_detection_yunet_2023mar.onnx", "reason": null }
  }
}
```

---

## 2. `POST /api/v1/detection/image`
Runs face detection on a single uploaded image (`JPG`, `JPEG`, `PNG`, or `WEBP`, max 10 MB).

**Form Fields (`multipart/form-data`)**
| Field | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `file` | File | required | Image file to analyze |
| `method` | Enum | `yunet` | `yunet`, `haar`, or `compare` |
| `score_threshold` | float | `0.6` | YuNet confidence threshold (`0.05` – `0.99`) |
| `scale_factor` | float | `1.1` | Haar pyramid scale factor (`1.01` – `2.0`) |
| `min_neighbors` | int | `5` | Haar minimum neighbor rectangles (`1` – `20`) |
| `include_image_base64` | bool | `true` | Include annotated PNG data URI in JSON |

**Error Responses**
- `400 Bad Request`: Empty file, unsupported extension/format, corrupted image, dimensions < 16×16, or exceeds 10 MB.
- `503 Service Unavailable`: Requested detector model file is missing or failed to load.

---

## 3. `POST /api/v1/detection/batch`
Processes up to 15 uploaded images in a single request. Individual invalid files fail gracefully per item without aborting valid files.

**Form Fields (`multipart/form-data`)**: `files` (multiple), `method`, `score_threshold`, `scale_factor`, `min_neighbors`.

---

## 4. `GET /api/v1/detection/history`
Paginated detection history (`limit` 1–200, `offset` >= 0).

---

## 5. `GET /api/v1/detection/{detection_id}`
Retrieves detailed detection metadata, bounding boxes, and cached annotated preview for a canonical UUIDv4 `detection_id`. Rejects non-UUID values (`400`) to prevent path traversal.

---

## 6. `GET /api/v1/detection/{detection_id}/download`
Downloads the annotated output image (`image/png`).

---

## 7. `DELETE /api/v1/detection/{detection_id}`
Deletes both the SQLite detection record and its cached annotated PNG output file.

---

## 8. `GET /api/v1/stats`
Returns live aggregate statistics computed directly from SQLite (`total_images_processed`, `total_faces_detected`, `average_faces_per_image`, `average_processing_time_ms`, `method_distribution`, and `recent_activity`).
