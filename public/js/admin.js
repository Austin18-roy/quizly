/* QUIZLY — Admin Portal Logic (Dashboard, Categories, Questions, Users, Results) */
(function (global) {
  'use strict';

  var Quizly = global.Quizly;
  var api = Quizly.api;
  var ui = Quizly.ui;

  function renderLoading(container, msg) {
    if (!container) return;
    container.innerHTML =
      '<div class="p-gutter-xl rounded-md bg-surface border border-outline-variant flex flex-col items-center gap-3">' +
        '<span class="quizly-spinner quizly-spinner-lg" aria-hidden="true"></span>' +
        '<p class="font-body text-body-md text-on-surface-variant">' + ui.escapeHtml(msg || 'Loading...') + '</p>' +
      '</div>';
  }

  function renderError(container, msg) {
    if (!container) return;
    container.innerHTML =
      '<div class="p-gutter-lg rounded-md bg-error-container border border-error/20 text-on-error-container flex items-start gap-3">' +
        '<span class="material-symbols-outlined text-error text-title-md shrink-0" aria-hidden="true">error</span>' +
        '<div>' +
          '<h3 class="font-title text-title-md">Unable to load data</h3>' +
          '<p class="font-body text-body-md mt-0.5">' + ui.escapeHtml(msg || 'An unexpected error occurred.') + '</p>' +
        '</div>' +
      '</div>';
  }

  function renderEmpty(container, icon, title, msg) {
    if (!container) return;
    container.innerHTML =
      '<div class="p-gutter-xl rounded-md bg-surface border border-outline-variant flex flex-col items-center text-center gap-2">' +
        '<span class="w-12 h-12 rounded-full bg-surface-secondary text-primary inline-flex items-center justify-center mb-1" aria-hidden="true">' +
          '<span class="material-symbols-outlined text-headline-sm">' + ui.escapeHtml(icon) + '</span>' +
        '</span>' +
        '<h3 class="font-title text-title-md text-on-surface">' + ui.escapeHtml(title) + '</h3>' +
        '<p class="font-body text-body-md text-on-surface-variant max-w-md">' + ui.escapeHtml(msg) + '</p>' +
      '</div>';
  }

  function wireModalClose(modal, closeButtons) {
    if (!modal) return;
    closeButtons.forEach(function (btn) {
      if (btn) btn.addEventListener('click', function () { modal.setAttribute('hidden', ''); });
    });
    modal.addEventListener('click', function (e) {
      if (e.target === modal) modal.setAttribute('hidden', '');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !modal.hasAttribute('hidden')) {
        modal.setAttribute('hidden', '');
      }
    });
  }

  async function initAdminDashboard() {
    var admin = ui.requireAuth('admin');
    if (!admin) return;

    var recentContainer = document.getElementById('admin-recent-results');
    if (recentContainer) renderLoading(recentContainer, 'Loading recent submissions...');

    try {
      var [stats, results] = await Promise.all([
        api.getAdminStats(),
        api.getAdminResults({})
      ]);

      var map = {
        'admin-kpi-users': stats.totalUsers,
        'admin-kpi-categories': stats.totalCategories,
        'admin-kpi-questions': stats.totalQuestions,
        'admin-kpi-attempts': stats.totalAttempts,
        'admin-kpi-avg': stats.avgScore + '%',
        'admin-kpi-pass-rate': stats.passRate + '%'
      };
      Object.keys(map).forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.textContent = String(map[id]);
      });

      if (recentContainer) {
        if (results.length === 0) {
          renderEmpty(recentContainer, 'fact_check', 'No submissions yet', 'Learner quiz attempts will appear here once completed.');
          return;
        }

        var rows = results.slice(0, 6).map(function (r) {
          var badge = r.passed
            ? '<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm">Passed</span>'
            : '<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-error-container text-on-error-container font-label text-label-sm">Needs Review</span>';

          return (
            '<tr class="hover:bg-surface-container-low/60 transition-colors duration-state-change">' +
              '<td class="py-3.5 px-gutter-md font-label text-label-lg text-on-surface">' + ui.escapeHtml(r.userName) + '</td>' +
              '<td class="py-3.5 px-gutter-md font-body text-body-md text-on-surface-variant">' + ui.escapeHtml(r.categoryName) + '</td>' +
              '<td class="py-3.5 px-gutter-md font-mono text-mono-md text-on-surface tabular-nums">' + r.percentage + '% (' + r.score + '/' + r.totalQuestions + ')</td>' +
              '<td class="py-3.5 px-gutter-md">' + badge + '</td>' +
              '<td class="py-3.5 px-gutter-md font-body text-body-md text-on-surface-variant tabular-nums">' + ui.formatDate(r.completedAt) + '</td>' +
              '<td class="py-3.5 px-gutter-md text-right"><a href="results.html?id=' + encodeURIComponent(r.id) + '" class="font-label text-label-lg text-primary hover:text-primary-hover">Inspect</a></td>' +
            '</tr>'
          );
        }).join('');

        recentContainer.innerHTML =
          '<div class="rounded-md bg-surface border border-outline-variant shadow-sm overflow-x-auto">' +
            '<table class="w-full text-left border-collapse">' +
              '<thead>' +
                '<tr class="border-b border-outline-variant bg-surface-container-low">' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Learner</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Category</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Score</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Status</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Date</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant text-right">Action</th>' +
                '</tr>' +
              '</thead>' +
              '<tbody class="divide-y divide-outline-variant">' + rows + '</tbody>' +
            '</table>' +
          '</div>';
      }
    } catch (err) {
      if (recentContainer) renderError(recentContainer, err.message);
      ui.toast(err.message || 'Unable to load admin overview.', 'error');
    }
  }

  async function initAdminCategories() {
    var admin = ui.requireAuth('admin');
    if (!admin) return;

    var container = document.getElementById('admin-categories-container');
    var searchInput = document.getElementById('admin-cat-search');
    var addBtn = document.getElementById('open-add-category-btn');

    var modal = document.getElementById('category-modal');
    var modalTitle = document.getElementById('category-modal-title');
    var form = document.getElementById('category-form');
    var idInput = document.getElementById('cat-id');
    var nameInput = document.getElementById('cat-name');
    var subtitleInput = document.getElementById('cat-subtitle');
    var descInput = document.getElementById('cat-description');
    var diffInput = document.getElementById('cat-difficulty');
    var iconInput = document.getElementById('cat-icon');
    var timeInput = document.getElementById('cat-time');
    var passInput = document.getElementById('cat-pass');
    var activeInput = document.getElementById('cat-active');
    var saveBtn = document.getElementById('save-category-btn');

    var deleteModal = document.getElementById('delete-modal');
    var deleteMsg = document.getElementById('delete-modal-message');
    var confirmDeleteBtn = document.getElementById('confirm-delete-btn');
    var pendingDeleteId = null;

    wireModalClose(modal, [document.getElementById('close-cat-modal-x'), document.getElementById('cancel-cat-btn')]);
    wireModalClose(deleteModal, [document.getElementById('close-delete-x'), document.getElementById('cancel-delete-btn')]);

    function openFormModal(cat) {
      ui.clearFormErrors(form);
      if (cat) {
        modalTitle.textContent = 'Edit Category';
        idInput.value = cat.id;
        nameInput.value = cat.name;
        subtitleInput.value = cat.subtitle || '';
        descInput.value = cat.description;
        diffInput.value = cat.difficulty;
        iconInput.value = cat.icon || 'quiz';
        timeInput.value = cat.timeLimitMinutes || 15;
        passInput.value = cat.passPercentage || 70;
        activeInput.checked = cat.active !== false;
      } else {
        modalTitle.textContent = 'New Category';
        form.reset();
        idInput.value = '';
        timeInput.value = 15;
        passInput.value = 70;
        activeInput.checked = true;
      }
      modal.removeAttribute('hidden');
      nameInput.focus();
    }

    if (addBtn) {
      addBtn.addEventListener('click', function () { openFormModal(null); });
    }

    async function load() {
      renderLoading(container, 'Loading categories...');
      try {
        var cats = await api.getCategories({
          includeInactive: true,
          search: searchInput ? searchInput.value : ''
        });

        if (cats.length === 0) {
          renderEmpty(container, 'category', 'No categories found', 'Create a category to start organizing quiz questions.');
          return;
        }

        var rows = cats.map(function (cat) {
          var statusPill = cat.active
            ? '<span class="px-2.5 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm">Active</span>'
            : '<span class="px-2.5 py-1 rounded-full bg-surface-container text-on-surface-variant font-label text-label-sm">Hidden</span>';

          return (
            '<tr class="hover:bg-surface-container-low/60 transition-colors duration-state-change">' +
              '<td class="py-3.5 px-gutter-md">' +
                '<div class="flex items-center gap-3">' +
                  '<span class="w-9 h-9 rounded bg-surface-secondary text-primary inline-flex items-center justify-center shrink-0" aria-hidden="true">' +
                    '<span class="material-symbols-outlined text-title-md">' + ui.escapeHtml(cat.icon || 'quiz') + '</span>' +
                  '</span>' +
                  '<div class="min-w-0">' +
                    '<p class="font-label text-label-lg text-on-surface">' + ui.escapeHtml(cat.name) + '</p>' +
                    '<p class="font-body text-body-sm text-on-surface-variant truncate max-w-xs">' + ui.escapeHtml(cat.description) + '</p>' +
                  '</div>' +
                '</div>' +
              '</td>' +
              '<td class="py-3.5 px-gutter-md"><span class="px-2.5 py-1 rounded-full ' + ui.difficultyBadgeClass(cat.difficulty) + ' font-label text-label-sm">' + ui.escapeHtml(cat.difficulty) + '</span></td>' +
              '<td class="py-3.5 px-gutter-md font-mono text-mono-md text-on-surface tabular-nums">' + cat.questionCount + '</td>' +
              '<td class="py-3.5 px-gutter-md font-mono text-mono-md text-on-surface-variant tabular-nums">' + cat.timeLimitMinutes + ' min</td>' +
              '<td class="py-3.5 px-gutter-md">' + statusPill + '</td>' +
              '<td class="py-3.5 px-gutter-md text-right whitespace-nowrap">' +
                '<button type="button" data-edit-cat="' + ui.escapeHtml(cat.id) + '" class="font-label text-label-md text-primary hover:text-primary-hover mr-3">Edit</button>' +
                '<button type="button" data-delete-cat="' + ui.escapeHtml(cat.id) + '" data-cat-name="' + ui.escapeHtml(cat.name) + '" class="font-label text-label-md text-error hover:underline">Delete</button>' +
              '</td>' +
            '</tr>'
          );
        }).join('');

        container.innerHTML =
          '<div class="rounded-md bg-surface border border-outline-variant shadow-sm overflow-x-auto">' +
            '<table class="w-full text-left border-collapse">' +
              '<thead>' +
                '<tr class="border-b border-outline-variant bg-surface-container-low">' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Category</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Difficulty</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Questions</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Time Limit</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Visibility</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant text-right">Actions</th>' +
                '</tr>' +
              '</thead>' +
              '<tbody class="divide-y divide-outline-variant">' + rows + '</tbody>' +
            '</table>' +
          '</div>';

        container.querySelectorAll('[data-edit-cat]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var target = cats.find(function (c) { return c.id === btn.getAttribute('data-edit-cat'); });
            if (target) openFormModal(target);
          });
        });

        container.querySelectorAll('[data-delete-cat]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            pendingDeleteId = btn.getAttribute('data-delete-cat');
            var name = btn.getAttribute('data-cat-name');
            deleteMsg.textContent = 'Deleting "' + name + '" will also remove all questions inside this category. This cannot be undone.';
            deleteModal.removeAttribute('hidden');
          });
        });
      } catch (err) {
        renderError(container, err.message);
      }
    }

    if (form) {
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        ui.clearFormErrors(form);

        var name = nameInput.value.trim();
        var desc = descInput.value.trim();
        var timeLimit = Number(timeInput.value);
        var passMark = Number(passInput.value);
        var invalid = false;

        if (name.length < 2) {
          ui.setFieldError(nameInput, 'Category name is required.');
          invalid = true;
        }
        if (desc.length < 8) {
          ui.setFieldError(descInput, 'Enter a short description (at least 8 characters).');
          invalid = true;
        }
        if (!timeLimit || timeLimit < 1 || timeLimit > 180) {
          ui.setFieldError(timeInput, 'Time limit must be between 1 and 180 minutes.');
          invalid = true;
        }
        if (isNaN(passMark) || passMark < 10 || passMark > 100) {
          ui.setFieldError(passInput, 'Passing score must be between 10% and 100%.');
          invalid = true;
        }
        if (invalid) return;

        ui.setButtonLoading(saveBtn, true, 'Saving...');
        try {
          var payload = {
            name: name,
            subtitle: subtitleInput.value.trim() || 'General',
            description: desc,
            difficulty: diffInput.value,
            icon: iconInput.value,
            timeLimitMinutes: timeLimit,
            passPercentage: passMark,
            active: activeInput.checked
          };
          if (idInput.value) {
            await api.updateCategory(idInput.value, payload);
            ui.toast('Category updated.', 'success');
          } else {
            await api.createCategory(payload);
            ui.toast('Category created.', 'success');
          }
          modal.setAttribute('hidden', '');
          load();
        } catch (err) {
          ui.showFormBannerError(form, err.message || 'Unable to save category.');
        } finally {
          ui.setButtonLoading(saveBtn, false);
        }
      });
    }

    if (confirmDeleteBtn) {
      confirmDeleteBtn.addEventListener('click', async function () {
        if (!pendingDeleteId) return;
        ui.setButtonLoading(confirmDeleteBtn, true, 'Deleting...');
        try {
          await api.deleteCategory(pendingDeleteId);
          pendingDeleteId = null;
          deleteModal.setAttribute('hidden', '');
          ui.toast('Category deleted.', 'info');
          load();
        } catch (err) {
          ui.toast(err.message || 'Unable to delete category.', 'error');
        } finally {
          ui.setButtonLoading(confirmDeleteBtn, false);
        }
      });
    }

    if (searchInput) searchInput.addEventListener('input', load);
    load();
  }

  async function initAdminQuestions() {
    var admin = ui.requireAuth('admin');
    if (!admin) return;

    var container = document.getElementById('admin-questions-container');
    var searchInput = document.getElementById('admin-q-search');
    var catFilter = document.getElementById('admin-q-category-filter');
    var addBtn = document.getElementById('open-add-question-btn');

    var modal = document.getElementById('question-modal');
    var modalTitle = document.getElementById('question-modal-title');
    var form = document.getElementById('question-form');
    var qIdInput = document.getElementById('q-id');
    var qCatSelect = document.getElementById('q-category');
    var qTextInput = document.getElementById('q-text');
    var optInputs = [
      document.getElementById('q-opt-0'),
      document.getElementById('q-opt-1'),
      document.getElementById('q-opt-2'),
      document.getElementById('q-opt-3')
    ];
    var correctSelect = document.getElementById('q-correct');
    var explanationInput = document.getElementById('q-explanation');
    var saveBtn = document.getElementById('save-question-btn');

    var deleteModal = document.getElementById('delete-modal');
    var confirmDeleteBtn = document.getElementById('confirm-delete-btn');
    var pendingDeleteId = null;

    wireModalClose(modal, [document.getElementById('close-q-modal-x'), document.getElementById('cancel-q-btn')]);
    wireModalClose(deleteModal, [document.getElementById('close-delete-x'), document.getElementById('cancel-delete-btn')]);

    var categories = [];
    try {
      categories = await api.getCategories({ includeInactive: true });
      categories.forEach(function (c) {
        if (catFilter) {
          var o1 = document.createElement('option');
          o1.value = c.id;
          o1.textContent = c.name;
          catFilter.appendChild(o1);
        }
        if (qCatSelect) {
          var o2 = document.createElement('option');
          o2.value = c.id;
          o2.textContent = c.name;
          qCatSelect.appendChild(o2);
        }
      });
    } catch (err) {
      ui.toast(err.message || 'Unable to load categories.', 'error');
    }

    function openQuestionModal(q) {
      ui.clearFormErrors(form);
      if (q) {
        modalTitle.textContent = 'Edit Question';
        qIdInput.value = q.id;
        qCatSelect.value = q.categoryId;
        qTextInput.value = q.questionText;
        optInputs.forEach(function (inp, i) { inp.value = q.options[i] || ''; });
        correctSelect.value = String(q.correctAnswer);
        explanationInput.value = q.explanation || '';
      } else {
        modalTitle.textContent = 'New Question';
        form.reset();
        qIdInput.value = '';
        if (catFilter && catFilter.value !== 'all') {
          qCatSelect.value = catFilter.value;
        }
      }
      modal.removeAttribute('hidden');
      qTextInput.focus();
    }

    if (addBtn) {
      addBtn.addEventListener('click', function () {
        if (categories.length === 0) {
          ui.toast('Create a category first before adding questions.', 'warning');
          return;
        }
        openQuestionModal(null);
      });
    }

    async function load() {
      renderLoading(container, 'Loading question bank...');
      try {
        var questions = await api.getQuestions({
          categoryId: catFilter ? catFilter.value : 'all',
          search: searchInput ? searchInput.value : ''
        });

        if (questions.length === 0) {
          renderEmpty(container, 'help_center', 'No questions found', 'Add a question or clear your category and search filters.');
          return;
        }

        var letters = ['A', 'B', 'C', 'D'];
        container.innerHTML = '<div class="flex flex-col gap-gutter-md">' + questions.map(function (q, index) {
          var optionsPreview = q.options.map(function (opt, idx) {
            var isCorrect = idx === q.correctAnswer;
            return (
              '<div class="px-3 py-2 rounded border ' + (isCorrect ? 'border-success/40 bg-success-container text-on-success-container' : 'border-outline-variant bg-surface-container-low text-on-surface-variant') + ' font-body text-body-sm flex items-center justify-between gap-2">' +
                '<span class="truncate"><strong class="font-label mr-1.5">' + letters[idx] + '.</strong>' + ui.escapeHtml(opt) + '</span>' +
                (isCorrect ? '<span class="material-symbols-outlined text-success text-label-lg shrink-0" aria-hidden="true">check_circle</span>' : '') +
              '</div>'
            );
          }).join('');

          return (
            '<article class="p-gutter-lg rounded-md bg-surface border border-outline-variant shadow-sm flex flex-col gap-gutter-md">' +
              '<header class="flex flex-col sm:flex-row sm:items-start justify-between gap-gutter-sm">' +
                '<div class="flex flex-col gap-1">' +
                  '<div class="flex items-center gap-2">' +
                    '<span class="px-2.5 py-0.5 rounded-full bg-surface-secondary text-on-primary-container font-label text-label-sm">' + ui.escapeHtml(q.categoryName) + '</span>' +
                    '<span class="font-mono text-body-sm text-outline">#' + (index + 1) + '</span>' +
                  '</div>' +
                  '<h3 class="font-title text-title-md text-on-surface mt-1">' + ui.escapeHtml(q.questionText) + '</h3>' +
                '</div>' +
                '<div class="flex items-center gap-3 shrink-0">' +
                  '<button type="button" data-edit-q="' + ui.escapeHtml(q.id) + '" class="font-label text-label-md text-primary hover:text-primary-hover">Edit</button>' +
                  '<button type="button" data-delete-q="' + ui.escapeHtml(q.id) + '" class="font-label text-label-md text-error hover:underline">Delete</button>' +
                '</div>' +
              '</header>' +
              '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">' + optionsPreview + '</div>' +
            '</article>'
          );
        }).join('') + '</div>';

        container.querySelectorAll('[data-edit-q]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var target = questions.find(function (q) { return q.id === btn.getAttribute('data-edit-q'); });
            if (target) openQuestionModal(target);
          });
        });

        container.querySelectorAll('[data-delete-q]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            pendingDeleteId = btn.getAttribute('data-delete-q');
            deleteModal.removeAttribute('hidden');
          });
        });
      } catch (err) {
        renderError(container, err.message);
      }
    }

    if (form) {
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        ui.clearFormErrors(form);

        var text = qTextInput.value.trim();
        var opts = optInputs.map(function (inp) { return inp.value.trim(); });
        var invalid = false;

        if (text.length < 5) {
          ui.setFieldError(qTextInput, 'Question prompt must be at least 5 characters.');
          invalid = true;
        }
        optInputs.forEach(function (inp, i) {
          if (!opts[i]) {
            ui.setFieldError(inp, 'Option ' + ['A', 'B', 'C', 'D'][i] + ' is required.');
            invalid = true;
          }
        });
        if (invalid) return;

        ui.setButtonLoading(saveBtn, true, 'Saving...');
        try {
          var payload = {
            categoryId: qCatSelect.value,
            questionText: text,
            options: opts,
            correctAnswer: Number(correctSelect.value),
            explanation: explanationInput.value.trim()
          };
          if (qIdInput.value) {
            await api.updateQuestion(qIdInput.value, payload);
            ui.toast('Question updated.', 'success');
          } else {
            await api.createQuestion(payload);
            ui.toast('Question added to bank.', 'success');
          }
          modal.setAttribute('hidden', '');
          load();
        } catch (err) {
          ui.showFormBannerError(form, err.message || 'Unable to save question.');
        } finally {
          ui.setButtonLoading(saveBtn, false);
        }
      });
    }

    if (confirmDeleteBtn) {
      confirmDeleteBtn.addEventListener('click', async function () {
        if (!pendingDeleteId) return;
        ui.setButtonLoading(confirmDeleteBtn, true, 'Deleting...');
        try {
          await api.deleteQuestion(pendingDeleteId);
          pendingDeleteId = null;
          deleteModal.setAttribute('hidden', '');
          ui.toast('Question deleted.', 'info');
          load();
        } catch (err) {
          ui.toast(err.message || 'Unable to delete question.', 'error');
        } finally {
          ui.setButtonLoading(confirmDeleteBtn, false);
        }
      });
    }

    if (searchInput) searchInput.addEventListener('input', load);
    if (catFilter) catFilter.addEventListener('change', load);
    load();
  }

  async function initAdminUsers() {
    var admin = ui.requireAuth('admin');
    if (!admin) return;

    var container = document.getElementById('admin-users-container');
    var searchInput = document.getElementById('admin-users-search');
    var statusFilter = document.getElementById('admin-users-status');

    async function load() {
      renderLoading(container, 'Loading registered users...');
      try {
        var users = await api.getUsers({
          search: searchInput ? searchInput.value : '',
          status: statusFilter ? statusFilter.value : 'all'
        });

        if (users.length === 0) {
          renderEmpty(container, 'group_off', 'No users found', 'Try adjusting your search query or status filter.');
          return;
        }

        var rows = users.map(function (u) {
          var roleBadge = u.role === 'admin'
            ? '<span class="px-2.5 py-1 rounded-full bg-surface-secondary text-on-primary-container font-label text-label-sm">Admin</span>'
            : '<span class="px-2.5 py-1 rounded-full bg-surface-container text-on-surface-variant font-label text-label-sm">Student</span>';

          var statusBadge = u.status === 'suspended'
            ? '<span class="px-2.5 py-1 rounded-full bg-error-container text-on-error-container font-label text-label-sm">Suspended</span>'
            : '<span class="px-2.5 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm">Active</span>';

          var actionBtn = u.role === 'admin'
            ? '<span class="font-body text-body-sm text-outline">Protected</span>'
            : '<button type="button" data-toggle-user="' + ui.escapeHtml(u.id) + '" class="font-label text-label-md ' + (u.status === 'suspended' ? 'text-success hover:underline' : 'text-error hover:underline') + '">' + (u.status === 'suspended' ? 'Reactivate' : 'Suspend') + '</button>';

          return (
            '<tr class="hover:bg-surface-container-low/60 transition-colors duration-state-change">' +
              '<td class="py-3.5 px-gutter-md">' +
                '<div class="flex items-center gap-3">' +
                  '<span class="w-8 h-8 rounded-full bg-surface-secondary text-on-primary-container inline-flex items-center justify-center font-label text-label-md shrink-0">' + ui.getInitials(u.name) + '</span>' +
                  '<div class="min-w-0">' +
                    '<p class="font-label text-label-lg text-on-surface">' + ui.escapeHtml(u.name) + '</p>' +
                    '<p class="font-body text-body-sm text-on-surface-variant">' + ui.escapeHtml(u.email) + '</p>' +
                  '</div>' +
                '</div>' +
              '</td>' +
              '<td class="py-3.5 px-gutter-md">' + roleBadge + '</td>' +
              '<td class="py-3.5 px-gutter-md font-mono text-mono-md text-on-surface tabular-nums">' + u.attemptsCount + '</td>' +
              '<td class="py-3.5 px-gutter-md font-mono text-mono-md text-on-surface tabular-nums">' + u.averageScore + '%</td>' +
              '<td class="py-3.5 px-gutter-md font-body text-body-md text-on-surface-variant tabular-nums">' + ui.formatDate(u.createdAt) + '</td>' +
              '<td class="py-3.5 px-gutter-md">' + statusBadge + '</td>' +
              '<td class="py-3.5 px-gutter-md text-right">' + actionBtn + '</td>' +
            '</tr>'
          );
        }).join('');

        container.innerHTML =
          '<div class="rounded-md bg-surface border border-outline-variant shadow-sm overflow-x-auto">' +
            '<table class="w-full text-left border-collapse">' +
              '<thead>' +
                '<tr class="border-b border-outline-variant bg-surface-container-low">' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">User</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Role</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Quizzes</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Avg Score</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Joined</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Status</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant text-right">Action</th>' +
                '</tr>' +
              '</thead>' +
              '<tbody class="divide-y divide-outline-variant">' + rows + '</tbody>' +
            '</table>' +
          '</div>';

        container.querySelectorAll('[data-toggle-user]').forEach(function (btn) {
          btn.addEventListener('click', async function () {
            try {
              var updated = await api.toggleUserStatus(btn.getAttribute('data-toggle-user'));
              ui.toast(updated.name + ' is now ' + updated.status + '.', 'success');
              load();
            } catch (err) {
              ui.toast(err.message || 'Action failed.', 'error');
            }
          });
        });
      } catch (err) {
        renderError(container, err.message);
      }
    }

    if (searchInput) searchInput.addEventListener('input', load);
    if (statusFilter) statusFilter.addEventListener('change', load);
    load();
  }

  async function initAdminResults() {
    var admin = ui.requireAuth('admin');
    if (!admin) return;

    var container = document.getElementById('admin-results-container');
    var searchInput = document.getElementById('admin-res-search');
    var catFilter = document.getElementById('admin-res-category');
    var statusFilter = document.getElementById('admin-res-status');
    var exportBtn = document.getElementById('export-results-btn');

    var deleteModal = document.getElementById('delete-modal');
    var confirmDeleteBtn = document.getElementById('confirm-delete-btn');
    var pendingDeleteId = null;
    var latestRows = [];

    wireModalClose(deleteModal, [document.getElementById('close-delete-x'), document.getElementById('cancel-delete-btn')]);

    try {
      var categories = await api.getCategories({ includeInactive: true });
      categories.forEach(function (c) {
        if (catFilter) {
          var opt = document.createElement('option');
          opt.value = c.id;
          opt.textContent = c.name;
          catFilter.appendChild(opt);
        }
      });
    } catch (err) {
      ui.toast(err.message || 'Unable to load category filter.', 'error');
    }

    async function load() {
      renderLoading(container, 'Loading quiz attempts...');
      try {
        latestRows = await api.getAdminResults({
          search: searchInput ? searchInput.value : '',
          categoryId: catFilter ? catFilter.value : 'all',
          status: statusFilter ? statusFilter.value : 'all'
        });

        if (latestRows.length === 0) {
          renderEmpty(container, 'assignment', 'No quiz results found', 'No submissions match your active filters.');
          return;
        }

        var rows = latestRows.map(function (r) {
          var statusBadge = r.passed
            ? '<span class="px-2.5 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm">Passed</span>'
            : '<span class="px-2.5 py-1 rounded-full bg-error-container text-on-error-container font-label text-label-sm">Needs Review</span>';

          return (
            '<tr class="hover:bg-surface-container-low/60 transition-colors duration-state-change">' +
              '<td class="py-3.5 px-gutter-md">' +
                '<p class="font-label text-label-lg text-on-surface">' + ui.escapeHtml(r.userName) + '</p>' +
                '<p class="font-body text-body-sm text-on-surface-variant">' + ui.escapeHtml(r.userEmail) + '</p>' +
              '</td>' +
              '<td class="py-3.5 px-gutter-md font-body text-body-md text-on-surface">' + ui.escapeHtml(r.categoryName) + '</td>' +
              '<td class="py-3.5 px-gutter-md font-mono text-mono-md text-on-surface tabular-nums">' + r.percentage + '% (' + r.score + '/' + r.totalQuestions + ')</td>' +
              '<td class="py-3.5 px-gutter-md font-mono text-mono-md text-on-surface-variant tabular-nums">' + ui.formatDuration(r.timeTaken) + '</td>' +
              '<td class="py-3.5 px-gutter-md">' + statusBadge + '</td>' +
              '<td class="py-3.5 px-gutter-md font-body text-body-md text-on-surface-variant tabular-nums">' + ui.formatDate(r.completedAt) + '</td>' +
              '<td class="py-3.5 px-gutter-md text-right whitespace-nowrap">' +
                '<a href="results.html?id=' + encodeURIComponent(r.id) + '" class="font-label text-label-md text-primary hover:text-primary-hover mr-3">Inspect</a>' +
                '<button type="button" data-delete-res="' + ui.escapeHtml(r.id) + '" class="font-label text-label-md text-error hover:underline">Delete</button>' +
              '</td>' +
            '</tr>'
          );
        }).join('');

        container.innerHTML =
          '<div class="rounded-md bg-surface border border-outline-variant shadow-sm overflow-x-auto">' +
            '<table class="w-full text-left border-collapse">' +
              '<thead>' +
                '<tr class="border-b border-outline-variant bg-surface-container-low">' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Learner</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Category</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Score</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Duration</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Status</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Date</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant text-right">Actions</th>' +
                '</tr>' +
              '</thead>' +
              '<tbody class="divide-y divide-outline-variant">' + rows + '</tbody>' +
            '</table>' +
          '</div>';

        container.querySelectorAll('[data-delete-res]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            pendingDeleteId = btn.getAttribute('data-delete-res');
            deleteModal.removeAttribute('hidden');
          });
        });
      } catch (err) {
        renderError(container, err.message);
      }
    }

    if (exportBtn) {
      exportBtn.addEventListener('click', function () {
        if (!latestRows.length) {
          ui.toast('No results to export.', 'warning');
          return;
        }
        var header = ['Learner', 'Email', 'Category', 'Score', 'Total', 'Percentage', 'Status', 'DurationSec', 'CompletedAt'];
        var lines = [header.join(',')].concat(latestRows.map(function (r) {
          return [
            '"' + String(r.userName).replace(/"/g, '""') + '"',
            '"' + String(r.userEmail).replace(/"/g, '""') + '"',
            '"' + String(r.categoryName).replace(/"/g, '""') + '"',
            r.score,
            r.totalQuestions,
            r.percentage,
            r.passed ? 'Passed' : 'Needs Review',
            r.timeTaken,
            r.completedAt
          ].join(',');
        }));
        var blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'quizly-results-export.csv';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        ui.toast('Exported ' + latestRows.length + ' results to CSV.', 'success');
      });
    }

    if (confirmDeleteBtn) {
      confirmDeleteBtn.addEventListener('click', async function () {
        if (!pendingDeleteId) return;
        ui.setButtonLoading(confirmDeleteBtn, true, 'Deleting...');
        try {
          await api.deleteAttempt(pendingDeleteId);
          pendingDeleteId = null;
          deleteModal.setAttribute('hidden', '');
          ui.toast('Attempt record removed.', 'info');
          load();
        } catch (err) {
          ui.toast(err.message || 'Unable to delete record.', 'error');
        } finally {
          ui.setButtonLoading(confirmDeleteBtn, false);
        }
      });
    }

    [searchInput, catFilter, statusFilter].forEach(function (el) {
      if (!el) return;
      el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', load);
    });
    load();
  }

  document.addEventListener('DOMContentLoaded', function () {
    var page = document.body.dataset.page;
    if (page === 'admin-dashboard') initAdminDashboard();
    if (page === 'admin-categories') initAdminCategories();
    if (page === 'admin-questions') initAdminQuestions();
    if (page === 'admin-users') initAdminUsers();
    if (page === 'admin-results') initAdminResults();
  });
})(window);
