import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Download, Eye, Search, Trash2 } from 'lucide-react';
import { deleteDetectionById, fetchHistory, getDownloadUrl } from '../lib/api';

export default function HistoryPage() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const data = await fetchHistory(100, 0);
      setItems(data.items);
      setTotal(data.total);
      setError(null);
    } catch (err) {
      setError(err.message || 'Failed to load detection history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleDelete = async (detectionId) => {
    try {
      await deleteDetectionById(detectionId);
      setItems((prev) => prev.filter((item) => item.detection_id !== detectionId));
      setTotal((prev) => Math.max(0, prev - 1));
    } catch (err) {
      setError(err.message || 'Failed to delete detection record.');
    }
  };

  const filtered = items.filter(
    (item) =>
      item.filename.toLowerCase().includes(query.toLowerCase()) ||
      item.method.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Detection History</h1>
          <p className="text-sm text-slate-600 mt-1">
            {total} recorded detection run{total === 1 ? '' : 's'} stored with non-biometric metadata.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by filename or method..."
            className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-center gap-3 text-sm text-rose-700"
        >
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="glass-card overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading detection history...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No detection records match your filter.{' '}
            <Link to="/upload" className="text-indigo-600 font-semibold underline">
              Upload an image
            </Link>{' '}
            to get started.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-3 px-4">Filename</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4">Faces</th>
                  <th className="py-3 px-4">Confidence</th>
                  <th className="py-3 px-4">Latency</th>
                  <th className="py-3 px-4">Resolution</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => (
                  <tr key={item.detection_id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-medium text-slate-900">{item.filename}</td>
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 uppercase">
                        {item.method}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{item.face_count}</td>
                    <td className="py-3 px-4 text-cyan-700 font-medium">
                      {item.average_confidence !== null
                        ? `${Math.round(item.average_confidence * 100)}%`
                        : 'N/A'}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{item.processing_time_ms} ms</td>
                    <td className="py-3 px-4 text-slate-600">
                      {item.processed_width}×{item.processed_height}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/results/${item.detection_id}`}
                          title="Inspect details"
                          className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        {item.has_download && (
                          <a
                            href={getDownloadUrl(item.detection_id)}
                            download={`faceguard_${item.filename}.png`}
                            title="Download PNG"
                            className="p-1.5 rounded-lg text-cyan-700 hover:bg-cyan-50"
                          >
                            <Download className="w-4 h-4" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDelete(item.detection_id)}
                          title="Delete record"
                          aria-label={`Delete ${item.filename}`}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
