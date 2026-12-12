import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Columns2,
  Download,
  Loader2,
  ScanFace,
  Sliders,
} from 'lucide-react';
import UploadDropzone from '../components/UploadDropzone';
import { detectSingleImage, getDownloadUrl } from '../lib/api';
import { useSettings } from '../lib/settingsContext';

export default function StudioPage() {
  const { settings } = useSettings();
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [method, setMethod] = useState(settings.defaultMethod);
  const [scoreThreshold, setScoreThreshold] = useState(settings.scoreThreshold);
  const [scaleFactor, setScaleFactor] = useState(settings.scaleFactor);
  const [minNeighbors, setMinNeighbors] = useState(settings.minNeighbors);
  const [viewMode, setViewMode] = useState('side-by-side'); // side-by-side | annotated | original
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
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

  const runDetection = async () => {
    if (!file) {
      setError('Upload an image first to analyze in the Studio.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await detectSingleImage({
        file,
        method,
        scoreThreshold,
        scaleFactor,
        minNeighbors,
      });
      setResult(data);
    } catch (err) {
      setError(err.message || 'Face detection failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Face Detection Studio</h1>
          <p className="text-sm text-slate-600 mt-1">
            Interactive tuning, side-by-side original vs. detected comparison, and box inspection.
          </p>
        </div>
        {result && (
          <a
            href={getDownloadUrl(result.detection_id)}
            download={`faceguard_${result.filename}.png`}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white gradient-accent shadow-sm hover:opacity-95 transition"
          >
            <Download className="w-4 h-4" />
            Download Processed Image
          </a>
        )}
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

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Controls Column */}
        <div className="lg:col-span-4 space-y-5">
          <div className="glass-card p-5">
            <UploadDropzone
              label="Select Studio Image"
              helper="JPG, JPEG, PNG, WEBP (max 10 MB)"
              onFilesSelected={(f) => {
                setFile(f);
                setResult(null);
                setError(null);
              }}
              onError={(msg) => setError(msg)}
            />
          </div>

          <div className="glass-card p-5 space-y-4">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <Sliders className="w-4 h-4 text-indigo-600" />
              <span>Detector Parameters</span>
            </div>

            <div>
              <label htmlFor="studio-method" className="block text-xs font-semibold uppercase text-slate-500 mb-1.5">
                Algorithm
              </label>
              <select
                id="studio-method"
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
              >
                <option value="yunet">YuNet (ONNX)</option>
                <option value="haar">Haar Cascade</option>
                <option value="compare">Compare (YuNet + Haar)</option>
              </select>
            </div>

            {(method === 'yunet' || method === 'compare') && (
              <div>
                <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                  <span>YuNet Confidence Threshold</span>
                  <span className="font-semibold text-cyan-700">{scoreThreshold.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  aria-label="YuNet Confidence Threshold"
                  min="0.1"
                  max="0.95"
                  step="0.05"
                  value={scoreThreshold}
                  onChange={(e) => setScoreThreshold(parseFloat(e.target.value))}
                  className="w-full accent-cyan-600"
                />
              </div>
            )}

            {(method === 'haar' || method === 'compare') && (
              <>
                <div>
                  <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                    <span>Haar Scale Factor</span>
                    <span className="font-semibold text-purple-700">{scaleFactor.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Haar Scale Factor"
                    min="1.03"
                    max="1.4"
                    step="0.01"
                    value={scaleFactor}
                    onChange={(e) => setScaleFactor(parseFloat(e.target.value))}
                    className="w-full accent-purple-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                    <span>Haar Min Neighbors</span>
                    <span className="font-semibold text-purple-700">{minNeighbors}</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Haar Min Neighbors"
                    min="1"
                    max="12"
                    step="1"
                    value={minNeighbors}
                    onChange={(e) => setMinNeighbors(parseInt(e.target.value, 10))}
                    className="w-full accent-purple-600"
                  />
                </div>
              </>
            )}

            <button
              type="button"
              onClick={runDetection}
              disabled={!file || loading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold text-white gradient-accent shadow-sm disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-95 transition"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Analyzing Frame...
                </>
              ) : (
                <>
                  <ScanFace className="w-4 h-4" />
                  Detect Faces
                </>
              )}
            </button>
          </div>
        </div>

        {/* Canvas & Telemetry Column */}
        <div className="lg:col-span-8 space-y-5">
          {/* Summary Strip */}
          {result && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="glass-card p-4">
                <p className="text-xs font-semibold uppercase text-slate-500">Total Faces</p>
                <p className="text-2xl font-bold text-slate-900 mt-1" data-testid="studio-face-count">
                  {result.face_count}
                </p>
              </div>
              <div className="glass-card p-4">
                <p className="text-xs font-semibold uppercase text-slate-500">Avg Confidence</p>
                <p className="text-2xl font-bold text-cyan-700 mt-1">
                  {result.average_confidence !== null
                    ? `${Math.round(result.average_confidence * 100)}%`
                    : 'N/A'}
                </p>
              </div>
              <div className="glass-card p-4">
                <p className="text-xs font-semibold uppercase text-slate-500">Processing Time</p>
                <p className="text-2xl font-bold text-indigo-700 mt-1">
                  {result.processing_time_ms} ms
                </p>
              </div>
              <div className="glass-card p-4">
                <p className="text-xs font-semibold uppercase text-slate-500">Resolution</p>
                <p className="text-lg font-bold text-slate-800 mt-1.5">
                  {result.image_metadata.processed_width}×{result.image_metadata.processed_height}
                </p>
              </div>
            </div>
          )}

          {/* Comparison Viewer */}
          <div className="glass-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <Columns2 className="w-4 h-4 text-cyan-600" />
                <span>Image Comparison Viewport</span>
              </div>
              <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-medium">
                {['side-by-side', 'annotated', 'original'].map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setViewMode(mode)}
                    className={`px-3 py-1.5 rounded-lg capitalize transition ${
                      viewMode === mode
                        ? 'bg-white text-indigo-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode.replace('-', ' ')}
                  </button>
                ))}
              </div>
            </div>

            {!previewUrl ? (
              <div className="h-72 rounded-xl bg-slate-50 border border-dashed border-slate-200 flex items-center justify-center text-sm text-slate-400">
                Upload an image to preview original and detected bounding boxes.
              </div>
            ) : (
              <div
                className={`grid gap-4 ${
                  viewMode === 'side-by-side' && result ? 'sm:grid-cols-2' : 'grid-cols-1'
                }`}
              >
                {(viewMode === 'original' || viewMode === 'side-by-side' || !result) && (
                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold uppercase text-slate-500">Original</span>
                    <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                      <img
                        src={previewUrl}
                        alt="Original uploaded image"
                        className="w-full max-h-[420px] object-contain"
                      />
                    </div>
                  </div>
                )}

                {result && (viewMode === 'annotated' || viewMode === 'side-by-side') && (
                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold uppercase text-cyan-700">
                      Detected Output
                    </span>
                    <div className="rounded-xl overflow-hidden border border-cyan-200 bg-slate-100">
                      <img
                        src={result.annotated_image_base64}
                        alt="Detected faces annotated"
                        className="w-full max-h-[420px] object-contain"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Comparison Breakdown */}
          {result?.comparison && (
            <div className="glass-card p-5 grid sm:grid-cols-2 gap-4">
              {Object.entries(result.comparison).map(([key, item]) => (
                <div key={key} className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold uppercase text-sm text-slate-800">{key}</span>
                    <span className="text-xs font-semibold text-indigo-700">
                      {item.processing_time_ms} ms
                    </span>
                  </div>
                  <p className="text-2xl font-bold text-slate-900 mt-2">{item.face_count} faces</p>
                  <p className="text-xs text-slate-500 mt-1">
                    {item.average_confidence !== null
                      ? `Avg confidence: ${Math.round(item.average_confidence * 100)}%`
                      : 'Classical cascade (no probability score)'}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Bounding Boxes Table */}
          {result && result.boxes.length > 0 && (
            <div className="glass-card p-5">
              <h2 className="text-sm font-semibold text-slate-900 mb-3">
                Detected Bounding Boxes ({result.boxes.length})
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <th className="py-2 pr-3">#</th>
                      <th className="py-2 pr-3">Detector</th>
                      <th className="py-2 pr-3">Coordinates (x, y)</th>
                      <th className="py-2 pr-3">Dimensions (w × h)</th>
                      <th className="py-2">Confidence</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.boxes.map((box, idx) => (
                      <tr key={`${box.detector}-${idx}`}>
                        <td className="py-2 pr-3 font-medium text-slate-700">{idx + 1}</td>
                        <td className="py-2 pr-3 uppercase text-xs font-semibold text-indigo-700">
                          {box.detector}
                        </td>
                        <td className="py-2 pr-3 font-mono text-xs text-slate-700">
                          ({box.x}, {box.y})
                        </td>
                        <td className="py-2 pr-3 font-mono text-xs text-slate-700">
                          {box.width} × {box.height} px
                        </td>
                        <td className="py-2">
                          {box.confidence !== null ? (
                            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-cyan-50 text-cyan-700">
                              {(box.confidence * 100).toFixed(1)}%
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">N/A</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
