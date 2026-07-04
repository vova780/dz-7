const AdminUI = {
  users: [],

  mount() {
    document.getElementById('adminPanelBtn').addEventListener('click', () => this.open());
  },

  refreshVisibility() {
    const btn = document.getElementById('adminPanelBtn');
    btn.style.display = Session.isModerator() ? 'inline-flex' : 'none';
  },

  async open() {
    Modal.open('Админ-панель · Пользователи', this.shellHtml(), { wide: true });
    await this.loadUsers();
  },

  shellHtml() {
    return `
      <div class="admin-toolbar">
        <input type="text" id="adminSearch" placeholder="Поиск по имени или email…" />
        <span class="admin-count" id="adminCount">—</span>
      </div>
      <div id="adminUserList" class="admin-user-list">${this.skeletonHtml()}</div>
    `;
  },

  skeletonHtml() {
    return Array.from({ length: 3 }).map(() => `
      <div class="admin-row">
        <div class="skel-block" style="width:36px;height:36px;border-radius:50%;"></div>
        <div style="flex:1;">
          <div class="skel-block skel-line" style="width:140px;"></div>
          <div class="skel-block skel-line" style="width:200px; height:11px;"></div>
        </div>
      </div>
    `).join('');
  },

  async loadUsers() {
    const listEl = document.getElementById('adminUserList');
    if (!listEl) return;
    try {
      this.users = await AdminApi.listUsers();
      this.renderList(this.users);
      this.bindSearch();
    } catch (err) {
      listEl.innerHTML = `<p style="color:var(--danger); font-size:13px;">${escapeHtml(err.message || 'Не удалось загрузить пользователей')}</p>`;
    }
  },

  bindSearch() {
    const input = document.getElementById('adminSearch');
    if (!input) return;
    input.addEventListener('input', debounce((e) => {
      const q = e.target.value.trim().toLowerCase();
      const filtered = this.users.filter(
        (u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
      );
      this.renderList(filtered);
    }, 200));
  },

  renderList(users) {
    const listEl = document.getElementById('adminUserList');
    const countEl = document.getElementById('adminCount');
    countEl.textContent = `${users.length} ${pluralizeUsers(users.length)}`;

    if (!users.length) {
      listEl.innerHTML = `<p style="color:var(--ink-soft); font-size:13px; padding:20px 0;">Никого не найдено.</p>`;
      return;
    }

    listEl.innerHTML = users.map((u) => this.rowHtml(u)).join('');

    listEl.querySelectorAll('[data-edit-user]').forEach((btn) => {
      btn.addEventListener('click', () => this.openEditUser(btn.dataset.editUser));
    });
    listEl.querySelectorAll('[data-reset-pw]').forEach((btn) => {
      btn.addEventListener('click', () => this.openResetPassword(btn.dataset.resetPw));
    });
    listEl.querySelectorAll('[data-delete-user]').forEach((btn) => {
      btn.addEventListener('click', () => this.handleDeleteUser(btn.dataset.deleteUser));
    });
  },

  rowHtml(user) {
    const isMod = user.role === 'moderator';
    const isSelf = Session.user && Session.user.id === user.id;
    return `
      <div class="admin-row" data-user-row="${user.id}">
        <div class="comment-avatar">${escapeHtml(initials(user.name))}</div>
        <div class="admin-row-info">
          <div class="admin-row-top">
            <span class="admin-row-name">${escapeHtml(user.name)}</span>
            <span class="role-tag ${isMod ? 'mod' : ''}" style="position:static;">${isMod ? 'admin' : 'автор'}</span>
            ${isSelf ? '<span class="admin-self-tag">это вы</span>' : ''}
          </div>
          <div class="admin-row-email">${escapeHtml(user.email)} · ID ${user.id} · с ${formatDate(user.created_at)}</div>
        </div>
        <div class="admin-row-actions">
          <button class="btn-icon btn-sm" data-edit-user="${user.id}" title="Изменить данные" aria-label="Изменить данные">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 013 3L12 15l-4 1 1-4z"/></svg>
          </button>
          <button class="btn-icon btn-sm" data-reset-pw="${user.id}" title="Сменить пароль" aria-label="Сменить пароль">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>
          </button>
          <button class="btn-icon btn-sm" data-delete-user="${user.id}" title="Удалить пользователя" aria-label="Удалить пользователя" ${isSelf ? 'disabled' : ''}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6h14z"/></svg>
          </button>
        </div>
      </div>
    `;
  },

  openEditUser(userId) {
    const user = this.users.find((u) => String(u.id) === String(userId));
    if (!user) return;
    const isSelf = Session.user && Session.user.id === user.id;

    const body = `
      <form id="editUserForm" novalidate>
        <div class="form-error" id="editUserError"></div>
        <div class="field">
          <label for="editUserName">Имя</label>
          <input type="text" id="editUserName" value="${escapeHtml(user.name)}" required />
        </div>
        <div class="field">
          <label for="editUserEmail">Email</label>
          <input type="email" id="editUserEmail" value="${escapeHtml(user.email)}" required />
        </div>
        <div class="field">
          <label for="editUserRole">Роль</label>
          <select id="editUserRole" ${isSelf && user.role === 'moderator' ? 'disabled' : ''}>
            <option value="user" ${user.role === 'user' ? 'selected' : ''}>Автор (user)</option>
            <option value="moderator" ${user.role === 'moderator' ? 'selected' : ''}>admin</option>
          </select>
          ${isSelf && user.role === 'moderator' ? '<p class="field-hint">Нельзя понизить себя в правах через интерфейс — попросите другого админа.</p>' : ''}
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-close>Отмена</button>
          <button type="submit" class="btn btn-primary" id="editUserSubmit">Сохранить</button>
        </div>
      </form>
    `;
    Modal.open(`Изменить пользователя #${user.id}`, body);

    document.getElementById('editUserForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = document.getElementById('editUserError');
      const submitBtn = document.getElementById('editUserSubmit');
      errBox.classList.remove('visible');

      const patch = {
        name: document.getElementById('editUserName').value.trim(),
        email: document.getElementById('editUserEmail').value.trim(),
      };
      const roleSelect = document.getElementById('editUserRole');
      if (!roleSelect.disabled) patch.role = roleSelect.value;

      submitBtn.disabled = true;
      submitBtn.textContent = 'Сохраняем…';

      try {
        await AdminApi.updateUser(user.id, patch);
        Toast.success('Данные пользователя обновлены');
        Modal.close();
        this.open();
      } catch (err) {
        errBox.textContent = err.message || 'Не удалось сохранить изменения';
        errBox.classList.add('visible');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Сохранить';
      }
    });
  },

  openResetPassword(userId) {
    const user = this.users.find((u) => String(u.id) === String(userId));
    if (!user) return;

    const body = `
      <form id="adminResetPwForm" novalidate>
        <div class="form-error" id="adminResetPwError"></div>
        <p style="color:var(--ink-soft); font-size:13px; margin-bottom:16px; line-height:1.5;">
          Новый пароль для <strong style="color:var(--paper);">${escapeHtml(user.name)}</strong> (${escapeHtml(user.email)}). Старый пароль знать не нужно.
        </p>
        <div class="field">
          <label for="adminNewPw">Новый пароль</label>
          <input type="password" id="adminNewPw" required minlength="6" />
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-close>Отмена</button>
          <button type="submit" class="btn btn-primary" id="adminResetPwSubmit">Сменить пароль</button>
        </div>
      </form>
    `;
    Modal.open('Сброс пароля', body);

    document.getElementById('adminResetPwForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = document.getElementById('adminResetPwError');
      const submitBtn = document.getElementById('adminResetPwSubmit');
      const newPw = document.getElementById('adminNewPw').value;
      errBox.classList.remove('visible');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Сохраняем…';

      try {
        await AdminApi.resetPassword(user.id, newPw);
        Toast.success('Пароль обновлён');
        Modal.close();
        this.open();
      } catch (err) {
        errBox.textContent = err.message || 'Не удалось сменить пароль';
        errBox.classList.add('visible');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Сменить пароль';
      }
    });
  },

  async handleDeleteUser(userId) {
    const user = this.users.find((u) => String(u.id) === String(userId));
    if (!user) return;
    if (!confirm(`Удалить пользователя «${user.name}» (${user.email})? Все его статьи и комментарии будут удалены без возможности восстановления.`)) return;

    try {
      await AdminApi.deleteUser(userId);
      Toast.success('Пользователь удалён');
      this.open();
    } catch (err) {
      Toast.error(err.message || 'Не удалось удалить пользователя');
    }
  },
};

function pluralizeUsers(n) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return 'пользователь';
  if ([2, 3, 4].includes(mod10) && ![12, 13, 14].includes(mod100)) return 'пользователя';
  return 'пользователей';
}
