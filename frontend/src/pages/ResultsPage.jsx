import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Download, Loader2, Trash2 } from 'lucide-react';
import {
  deleteDetectionById,
  fetchDetectionById,
  fetchHistory,
  getDownloadUrl,
} from '../lib/api';

export default function ResultsPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [detection, setDetection] = useState(location.state?.detection || null);
  const [loading, setLoading] = useState(!location.state?.detection);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (location.state?.detection && (!id || location.state.detection.detection_id === id)) {
        setDetection(location.state.detection);
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        let targetId = id;
        if (!targetId) {
          const hist = await fetchHistory(1, 0);
          if (hist.items.length === 0) {
            if (active) {
              setDetection(null);
              setLoading(false);
            }
            return;
          }
          targetId = hist.items[0].detection_id;
        }
        const data = await fetchDetectionById(targetId);
        if (active) setDetection(data);
      } catch (err) {
        if (active) setError(err.message || 'Could not load detection result.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id, location.state]);

  const handleDelete = async () => {
    if (!detection) return;
    try {
      await deleteDetectionById(detection.detection_id);
      navigate('/history');
    } catch (err) {
      setError(err.message || 'Failed to delete detection.');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-600 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
        <span>Loading detection results...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl bg-rose-50 border border-rose-200 p-5 text-sm text-rose-700 flex items-center gap-3">
        <AlertCircle className="w-5 h-5 shrink-0" />
        <span>{error}</span>
      </div>
    );
  }

  if (!detection) {
    return (
      <div className="glass-card p-10 text-center space-y-3">
        <h1 className="text-xl font-bold text-slate-900">No Detection Selected</h1>
        <p className="text-sm text-slate-600">
          Upload an image or open an entry from History to inspect bounding boxes and metadata.
        </p>
        <div className="pt-2">
          <Link
            to="/upload"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white gradient-accent"
          >
            Upload an Image
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link
            to="/history"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700 mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to History
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Detection Results</h1>
          <p className="text-sm text-slate-600 mt-0.5">{detection.filename}</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <a
            href={getDownloadUrl(detection.detection_id)}
            download={`faceguard_${detection.filename}.png`}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white gradient-accent shadow-sm"
          >
            <Download className="w-4 h-4" />
            Download Image
          </a>
          <button
            type="button"
            onClick={handleDelete}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100"
          >
            <Trash2 className="w-4 h-4" />
            Delete
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card p-4">
          <p className="text-xs font-semibold uppercase text-slate-500">Faces Detected</p>
          <p className="text-3xl font-bold text-slate-900 mt-1" data-testid="results-face-count">
            {detection.face_count}
          </p>
        </div>
        <div className="glass-card p-4">
          <p className="text-xs font-semibold uppercase text-slate-500">Avg Confidence</p>
          <p className="text-3xl font-bold text-cyan-700 mt-1">
            {detection.average_confidence !== null
              ? `${Math.round(detection.average_confidence * 100)}%`
              : 'N/A'}
          </p>
        </div>
        <div className="glass-card p-4">
          <p className="text-xs font-semibold uppercase text-slate-500">Method</p>
          <p className="text-2xl font-bold uppercase text-indigo-700 mt-1">{detection.method}</p>
        </div>
        <div className="glass-card p-4">
          <p className="text-xs font-semibold uppercase text-slate-500">Latency</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{detection.processing_time_ms} ms</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 glass-card p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Annotated Output</h2>
          {detection.annotated_image_base64 ? (
            <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
              <img
                src={detection.annotated_image_base64}
                alt={`Annotated ${detection.filename}`}
                className="w-full max-h-[460px] object-contain"
              />
            </div>
          ) : (
            <div className="h-64 rounded-xl bg-slate-50 flex items-center justify-center text-sm text-slate-500">
              Annotated image preview is unavailable (expired from cache).
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-5">
          <div className="glass-card p-5 space-y-2.5 text-sm">
            <h2 className="font-semibold text-slate-900">Preprocessing Metadata</h2>
            <div className="flex justify-between">
              <span className="text-slate-500">Format</span>
              <span className="font-medium text-slate-800">{detection.image_metadata.format}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Original Dimensions</span>
              <span className="font-medium text-slate-800">
                {detection.image_metadata.original_width} × {detection.image_metadata.original_height}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Processed Dimensions</span>
              <span className="font-medium text-slate-800">
                {detection.image_metadata.processed_width} × {detection.image_metadata.processed_height}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">EXIF Corrected</span>
              <span className="font-medium text-slate-800">
                {detection.image_metadata.exif_transposed ? 'Yes' : 'No'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Safe Resize Applied</span>
              <span className="font-medium text-slate-800">
                {detection.image_metadata.was_resized ? 'Yes' : 'No'}
              </span>
            </div>
          </div>

          <div className="glass-card p-5">
            <h2 className="text-sm font-semibold text-slate-900 mb-3">
              Bounding Boxes ({detection.boxes.length})
            </h2>
            {detection.boxes.length === 0 ? (
              <p className="text-xs text-slate-500">No faces detected at current threshold.</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {detection.boxes.map((box, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-semibold uppercase text-indigo-700">
                        {box.detector} #{idx + 1}
                      </span>
                      <span className="ml-2 font-mono text-slate-600">
                        ({box.x}, {box.y}) • {box.width}×{box.height}
                      </span>
                    </div>
                    <span className="font-semibold text-cyan-700">
                      {box.confidence !== null ? `${(box.confidence * 100).toFixed(1)}%` : 'N/A'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
