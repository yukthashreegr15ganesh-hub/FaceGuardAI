import { useEffect, useState } from 'react';
import { CheckCircle2, RotateCcw, ShieldCheck } from 'lucide-react';
import { fetchHealth } from '../lib/api';
import { useSettings } from '../lib/settingsContext';

export default function SettingsPage() {
  const { settings, updateSettings, resetSettings } = useSettings();
  const [health, setHealth] = useState(null);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    fetchHealth()
      .then(setHealth)
      .catch(() => setHealth(null));
  }, []);

  const handleChange = (patch) => {
    updateSettings(patch);
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 1800);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Settings</h1>
          <p className="text-sm text-slate-600 mt-1">
            Configure default CV thresholds, webcam preferences, and verify privacy controls.
          </p>
        </div>
        <button
          type="button"
          onClick={resetSettings}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Defaults
        </button>
      </div>

      {savedBanner && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 flex items-center gap-2 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="w-4 h-4" />
          Preferences saved locally.
        </div>
      )}

      <div className="glass-card p-6 space-y-5">
        <h2 className="font-semibold text-slate-900">Default Detection Parameters</h2>

        <div className="grid sm:grid-cols-2 gap-5">
          <div>
            <label htmlFor="pref-method" className="block text-sm font-medium text-slate-700 mb-1.5">
              Default Image Algorithm
            </label>
            <select
              id="pref-method"
              value={settings.defaultMethod}
              onChange={(e) => handleChange({ defaultMethod: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="yunet">YuNet (ONNX)</option>
              <option value="haar">Haar Cascade</option>
              <option value="compare">Compare Both</option>
            </select>
          </div>

          <div>
            <label htmlFor="pref-webcam" className="block text-sm font-medium text-slate-700 mb-1.5">
              Default Webcam Algorithm
            </label>
            <select
              id="pref-webcam"
              value={settings.webcamMethod}
              onChange={(e) => handleChange({ webcamMethod: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="yunet">YuNet ONNX (Local WASM)</option>
              <option value="haar">Haar Cascade (Local XML)</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              YuNet Confidence Threshold ({settings.scoreThreshold.toFixed(2)})
            </label>
            <input
              type="range"
              min="0.1"
              max="0.95"
              step="0.05"
              value={settings.scoreThreshold}
              onChange={(e) => handleChange({ scoreThreshold: parseFloat(e.target.value) })}
              className="w-full accent-cyan-600"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Haar Min Neighbors ({settings.minNeighbors})
            </label>
            <input
              type="range"
              min="1"
              max="12"
              step="1"
              value={settings.minNeighbors}
              onChange={(e) => handleChange({ minNeighbors: parseInt(e.target.value, 10) })}
              className="w-full accent-purple-600"
            />
          </div>
        </div>
      </div>

      <div className="glass-card p-6 space-y-3">
        <div className="flex items-center gap-2 font-semibold text-slate-900">
          <ShieldCheck className="w-5 h-5 text-cyan-600" />
          <span>Backend &amp; Privacy Status</span>
        </div>
        <div className="text-sm text-slate-600 space-y-1">
          <p>
            API Health:{' '}
            <strong className="text-slate-900">
              {health ? `${health.status.toUpperCase()} (v${health.version})` : 'Unavailable'}
            </strong>
          </p>
          <p>
            YuNet Server Model:{' '}
            <strong className="text-slate-900">
              {health?.detectors?.yunet?.available ? 'Loaded' : 'Unavailable'}
            </strong>
          </p>
          <p>
            Haar Server Cascade:{' '}
            <strong className="text-slate-900">
              {health?.detectors?.haar?.available ? 'Loaded' : 'Unavailable'}
            </strong>
          </p>
          <p className="pt-2 text-xs text-slate-500">
            FaceGuard AI strictly limits processing to face localization (bounding boxes and
            confidence scores). Raw uploaded files are immediately deleted after processing, and
            live webcam video never leaves your browser.
          </p>
        </div>
      </div>
    </div>
  );
}
