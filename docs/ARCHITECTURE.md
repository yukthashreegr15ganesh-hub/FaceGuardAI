# FaceGuard AI – System Architecture

## 1. Overview

FaceGuard AI is a privacy-first, modular computer vision web application built exclusively for **human face detection** (spatial localization of faces with bounding boxes and confidence scores). It intentionally excludes facial recognition, biometric embeddings, identity matching, and sensitive attribute classification.

## 2. High-Level Architecture

```
+-------------------------------------------------------------------+
|                        React + Vite Frontend                      |
|  - Landing, Dashboard, Upload, Detection Studio, Batch, Results   |
|  - History, Analytics (Recharts), Settings                        |
|  - Live Webcam Detection (100% local in-browser via ONNX/Canvas)  |
+---------------------------------+---------------------------------+
                                  | REST API (JSON / Multipart)
                                  v
+-------------------------------------------------------------------+
|                        FastAPI Backend                            |
|  - Validation, Security Guards, EXIF & Image Preprocessing        |
|  - Face Detection Engine:                                         |
|      * Haar Cascade (cv2.CascadeClassifier)                       |
|      * YuNet (cv2.FaceDetectorYN + ONNX model)                    |
|      * Side-by-side comparison mode                               |
|  - SQLite Metadata & Analytics Store (no raw image persistence)   |
|  - Ephemeral Output Store (for explicit user downloads & cleanup) |
+-------------------------------------------------------------------+
```

## 3. Core Subsystems

### 3.1 Image Preprocessing Pipeline (`backend/app/cv/preprocessor.py`)
1. **Validation**: Enforce allowed MIME/extensions (`JPG`, `JPEG`, `PNG`, `WEBP`), max file size (10 MB), minimum/maximum pixel dimensions, and full image integrity decode via Pillow.
2. **EXIF Orientation Correction**: Apply `ImageOps.exif_transpose` so portrait/mobile photos are oriented properly before detection.
3. **Color Space Normalization**: Convert images (including RGBA/Palette/Grayscale) safely to RGB and OpenCV BGR arrays.
4. **Safe Resizing**: Downscale oversized images cleanly (preserving aspect ratio, tracking scale factor) to bound CPU and memory usage.

### 3.2 Face Detection Engine (`backend/app/cv/detectors.py`)
- **Haar Cascade Detector**:
  - Uses OpenCV's bundled `haarcascade_frontalface_default.xml`.
  - Configurable `scaleFactor`, `minNeighbors`, and `minSize`.
  - Returns normalized and pixel bounding boxes `[x, y, width, height]` without fabricated confidence scores (`confidence: null`).
- **YuNet Detector**:
  - Uses `cv2.FaceDetectorYN` with `face_detection_yunet_2023mar.onnx`.
  - Configurable `score_threshold` (sensitivity) and `nms_threshold`.
  - Returns bounding boxes `[x, y, width, height]` plus genuine model confidence scores `[0.0 - 1.0]`.
  - Gracefully handles missing or invalid ONNX model files by reporting availability status and returning clear diagnostic errors without crashing the server.
- **Comparison Mode**:
  - Runs both detectors on the same preprocessed frame, returning independent bounding boxes, counts, and latency metrics for side-by-side analysis.

### 3.3 Real-Time Webcam Detection (Browser-Local)
- Runs locally in the user's browser using `MediaDevices.getUserMedia` + `HTMLCanvasElement` + `onnxruntime-web` (YuNet ONNX) and a client-side Haar-like / YuNet multi-mode pipeline—zero frames are uploaded to the backend and zero video is recorded.
- Explicitly requests camera permission, displays real-time FPS, live face count, bounding boxes, and stops all `MediaStream` tracks immediately on unmount or route navigation.

### 3.4 Security & Privacy Boundaries
- **Filename & Path Safety**: Uploaded filenames are never used for filesystem paths; UUID4 identifiers and `Path.resolve()` containment checks prevent path traversal.
- **Ephemeral Temporary Files**: Raw uploaded bytes are decoded via temporary files or memory buffers and scrubbed immediately in `finally` blocks.
- **No Identity or Biometrics**: Output schemas contain strictly geometric bounding boxes, face counts, confidence scores, and processing latency.
- **Configurable Retention**: Output annotated renders can be deleted individually (`DELETE /api/v1/detection/{id}`) and are excluded from version control via `.gitignore`.
