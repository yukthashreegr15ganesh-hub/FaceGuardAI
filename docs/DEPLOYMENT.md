# FaceGuard AI – Deployment Guide (Free Tier)

FaceGuard AI is architected for zero-cost deployment using **Render Free** (FastAPI backend) and **Firebase Hosting Spark** (React + Vite static frontend).

## 1. Backend Deployment on Render Free

1. Push the repository to GitHub (`https://github.com/yukthashreegr15ganesh-hub/FaceGuardAI`).
2. In Render, choose **New + -> Blueprint** (uses `render.yaml`) or create a **Web Service** manually:
   - **Root Directory**: `backend`
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - **Plan**: Free
   - **Health Check Path**: `/health`
3. Set environment variables:
   - `APP_ENV=production`
   - `CORS_ORIGINS=https://<your-firebase-project>.web.app,https://<your-firebase-project>.firebaseapp.com`
   - `MAX_UPLOAD_SIZE_MB=10`
   - `MAX_IMAGE_DIMENSION=2048`

> [!NOTE]
> Render Free spins down idle instances after 15 minutes of inactivity and uses an ephemeral filesystem. SQLite history and cached annotated PNGs reset on container restart, which aligns with FaceGuard AI's privacy-first ephemeral retention design.

## 2. Frontend Deployment on Firebase Hosting Spark

1. Install Firebase CLI locally (`npm install -g firebase-tools`) and sign in (`firebase login`).
2. In `frontend/.env.production`, configure your Render backend URL:
   ```env
   VITE_API_BASE_URL=https://faceguard-ai-backend.onrender.com
   ```
3. Build the production bundle:
   ```bash
   cd frontend
   npm ci
   npm run build
   ```
4. Initialize or select your Firebase Hosting project inside `frontend/` (config is already defined in `frontend/firebase.json`, including `Cache-Control` and `application/wasm` headers for local YuNet ONNX + WASM webcam inference):
   ```bash
   firebase deploy --only hosting
   ```

## 3. Production Readiness Checklist
- `opencv-python-headless` avoids GUI/X11 shared-library failures on Linux containers.
- `CORS_ORIGINS` is configurable via environment variable without code edits.
- Real-time webcam detection runs 100% locally in the user's browser via `onnxruntime-web` and OpenCV's Haar XML, requiring zero backend bandwidth or GPU allocation.
