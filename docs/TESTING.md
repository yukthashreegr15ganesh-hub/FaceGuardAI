# FaceGuard AI – Testing Guide

## Backend Tests (Pytest)

Located in `backend/tests/`:
- `test_preprocessor.py`: Format validation (JPG, JPEG, PNG, WEBP), RGBA compositing, EXIF orientation transpose, safe resizing, empty/corrupted/oversized/tiny image rejection.
- `test_detectors.py`: Haar Cascade & YuNet single-face and multi-face detection, bounding box bounds, confidence score range validation, comparison mode, and graceful handling when YuNet ONNX model files are missing or empty.
- `test_api.py`: `/health`, single image detection, temporary upload cleanup verification, PNG download, history/detail/stats endpoints, delete cleanup, batch mixed valid/invalid uploads, and path traversal rejection.

Run backend tests:
```bash
cd backend
.venv\Scripts\python.exe -m pytest -v
```

## Frontend Tests (Vitest + React Testing Library)

Located in `frontend/src/test/app.test.jsx`:
- Invalid file type rejection and valid image upload/submission in Studio
- Face count, confidence score, and processed PNG download link rendering
- Backend error display
- Webcam permission denial error state
- Camera start/stop and automatic track cleanup on unmount
- Results view rendering and download link verification

Run frontend tests and production build check:
```bash
cd frontend
npm test
npm run build
```
