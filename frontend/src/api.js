const BASE = import.meta.env.VITE_API_BASE || '';

async function request(path, options) {
  const res = await fetch(`${BASE}${path}`, options);
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (typeof body.detail === 'string') detail = body.detail;
      else if (Array.isArray(body.detail)) detail = body.detail.map((d) => d.msg).join('; ');
    } catch { /* not JSON */ }
    throw Object.assign(new Error(detail), { status: res.status });
  }
  return res.status === 204 ? null : res.json();
}

/** Prefix backend-relative media URLs when the API lives on another origin. */
export const mediaUrl = (url) => (url && url.startsWith('/') ? `${BASE}${url}` : url);

export const api = {
  images: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([k, v]) =>
        // An empty `codes` list is meaningful (empty cart → no results), so keep it.
        v !== undefined && v !== null && v !== 'all' && (v !== '' || k === 'codes')),
    );
    return request(`/api/images?${qs}`);
  },
  image: (code) => request(`/api/images/${encodeURIComponent(code)}`),
  similar: (code, limit = 24) => request(`/api/images/${encodeURIComponent(code)}/similar?limit=${limit}`),
  /** Images like all of these together (ARC-1's "Based on my saves"). */
  recommend: (codes, limit = 24) =>
    request(`/api/images/recommend?${new URLSearchParams({ codes: codes.join(','), limit })}`),
  categories: () => request('/api/categories'),
  collections: () => request('/api/collections'),

  /** The free watermarked JPEG. Resolves to a Blob; the server counts the download. */
  async preview(code) {
    const res = await fetch(`${BASE}/api/images/${encodeURIComponent(code)}/preview`);
    if (!res.ok) throw Object.assign(new Error(`Download failed (${res.status})`), { status: res.status });
    return res.blob();
  },
};

export const formatINR = (n) => `₹${Number(n).toLocaleString('en-IN')}`;
export const formatCount = (n) => Number(n).toLocaleString('en-IN');

/* ---------- admin ---------- */

const TOKEN_KEY = 'arc.adminToken';
export const adminToken = {
  get: () => sessionStorage.getItem(TOKEN_KEY) || '',
  set: (t) => (t ? sessionStorage.setItem(TOKEN_KEY, t) : sessionStorage.removeItem(TOKEN_KEY)),
};

const adminHeaders = (extra = {}) => {
  const t = adminToken.get();
  return t ? { ...extra, 'X-Admin-Token': t } : extra;
};

const json = (method, body) => ({
  method,
  headers: adminHeaders({ 'Content-Type': 'application/json' }),
  body: JSON.stringify(body),
});

export const adminApi = {
  session: () => request('/api/admin/session', { headers: adminHeaders() }),
  images: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== 'any'),
    );
    return request(`/api/images?${qs}`, { headers: adminHeaders() });
  },
  update: (code, changes) => request(`/api/images/${encodeURIComponent(code)}`, json('PATCH', changes)),
  remove: (code) => request(`/api/images/${encodeURIComponent(code)}`, { method: 'DELETE', headers: adminHeaders() }),
  createCategory: (name) => request('/api/categories', json('POST', { name })),

  /** Upload one image with its details. Uses XHR so the caller can show progress (0 to 1). */
  upload(file, fields, onProgress) {
    return new Promise((resolve, reject) => {
      const form = new FormData();
      form.append('file', file);
      Object.entries(fields).forEach(([k, v]) => form.append(k, Array.isArray(v) ? v.join(',') : String(v)));
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${BASE}/api/images`);
      Object.entries(adminHeaders()).forEach(([k, v]) => xhr.setRequestHeader(k, v));
      xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
      xhr.onload = () => {
        let body = null;
        try { body = JSON.parse(xhr.responseText); } catch { /* not JSON */ }
        if (xhr.status >= 200 && xhr.status < 300) return resolve(body);
        const detail = typeof body?.detail === 'string' ? body.detail
          : Array.isArray(body?.detail) ? body.detail.map((d) => d.msg).join('; ')
          : `Upload failed (${xhr.status})`;
        return reject(Object.assign(new Error(detail), { status: xhr.status }));
      };
      xhr.onerror = () => reject(new Error('Network error: is the server running?'));
      xhr.send(form);
    });
  },
};
