const Modal = {
  overlay: null,

  init() {
    this.overlay = document.getElementById('modalOverlay');
    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) this.close();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.overlay.classList.contains('open')) this.close();
    });
  },

  open(title, bodyHtml, { wide = false } = {}) {
    this.overlay.innerHTML = `
      <div class="modal ${wide ? 'modal-wide' : ''}" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
        <div class="modal-head">
          <h2>${escapeHtml(title)}</h2>
          <button class="modal-close" data-close aria-label="Закрыть">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 3L13 13M13 3L3 13" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
          </button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
      </div>
    `;
    this.overlay.classList.add('open');
    this.overlay.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => this.close());
    });
    const firstInput = this.overlay.querySelector('input, textarea');
    if (firstInput) setTimeout(() => firstInput.focus(), 50);
  },

  close() {
    this.overlay.classList.remove('open');
    this.overlay.innerHTML = '';
  },
};
