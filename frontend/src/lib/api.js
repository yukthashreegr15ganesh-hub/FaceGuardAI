const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function buildApiUrl(path) {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${API_BASE}${path.startsWith('/') ? '' : '/'}${path}`;
}

async function handleResponse(resp) {
  if (!resp.ok) {
    let message = `Request failed (${resp.status})`;
    try {
      const data = await resp.json();
      if (data?.detail) {
        message = typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail);
      }
    } catch {
      // Ignore JSON parse failure
    }
    throw new Error(message);
  }
  return resp.json();
}

export async function fetchHealth() {
  const resp = await fetch(buildApiUrl('/health'));
  return handleResponse(resp);
}

export async function detectSingleImage({
  file,
  method = 'yunet',
  scoreThreshold = 0.6,
  scaleFactor = 1.1,
  minNeighbors = 5,
}) {
  const form = new FormData();
  form.append('file', file);
  form.append('method', method);
  form.append('score_threshold', String(scoreThreshold));
  form.append('scale_factor', String(scaleFactor));
  form.append('min_neighbors', String(minNeighbors));
  form.append('include_image_base64', 'true');

  const resp = await fetch(buildApiUrl('/api/v1/detection/image'), {
    method: 'POST',
    body: form,
  });
  return handleResponse(resp);
}

export async function detectBatchImages({
  files,
  method = 'yunet',
  scoreThreshold = 0.6,
  scaleFactor = 1.1,
  minNeighbors = 5,
}) {
  const form = new FormData();
  for (const file of files) {
    form.append('files', file);
  }
  form.append('method', method);
  form.append('score_threshold', String(scoreThreshold));
  form.append('scale_factor', String(scaleFactor));
  form.append('min_neighbors', String(minNeighbors));

  const resp = await fetch(buildApiUrl('/api/v1/detection/batch'), {
    method: 'POST',
    body: form,
  });
  return handleResponse(resp);
}

export async function fetchHistory(limit = 50, offset = 0) {
  const resp = await fetch(buildApiUrl(`/api/v1/detection/history?limit=${limit}&offset=${offset}`));
  return handleResponse(resp);
}

export async function fetchDetectionById(detectionId) {
  const resp = await fetch(buildApiUrl(`/api/v1/detection/${encodeURIComponent(detectionId)}`));
  return handleResponse(resp);
}

export async function deleteDetectionById(detectionId) {
  const resp = await fetch(buildApiUrl(`/api/v1/detection/${encodeURIComponent(detectionId)}`), {
    method: 'DELETE',
  });
  return handleResponse(resp);
}

export async function fetchStats() {
  const resp = await fetch(buildApiUrl('/api/v1/stats'));
  return handleResponse(resp);
}

export function getDownloadUrl(detectionId) {
  return buildApiUrl(`/api/v1/detection/${encodeURIComponent(detectionId)}/download`);
}
