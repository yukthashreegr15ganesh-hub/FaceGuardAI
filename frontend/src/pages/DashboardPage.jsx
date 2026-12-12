import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  Camera,
  Clock,
  Cpu,
  FolderKanban,
  ScanFace,
  Sparkles,
  Upload,
  Users,
} from 'lucide-react';
import { fetchHealth, fetchStats } from '../lib/api';

export default function DashboardPage() {
  const [health, setHealth] = useState(null);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [h, s] = await Promise.all([fetchHealth(), fetchStats()]);
        if (active) {
          setHealth(h);
          setStats(s);
          setError(null);
        }
      } catch (err) {
        if (active) setError(err.message || 'Unable to connect to FaceGuard backend.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-600 mt-1">
            Real-time system health, detection telemetry, and quick-launch workflows.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/studio"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white gradient-accent shadow-sm hover:opacity-95 transition"
          >
            <Sparkles className="w-4 h-4" />
            Detection Studio
          </Link>
          <Link
            to="/webcam"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-800 bg-white border border-slate-200 hover:border-cyan-300 transition"
          >
            <Camera className="w-4 h-4 text-cyan-600" />
            Live Webcam
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-700">
          Backend connection notice: {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="glass-card p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Images Processed</span>
            <ScanFace className="w-4 h-4 text-cyan-600" />
          </div>
          <p className="text-3xl font-bold text-slate-900 mt-3">
            {loading ? '—' : stats?.total_images_processed ?? 0}
          </p>
          <p className="text-xs text-slate-500 mt-1">Persisted detection runs</p>
        </div>

        <div className="glass-card p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Faces Detected</span>
            <Users className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-3xl font-bold text-slate-900 mt-3">
            {loading ? '—' : stats?.total_faces_detected ?? 0}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Avg {stats?.average_faces_per_image ?? 0} faces / image
          </p>
        </div>

        <div className="glass-card p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Avg Latency</span>
            <Clock className="w-4 h-4 text-purple-600" />
          </div>
          <p className="text-3xl font-bold text-slate-900 mt-3">
            {loading ? '—' : `${stats?.average_processing_time_ms ?? 0} ms`}
          </p>
          <p className="text-xs text-slate-500 mt-1">End-to-end model inference</p>
        </div>

        <div className="glass-card p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>CV Engines</span>
            <Cpu className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-3 space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-slate-700">YuNet ONNX</span>
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                  health?.detectors?.yunet?.available
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-amber-50 text-amber-700'
                }`}
              >
                {health?.detectors?.yunet?.available ? 'Ready' : 'Offline'}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-slate-700">Haar Cascade</span>
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                  health?.detectors?.haar?.available
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-amber-50 text-amber-700'
                }`}
              >
                {health?.detectors?.haar?.available ? 'Ready' : 'Offline'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid md:grid-cols-3 gap-5">
        <Link
          to="/upload"
          className="glass-card p-6 hover:border-cyan-300 hover:shadow-glow transition-all group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center">
              <Upload className="w-5 h-5" />
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-cyan-600 transition" />
          </div>
          <h2 className="font-semibold text-slate-900 mt-4">Single Image Upload</h2>
          <p className="text-sm text-slate-600 mt-1">
            Upload JPG, PNG, or WEBP photos for fast bounding-box detection.
          </p>
        </Link>

        <Link
          to="/batch"
          className="glass-card p-6 hover:border-indigo-300 hover:shadow-glow transition-all group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <FolderKanban className="w-5 h-5" />
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 transition" />
          </div>
          <h2 className="font-semibold text-slate-900 mt-4">Batch Processing</h2>
          <p className="text-sm text-slate-600 mt-1">
            Process up to 15 images at once with aggregated counts and downloads.
          </p>
        </Link>

        <Link
          to="/webcam"
          className="glass-card p-6 hover:border-purple-300 hover:shadow-glow transition-all group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <Camera className="w-5 h-5" />
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-purple-600 transition" />
          </div>
          <h2 className="font-semibold text-slate-900 mt-4">Browser Webcam Stream</h2>
          <p className="text-sm text-slate-600 mt-1">
            Local live detection with FPS monitor—zero frames leave your device.
          </p>
        </Link>
      </div>

      {/* Recent Activity */}
      <div className="glass-card p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-indigo-600" />
            <h2 className="text-lg font-semibold text-slate-900">Recent Detection Activity</h2>
          </div>
          <Link to="/history" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
            View all →
          </Link>
        </div>

        {!stats || stats.recent_activity.length === 0 ? (
          <div className="text-center py-8 text-sm text-slate-500">
            No detections recorded yet. Upload an image in{' '}
            <Link to="/studio" className="text-indigo-600 font-medium underline">
              Detection Studio
            </Link>{' '}
            to begin.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2.5 pr-4">File</th>
                  <th className="py-2.5 pr-4">Method</th>
                  <th className="py-2.5 pr-4">Faces</th>
                  <th className="py-2.5 pr-4">Latency</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.recent_activity.map((item) => (
                  <tr key={item.detection_id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4 font-medium text-slate-800">{item.filename}</td>
                    <td className="py-3 pr-4">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 uppercase">
                        {item.method}
                      </span>
                    </td>
                    <td className="py-3 pr-4 font-semibold text-slate-900">{item.face_count}</td>
                    <td className="py-3 pr-4 text-slate-600">{item.processing_time_ms} ms</td>
                    <td className="py-3 text-right">
                      <Link
                        to={`/results/${item.detection_id}`}
                        className="text-cyan-700 hover:text-cyan-800 font-medium"
                      >
                        Inspect
                      </Link>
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
