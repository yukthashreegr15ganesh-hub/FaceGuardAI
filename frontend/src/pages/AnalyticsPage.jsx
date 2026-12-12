import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, BarChart3, Clock, ScanFace, Users } from 'lucide-react';
import { fetchStats } from '../lib/api';

const PIE_COLORS = ['#06B6D4', '#4F46E5', '#7C3AED'];

export default function AnalyticsPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    fetchStats()
      .then((data) => {
        if (active) {
          setStats(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load analytics.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading real analytics...</div>;
  }

  if (error) {
    return (
      <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-700 flex items-center gap-2">
        <AlertCircle className="w-5 h-5" />
        <span>{error}</span>
      </div>
    );
  }

  const recentChartData = [...(stats?.recent_activity || [])]
    .reverse()
    .map((item, idx) => ({
      label: `#${idx + 1} ${item.filename.slice(0, 12)}`,
      faces: item.face_count,
      latency: item.processing_time_ms,
    }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Detection Analytics</h1>
        <p className="text-sm text-slate-600 mt-1">
          Live aggregate metrics computed strictly from actual processed images in SQLite.
        </p>
      </div>

      {/* Real KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Total Images</span>
            <ScanFace className="w-4 h-4 text-cyan-600" />
          </div>
          <p className="text-3xl font-bold text-slate-900 mt-2">
            {stats.total_images_processed}
          </p>
        </div>

        <div className="glass-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Total Faces</span>
            <Users className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-3xl font-bold text-slate-900 mt-2">{stats.total_faces_detected}</p>
        </div>

        <div className="glass-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Avg Faces / Image</span>
            <BarChart3 className="w-4 h-4 text-purple-600" />
          </div>
          <p className="text-3xl font-bold text-slate-900 mt-2">
            {stats.average_faces_per_image}
          </p>
        </div>

        <div className="glass-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Avg Processing</span>
            <Clock className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-3xl font-bold text-slate-900 mt-2">
            {stats.average_processing_time_ms} ms
          </p>
        </div>
      </div>

      {stats.total_images_processed === 0 ? (
        <div className="glass-card p-10 text-center text-sm text-slate-500">
          No detection metrics recorded yet. Run detections in{' '}
          <Link to="/studio" className="text-indigo-600 font-semibold underline">
            Detection Studio
          </Link>{' '}
          to populate real charts.
        </div>
      ) : (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="glass-card p-5">
            <h2 className="text-sm font-semibold text-slate-900 mb-4">
              Detection Method Distribution
            </h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.method_distribution}
                    dataKey="count"
                    nameKey="method"
                    cx="50%"
                    cy="50%"
                    outerRadius={95}
                    label={({ method, count }) => `${method.toUpperCase()} (${count})`}
                  >
                    {stats.method_distribution.map((entry, index) => (
                      <Cell
                        key={entry.method}
                        fill={PIE_COLORS[index % PIE_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="glass-card p-5">
            <h2 className="text-sm font-semibold text-slate-900 mb-4">
              Recent Activity: Faces &amp; Processing Time (ms)
            </h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={recentChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="faces" name="Faces Detected" fill="#06B6D4" radius={[6, 6, 0, 0]} />
                  <Bar
                    dataKey="latency"
                    name="Latency (ms)"
                    fill="#4F46E5"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
