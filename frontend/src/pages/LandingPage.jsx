import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Camera,
  CheckCircle2,
  Cpu,
  Layers,
  Lock,
  ScanFace,
  Sparkles,
  Upload,
} from 'lucide-react';

const HIGHLIGHTS = [
  {
    icon: Cpu,
    title: 'Dual Computer Vision Engine',
    description:
      'Run OpenCV YuNet ONNX for high-accuracy confidence-scored detection or classic Haar Cascade frontal detection side by side.',
  },
  {
    icon: Camera,
    title: 'Local Real-Time Webcam',
    description:
      'Runs genuine YuNet ONNX and Haar Cascade models directly inside your browser with live FPS metrics and zero server video uploads.',
  },
  {
    icon: Lock,
    title: 'Privacy-First Architecture',
    description:
      'Strict localization only—no facial recognition, no biometric identity matching, automatic temporary file cleanup, and path traversal protection.',
  },
  {
    icon: Layers,
    title: 'Batch & Studio Workflows',
    description:
      'Tune sensitivity thresholds, compare original vs. annotated outputs, inspect bounding box coordinates, and export crisp PNGs.',
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl gradient-accent flex items-center justify-center text-white shadow-glow">
              <ScanFace className="w-5 h-5" />
            </div>
            <span className="font-bold text-lg tracking-tight">FaceGuard AI</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link
              to="/webcam"
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-100 transition"
            >
              <Camera className="w-4 h-4 text-cyan-600" />
              Live Webcam
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-white gradient-accent shadow-sm hover:opacity-95 transition"
            >
              Open Dashboard
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="gradient-hero border-b border-indigo-100/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-cyan-200 text-xs font-semibold text-cyan-700 shadow-sm mb-6">
              <Sparkles className="w-3.5 h-3.5 text-cyan-500" />
              OpenCV YuNet + Haar Cascade • Privacy-First CV
            </span>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.12]">
              Intelligent Face Detection &amp;{' '}
              <span className="bg-gradient-to-r from-cyan-600 via-indigo-600 to-purple-600 bg-clip-text text-transparent">
                Visual Analysis Studio
              </span>
            </h1>
            <p className="mt-5 text-lg text-slate-600 leading-relaxed max-w-xl">
              Detect human faces accurately across uploaded photos, multi-image batches, and live
              browser webcam streams using genuine computer vision algorithms—without biometric
              identification or unnecessary image retention.
            </p>

            <div className="mt-8 flex flex-wrap gap-3.5">
              <Link
                to="/studio"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold text-white gradient-accent shadow-glow hover:opacity-95 transition"
              >
                <Sparkles className="w-4 h-4" />
                Launch Detection Studio
              </Link>
              <Link
                to="/upload"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold text-slate-800 bg-white border border-slate-200 hover:border-indigo-300 shadow-sm transition"
              >
                <Upload className="w-4 h-4 text-indigo-600" />
                Upload Image
              </Link>
              <Link
                to="/webcam"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold text-slate-800 bg-white border border-slate-200 hover:border-cyan-300 shadow-sm transition"
              >
                <Camera className="w-4 h-4 text-cyan-600" />
                Try Live Webcam
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap gap-5 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-cyan-600" /> No Facial Recognition
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-cyan-600" /> EXIF &amp; Color Normalization
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-cyan-600" /> Real Recharts Analytics
              </span>
            </div>
          </div>

          {/* Right Preview Card */}
          <div className="glass-card p-6 sm:p-8 relative overflow-hidden">
            <div className="absolute -top-20 -right-20 w-56 h-56 rounded-full bg-cyan-200/30 blur-3xl pointer-events-none" />
            <div className="absolute -bottom-20 -left-20 w-56 h-56 rounded-full bg-purple-200/30 blur-3xl pointer-events-none" />
            <div className="relative space-y-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                  Live Pipeline Overview
                </span>
                <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Genuine CV Active
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-100">
                  <p className="text-xs text-slate-500 font-medium">Primary Detector</p>
                  <p className="text-lg font-bold text-slate-900 mt-1">OpenCV YuNet</p>
                  <p className="text-xs text-cyan-700 mt-1">Confidence Scored ONNX</p>
                </div>
                <div className="p-4 rounded-xl bg-purple-50/70 border border-purple-100">
                  <p className="text-xs text-slate-500 font-medium">Baseline Detector</p>
                  <p className="text-lg font-bold text-slate-900 mt-1">Haar Cascade</p>
                  <p className="text-xs text-purple-700 mt-1">Frontal Integral Cascade</p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-700">1. Image Validation &amp; EXIF</span>
                  <span className="text-xs font-semibold text-cyan-700">JPG / PNG / WEBP</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-700">2. Multi-Face Localization</span>
                  <span className="text-xs font-semibold text-indigo-700">Bounding Boxes</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-700">3. Ephemeral Cleanup</span>
                  <span className="text-xs font-semibold text-purple-700">Auto-Purged Temp</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <Link
                  to="/analytics"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  <BarChart3 className="w-4 h-4" />
                  View Analytics Dashboard
                </Link>
                <Link
                  to="/batch"
                  className="text-sm font-medium text-slate-600 hover:text-slate-900"
                >
                  Batch Mode →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Engineered for Accuracy, Speed &amp; Privacy
          </h2>
          <p className="text-slate-600 mt-2">
            Every detection runs through real computer vision models with strict validation and
            transparent performance telemetry.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {HIGHLIGHTS.map(({ icon: Icon, title, description }) => (
            <div key={title} className="glass-card p-6 hover:shadow-glow transition-shadow">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-cyan-50 to-purple-100 border border-indigo-100 flex items-center justify-center text-indigo-600 mb-4">
                <Icon className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-slate-900 text-base">{title}</h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">{description}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
