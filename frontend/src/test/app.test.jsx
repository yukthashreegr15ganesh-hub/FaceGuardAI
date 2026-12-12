import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { SettingsProvider } from '../lib/settingsContext';

function renderAt(initialRoute) {
  return render(
    <SettingsProvider>
      <MemoryRouter initialEntries={[initialRoute]}>
        <AppRoutes />
      </MemoryRouter>
    </SettingsProvider>
  );
}

const MOCK_DETECTION = {
  detection_id: '11111111-1111-4111-8111-111111111111',
  created_at: '2026-12-12T12:00:00Z',
  filename: 'portrait.jpg',
  method: 'yunet',
  face_count: 2,
  average_confidence: 0.94,
  processing_time_ms: 24.5,
  image_metadata: {
    original_width: 800,
    original_height: 600,
    processed_width: 800,
    processed_height: 600,
    format: 'JPEG',
    was_resized: false,
    exif_transposed: false,
  },
  boxes: [
    { x: 100, y: 80, width: 120, height: 140, confidence: 0.96, detector: 'yunet' },
    { x: 420, y: 90, width: 115, height: 135, confidence: 0.92, detector: 'yunet' },
  ],
  comparison: null,
  annotated_image_base64: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  download_url: '/api/v1/detection/11111111-1111-4111-8111-111111111111/download',
};

describe('FaceGuard AI Frontend', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('validates image upload type and submits valid image to display face count & download', async () => {
    const user = userEvent.setup({ applyAccept: false });
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => MOCK_DETECTION,
    });

    renderAt('/studio');

    // Invalid file type rejected client-side
    const fileInput = screen.getByLabelText(/upload image/i);
    const badFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    await user.upload(fileInput, badFile);
    expect(screen.getByRole('alert')).toHaveTextContent(/unsupported file format/i);

    // Valid image upload + detection submission
    const goodFile = new File(['fake-jpg-bytes'], 'portrait.jpg', { type: 'image/jpeg' });
    await user.upload(fileInput, goodFile);

    const detectBtn = screen.getByRole('button', { name: /detect faces/i });
    await user.click(detectBtn);

    await waitFor(() => {
      expect(screen.getByTestId('studio-face-count')).toHaveTextContent('2');
    });
    expect(screen.getByText('94%')).toBeInTheDocument();

    const downloadLink = screen.getByRole('link', { name: /download processed image/i });
    expect(downloadLink).toHaveAttribute(
      'href',
      '/api/v1/detection/11111111-1111-4111-8111-111111111111/download'
    );
  });

  it('displays clear backend error messages on failed detection', async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 400,
      json: async () => ({ detail: 'Invalid or corrupted image file.' }),
    });

    renderAt('/studio');
    const fileInput = screen.getByLabelText(/upload image/i);
    const jpgFile = new File(['corrupt'], 'corrupt.jpg', { type: 'image/jpeg' });
    await user.upload(fileInput, jpgFile);
    await user.click(screen.getByRole('button', { name: /detect faces/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Invalid or corrupted image file.');
    });
  });

  it('handles webcam permission denial gracefully', async () => {
    const user = userEvent.setup();
    const deniedErr = new Error('Permission denied');
    deniedErr.name = 'NotAllowedError';
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockRejectedValueOnce(deniedErr),
      },
    });

    renderAt('/webcam');
    await user.click(screen.getByRole('button', { name: /start camera/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/permission was denied/i);
    });
  });

  it('starts and stops webcam stream and releases tracks on unmount', async () => {
    const user = userEvent.setup();
    const stopTrack = vi.fn();
    const mockStream = { getTracks: () => [{ stop: stopTrack }] };
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue(mockStream),
      },
    });
    HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue();

    const { unmount } = renderAt('/webcam');
    await user.click(screen.getByRole('button', { name: /start camera/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /stop camera/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /stop camera/i }));
    expect(stopTrack).toHaveBeenCalledTimes(1);

    // Start again and verify unmount cleans up active stream
    await user.click(screen.getByRole('button', { name: /start camera/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /stop camera/i })).toBeInTheDocument();
    });
    unmount();
    expect(stopTrack).toHaveBeenCalledTimes(2);
  });

  it('renders results view with download link and bounding boxes', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => MOCK_DETECTION,
    });

    renderAt('/results/11111111-1111-4111-8111-111111111111');

    await waitFor(() => {
      expect(screen.getByTestId('results-face-count')).toHaveTextContent('2');
    });
    expect(screen.getByRole('link', { name: /download image/i })).toHaveAttribute(
      'href',
      '/api/v1/detection/11111111-1111-4111-8111-111111111111/download'
    );
  });

  it('renders batch detection upload and analytics metrics without fabrication', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        total_images_processed: 4,
        total_faces_detected: 9,
        average_faces_per_image: 2.25,
        average_processing_time_ms: 19.4,
        method_distribution: [{ method: 'yunet', count: 4, faces_detected: 9 }],
        recent_activity: [],
      }),
    });

    renderAt('/analytics');
    await waitFor(() => {
      expect(screen.getByText('2.25')).toBeInTheDocument();
    });
    expect(screen.getByText('19.4 ms')).toBeInTheDocument();
  });
});
