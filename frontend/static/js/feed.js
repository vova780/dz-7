const Feed = {
  state: {
    skip: 0,
    limit: 10,
    category: null,
    q: '',
    total: 0,
  },

  knownCategories: ['Технологии', 'Политика', 'Спорт', 'Культура', 'Наука', 'Бизнес'],

  mount() {
    document.getElementById('newArticleBtn').addEventListener('click', () => this.openComposer());
    document.getElementById('newArticleBtnSidebar').addEventListener('click', () => this.openComposer());

    const searchInput = document.getElementById('searchInput');
    searchInput.addEventListener('input', debounce((e) => {
      this.state.q = e.target.value.trim();
      this.state.skip = 0;
      this.load();
    }, 400));

    this.renderCategoryChips();

    document.getElementById('prevPage').addEventListener('click', () => {
      this.state.skip = Math.max(0, this.state.skip - this.state.limit);
      this.load();
    });
    document.getElementById('nextPage').addEventListener('click', () => {
      if (this.state.skip + this.state.limit < this.state.total) {
        this.state.skip += this.state.limit;
        this.load();
      }
    });

    this.load();
  },

  renderCategoryChips() {
    const wrap = document.getElementById('categoryChips');
    const chips = ['Все', ...this.knownCategories];
    wrap.innerHTML = chips.map((c) => {
      const isActive = (c === 'Все' && !this.state.category) || c === this.state.category;
      return `<button class="chip ${isActive ? 'active' : ''}" data-cat="${c === 'Все' ? '' : escapeHtml(c)}">${escapeHtml(c)}</button>`;
    }).join('');

    wrap.querySelectorAll('.chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        this.state.category = chip.dataset.cat || null;
        this.state.skip = 0;
        this.renderCategoryChips();
        this.load();
      });
    });
  },

  async load() {
    const feedEl = document.getElementById('feed');
    feedEl.innerHTML = this.skeletonHtml(3);

    try {
      const data = await ArticlesApi.list({
        category: this.state.category,
        q: this.state.q,
        skip: this.state.skip,
        limit: this.state.limit,
      });
      this.state.total = data.total;
      this.render(data);
    } catch (err) {
      feedEl.innerHTML = this.errorStateHtml(err.message);
    }
  },

  skeletonHtml(n) {
    return Array.from({ length: n }).map(() => `
      <div class="skeleton">
        <div class="skel-block skel-cover"></div>
        <div>
          <div class="skel-block skel-line" style="width:30%"></div>
          <div class="skel-block skel-line" style="width:80%; height:20px;"></div>
          <div class="skel-block skel-line" style="width:95%"></div>
          <div class="skel-block skel-line" style="width:60%"></div>
        </div>
        <div class="skel-block" style="width:80px; height:60px;"></div>
      </div>
    `).join('');
  },

  errorStateHtml(message) {
    return `
      <div class="state-block">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg>
        <h3>Не удалось загрузить ленту</h3>
        <p>${escapeHtml(message)}</p>
        <button class="btn btn-ghost btn-sm" onclick="Feed.load()">Повторить</button>
      </div>
    `;
  },

  emptyStateHtml() {
    return `
      <div class="state-block">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 19.5V6a2 2 0 012-2h9l5 5v10.5a2 2 0 01-2 2H6a2 2 0 01-2-2z"/><path d="M14 4v5h5"/></svg>
        <h3>Здесь пока пусто</h3>
        <p>Ничего не нашлось по заданным фильтрам. Попробуйте изменить запрос или станьте первым автором.</p>
      </div>
    `;
  },

  render(data) {
    const feedEl = document.getElementById('feed');
    document.getElementById('feedCount').textContent = `${data.total} ${pluralizeArticles(data.total)}`;

    if (!data.items.length) {
      feedEl.innerHTML = this.emptyStateHtml();
      this.renderPagination(data);
      return;
    }

    feedEl.innerHTML = data.items.map((a) => this.cardHtml(a)).join('');

    feedEl.querySelectorAll('[data-like]').forEach((btn) => {
      btn.addEventListener('click', (e) => this.handleLike(e, btn.dataset.like));
    });
    feedEl.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        this.openComposer(btn.dataset.edit);
      });
    });
    feedEl.querySelectorAll('[data-delete]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        this.handleDelete(btn.dataset.delete);
      });
    });

    this.renderPagination(data);
  },

  renderPagination(data) {
    const pag = document.getElementById('pagination');
    const { skip, limit, total } = data;
    if (total <= limit) {
      pag.style.display = 'none';
      return;
    }
    pag.style.display = 'flex';
    const from = total === 0 ? 0 : skip + 1;
    const to = Math.min(skip + limit, total);
    document.getElementById('pageInfo').textContent = `${from}–${to} из ${total}`;
    document.getElementById('prevPage').disabled = skip === 0;
    document.getElementById('nextPage').disabled = skip + limit >= total;
  },

  cardHtml(article) {
    const canManage = Session.ownsOrModerates(article.author.id);
    const cover = resolveAssetUrl(article.cover_image);
    const coverHtml = cover
      ? `<img class="article-cover" src="${cover}" alt="" loading="lazy" />`
      : `<div class="article-cover placeholder">${escapeHtml(initials(article.title))}</div>`;

    const tagsHtml = (article.tags || []).slice(0, 3).map((t) => `<span class="tag-pill">#${escapeHtml(t)}</span>`).join('');

    return `
      <article class="article-card" data-article-id="${article.id}">
        ${coverHtml}
        <div class="article-body">
          <div class="article-meta-row">
            ${article.category ? `<span class="category-tag">${escapeHtml(article.category)}</span>` : ''}
            <span class="article-date">${formatDate(article.created_at)}</span>
          </div>
          <h2><a href="#/article/${article.id}">${escapeHtml(article.title)}</a></h2>
          <p class="article-excerpt">${escapeHtml(excerpt(article.content))}</p>
          <div class="article-footer-row">
            <span class="byline">от <strong>${escapeHtml(article.author.name)}</strong></span>
            ${tagsHtml}
          </div>
        </div>
        <div class="stat-stamp">
          <button class="stamp likes" data-like="${article.id}" title="Нравится" aria-label="Нравится">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0016.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 002 8.5c0 2.29 1.51 4.04 3 5.5l7 7z"/></svg>
            ${formatNumber(article.likes)}
          </button>
          <span class="stamp views" title="Просмотры">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>
            ${formatNumber(article.views)}
          </span>
          ${canManage ? `
            <div class="card-actions">
              <button class="btn-icon btn-sm" data-edit="${article.id}" title="Редактировать" aria-label="Редактировать">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 013 3L12 15l-4 1 1-4z"/></svg>
              </button>
              <button class="btn-icon btn-sm" data-delete="${article.id}" title="Удалить" aria-label="Удалить">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6h14z"/></svg>
              </button>
            </div>
          ` : ''}
        </div>
      </article>
    `;
  },

  async handleLike(e, articleId) {
    e.preventDefault();
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      const updated = await ArticlesApi.like(articleId);
      btn.classList.add('liked');
      btn.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0016.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 002 8.5c0 2.29 1.51 4.04 3 5.5l7 7z"/></svg>
        ${formatNumber(updated.likes)}
      `;
    } catch (err) {
      Toast.error(err.message || 'Не удалось поставить лайк');
      btn.disabled = false;
    }
  },

  async handleDelete(articleId) {
    if (!confirm('Удалить эту статью без возможности восстановления?')) return;
    try {
      await ArticlesApi.remove(articleId);
      Toast.success('Статья удалена');
      this.load();
    } catch (err) {
      Toast.error(err.message || 'Не удалось удалить статью');
    }
  },

  openComposer(articleId = null) {
    if (!Session.isLoggedIn()) {
      AuthUI.requireLogin('Войдите, чтобы опубликовать статью');
      return;
    }
    if (articleId) {
      this.loadAndOpenEditor(articleId);
    } else {
      this.renderComposer(null);
    }
  },

  async loadAndOpenEditor(articleId) {
    try {
      const article = await ArticlesApi.get(articleId);
      this.renderComposer(article);
    } catch (err) {
      Toast.error('Не удалось загрузить статью для редактирования');
    }
  },

  renderComposer(article) {
    const isEdit = !!article;
    const title = isEdit ? 'Редактировать статью' : 'Новая статья';
    const tagsValue = isEdit ? (article.tags || []).join(', ') : '';

    const body = `
      <form id="articleForm" novalidate>
        <div class="form-error" id="articleFormError"></div>
        <div class="field">
          <label for="artTitle">Заголовок</label>
          <input type="text" id="artTitle" value="${isEdit ? escapeHtml(article.title) : ''}" required maxlength="200" />
        </div>
        <div class="field-row">
          <div class="field">
            <label for="artCategory">Категория</label>
            <input type="text" id="artCategory" list="categoryOptions" value="${isEdit ? escapeHtml(article.category || '') : ''}" placeholder="например, Технологии" />
            <datalist id="categoryOptions">
              ${this.knownCategories.map((c) => `<option value="${escapeHtml(c)}">`).join('')}
            </datalist>
          </div>
          <div class="field">
            <label for="artTags">Теги (через запятую)</label>
            <input type="text" id="artTags" value="${escapeHtml(tagsValue)}" placeholder="ии, стартапы" />
          </div>
        </div>
        <div class="field">
          <label for="artContent">Текст статьи</label>
          <textarea id="artContent" required>${isEdit ? escapeHtml(article.content) : ''}</textarea>
        </div>
        ${isEdit ? `
        <div class="field">
          <label>Обложка</label>
          <label class="cover-drop">
            <input type="file" id="artCoverFile" accept="image/png,image/jpeg,image/webp" />
            Перетащите или выберите изображение (PNG / JPEG / WEBP)
          </label>
          <img class="cover-preview ${article.cover_image ? 'visible' : ''}" id="coverPreview" src="${resolveAssetUrl(article.cover_image) || ''}" alt="" />
        </div>
        ` : `
        <p class="field-hint" style="margin-bottom:16px;">Обложку можно будет загрузить сразу после сохранения статьи.</p>
        `}
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-close>Отмена</button>
          <button type="submit" class="btn btn-primary" id="articleSubmitBtn">${isEdit ? 'Сохранить изменения' : 'Опубликовать'}</button>
        </div>
      </form>
    `;

    Modal.open(title, body, { wide: true });

    if (isEdit) {
      const fileInput = document.getElementById('artCoverFile');
      fileInput.addEventListener('change', async () => {
        const file = fileInput.files[0];
        if (!file) return;
        try {
          const updated = await ArticlesApi.uploadCover(article.id, file);
          const preview = document.getElementById('coverPreview');
          preview.src = resolveAssetUrl(updated.cover_image);
          preview.classList.add('visible');
          Toast.success('Обложка загружена');
          this.load();
        } catch (err) {
          Toast.error(err.message || 'Не удалось загрузить обложку');
        }
      });
    }

    document.getElementById('articleForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = document.getElementById('articleFormError');
      const submitBtn = document.getElementById('articleSubmitBtn');
      errBox.classList.remove('visible');

      const payload = {
        title: document.getElementById('artTitle').value.trim(),
        content: document.getElementById('artContent').value.trim(),
        category: document.getElementById('artCategory').value.trim() || null,
        tags: document.getElementById('artTags').value
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      };

      submitBtn.disabled = true;
      submitBtn.textContent = isEdit ? 'Сохраняем…' : 'Публикуем…';

      try {
        if (isEdit) {
          await ArticlesApi.update(article.id, payload);
          Toast.success('Изменения сохранены');
          Modal.close();
          if (window.Router) Router.handle();
          this.load();
        } else {
          const created = await ArticlesApi.create(payload);
          Toast.success('Статья опубликована');
          Modal.close();
          this.load();
          window.location.hash = `#/article/${created.id}`;
        }
      } catch (err) {
        errBox.textContent = err.message || 'Не удалось сохранить статью';
        errBox.classList.add('visible');
        submitBtn.disabled = false;
        submitBtn.textContent = isEdit ? 'Сохранить изменения' : 'Опубликовать';
      }
    });
  },
};

function pluralizeArticles(n) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return 'статья';
  if ([2, 3, 4].includes(mod10) && ![12, 13, 14].includes(mod100)) return 'статьи';
  return 'статей';
}
