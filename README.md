# FaceGuard AI – Intelligent Face Detection & Analysis System

FaceGuard AI is a privacy-first full-stack computer vision web application built to detect human faces in uploaded images, image batches, and live browser webcam streams using genuine OpenCV computer vision algorithms (**YuNet ONNX** and **Haar Cascade**).

> **Strict Ethical & Privacy Boundary:** FaceGuard AI performs **face detection (localization)** only. It does **not** perform facial recognition, biometric embedding extraction, identity matching, or sensitive attribute classification. Live webcam frames are processed locally in the browser and never uploaded or recorded.

---

## Features

- **Dual Computer Vision Engine**:
  - **OpenCV YuNet (`face_detection_yunet_2023mar.onnx`)**: Anchor-free CNN detector with per-face confidence scores (`0%–100%`) and configurable score threshold.
  - **OpenCV Haar Cascade (`haarcascade_frontalface_default.xml`)**: Classical integral-image AdaBoost frontal face detector with configurable `scaleFactor` and `minNeighbors`.
  - **Comparison Mode**: Run both detectors side-by-side on the same preprocessed frame to compare bounding boxes, counts, and latency.
- **Robust Image Preprocessing**:
  - Validates JPG, JPEG, PNG, and WEBP extensions + actual Pillow pixel structure.
  - Corrects EXIF orientation (`ImageOps.exif_transpose`), handles RGBA transparency cleanly, converts color spaces safely, and downscales oversized images while preserving aspect ratio.
- **100% Local Real-Time Webcam Detection**:
  - Explicit camera permission request, Start/Stop controls, clear error states, live face count, FPS counter, algorithm selector (YuNet WASM or Haar XML), and guaranteed stream track cleanup on page exit.
- **10-View Modern Light UI**:
  - Landing Page, Dashboard, Image Upload, Face Detection Studio (Original vs. Annotated comparison & parameter tuning), Live Webcam, Batch Detection (up to 15 images), Results Viewer, History, Analytics (real SQLite metrics rendered with Recharts), and Settings.
- **Security & Ephemeral File Handling**:
  - Max upload limit (10 MB), UUIDv4 path traversal protection, immediate temporary upload cleanup, and one-click delete (`DELETE /api/v1/detection/{id}`).

---

## Architecture & Tech Stack

- **Backend**: Python 3.10+, FastAPI, OpenCV (`opencv-python-headless`), NumPy, Pillow, Pydantic, SQLite
- **Frontend**: React 18, Vite, JavaScript, Tailwind CSS, React Router, Recharts, `onnxruntime-web`
- **Testing**: Pytest + FastAPI `TestClient` (backend), Vitest + React Testing Library (frontend)
- **Deployment**: GitHub, Render Free (backend), Firebase Hosting Spark (frontend)

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full system diagram and subsystem design.

---

## Installation & Execution

### 1. Backend Setup
```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
API docs are available at `http://127.0.0.1:8000/docs`.

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser. Vite proxies `/api/*` and `/health` requests to `http://127.0.0.1:8000`.

---

## Documentation

- [Architecture Overview](docs/ARCHITECTURE.md)
- [REST API Reference](docs/API_DOCUMENTATION.md)
- [Testing Guide](docs/TESTING.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Project Progress](PROJECT_PROGRESS.md)

---

## Application Views

1. **Landing Page (`/`)**: Feature highlights, privacy guarantees, and quick navigation.
2. **Dashboard (`/dashboard`)**: Live detector health, aggregate counts, and recent runs.
3. **Image Upload (`/upload`)**: Drag-and-drop JPG/PNG/WEBP uploader with preview and quick sensitivity controls.
4. **Detection Studio (`/studio`)**: Side-by-side Original vs. Annotated viewport, YuNet/Haar/Compare parameter tuning, box coordinates table, and PNG export.
5. **Live Webcam (`/webcam`)**: Browser-local real-time detection with FPS & latency readouts.
6. **Batch Detection (`/batch`)**: Multi-image upload (up to 15 files) with per-file success/error cards.
7. **Detection Results (`/results/:id`)**: Detailed metadata, EXIF/resize flags, and download/delete actions.
8. **Detection History (`/history`)**: Searchable table of processed runs.
9. **Analytics (`/analytics`)**: Real Recharts visualizations of method distribution and processing times.
10. **Settings (`/settings`)**: Persisted default detector thresholds and backend health inspection.

---

## Limitations

- **Frontal / Near-Frontal Bias in Haar Cascade**: OpenCV's frontal Haar Cascade misses sharply angled profile faces or heavy occlusions compared to YuNet.
- **CPU Inference Latency**: On Render Free CPU instances, very large batches or rapid consecutive large images are bounded by `MAX_IMAGE_DIMENSION=2048` resizing.
- **Browser Webcam Hardware**: Real-time FPS depends on the user's local CPU/WebAssembly speed.

## Future Improvements

- Optional profile-face Haar cascade augmentation for multi-angle classical detection.
- WebGPU execution provider support in `onnxruntime-web` for higher webcam FPS on compatible browsers.
- Configurable automated export summaries (JSON/CSV bounding box reports) for batch jobs.
