const ArticleDetail = {
  currentArticle: null,

  async render(articleId) {
    const view = document.getElementById('view');
    view.innerHTML = `<div class="article-detail">${Feed.skeletonHtml(1)}</div>`;
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });

    try {
      const article = await ArticlesApi.get(articleId);
      this.currentArticle = article;
      this.draw(article);
      this.loadComments(articleId);
    } catch (err) {
      view.innerHTML = `
        <div class="article-detail">
          <a href="#/" class="back-link">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
            Назад к ленте
          </a>
          ${Feed.errorStateHtml(err.status === 404 ? 'Статья не найдена' : err.message)}
        </div>
      `;
    }
  },

  draw(article) {
    const view = document.getElementById('view');
    const canManage = Session.ownsOrModerates(article.author.id);
    const cover = resolveAssetUrl(article.cover_image);

    view.innerHTML = `
      <div class="article-detail">
        <a href="#/" class="back-link">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
          Назад к ленте
        </a>

        <div class="detail-head">
          <div class="article-meta-row">
            ${article.category ? `<span class="category-tag">${escapeHtml(article.category)}</span>` : ''}
            <span class="article-date">${formatDate(article.created_at)}${article.updated_at ? ' · отредактировано' : ''}</span>
          </div>
          <h1>${escapeHtml(article.title)}</h1>
          <div class="detail-meta">
            <div class="author-block">
              <div class="author-avatar">${escapeHtml(initials(article.author.name))}</div>
              <div>
                <div class="author-name">${escapeHtml(article.author.name)}</div>
                <div class="author-sub">автор материала</div>
              </div>
            </div>
            <span class="stamp views"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="13" height="13"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg> ${formatNumber(article.views)} просмотров</span>
          </div>
        </div>

        ${cover ? `<img class="detail-cover" src="${cover}" alt="${escapeHtml(article.title)}" />` : ''}

        <div class="detail-content">${escapeHtml(article.content)}</div>

        ${article.tags && article.tags.length ? `
          <div class="detail-tags">
            ${article.tags.map((t) => `<span class="tag-pill">#${escapeHtml(t)}</span>`).join('')}
          </div>
        ` : ''}

        <div class="detail-actions">
          <button class="stamp likes" id="detailLikeBtn" title="Нравится">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0016.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 002 8.5c0 2.29 1.51 4.04 3 5.5l7 7z"/></svg>
            <span id="detailLikeCount">${formatNumber(article.likes)}</span>
          </button>
          ${canManage ? `
            <button class="btn btn-ghost btn-sm" id="detailEditBtn">Редактировать</button>
            <button class="btn btn-danger btn-sm" id="detailDeleteBtn">Удалить</button>
          ` : ''}
        </div>

        <div class="comments-section">
          <div class="comments-head">
            <h3>Комментарии</h3>
            <span class="comments-count" id="commentsCount">…</span>
          </div>
          <div id="commentFormWrap"></div>
          <div id="commentList" class="comment-list">${this.commentSkeletonHtml()}</div>
        </div>
      </div>
    `;

    document.getElementById('detailLikeBtn').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try {
        const updated = await ArticlesApi.like(article.id);
        document.getElementById('detailLikeCount').textContent = formatNumber(updated.likes);
        btn.classList.add('liked');
      } catch (err) {
        Toast.error(err.message || 'Не удалось поставить лайк');
        btn.disabled = false;
      }
    });

    if (canManage) {
      document.getElementById('detailEditBtn').addEventListener('click', () => Feed.openComposer(article.id));
      document.getElementById('detailDeleteBtn').addEventListener('click', async () => {
        if (!confirm('Удалить эту статью без возможности восстановления?')) return;
        try {
          await ArticlesApi.remove(article.id);
          Toast.success('Статья удалена');
          window.location.hash = '#/';
        } catch (err) {
          Toast.error(err.message || 'Не удалось удалить статью');
        }
      });
    }

    this.renderCommentForm(article.id);
  },

  renderCommentForm(articleId) {
    const wrap = document.getElementById('commentFormWrap');
    if (!Session.isLoggedIn()) {
      wrap.innerHTML = `
        <div class="compose-prompt" style="margin-bottom:22px;">
          <p>Войдите, чтобы оставить комментарий.</p>
          <button class="btn btn-ghost btn-sm" id="commentLoginPrompt" style="align-self:flex-start;">Войти</button>
        </div>
      `;
      document.getElementById('commentLoginPrompt').addEventListener('click', () => AuthUI.openLogin());
      return;
    }

    wrap.innerHTML = `
      <form class="comment-form" id="commentForm">
        <textarea id="commentText" placeholder="Поделитесь мнением о статье…" required></textarea>
        <div class="comment-form-foot">
          <button type="submit" class="btn btn-primary btn-sm" id="commentSubmitBtn">Отправить</button>
        </div>
      </form>
    `;

    document.getElementById('commentForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const textarea = document.getElementById('commentText');
      const text = textarea.value.trim();
      if (!text) return;
      const submitBtn = document.getElementById('commentSubmitBtn');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Отправляем…';
      try {
        await CommentsApi.add(articleId, text);
        textarea.value = '';
        Toast.success('Комментарий добавлен');
        this.loadComments(articleId);
      } catch (err) {
        Toast.error(err.message || 'Не удалось отправить комментарий');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Отправить';
      }
    });
  },

  commentSkeletonHtml() {
    return Array.from({ length: 2 }).map(() => `
      <div class="comment-item">
        <div class="skel-block" style="width:32px;height:32px;border-radius:50%;flex-shrink:0;"></div>
        <div style="flex:1;">
          <div class="skel-block skel-line" style="width:140px; height:11px;"></div>
          <div class="skel-block skel-line" style="width:90%;"></div>
        </div>
      </div>
    `).join('');
  },

  async loadComments(articleId) {
    const listEl = document.getElementById('commentList');
    const countEl = document.getElementById('commentsCount');
    if (!listEl) return;

    try {
      const data = await CommentsApi.list(articleId, { limit: 100 });
      countEl.textContent = data.total;

      if (!data.items.length) {
        listEl.innerHTML = `
          <div class="state-block" style="padding:34px 10px;">
            <p>Пока нет комментариев. Будьте первым.</p>
          </div>
        `;
        return;
      }

      listEl.innerHTML = data.items.map((c) => this.commentHtml(c)).join('');
      this.bindCommentActions(articleId);
    } catch (err) {
      listEl.innerHTML = `<p style="color:var(--ink-soft); font-size:13px;">Не удалось загрузить комментарии.</p>`;
    }
  },

  commentHtml(comment) {
    const canManage = Session.ownsOrModerates(comment.author.id);
    return `
      <div class="comment-item" data-comment-id="${comment.id}">
        <div class="comment-avatar">${escapeHtml(initials(comment.author.name))}</div>
        <div class="comment-content">
          <div class="comment-top">
            <span class="comment-author">${escapeHtml(comment.author.name)}</span>
            <span class="comment-time">${formatDate(comment.created_at)}</span>
          </div>
          <div class="comment-view">
            <p class="comment-text">${escapeHtml(comment.text)}</p>
            ${canManage ? `
              <div class="comment-actions">
                <button data-comment-edit="${comment.id}">Изменить</button>
                <button class="danger" data-comment-delete="${comment.id}">Удалить</button>
              </div>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  },

  bindCommentActions(articleId) {
    document.querySelectorAll('[data-comment-edit]').forEach((btn) => {
      btn.addEventListener('click', () => this.openCommentEditor(btn.dataset.commentEdit, articleId));
    });
    document.querySelectorAll('[data-comment-delete]').forEach((btn) => {
      btn.addEventListener('click', () => this.handleCommentDelete(btn.dataset.commentDelete, articleId));
    });
  },

  openCommentEditor(commentId, articleId) {
    const item = document.querySelector(`[data-comment-id="${commentId}"] .comment-content`);
    const textEl = item.querySelector('.comment-text');
    const currentText = textEl.textContent;
    const viewBlock = item.querySelector('.comment-view');

    viewBlock.style.display = 'none';

    const editArea = document.createElement('div');
    editArea.className = 'comment-edit-area';
    editArea.innerHTML = `
      <textarea>${escapeHtml(currentText)}</textarea>
      <div class="comment-form-foot">
        <button class="btn btn-quiet btn-sm" data-cancel-edit>Отмена</button>
        <button class="btn btn-primary btn-sm" data-save-edit>Сохранить</button>
      </div>
    `;
    item.appendChild(editArea);

    editArea.querySelector('[data-cancel-edit]').addEventListener('click', () => {
      editArea.remove();
      viewBlock.style.display = '';
    });

    editArea.querySelector('[data-save-edit]').addEventListener('click', async () => {
      const newText = editArea.querySelector('textarea').value.trim();
      if (!newText) return;
      try {
        await CommentsApi.update(commentId, newText);
        Toast.success('Комментарий обновлён');
        this.loadComments(articleId);
      } catch (err) {
        Toast.error(err.message || 'Не удалось сохранить комментарий');
      }
    });
  },

  async handleCommentDelete(commentId, articleId) {
    if (!confirm('Удалить этот комментарий?')) return;
    try {
      await CommentsApi.remove(commentId);
      Toast.success('Комментарий удалён');
      this.loadComments(articleId);
    } catch (err) {
      Toast.error(err.message || 'Не удалось удалить комментарий');
    }
  },
};
