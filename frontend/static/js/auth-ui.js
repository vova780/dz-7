const AuthUI = {
  onAuthChange: null, 

  mount() {
    document.getElementById('loginBtn').addEventListener('click', () => this.openLogin());
    document.getElementById('registerBtn').addEventListener('click', () => this.openRegister());
    document.getElementById('logoutBtn').addEventListener('click', () => this.logout());
  },

  refreshChip() {
    const guestActions = document.getElementById('guestActions');
    const userChip = document.getElementById('userChip');

    if (Session.isLoggedIn()) {
      guestActions.style.display = 'none';
      userChip.style.display = 'flex';
      const roleTag = userChip.querySelector('.role-tag');
      const idLabel = userChip.querySelector('.user-id-label');
      const isMod = Session.isModerator();
      roleTag.textContent = isMod ? 'admin' : 'автор';
      roleTag.classList.toggle('mod', isMod);
      idLabel.textContent = `ID ${Session.user.id}`;
    } else {
      guestActions.style.display = 'flex';
      userChip.style.display = 'none';
    }
  },

  logout() {
    Session.logout();
    this.refreshChip();
    Toast.success('Вы вышли из аккаунта');
    if (this.onAuthChange) this.onAuthChange();
  },

  openLogin() {
    const body = `
      <form id="loginForm" novalidate>
        <div class="form-error" id="loginError"></div>
        <div class="field">
          <label for="loginEmail">Email</label>
          <input type="email" id="loginEmail" autocomplete="email" required />
        </div>
        <div class="field">
          <label for="loginPassword">Пароль</label>
          <input type="password" id="loginPassword" autocomplete="current-password" required />
        </div>
        <div class="auth-forgot">
          <button type="button" id="forgotLink">Забыли пароль?</button>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-close>Отмена</button>
          <button type="submit" class="btn btn-primary" id="loginSubmit">Войти</button>
        </div>
      </form>
      <p class="auth-switch">Нет аккаунта? <button type="button" id="switchToRegister">Зарегистрироваться</button></p>
    `;
    Modal.open('Вход в редакцию', body);

    document.getElementById('switchToRegister').addEventListener('click', () => this.openRegister());
    document.getElementById('forgotLink').addEventListener('click', () => this.openForgot());

    document.getElementById('loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('loginEmail').value.trim();
      const password = document.getElementById('loginPassword').value;
      const errBox = document.getElementById('loginError');
      const submitBtn = document.getElementById('loginSubmit');

      errBox.classList.remove('visible');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Входим…';

      try {
        const data = await AuthApi.login({ email, password });
        Auth.setToken(data.access_token);
        Session.init();
        this.refreshChip();
        Modal.close();
        Toast.success('Добро пожаловать обратно');
        if (this.onAuthChange) this.onAuthChange();
      } catch (err) {
        errBox.textContent = err.message || 'Не удалось войти';
        errBox.classList.add('visible');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Войти';
      }
    });
  },

  openRegister() {
    const body = `
      <form id="registerForm" novalidate>
        <div class="form-error" id="registerError"></div>
        <div class="field">
          <label for="regName">Имя</label>
          <input type="text" id="regName" autocomplete="name" required />
        </div>
        <div class="field">
          <label for="regEmail">Email</label>
          <input type="email" id="regEmail" autocomplete="email" required />
        </div>
        <div class="field">
          <label for="regPassword">Пароль</label>
          <input type="password" id="regPassword" autocomplete="new-password" required minlength="6" />
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-close>Отмена</button>
          <button type="submit" class="btn btn-primary" id="registerSubmit">Создать аккаунт</button>
        </div>
      </form>
      <p class="auth-switch">Уже есть аккаунт? <button type="button" id="switchToLogin">Войти</button></p>
    `;
    Modal.open('Регистрация', body);

    document.getElementById('switchToLogin').addEventListener('click', () => this.openLogin());

    document.getElementById('registerForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('regName').value.trim();
      const email = document.getElementById('regEmail').value.trim();
      const password = document.getElementById('regPassword').value;
      const errBox = document.getElementById('registerError');
      const submitBtn = document.getElementById('registerSubmit');

      errBox.classList.remove('visible');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Создаём…';

      try {
        await AuthApi.register({ name, email, password });
        const data = await AuthApi.login({ email, password });
        Auth.setToken(data.access_token);
        Session.init();
        this.refreshChip();
        Modal.close();
        Toast.success(`Добро пожаловать, ${name}`);
        if (this.onAuthChange) this.onAuthChange();
      } catch (err) {
        errBox.textContent = err.message || 'Не удалось зарегистрироваться';
        errBox.classList.add('visible');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Создать аккаунт';
      }
    });
  },

  openForgot() {
    const body = `
      <form id="forgotForm" novalidate>
        <div class="form-error" id="forgotError"></div>
        <p style="color:var(--ink-soft); font-size:13px; margin-bottom:16px; line-height:1.5;">
          Введите email — если аккаунт существует, токен для сброса пароля будет выведен в консоль сервера (учебный режим без отправки писем).
        </p>
        <div class="field">
          <label for="forgotEmail">Email</label>
          <input type="email" id="forgotEmail" required />
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-close>Отмена</button>
          <button type="submit" class="btn btn-primary" id="forgotSubmit">Отправить</button>
        </div>
      </form>
    `;
    Modal.open('Восстановление пароля', body);

    document.getElementById('forgotForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('forgotEmail').value.trim();
      const submitBtn = document.getElementById('forgotSubmit');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Отправляем…';
      try {
        await AuthApi.forgotPassword(email);
        Modal.close();
        Toast.success('Если email зарегистрирован — токен сброса в консоли сервера');
        this.openResetPassword();
      } catch (err) {
        const errBox = document.getElementById('forgotError');
        errBox.textContent = err.message || 'Ошибка запроса';
        errBox.classList.add('visible');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Отправить';
      }
    });
  },

  openResetPassword() {
    const body = `
      <form id="resetForm" novalidate>
        <div class="form-error" id="resetError"></div>
        <div class="field">
          <label for="resetToken">Токен сброса</label>
          <input type="text" id="resetToken" placeholder="вставьте токен из консоли сервера" required />
        </div>
        <div class="field">
          <label for="resetPassword">Новый пароль</label>
          <input type="password" id="resetPassword" required minlength="6" />
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-close>Отмена</button>
          <button type="submit" class="btn btn-primary" id="resetSubmit">Сбросить пароль</button>
        </div>
      </form>
    `;
    Modal.open('Новый пароль', body);

    document.getElementById('resetForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const token = document.getElementById('resetToken').value.trim();
      const new_password = document.getElementById('resetPassword').value;
      const submitBtn = document.getElementById('resetSubmit');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Сохраняем…';
      try {
        await AuthApi.resetPassword({ token, new_password });
        Modal.close();
        Toast.success('Пароль обновлён. Теперь войдите с новым паролем');
        this.openLogin();
      } catch (err) {
        const errBox = document.getElementById('resetError');
        errBox.textContent = err.message || 'Неверный или истёкший токен';
        errBox.classList.add('visible');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Сбросить пароль';
      }
    });
  },

  requireLogin(message = 'Войдите, чтобы выполнить это действие') {
    Toast.error(message);
    this.openLogin();
  },
};
