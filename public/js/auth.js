/* QUIZLY — Landing & Authentication Page Logic */
(function (global) {
  'use strict';

  var Quizly = global.Quizly;
  var api = Quizly.api;
  var ui = Quizly.ui;

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
  }

  function getRedirectTarget(defaultPage) {
    var params = new URLSearchParams(window.location.search);
    var target = params.get('redirect');
    if (target && /^[a-zA-Z0-9._-]+\.html(\?.*)?$/.test(target)) {
      return target;
    }
    return defaultPage;
  }

  function initPasswordToggles() {
    document.querySelectorAll('[data-toggle-password]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var targetId = btn.getAttribute('data-toggle-password');
        var input = document.getElementById(targetId);
        if (!input) return;
        var isHidden = input.type === 'password';
        input.type = isHidden ? 'text' : 'password';
        btn.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
        var icon = btn.querySelector('.material-symbols-outlined');
        if (icon) icon.textContent = isHidden ? 'visibility_off' : 'visibility';
      });
    });
  }

  function initLandingPage() {
    var page = document.body.dataset.page;
    if (page !== 'landing') return;

    var previewButtons = document.querySelectorAll('[data-preview-opt]');
    var previewFeedback = document.getElementById('hero-preview-feedback');
    previewButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var opt = btn.getAttribute('data-preview-opt');
        previewButtons.forEach(function (b) {
          b.className = 'w-full text-left px-gutter-md py-3 rounded border border-outline-variant bg-surface hover:border-primary/50 flex items-center justify-between gap-gutter-sm transition-colors duration-state-change ease-state-change';
          var icon = b.querySelector('.material-symbols-outlined');
          if (icon) icon.remove();
          var label = b.querySelector('span');
          if (label) label.className = 'font-body text-body-md text-on-surface';
        });
        btn.className = 'w-full text-left px-gutter-md py-3 rounded border border-primary bg-surface-secondary flex items-center justify-between gap-gutter-sm transition-colors duration-state-change ease-state-change';
        var activeLabel = btn.querySelector('span');
        if (activeLabel) activeLabel.className = 'font-label text-label-lg text-on-primary-container';
        var check = document.createElement('span');
        check.className = 'material-symbols-outlined text-primary text-title-md';
        check.setAttribute('aria-hidden', 'true');
        check.textContent = opt === 'b' ? 'check_circle' : 'radio_button_checked';
        btn.appendChild(check);

        if (previewFeedback) {
          if (opt === 'b') {
            previewFeedback.className = 'text-body-sm font-label text-success';
            previewFeedback.textContent = 'Correct — 201 Created confirms a new resource was created.';
          } else {
            previewFeedback.className = 'text-body-sm font-label text-on-surface-variant';
            previewFeedback.textContent = 'Good try — hint: 201 indicates resource creation.';
          }
        }
      });
    });

    var currentUser = api.getCurrentUserSync();
    var guestAuth = document.getElementById('landing-auth-guest');
    var userAuth = document.getElementById('landing-auth-user');
    var mobileGuest = document.getElementById('mobile-auth-guest');
    var mobileUser = document.getElementById('mobile-auth-user');
    if (currentUser) {
      var dashHref = currentUser.role === 'admin' ? 'admin-dashboard.html' : 'dashboard.html';
      if (guestAuth) guestAuth.setAttribute('hidden', '');
      if (userAuth) {
        userAuth.removeAttribute('hidden');
        var dashLink = userAuth.querySelector('[data-dash-link]');
        if (dashLink) dashLink.href = dashHref;
      }
      if (mobileGuest) mobileGuest.setAttribute('hidden', '');
      if (mobileUser) {
        mobileUser.removeAttribute('hidden');
        var mDash = mobileUser.querySelector('[data-dash-link]');
        if (mDash) mDash.href = dashHref;
      }
    }

    var grid = document.getElementById('landing-categories-grid');
    if (grid) {
      api.getCategories().then(function (categories) {
        if (!categories.length) {
          grid.innerHTML =
            '<div class="col-span-full p-gutter-lg rounded-md bg-surface border border-outline-variant text-center">' +
              '<p class="font-body text-body-md text-on-surface-variant">No quiz categories published yet.</p>' +
            '</div>';
          return;
        }
        grid.innerHTML = categories.slice(0, 3).map(function (cat) {
          var badgeClass = ui.difficultyBadgeClass(cat.difficulty);
          return (
            '<article data-component-id="card-action" data-component-type="card" data-component-variant="action" class="h-full p-gutter-lg rounded-md bg-surface border border-outline-variant shadow-sm flex flex-col justify-between gap-gutter-md">' +
              '<div class="flex flex-col gap-gutter-sm">' +
                '<header class="flex items-start justify-between gap-gutter-sm">' +
                  '<div class="w-10 h-10 rounded bg-surface-secondary text-primary inline-flex items-center justify-center" aria-hidden="true">' +
                    '<span class="material-symbols-outlined text-headline-sm">' + ui.escapeHtml(cat.icon || 'quiz') + '</span>' +
                  '</div>' +
                  '<span class="px-2.5 py-1 rounded-full ' + badgeClass + ' font-label text-label-sm">' + ui.escapeHtml(cat.difficulty) + '</span>' +
                '</header>' +
                '<div>' +
                  '<h3 class="font-title text-title-md text-on-surface mb-1">' + ui.escapeHtml(cat.name) + '</h3>' +
                  '<p class="font-body text-body-md text-on-surface-variant text-pretty">' + ui.escapeHtml(cat.description) + '</p>' +
                '</div>' +
              '</div>' +
              '<footer class="pt-gutter-sm border-t border-outline-variant flex items-center justify-between gap-gutter-sm">' +
                '<span class="font-label text-label-md text-on-surface-variant tabular-nums">' + cat.questionCount + ' Questions</span>' +
                '<a href="quiz.html?category=' + encodeURIComponent(cat.slug) + '" class="inline-flex items-center justify-center px-gutter-md py-2 rounded bg-primary text-on-primary hover:bg-primary-hover transition-colors duration-state-change ease-state-change">' +
                  '<span class="font-label text-label-lg">Start Quiz</span>' +
                '</a>' +
              '</footer>' +
            '</article>'
          );
        }).join('');
      }).catch(function (err) {
        grid.innerHTML =
          '<div class="col-span-full p-gutter-lg rounded-md bg-error-container border border-error/20 text-on-error-container">' +
            '<p class="font-body text-body-md">' + ui.escapeHtml(err.message || 'Unable to load quiz categories right now.') + '</p>' +
          '</div>';
      });
    }
  }

  function initLoginForm(role) {
    var form = document.getElementById('login-form');
    if (!form) return;

    var params = new URLSearchParams(window.location.search);
    if (params.get('reason') === 'expired') {
      ui.showFormBannerError(form, 'Your session expired. Please sign in again to continue.');
    }

    var emailInput = document.getElementById('login-email');
    var passwordInput = document.getElementById('login-password');
    var submitBtn = document.getElementById('login-submit-btn');

    [emailInput, passwordInput].forEach(function (inp) {
      if (!inp) return;
      inp.addEventListener('input', function () {
        ui.clearFieldError(inp);
      });
    });

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      ui.clearFormErrors(form);

      var email = emailInput.value.trim();
      var password = passwordInput.value;
      var hasError = false;

      if (!email) {
        ui.setFieldError(emailInput, 'Email address is required.');
        hasError = true;
      } else if (!isValidEmail(email)) {
        ui.setFieldError(emailInput, 'Enter a valid email address (e.g. name@example.com).');
        hasError = true;
      }

      if (!password) {
        ui.setFieldError(passwordInput, 'Password is required.');
        hasError = true;
      }

      if (hasError) return;

      ui.setButtonLoading(submitBtn, true, 'Signing in...');
      try {
        await api.login(email, password, role);
        ui.toast('Signed in successfully.', 'success');
        var next = getRedirectTarget(role === 'admin' ? 'admin-dashboard.html' : 'dashboard.html');
        window.location.href = next;
      } catch (err) {
        ui.showFormBannerError(form, err.message || 'Unable to sign in.');
        ui.setButtonLoading(submitBtn, false);
      }
    });
  }

  function initRegisterForm() {
    var form = document.getElementById('register-form');
    if (!form) return;

    var nameInput = document.getElementById('reg-name');
    var emailInput = document.getElementById('reg-email');
    var passwordInput = document.getElementById('reg-password');
    var confirmInput = document.getElementById('reg-confirm-password');
    var submitBtn = document.getElementById('register-submit-btn');

    [nameInput, emailInput, passwordInput, confirmInput].forEach(function (inp) {
      if (!inp) return;
      inp.addEventListener('input', function () {
        ui.clearFieldError(inp);
      });
    });

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      ui.clearFormErrors(form);

      var name = nameInput.value.trim();
      var email = emailInput.value.trim();
      var password = passwordInput.value;
      var confirm = confirmInput.value;
      var hasError = false;

      if (name.length < 2) {
        ui.setFieldError(nameInput, 'Full name must be at least 2 characters.');
        hasError = true;
      }

      if (!email) {
        ui.setFieldError(emailInput, 'Email address is required.');
        hasError = true;
      } else if (!isValidEmail(email)) {
        ui.setFieldError(emailInput, 'Enter a valid email address.');
        hasError = true;
      }

      if (password.length < 8) {
        ui.setFieldError(passwordInput, 'Password must be at least 8 characters long.');
        hasError = true;
      }

      if (confirm !== password) {
        ui.setFieldError(confirmInput, 'Passwords do not match.');
        hasError = true;
      }

      if (hasError) return;

      ui.setButtonLoading(submitBtn, true, 'Creating account...');
      try {
        await api.register({ name: name, email: email, password: password });
        ui.toast('Welcome to QUIZLY! Your account is ready.', 'success');
        window.location.href = 'dashboard.html';
      } catch (err) {
        ui.showFormBannerError(form, err.message || 'Unable to create account.');
        ui.setButtonLoading(submitBtn, false);
      }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initPasswordToggles();
    initLandingPage();

    var page = document.body.dataset.page;
    if (page === 'login') initLoginForm('user');
    if (page === 'admin-login') initLoginForm('admin');
    if (page === 'register') initRegisterForm();
  });
})(window);
