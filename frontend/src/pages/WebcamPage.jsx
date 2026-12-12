import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Cpu,
  Gauge,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useSettings } from '../lib/settingsContext';
import { detectWithHaarLocal, detectWithYuNetLocal } from '../lib/webcamDetectors';

export default function WebcamPage() {
  const { settings } = useSettings();
  const videoRef = useRef(null);
  const overlayCanvasRef = useRef(null);
  const workCanvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const runningRef = useRef(false);
  const busyRef = useRef(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [algorithm, setAlgorithm] = useState(settings.webcamMethod || 'yunet');
  const [scoreThreshold, setScoreThreshold] = useState(settings.scoreThreshold || 0.6);
  const [faceCount, setFaceCount] = useState(0);
  const [fps, setFps] = useState(0);
  const [latencyMs, setLatencyMs] = useState(0);
  const [permissionError, setPermissionError] = useState(null);
  const [modelStatus, setModelStatus] = useState('Idle');

  const algorithmRef = useRef(algorithm);
  const thresholdRef = useRef(scoreThreshold);
  useEffect(() => {
    algorithmRef.current = algorithm;
  }, [algorithm]);
  useEffect(() => {
    thresholdRef.current = scoreThreshold;
  }, [scoreThreshold]);

  const stopCamera = useCallback(() => {
    runningRef.current = false;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (overlayCanvasRef.current) {
      const ctx = overlayCanvasRef.current.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, overlayCanvasRef.current.width, overlayCanvasRef.current.height);
      }
    }
    setCameraActive(false);
    setFaceCount(0);
    setFps(0);
    setLatencyMs(0);
    setModelStatus('Stopped');
  }, []);

  // Ensure camera streams are always stopped when leaving the page
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const drawBoxes = (boxes, srcW, srcH) => {
    const canvas = overlayCanvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const dispW = video.videoWidth || 640;
    const dispH = video.videoHeight || 480;
    if (canvas.width !== dispW || canvas.height !== dispH) {
      canvas.width = dispW;
      canvas.height = dispH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, dispW, dispH);

    const scaleX = dispW / srcW;
    const scaleY = dispH / srcH;

    boxes.forEach((box, idx) => {
      const x = box.x * scaleX;
      const y = box.y * scaleY;
      const w = box.width * scaleX;
      const h = box.height * scaleY;
      const color = box.detector === 'haar' ? '#7C3AED' : '#06B6D4';

      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, w, h);

      const label =
        box.confidence !== null && box.confidence !== undefined
          ? `YUNET #${idx + 1} ${Math.round(box.confidence * 100)}%`
          : `HAAR #${idx + 1}`;
      ctx.font = '600 13px Inter, sans-serif';
      const textWidth = ctx.measureText(label).width;
      const labelY = Math.max(0, y - 24);
      ctx.fillStyle = color;
      ctx.fillRect(x, labelY, textWidth + 12, 22);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(label, x + 6, labelY + 15);
    });
  };

  const runLoop = useCallback(() => {
    let frameCounter = 0;
    let fpsWindowStart = performance.now();

    const step = async () => {
      if (!runningRef.current) return;
      const video = videoRef.current;
      if (video && video.readyState >= 2 && !busyRef.current) {
        busyRef.current = true;
        try {
          if (!workCanvasRef.current) {
            workCanvasRef.current = document.createElement('canvas');
          }
          const workCanvas = workCanvasRef.current;
          const targetW = settings.webcamTargetWidth || 320;
          const aspect = video.videoHeight && video.videoWidth ? video.videoHeight / video.videoWidth : 0.75;
          const targetH = Math.max(120, Math.round(targetW * aspect));
          if (workCanvas.width !== targetW || workCanvas.height !== targetH) {
            workCanvas.width = targetW;
            workCanvas.height = targetH;
          }
          const wCtx = workCanvas.getContext('2d', { willReadFrequently: true });
          wCtx.drawImage(video, 0, 0, targetW, targetH);
          const imageData = wCtx.getImageData(0, 0, targetW, targetH);

          const t0 = performance.now();
          let boxes = [];
          if (algorithmRef.current === 'haar') {
            setModelStatus('Haar Cascade (Local XML)');
            boxes = await detectWithHaarLocal(imageData, 1.18, 3);
          } else {
            setModelStatus('YuNet ONNX (Local WASM)');
            boxes = await detectWithYuNetLocal(imageData, thresholdRef.current, 0.35);
          }
          const elapsed = Math.round(performance.now() - t0);

          if (runningRef.current) {
            setLatencyMs(elapsed);
            setFaceCount(boxes.length);
            drawBoxes(boxes, targetW, targetH);
            frameCounter += 1;
            const now = performance.now();
            if (now - fpsWindowStart >= 1000) {
              setFps(Math.round((frameCounter * 1000) / (now - fpsWindowStart)));
              frameCounter = 0;
              fpsWindowStart = now;
            }
          }
        } catch (err) {
          setModelStatus(`Detector error: ${err.message}`);
        } finally {
          busyRef.current = false;
        }
      }
      if (runningRef.current) {
        rafRef.current = requestAnimationFrame(step);
      }
    };

    rafRef.current = requestAnimationFrame(step);
  }, [settings.webcamTargetWidth]);

  const startCamera = async () => {
    setPermissionError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setPermissionError(
        'Camera API is not supported in this browser or context. Use HTTPS or localhost.'
      );
      return;
    }

    setStarting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      runningRef.current = true;
      setCameraActive(true);
      setModelStatus('Initializing local detector...');
      runLoop();
    } catch (err) {
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setPermissionError(
          'Camera permission was denied. Please grant camera access in your browser settings and try again.'
        );
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setPermissionError('No webcam device was found on this system.');
      } else {
        setPermissionError(err.message || 'Unable to access webcam.');
      }
      stopCamera();
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Live Webcam Detection</h1>
          <p className="text-sm text-slate-600 mt-1">
            Continuous local face detection directly in your browser. No frames leave your device.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {!cameraActive ? (
            <button
              type="button"
              onClick={startCamera}
              disabled={starting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white gradient-accent shadow-sm hover:opacity-95 disabled:opacity-50 transition"
            >
              <Camera className="w-4 h-4" />
              {starting ? 'Requesting Permission...' : 'Start Camera'}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 shadow-sm transition"
            >
              <CameraOff className="w-4 h-4" />
              Stop Camera
            </button>
          )}
        </div>
      </div>

      {/* Privacy Banner */}
      <div className="rounded-xl bg-gradient-to-r from-cyan-50 via-sky-50 to-purple-50 border border-cyan-200/80 p-4 flex items-center gap-3 text-sm text-slate-700">
        <ShieldCheck className="w-5 h-5 text-cyan-600 shrink-0" />
        <span>
          <strong>100% Local Processing:</strong> Frames are analyzed in-memory via WebAssembly/Canvas
          and never uploaded or recorded. Camera tracks stop automatically when you leave this page.
        </span>
      </div>

      {permissionError && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3 text-sm text-rose-700"
        >
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Camera Permission / Device Error</p>
            <p className="mt-0.5">{permissionError}</p>
          </div>
        </div>
      )}

      {/* Live Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Live Faces</span>
            <Users className="w-4 h-4 text-cyan-600" />
          </div>
          <p className="text-3xl font-bold text-slate-900 mt-2" data-testid="webcam-face-count">
            {faceCount}
          </p>
        </div>

        <div className="glass-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Throughput</span>
            <Gauge className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-3xl font-bold text-indigo-700 mt-2">{fps} FPS</p>
        </div>

        <div className="glass-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Frame Latency</span>
            <Cpu className="w-4 h-4 text-purple-600" />
          </div>
          <p className="text-3xl font-bold text-slate-900 mt-2">{latencyMs} ms</p>
        </div>

        <div className="glass-card p-4">
          <p className="text-xs font-semibold uppercase text-slate-500">Engine Status</p>
          <p className="text-sm font-semibold text-slate-800 mt-2 truncate">{modelStatus}</p>
        </div>
      </div>

      {/* Controls & Video Feed */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 glass-card p-5 space-y-5">
          <div>
            <label htmlFor="webcam-algo" className="block text-sm font-semibold text-slate-800 mb-2">
              Detection Algorithm
            </label>
            <select
              id="webcam-algo"
              value={algorithm}
              onChange={(e) => setAlgorithm(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
            >
              <option value="yunet">YuNet ONNX (High Accuracy • Local WASM)</option>
              <option value="haar">Haar Cascade (Classical XML • Local)</option>
            </select>
          </div>

          {algorithm === 'yunet' && (
            <div>
              <div className="flex justify-between text-xs font-medium text-slate-700 mb-1.5">
                <span>Confidence Threshold</span>
                <span className="font-semibold text-cyan-700">{scoreThreshold.toFixed(2)}</span>
              </div>
              <input
                type="range"
                aria-label="Webcam Confidence Threshold"
                min="0.2"
                max="0.95"
                step="0.05"
                value={scoreThreshold}
                onChange={(e) => setScoreThreshold(parseFloat(e.target.value))}
                className="w-full accent-cyan-600"
              />
            </div>
          )}

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1.5">
            <p className="font-semibold text-slate-800">Algorithm Notes</p>
            <p>
              <strong>YuNet:</strong> Anchor-free CNN running via ONNX Runtime Web with per-face
              confidence scores.
            </p>
            <p>
              <strong>Haar Cascade:</strong> Integral-image AdaBoost frontal classifier parsed from
              OpenCV&apos;s XML cascade.
            </p>
          </div>
        </div>

        <div className="lg:col-span-8 glass-card p-4">
          <div className="relative rounded-xl overflow-hidden bg-slate-900 aspect-video flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`w-full h-full object-contain ${cameraActive ? 'block' : 'hidden'}`}
            />
            <canvas
              ref={overlayCanvasRef}
              className="absolute inset-0 w-full h-full object-contain pointer-events-none"
            />
            {!cameraActive && (
              <div className="text-center text-slate-300 px-6">
                <Camera className="w-12 h-12 mx-auto text-cyan-400 mb-3 opacity-80" />
                <p className="font-semibold text-white">Camera Stream Inactive</p>
                <p className="text-sm text-slate-400 mt-1">
                  Click &ldquo;Start Camera&rdquo; to request permission and begin local face detection.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
