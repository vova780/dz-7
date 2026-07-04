const API_BASE = window.API_BASE_URL || 'http://127.0.0.1:8000';

const TOKEN_KEY = 'newsdesk_token';

const Auth = {
  getToken() {
    return localStorage.getItem(TOKEN_KEY);
  },
  setToken(token) {
    localStorage.setItem(TOKEN_KEY, token);
  },
  clearToken() {
    localStorage.removeItem(TOKEN_KEY);
  },
  isLoggedIn() {
    return !!this.getToken();
  },
};

class ApiError extends Error {
  constructor(message, status, detail) {
    super(message);
    this.status = status;
    this.detail = detail;
  }
}

async function request(path, { method = 'GET', body, isForm = false, auth = true } = {}) {
  const headers = {};
  const token = Auth.getToken();

  if (auth && token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let payload = body;
  if (body && !isForm) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, { method, headers, body: payload });
  } catch (networkErr) {
    throw new ApiError('Не удалось связаться с сервером. Проверьте, что backend запущен.', 0, null);
  }

  if (res.status === 204) return null;

  let data = null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await res.json().catch(() => null);
  }

  if (!res.ok) {
    const detail = data && data.detail ? data.detail : `Ошибка запроса (${res.status})`;
    const message = Array.isArray(detail)
      ? detail.map((d) => d.msg || JSON.stringify(d)).join('; ')
      : detail;
    throw new ApiError(message, res.status, detail);
  }

  return data;
}

const AuthApi = {
  async register({ name, email, password }) {
    return request('/auth/register', {
      method: 'POST',
      body: { name, email, password },
      auth: false,
    });
  },

  async login({ email, password }) {
    
    const form = new URLSearchParams();
    form.set('username', email);
    form.set('password', password);

    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    }).catch(() => {
      throw new ApiError('Не удалось связаться с сервером. Проверьте, что backend запущен.', 0, null);
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const detail = data && data.detail ? data.detail : 'Неверный email или пароль';
      throw new ApiError(detail, res.status, detail);
    }
    return data;
  },

  async forgotPassword(email) {
    return request('/auth/forgot-password', { method: 'POST', body: { email }, auth: false });
  },

  async resetPassword({ token, new_password }) {
    return request('/auth/reset-password', { method: 'POST', body: { token, new_password }, auth: false });
  },
};

const ArticlesApi = {
  async list({ category, q, skip = 0, limit = 10 } = {}) {
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (q) params.set('q', q);
    params.set('skip', skip);
    params.set('limit', limit);
    return request(`/articles/?${params.toString()}`, { auth: false });
  },

  async get(id) {
    return request(`/articles/${id}`, { auth: false });
  },

  async create({ title, content, category, tags }) {
    return request('/articles/', {
      method: 'POST',
      body: { title, content, category: category || null, tags: tags || [] },
    });
  },

  async update(id, patch) {
    return request(`/articles/${id}`, { method: 'PATCH', body: patch });
  },

  async remove(id) {
    return request(`/articles/${id}`, { method: 'DELETE' });
  },

  async like(id) {
    return request(`/articles/${id}/like`, { method: 'POST', auth: false });
  },

  async uploadCover(id, file) {
    const fd = new FormData();
    fd.append('file', file);
    return request(`/articles/${id}/cover`, { method: 'POST', body: fd, isForm: true });
  },
};

const CommentsApi = {
  async list(articleId, { skip = 0, limit = 50 } = {}) {
    const params = new URLSearchParams({ skip, limit });
    return request(`/articles/${articleId}/comments?${params.toString()}`, { auth: false });
  },

  async add(articleId, text) {
    return request(`/articles/${articleId}/comments`, { method: 'POST', body: { text } });
  },

  async update(commentId, text) {
    return request(`/comments/${commentId}`, { method: 'PUT', body: { text } });
  },

  async remove(commentId) {
    return request(`/comments/${commentId}`, { method: 'DELETE' });
  },
};

function resolveAssetUrl(path) {
  if (!path) return null;
  if (path.startsWith('http')) return path;
  return `${API_BASE}${path}`;
}
