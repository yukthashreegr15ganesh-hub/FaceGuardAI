import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Loader2, ScanFace, Sliders } from 'lucide-react';
import UploadDropzone from '../components/UploadDropzone';
import { detectSingleImage } from '../lib/api';
import { useSettings } from '../lib/settingsContext';

export default function ImageUploadPage() {
  const navigate = useNavigate();
  const { settings } = useSettings();
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [method, setMethod] = useState(settings.defaultMethod);
  const [scoreThreshold, setScoreThreshold] = useState(settings.scoreThreshold);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      setError('Please select a JPG, PNG, or WEBP image first.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const result = await detectSingleImage({
        file,
        method,
        scoreThreshold,
        scaleFactor: settings.scaleFactor,
        minNeighbors: settings.minNeighbors,
      });
      navigate(`/results/${result.detection_id}`, {
        state: { detection: result, originalPreviewUrl: null },
      });
    } catch (err) {
      setError(err.message || 'Detection failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Image Upload</h1>
        <p className="text-sm text-slate-600 mt-1">
          Upload an image, preview it, choose a face detection model, and view annotated results.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3 text-sm text-rose-700"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="glass-card p-6">
          <UploadDropzone
            onFilesSelected={(selected) => {
              setError(null);
              setFile(selected);
            }}
            onError={(msg) => setError(msg)}
          />

          {file && previewUrl && (
            <div className="mt-6 grid sm:grid-cols-2 gap-6 items-center">
              <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src={previewUrl}
                  alt={`Preview of ${file.name}`}
                  className="w-full max-h-72 object-contain"
                />
              </div>
              <div className="space-y-3 text-sm">
                <div>
                  <span className="text-xs uppercase font-semibold text-slate-500">Filename</span>
                  <p className="font-semibold text-slate-900 break-all">{file.name}</p>
                </div>
                <div>
                  <span className="text-xs uppercase font-semibold text-slate-500">File Size</span>
                  <p className="text-slate-700">{(file.size / 1024).toFixed(1)} KB</p>
                </div>
                <div>
                  <span className="text-xs uppercase font-semibold text-slate-500">MIME Type</span>
                  <p className="text-slate-700">{file.type || 'image/*'}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="glass-card p-6 space-y-4">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <Sliders className="w-4 h-4 text-indigo-600" />
            <span>Detection Configuration</span>
          </div>

          <div className="grid sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="upload-method" className="block text-sm font-medium text-slate-700 mb-1.5">
                Detection Algorithm
              </label>
              <select
                id="upload-method"
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
              >
                <option value="yunet">YuNet (ONNX • Confidence Scores)</option>
                <option value="haar">Haar Cascade (Frontal Baseline)</option>
                <option value="compare">Compare Both (YuNet vs. Haar)</option>
              </select>
            </div>

            <div>
              <label htmlFor="upload-threshold" className="block text-sm font-medium text-slate-700 mb-1.5">
                YuNet Confidence Sensitivity: {Math.round(scoreThreshold * 100)}%
              </label>
              <input
                id="upload-threshold"
                type="range"
                min="0.2"
                max="0.95"
                step="0.05"
                value={scoreThreshold}
                onChange={(e) => setScoreThreshold(parseFloat(e.target.value))}
                className="w-full accent-cyan-600 mt-2"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={!file || submitting}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white gradient-accent shadow-sm disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-95 transition"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Running Detection...
                </>
              ) : (
                <>
                  <ScanFace className="w-4 h-4" />
                  Run Face Detection
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
