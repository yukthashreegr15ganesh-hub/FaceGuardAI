import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { SettingsProvider } from './lib/settingsContext';
import AnalyticsPage from './pages/AnalyticsPage';
import BatchDetectionPage from './pages/BatchDetectionPage';
import DashboardPage from './pages/DashboardPage';
import HistoryPage from './pages/HistoryPage';
import ImageUploadPage from './pages/ImageUploadPage';
import LandingPage from './pages/LandingPage';
import ResultsPage from './pages/ResultsPage';
import SettingsPage from './pages/SettingsPage';
import StudioPage from './pages/StudioPage';
import WebcamPage from './pages/WebcamPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route element={<Layout />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/upload" element={<ImageUploadPage />} />
        <Route path="/studio" element={<StudioPage />} />
        <Route path="/webcam" element={<WebcamPage />} />
        <Route path="/batch" element={<BatchDetectionPage />} />
        <Route path="/results" element={<ResultsPage />} />
        <Route path="/results/:id" element={<ResultsPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <SettingsProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </SettingsProvider>
  );
}
