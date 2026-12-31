export async function api(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(`/api${path}`, { ...options, headers, credentials:'include' });
  const contentType = response.headers.get('content-type') || '';
  if (!response.ok) {
    if (contentType.includes('application/json')) {
      const data = await response.json();
      const error = new Error(data.error || data.message || `Ralat HTTP ${response.status}`);
      error.status = response.status;
      throw error;
    }
    const error = new Error(`Ralat HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  if (contentType.includes('application/json')) return response.json();
  return response;
}

export function jsonBody(value) {
  return JSON.stringify(value);
}

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
