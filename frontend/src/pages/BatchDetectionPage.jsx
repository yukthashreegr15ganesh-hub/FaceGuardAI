import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Download, FolderKanban, Loader2, XCircle } from 'lucide-react';
import UploadDropzone from '../components/UploadDropzone';
import { detectBatchImages, getDownloadUrl } from '../lib/api';
import { useSettings } from '../lib/settingsContext';

export default function BatchDetectionPage() {
  const { settings } = useSettings();
  const [files, setFiles] = useState([]);
  const [method, setMethod] = useState(settings.defaultMethod);
  const [scoreThreshold, setScoreThreshold] = useState(settings.scoreThreshold);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [batchResult, setBatchResult] = useState(null);

  const handleRunBatch = async () => {
    if (files.length === 0) {
      setError('Select at least one image to run batch detection.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await detectBatchImages({
        files,
        method,
        scoreThreshold,
        scaleFactor: settings.scaleFactor,
        minNeighbors: settings.minNeighbors,
      });
      setBatchResult(res);
    } catch (err) {
      setError(err.message || 'Batch detection failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Batch Detection</h1>
        <p className="text-sm text-slate-600 mt-1">
          Upload up to 15 images simultaneously to detect faces and export individual results.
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

      <div className="glass-card p-6 space-y-5">
        <UploadDropzone
          multiple
          label="Drop multiple images here or click to select"
          helper="Up to 15 JPG, JPEG, PNG, or WEBP files (10 MB each)"
          onFilesSelected={(selected) => {
            setError(null);
            setBatchResult(null);
            setFiles(selected.slice(0, 15));
          }}
          onError={(msg) => setError(msg)}
        />

        {files.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100">
            <div className="text-sm text-slate-700">
              <span className="font-semibold text-slate-900">{files.length}</span> file(s) queued
              for detection
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <select
                aria-label="Batch Detection Method"
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="yunet">YuNet (ONNX)</option>
                <option value="haar">Haar Cascade</option>
                <option value="compare">Compare Both</option>
              </select>
              <input
                type="number"
                aria-label="Batch Confidence Threshold"
                min="0.1"
                max="0.95"
                step="0.05"
                value={scoreThreshold}
                onChange={(e) => setScoreThreshold(parseFloat(e.target.value) || 0.6)}
                className="w-24 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={handleRunBatch}
                disabled={loading}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white gradient-accent shadow-sm disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Processing Batch...
                  </>
                ) : (
                  <>
                    <FolderKanban className="w-4 h-4" />
                    Process {files.length} Image{files.length > 1 ? 's' : ''}
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {batchResult && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="glass-card p-4">
              <p className="text-xs font-semibold uppercase text-slate-500">Total Files</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{batchResult.total_files}</p>
            </div>
            <div className="glass-card p-4">
              <p className="text-xs font-semibold uppercase text-slate-500">Succeeded</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">{batchResult.succeeded}</p>
            </div>
            <div className="glass-card p-4">
              <p className="text-xs font-semibold uppercase text-slate-500">Total Faces</p>
              <p className="text-2xl font-bold text-cyan-700 mt-1">{batchResult.total_faces}</p>
            </div>
            <div className="glass-card p-4">
              <p className="text-xs font-semibold uppercase text-slate-500">Total Latency</p>
              <p className="text-2xl font-bold text-indigo-700 mt-1">
                {batchResult.total_processing_time_ms} ms
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {batchResult.results.map((item, idx) => (
              <div key={`${item.filename}-${idx}`} className="glass-card p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-slate-900 truncate">
                    {item.filename}
                  </span>
                  {item.status === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                </div>

                {item.status === 'success' && item.detection ? (
                  <>
                    <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100 h-48">
                      <img
                        src={item.detection.annotated_image_base64}
                        alt={item.filename}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <span className="font-semibold text-slate-900">
                        {item.detection.face_count} face(s)
                      </span>
                      <span>{item.detection.processing_time_ms} ms</span>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                      <Link
                        to={`/results/${item.detection.detection_id}`}
                        className="font-semibold text-indigo-600 hover:text-indigo-700"
                      >
                        Inspect Details
                      </Link>
                      <a
                        href={getDownloadUrl(item.detection.detection_id)}
                        download={`faceguard_${item.filename}.png`}
                        className="inline-flex items-center gap-1 font-semibold text-cyan-700 hover:text-cyan-800"
                      >
                        <Download className="w-3.5 h-3.5" />
                        PNG
                      </a>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-rose-600 bg-rose-50 rounded-lg p-3">{item.error}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
