function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function initials(name) {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso.endsWith('Z') ? iso : iso + 'Z');
  if (isNaN(d.getTime())) return '';
  const now = new Date();
  const diffMs = now - d;
  const diffMin = Math.floor(diffMs / 60000);

  if (diffMin < 1) return 'только что';
  if (diffMin < 60) return `${diffMin} мин назад`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `${diffH} ч назад`;
  const diffD = Math.floor(diffH / 24);
  if (diffD < 7) return `${diffD} дн назад`;

  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatNumber(n) {
  if (n === null || n === undefined) return '0';
  if (n < 1000) return String(n);
  if (n < 1000000) return (n / 1000).toFixed(n % 1000 >= 100 ? 1 : 0) + 'k';
  return (n / 1000000).toFixed(1) + 'm';
}

function excerpt(text, len = 160) {
  if (!text) return '';
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= len) return clean;
  return clean.slice(0, len).trim() + '…';
}

function decodeJwt(token) {
  try {
    const payload = token.split('.')[1];
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(decodeURIComponent(escape(json)));
  } catch (e) {
    return null;
  }
}

function debounce(fn, wait = 350) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}

const Toast = {
  el: null,
  init() {
    this.el = document.getElementById('toastStack');
  },
  show(message, type = 'info') {
    if (!this.el) this.init();
    const node = document.createElement('div');
    node.className = `toast ${type}`;
    node.textContent = message;
    this.el.appendChild(node);
    setTimeout(() => {
      node.style.opacity = '0';
      node.style.transform = 'translateX(16px)';
      node.style.transition = 'all 0.2s ease';
      setTimeout(() => node.remove(), 220);
    }, 3400);
  },
  success(msg) { this.show(msg, 'success'); },
  error(msg) { this.show(msg, 'error'); },
};

const Session = {
  user: null, 

  init() {
    const token = Auth.getToken();
    if (token) {
      const payload = decodeJwt(token);
      if (payload && payload.exp * 1000 > Date.now()) {
        this.user = { id: Number(payload.sub), role: payload.role };
      } else {
        Auth.clearToken();
        this.user = null;
      }
    }
  },

  isLoggedIn() {
    return !!this.user;
  },

  isModerator() {
    return this.user && this.user.role === 'moderator';
  },

  ownsOrModerates(authorId) {
    if (!this.user) return false;
    return this.isModerator() || this.user.id === authorId;
  },

  logout() {
    Auth.clearToken();
    this.user = null;
  },
};
