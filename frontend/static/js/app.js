const Router = {
  mount() {
    window.addEventListener('hashchange', () => this.handle());
    this.handle();
  },

  handle() {
    const hash = window.location.hash || '#/';
    const feedView = document.getElementById('feedView');
    const view = document.getElementById('view');

    const articleMatch = hash.match(/^#\/article\/(\d+)/);

    if (articleMatch) {
      feedView.style.display = 'none';
      view.style.display = 'block';
      ArticleDetail.render(articleMatch[1]);
    } else {
      view.style.display = 'none';
      feedView.style.display = '';
      view.innerHTML = '';
    }
  },
};

document.addEventListener('DOMContentLoaded', () => {
  Toast.init();
  Modal.init();
  Session.init();

  AuthUI.mount();
  AuthUI.refreshChip();
  AuthUI.onAuthChange = () => {
    Router.handle();
    Feed.load();
    AdminUI.refreshVisibility();
  };

  AdminUI.mount();
  AdminUI.refreshVisibility();

  Feed.mount();
  Router.mount();
});
