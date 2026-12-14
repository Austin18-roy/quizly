/* QUIZLY — Shared Tailwind Config, REST API Client, Session Management & UI Helpers */
globalThis.tailwind = globalThis.tailwind || {};
globalThis.tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'primary': '#6D28D9',
        'on-primary': '#FFFFFF',
        'primary-hover': '#5B21B6',
        'primary-container': '#F3E8FF',
        'on-primary-container': '#4C1D95',
        'secondary': '#9333EA',
        'on-secondary': '#FFFFFF',
        'secondary-container': '#EFE7FF',
        'on-secondary-container': '#1F1633',
        'surface': '#FFFFFF',
        'on-surface': '#1F1633',
        'surface-secondary': '#F5F0FF',
        'surface-container-low': '#F5F0FF',
        'surface-container': '#EFE7FF',
        'surface-container-high': '#E9DFF7',
        'on-surface-variant': '#716783',
        'outline': '#716783',
        'outline-variant': '#E9DFF7',
        'success': '#16A34A',
        'on-success': '#FFFFFF',
        'success-container': '#DCFCE7',
        'on-success-container': '#14532D',
        'warning': '#D97706',
        'on-warning': '#FFFFFF',
        'warning-container': '#FEF3C7',
        'on-warning-container': '#78350F',
        'error': '#DC2626',
        'on-error': '#FFFFFF',
        'error-container': '#FEE2E2',
        'on-error-container': '#7F1D1D',
      },
      borderRadius: {
        'sm': '4px',
        'DEFAULT': '8px',
        'md': '12px',
        'lg': '16px',
        'xl': '24px',
        'full': '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '16px',
        'gutter-lg': '24px',
        'gutter-xl': '32px',
        'section': '48px',
        'page-margin': '24px',
      },
      fontFamily: {
        'display': ['"Inter"', 'sans-serif'],
        'headline': ['"Inter"', 'sans-serif'],
        'title': ['"Inter"', 'sans-serif'],
        'body': ['"Inter"', 'sans-serif'],
        'label': ['"Inter"', 'sans-serif'],
        'mono': ['"Red Hat Mono"', 'monospace'],
      },
      fontSize: {
        'display-lg': ['48px', { lineHeight: '56px', letterSpacing: '-1px', fontWeight: '700' }],
        'display-lg-mobile': ['32px', { lineHeight: '38px', letterSpacing: '-0.5px', fontWeight: '700' }],
        'headline-lg': ['32px', { lineHeight: '40px', letterSpacing: '-0.5px', fontWeight: '700' }],
        'headline-md': ['24px', { lineHeight: '32px', letterSpacing: '-0.25px', fontWeight: '600' }],
        'headline-sm': ['20px', { lineHeight: '28px', letterSpacing: '-0.2px', fontWeight: '600' }],
        'title-md': ['16px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '600' }],
        'body-lg': ['18px', { lineHeight: '28px', letterSpacing: '0px', fontWeight: '400' }],
        'body-md': ['14px', { lineHeight: '22px', letterSpacing: '0px', fontWeight: '400' }],
        'body-sm': ['12px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '400' }],
        'label-lg': ['14px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '500' }],
        'label-md': ['12px', { lineHeight: '16px', letterSpacing: '0.2px', fontWeight: '500' }],
        'label-sm': ['11px', { lineHeight: '16px', letterSpacing: '0.4px', fontWeight: '600' }],
        'mono-lg': ['18px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '600' }],
        'mono-md': ['14px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '500' }],
      },
      transitionDuration: {
        'state-change': '150ms',
        'surface-enter': '200ms',
        'surface-exit': '150ms',
      },
      transitionDelay: {
        'state-change': '0ms',
        'surface-enter': '0ms',
        'surface-exit': '0ms',
      },
      transitionTimingFunction: {
        'state-change': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
        'surface-exit': 'cubic-bezier(0.3, 0, 1, 1)',
      },
    },
  },
};

(function (global) {
  'use strict';

  var TOKEN_KEY = 'quizly_token_v1';
  var USER_KEY = 'quizly_user_v1';
  var API_BASE = '/api';

  function getStoredToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || null;
    } catch (e) {
      return null;
    }
  }

  function getStoredUser() {
    try {
      var raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveAuth(token, user) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    } catch (e) {
      console.warn('Unable to store authentication session:', e);
    }
  }

  function clearAuth() {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } catch (e) {
      // ignore storage errors
    }
  }

  function redirectToLogin(reason) {
    var currentFile = window.location.pathname.split('/').pop() || 'dashboard.html';
    var isAdminRoute = currentFile.indexOf('admin-') === 0;
    var loginPage = isAdminRoute ? 'admin-login.html' : 'login.html';
    var search = window.location.search || '';
    var qs = '?redirect=' + encodeURIComponent(currentFile + search);
    if (reason) qs += '&reason=' + encodeURIComponent(reason);
    window.location.replace(loginPage + qs);
  }

  async function request(path, options) {
    var opts = options || {};
    var headers = Object.assign({ 'Accept': 'application/json' }, opts.headers || {});
    if (opts.body !== undefined && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    var token = getStoredToken();
    if (token && !opts.skipAuth) {
      headers['Authorization'] = 'Bearer ' + token;
    }

    var response;
    try {
      response = await fetch(API_BASE + path, {
        method: opts.method || 'GET',
        headers: headers,
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined
      });
    } catch (networkErr) {
      throw new Error('Unable to reach the server. Please verify your connection and try again.');
    }

    var data = null;
    var text = await response.text();
    if (text) {
      try {
        data = JSON.parse(text);
      } catch (parseErr) {
        data = null;
      }
    }

    if (!response.ok) {
      if (response.status === 401 && !opts.skipAuthRedirect) {
        var wasLoggedIn = Boolean(getStoredToken());
        clearAuth();
        if (wasLoggedIn) {
          redirectToLogin(data && data.code === 'TOKEN_EXPIRED' ? 'expired' : 'unauthorized');
        }
      }
      var err = new Error((data && data.message) || ('Request failed with status ' + response.status));
      err.status = response.status;
      err.data = data;
      throw err;
    }

    return data;
  }

  function buildQuery(params) {
    var sp = new URLSearchParams();
    Object.keys(params || {}).forEach(function (k) {
      var val = params[k];
      if (val !== undefined && val !== null && val !== '') {
        sp.set(k, String(val));
      }
    });
    var qs = sp.toString();
    return qs ? '?' + qs : '';
  }

  var api = {
    getToken: getStoredToken,

    getCurrentUserSync: function () {
      if (!getStoredToken()) return null;
      return getStoredUser();
    },

    refreshSession: async function () {
      if (!getStoredToken()) return null;
      try {
        var data = await request('/auth/me', { skipAuthRedirect: true });
        if (data && data.user) {
          saveAuth(getStoredToken(), data.user);
          return data.user;
        }
        return null;
      } catch (err) {
        if (err.status === 401 || err.status === 403) {
          clearAuth();
        }
        throw err;
      }
    },

    login: async function (email, password, requiredRole) {
      var endpoint = requiredRole === 'admin' ? '/auth/admin/login' : '/auth/login';
      var data = await request(endpoint, {
        method: 'POST',
        skipAuth: true,
        skipAuthRedirect: true,
        body: { email: email, password: password }
      });
      saveAuth(data.token, data.user);
      return data.user;
    },

    register: async function (payload) {
      var data = await request('/auth/register', {
        method: 'POST',
        skipAuth: true,
        skipAuthRedirect: true,
        body: payload
      });
      saveAuth(data.token, data.user);
      return data.user;
    },

    logout: async function () {
      clearAuth();
      return true;
    },

    getProfile: async function () {
      return request('/profile');
    },

    updateProfile: async function (payload) {
      var data = await request('/profile', {
        method: 'PUT',
        body: payload
      });
      if (data && data.user) {
        saveAuth(getStoredToken(), data.user);
      }
      return data.user;
    },

    updatePassword: async function (payload) {
      return request('/profile/password', {
        method: 'PUT',
        body: payload
      });
    },

    getCategories: async function (filters) {
      var f = filters || {};
      var qs = buildQuery({
        includeInactive: f.includeInactive ? 'true' : undefined,
        difficulty: f.difficulty && f.difficulty !== 'all' ? f.difficulty : undefined,
        search: f.search ? f.search.trim() : undefined
      });
      var data = await request('/categories' + qs);
      return data.categories || [];
    },

    createCategory: async function (payload) {
      var data = await request('/categories', { method: 'POST', body: payload });
      return data.category;
    },

    updateCategory: async function (id, payload) {
      var data = await request('/categories/' + encodeURIComponent(id), { method: 'PUT', body: payload });
      return data.category;
    },

    deleteCategory: async function (id) {
      return request('/categories/' + encodeURIComponent(id), { method: 'DELETE' });
    },

    getQuestions: async function (filters) {
      var f = filters || {};
      var qs = buildQuery({
        categoryId: f.categoryId && f.categoryId !== 'all' ? f.categoryId : undefined,
        search: f.search ? f.search.trim() : undefined
      });
      var data = await request('/questions' + qs);
      return data.questions || [];
    },

    createQuestion: async function (payload) {
      var data = await request('/questions', { method: 'POST', body: payload });
      return data.question;
    },

    updateQuestion: async function (id, payload) {
      var data = await request('/questions/' + encodeURIComponent(id), { method: 'PUT', body: payload });
      return data.question;
    },

    deleteQuestion: async function (id) {
      return request('/questions/' + encodeURIComponent(id), { method: 'DELETE' });
    },

    startQuiz: async function (categoryId) {
      return request('/quiz/start', {
        method: 'POST',
        body: { categoryId: categoryId }
      });
    },

    submitQuiz: async function (payload) {
      return request('/quiz/submit', {
        method: 'POST',
        body: {
          attemptId: payload.attemptId,
          answers: payload.answers
        }
      });
    },

    getAttemptById: async function (attemptId) {
      return request('/results/' + encodeURIComponent(attemptId));
    },

    getHistory: async function (filters) {
      var f = filters || {};
      var qs = buildQuery({
        categoryId: f.categoryId && f.categoryId !== 'all' ? f.categoryId : undefined,
        status: f.status && f.status !== 'all' ? f.status : undefined,
        search: f.search ? f.search.trim() : undefined
      });
      return request('/history' + qs);
    },

    getLeaderboard: async function (filters) {
      var f = filters || {};
      var qs = buildQuery({
        categoryId: f.categoryId && f.categoryId !== 'all' ? f.categoryId : undefined,
        search: f.search ? f.search.trim() : undefined
      });
      var data = await request('/leaderboard' + qs);
      return data.leaderboard || [];
    },

    getAdminStats: async function () {
      var data = await request('/admin/stats');
      return data.stats;
    },

    getUsers: async function (filters) {
      var f = filters || {};
      var qs = buildQuery({
        role: f.role && f.role !== 'all' ? f.role : undefined,
        status: f.status && f.status !== 'all' ? f.status : undefined,
        search: f.search ? f.search.trim() : undefined
      });
      var data = await request('/admin/users' + qs);
      return data.users || [];
    },

    toggleUserStatus: async function (userId) {
      var data = await request('/admin/users/' + encodeURIComponent(userId) + '/status', { method: 'PATCH' });
      return data.user;
    },

    getAdminResults: async function (filters) {
      var f = filters || {};
      var qs = buildQuery({
        categoryId: f.categoryId && f.categoryId !== 'all' ? f.categoryId : undefined,
        status: f.status && f.status !== 'all' ? f.status : undefined,
        search: f.search ? f.search.trim() : undefined
      });
      var data = await request('/results' + qs);
      return data.results || [];
    },

    deleteAttempt: async function (attemptId) {
      return request('/results/' + encodeURIComponent(attemptId), { method: 'DELETE' });
    }
  };

  var ui = {
    escapeHtml: function (str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },

    getInitials: function (name) {
      var parts = String(name || 'QZ').trim().split(/\s+/);
      if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    },

    formatDate: function (iso) {
      try {
        return new Intl.DateTimeFormat('en-US', {
          month: 'short',
          day: '2-digit',
          year: 'numeric'
        }).format(new Date(iso));
      } catch (e) {
        return String(iso || '');
      }
    },

    formatDuration: function (seconds) {
      var s = Math.max(0, Number(seconds) || 0);
      var mins = Math.floor(s / 60);
      var rem = s % 60;
      return String(mins).padStart(2, '0') + ':' + String(rem).padStart(2, '0');
    },

    difficultyBadgeClass: function (difficulty) {
      switch (difficulty) {
        case 'Beginner':
          return 'bg-success-container text-on-success-container';
        case 'Intermediate':
          return 'bg-warning-container text-on-warning-container';
        case 'Advanced':
          return 'bg-error-container text-on-error-container';
        default:
          return 'bg-surface-secondary text-on-primary-container';
      }
    },

    toast: function (message, type) {
      var region = document.getElementById('quizly-toast-region');
      if (!region) {
        region = document.createElement('div');
        region.id = 'quizly-toast-region';
        region.setAttribute('aria-live', 'polite');
        region.setAttribute('aria-atomic', 'true');
        document.body.appendChild(region);
      }
      var variant = type || 'info';
      var iconName = variant === 'success' ? 'check_circle' : variant === 'error' ? 'error' : variant === 'warning' ? 'warning' : 'info';
      var toastEl = document.createElement('div');
      toastEl.className = 'quizly-toast quizly-toast--' + variant;
      toastEl.setAttribute('role', 'status');

      var icon = document.createElement('span');
      icon.className = 'material-symbols-outlined text-title-md shrink-0';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = iconName;

      var text = document.createElement('span');
      text.className = 'flex-1 font-label text-label-md';
      text.textContent = message;

      var closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.setAttribute('aria-label', 'Dismiss notification');
      closeBtn.className = 'inline-flex items-center justify-center w-5 h-5 rounded opacity-70 hover:opacity-100';
      closeBtn.innerHTML = '<span class="material-symbols-outlined text-label-lg" aria-hidden="true">close</span>';
      closeBtn.addEventListener('click', function () {
        toastEl.remove();
      });

      toastEl.appendChild(icon);
      toastEl.appendChild(text);
      toastEl.appendChild(closeBtn);
      region.appendChild(toastEl);

      setTimeout(function () {
        if (toastEl.parentNode) toastEl.remove();
      }, 4200);
    },

    setButtonLoading: function (btn, isLoading, loadingLabel) {
      if (!btn) return;
      if (isLoading) {
        if (!btn.dataset.originalHtml) {
          btn.dataset.originalHtml = btn.innerHTML;
        }
        btn.disabled = true;
        btn.setAttribute('aria-busy', 'true');
        btn.innerHTML = '<span class="quizly-spinner" aria-hidden="true"></span><span>' + ui.escapeHtml(loadingLabel || 'Loading...') + '</span>';
      } else {
        btn.disabled = false;
        btn.removeAttribute('aria-busy');
        if (btn.dataset.originalHtml) {
          btn.innerHTML = btn.dataset.originalHtml;
        }
      }
    },

    setFieldError: function (inputEl, message) {
      if (!inputEl) return;
      inputEl.classList.add('is-invalid');
      inputEl.setAttribute('aria-invalid', 'true');
      var container = inputEl.closest('.form-group') || inputEl.parentElement;
      if (!container) return;
      var existing = container.querySelector('.field-error');
      if (!existing) {
        existing = document.createElement('p');
        existing.className = 'field-error';
        existing.id = (inputEl.id || 'field') + '-error';
        container.appendChild(existing);
      }
      inputEl.setAttribute('aria-describedby', existing.id);
      existing.textContent = message;
    },

    clearFieldError: function (inputEl) {
      if (!inputEl) return;
      inputEl.classList.remove('is-invalid');
      inputEl.removeAttribute('aria-invalid');
      inputEl.removeAttribute('aria-describedby');
      var container = inputEl.closest('.form-group') || inputEl.parentElement;
      if (!container) return;
      var existing = container.querySelector('.field-error');
      if (existing) existing.remove();
    },

    clearFormErrors: function (formEl) {
      if (!formEl) return;
      formEl.querySelectorAll('.is-invalid').forEach(function (el) {
        el.classList.remove('is-invalid');
        el.removeAttribute('aria-invalid');
        el.removeAttribute('aria-describedby');
      });
      formEl.querySelectorAll('.field-error').forEach(function (el) {
        el.remove();
      });
      var banner = formEl.querySelector('[data-form-error]');
      if (banner) banner.setAttribute('hidden', '');
    },

    showFormBannerError: function (formEl, message) {
      if (!formEl) return;
      var banner = formEl.querySelector('[data-form-error]');
      if (!banner) return;
      var msgEl = banner.querySelector('[data-form-error-text]') || banner;
      msgEl.textContent = message;
      banner.removeAttribute('hidden');
    },

    requireAuth: function (requiredRole) {
      var user = api.getCurrentUserSync();
      var currentPath = window.location.pathname.split('/').pop() || 'dashboard.html';
      var search = window.location.search || '';
      if (!user) {
        var loginPage = requiredRole === 'admin' ? 'admin-login.html' : 'login.html';
        window.location.replace(loginPage + '?redirect=' + encodeURIComponent(currentPath + search));
        return null;
      }
      if (requiredRole && user.role !== requiredRole) {
        window.location.replace(requiredRole === 'admin' ? 'admin-login.html' : 'admin-dashboard.html');
        return null;
      }

      // Verify token with backend in background so expired tokens are caught immediately
      api.refreshSession().then(function (freshUser) {
        if (!freshUser) {
          redirectToLogin('expired');
          return;
        }
        if (requiredRole && freshUser.role !== requiredRole) {
          window.location.replace(requiredRole === 'admin' ? 'admin-login.html' : 'admin-dashboard.html');
          return;
        }
        ui.hydrateSidebarUser(freshUser);
      }).catch(function () {
        redirectToLogin('expired');
      });

      return user;
    },

    hydrateSidebarUser: function (user) {
      var initialsEl = document.getElementById('sidebar-user-initials');
      var nameEl = document.getElementById('sidebar-user-name');
      var emailEl = document.getElementById('sidebar-user-email');
      var guestActions = document.getElementById('sidebar-guest-actions');
      var userFooter = document.getElementById('sidebar-user-footer');

      if (user) {
        if (initialsEl) initialsEl.textContent = ui.getInitials(user.name);
        if (nameEl) nameEl.textContent = user.name;
        if (emailEl) emailEl.textContent = user.email;
        if (userFooter) userFooter.removeAttribute('hidden');
        if (guestActions) guestActions.setAttribute('hidden', '');
      } else if (guestActions && userFooter) {
        userFooter.setAttribute('hidden', '');
        guestActions.removeAttribute('hidden');
      }
    },

    initMobileNav: function () {
      var toggle = document.getElementById('mobile-nav-toggle');
      var menu = document.getElementById('mobile-nav-menu');
      if (!toggle || !menu) return;

      toggle.addEventListener('click', function () {
        var isHidden = menu.hasAttribute('hidden');
        if (isHidden) {
          menu.removeAttribute('hidden');
          toggle.setAttribute('aria-expanded', 'true');
        } else {
          menu.setAttribute('hidden', '');
          toggle.setAttribute('aria-expanded', 'false');
        }
      });

      menu.querySelectorAll('a').forEach(function (link) {
        link.addEventListener('click', function () {
          menu.setAttribute('hidden', '');
          toggle.setAttribute('aria-expanded', 'false');
        });
      });

      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !menu.hasAttribute('hidden')) {
          menu.setAttribute('hidden', '');
          toggle.setAttribute('aria-expanded', 'false');
        }
      });
    },

    initSidebar: function () {
      var sidebar = document.getElementById('app-sidebar');
      var backdrop = document.getElementById('sidebar-backdrop');
      var openBtn = document.getElementById('sidebar-open');
      var closeBtn = document.getElementById('sidebar-close');

      function openSidebar() {
        if (!sidebar || !backdrop) return;
        sidebar.classList.remove('-translate-x-full');
        backdrop.removeAttribute('hidden');
        if (openBtn) openBtn.setAttribute('aria-expanded', 'true');
      }

      function closeSidebar() {
        if (!sidebar || !backdrop) return;
        sidebar.classList.add('-translate-x-full');
        backdrop.setAttribute('hidden', '');
        if (openBtn) openBtn.setAttribute('aria-expanded', 'false');
      }

      if (openBtn) openBtn.addEventListener('click', openSidebar);
      if (closeBtn) closeBtn.addEventListener('click', closeSidebar);
      if (backdrop) backdrop.addEventListener('click', closeSidebar);

      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && backdrop && !backdrop.hasAttribute('hidden')) {
          closeSidebar();
        }
      });

      ui.hydrateSidebarUser(api.getCurrentUserSync());

      var logoutBtn = document.getElementById('sidebar-logout-btn');
      if (logoutBtn) {
        logoutBtn.addEventListener('click', async function (e) {
          e.preventDefault();
          var isAdminPage = logoutBtn.dataset.role === 'admin';
          await api.logout();
          window.location.href = isAdminPage ? 'admin-login.html' : 'login.html';
        });
      }
    }
  };

  global.Quizly = {
    api: api,
    ui: ui
  };

  document.addEventListener('DOMContentLoaded', function () {
    ui.initMobileNav();
    ui.initSidebar();
  });
})(window);
