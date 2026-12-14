/* QUIZLY — User Dashboard, Categories, History, Leaderboard & Profile Logic */
(function (global) {
  'use strict';

  var Quizly = global.Quizly;
  var api = Quizly.api;
  var ui = Quizly.ui;

  function renderLoadingState(container, message) {
    if (!container) return;
    container.innerHTML =
      '<div class="p-gutter-xl rounded-md bg-surface border border-outline-variant flex flex-col items-center justify-center gap-3 text-center">' +
        '<span class="quizly-spinner quizly-spinner-lg" aria-hidden="true"></span>' +
        '<p class="font-body text-body-md text-on-surface-variant">' + ui.escapeHtml(message || 'Loading...') + '</p>' +
      '</div>';
  }

  function renderErrorState(container, message) {
    if (!container) return;
    container.innerHTML =
      '<div class="p-gutter-lg rounded-md bg-error-container border border-error/20 text-on-error-container flex items-start gap-3">' +
        '<span class="material-symbols-outlined text-error text-title-md shrink-0" aria-hidden="true">error</span>' +
        '<div>' +
          '<h3 class="font-title text-title-md">Unable to load data</h3>' +
          '<p class="font-body text-body-md mt-0.5">' + ui.escapeHtml(message || 'An unexpected error occurred.') + '</p>' +
        '</div>' +
      '</div>';
  }

  function renderEmptyState(container, opts) {
    if (!container) return;
    var actionHtml = opts.actionHref
      ? '<a href="' + ui.escapeHtml(opts.actionHref) + '" class="mt-2 inline-flex items-center gap-2 px-gutter-md py-2 rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-lg transition-colors duration-state-change">' + ui.escapeHtml(opts.actionLabel || 'Get Started') + '</a>'
      : (opts.onResetId
        ? '<button id="' + ui.escapeHtml(opts.onResetId) + '" type="button" class="mt-2 inline-flex items-center gap-2 px-gutter-md py-2 rounded border border-outline-variant bg-surface text-on-surface hover:bg-surface-secondary font-label text-label-lg transition-colors duration-state-change">' + ui.escapeHtml(opts.actionLabel || 'Reset Filters') + '</button>'
        : '');

    container.innerHTML =
      '<div class="p-gutter-xl rounded-md bg-surface border border-outline-variant flex flex-col items-center justify-center gap-2 text-center">' +
        '<span class="w-12 h-12 rounded-full bg-surface-secondary text-primary inline-flex items-center justify-center mb-1" aria-hidden="true">' +
          '<span class="material-symbols-outlined text-headline-sm">' + ui.escapeHtml(opts.icon || 'inbox') + '</span>' +
        '</span>' +
        '<h3 class="font-title text-title-md text-on-surface">' + ui.escapeHtml(opts.title) + '</h3>' +
        '<p class="font-body text-body-md text-on-surface-variant max-w-md">' + ui.escapeHtml(opts.message) + '</p>' +
        actionHtml +
      '</div>';
  }

  function buildCategoryCard(cat) {
    var badgeClass = ui.difficultyBadgeClass(cat.difficulty);
    var disabledBtn = cat.questionCount === 0
      ? '<span class="px-gutter-md py-2 rounded bg-surface-container text-on-surface-variant font-label text-label-md">Coming Soon</span>'
      : '<a href="quiz.html?category=' + encodeURIComponent(cat.slug) + '" class="inline-flex items-center justify-center px-gutter-md py-2 rounded bg-primary text-on-primary hover:bg-primary-hover transition-colors duration-state-change ease-state-change"><span class="font-label text-label-lg">Start Quiz</span></a>';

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
          '<div class="flex items-center gap-3 font-label text-label-md text-on-surface-variant tabular-nums">' +
            '<span>' + cat.questionCount + ' Questions</span>' +
            '<span aria-hidden="true">·</span>' +
            '<span>' + cat.timeLimitMinutes + ' min</span>' +
          '</div>' +
          disabledBtn +
        '</footer>' +
      '</article>'
    );
  }

  function buildStatusBadge(passed) {
    if (passed) {
      return (
        '<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm">' +
          '<span class="material-symbols-outlined text-label-md" aria-hidden="true">check_circle</span>' +
          '<span>Passed</span>' +
        '</span>'
      );
    }
    return (
      '<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-error-container text-on-error-container font-label text-label-sm">' +
        '<span class="material-symbols-outlined text-label-md" aria-hidden="true">cancel</span>' +
        '<span>Needs Review</span>' +
      '</span>'
    );
  }

  async function initDashboard() {
    var user = ui.requireAuth('user');
    if (!user) return;

    var welcomeEl = document.getElementById('dashboard-welcome-name');
    if (welcomeEl) {
      var firstName = user.name.split(/\s+/)[0];
      welcomeEl.textContent = 'Welcome back, ' + firstName;
    }

    var kpiAttempts = document.getElementById('kpi-attempts');
    var kpiCats = document.getElementById('kpi-categories-sub');
    var kpiAvg = document.getElementById('kpi-average');
    var kpiBest = document.getElementById('kpi-best');
    var kpiBestCat = document.getElementById('kpi-best-cat');
    var rankBadge = document.getElementById('dashboard-rank-badge');
    var catGrid = document.getElementById('dashboard-categories-grid');
    var historyContainer = document.getElementById('dashboard-history-container');

    if (historyContainer) renderLoadingState(historyContainer, 'Loading recent activity...');

    try {
      var [historyRes, cats] = await Promise.all([
        api.getHistory({}),
        api.getCategories()
      ]);

      var stats = historyRes.stats || {
        totalAttempts: 0,
        categoriesAttempted: 0,
        averageScore: 0,
        bestScore: 0,
        bestCategory: 'No attempts yet',
        rank: null
      };
      var history = historyRes.history || [];

      if (kpiAttempts) kpiAttempts.textContent = String(stats.totalAttempts);
      if (kpiCats) kpiCats.textContent = 'Across ' + stats.categoriesAttempted + ' categories';
      if (kpiAvg) kpiAvg.textContent = stats.averageScore + '%';
      if (kpiBest) kpiBest.textContent = stats.bestScore + '%';
      if (kpiBestCat) kpiBestCat.textContent = stats.bestCategory;
      if (rankBadge) {
        rankBadge.textContent = stats.rank ? ('Rank #' + stats.rank + ' Overall') : 'Unranked — Take a Quiz';
      }

      if (catGrid) {
        if (cats.length === 0) {
          catGrid.className = '';
          renderEmptyState(catGrid, {
            icon: 'category',
            title: 'No categories available',
            message: 'Quiz categories added by administrators will appear here.'
          });
        } else {
          catGrid.innerHTML = cats.slice(0, 3).map(buildCategoryCard).join('');
          var firstCat = cats.find(function (c) { return c.questionCount > 0; }) || cats[0];
          var quickStartBtn = document.querySelector('a[href^="quiz.html"]');
          if (quickStartBtn && firstCat) {
            quickStartBtn.href = 'quiz.html?category=' + encodeURIComponent(firstCat.slug);
          }
        }
      }

      if (historyContainer) {
        if (history.length === 0) {
          renderEmptyState(historyContainer, {
            icon: 'history',
            title: 'No quiz activity yet',
            message: 'Complete your first quiz to see your score breakdown and review history here.',
            actionHref: 'categories.html',
            actionLabel: 'Browse Categories'
          });
        } else {
          var rowsHtml = history.slice(0, 5).map(function (item) {
            var actionLink = item.passed
              ? '<a href="results.html?id=' + encodeURIComponent(item.id) + '" class="font-label text-label-lg text-primary hover:text-primary-hover">Review</a>'
              : '<div class="inline-flex items-center gap-3">' +
                  '<a href="results.html?id=' + encodeURIComponent(item.id) + '" class="font-label text-label-md text-on-surface-variant hover:text-on-surface">Review</a>' +
                  '<a href="quiz.html?category=' + encodeURIComponent(item.categorySlug || item.categoryId) + '" class="font-label text-label-lg text-primary hover:text-primary-hover">Retake</a>' +
                '</div>';

            return (
              '<tr class="hover:bg-surface-container-low/60 transition-colors duration-state-change ease-state-change">' +
                '<td class="py-3.5 px-gutter-md font-label text-label-lg text-on-surface">' + ui.escapeHtml(item.categoryName) + '</td>' +
                '<td class="py-3.5 px-gutter-md font-body text-body-md text-on-surface-variant tabular-nums">' + ui.formatDate(item.completedAt) + '</td>' +
                '<td class="py-3.5 px-gutter-md font-mono text-mono-md text-on-surface tabular-nums">' + item.percentage + '% (' + item.score + '/' + item.totalQuestions + ')</td>' +
                '<td class="py-3.5 px-gutter-md">' + buildStatusBadge(item.passed) + '</td>' +
                '<td class="py-3.5 px-gutter-md text-right">' + actionLink + '</td>' +
              '</tr>'
            );
          }).join('');

          historyContainer.innerHTML =
            '<div class="rounded-md bg-surface border border-outline-variant shadow-sm overflow-x-auto">' +
              '<table class="w-full text-left border-collapse">' +
                '<thead>' +
                  '<tr class="border-b border-outline-variant bg-surface-container-low">' +
                    '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Category</th>' +
                    '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Date</th>' +
                    '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Score</th>' +
                    '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Status</th>' +
                    '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant text-right">Action</th>' +
                  '</tr>' +
                '</thead>' +
                '<tbody class="divide-y divide-outline-variant">' + rowsHtml + '</tbody>' +
              '</table>' +
            '</div>';
        }
      }
    } catch (err) {
      if (historyContainer) renderErrorState(historyContainer, err.message);
      ui.toast(err.message || 'Failed to load dashboard data.', 'error');
    }
  }

  async function initCategoriesPage() {
    var container = document.getElementById('categories-list-container');
    var searchInput = document.getElementById('categories-search');
    var filterButtons = document.querySelectorAll('[data-diff-filter]');
    var countLabel = document.getElementById('categories-count-label');
    var selectedDiff = 'all';

    async function load() {
      renderLoadingState(container, 'Loading quiz categories...');
      try {
        var cats = await api.getCategories({
          search: searchInput ? searchInput.value : '',
          difficulty: selectedDiff
        });

        if (countLabel) {
          countLabel.textContent = cats.length + (cats.length === 1 ? ' category' : ' categories');
        }

        if (cats.length === 0) {
          renderEmptyState(container, {
            icon: 'search_off',
            title: 'No matching categories',
            message: 'Try clearing your search term or switching the difficulty filter.',
            onResetId: 'reset-category-filters',
            actionLabel: 'Reset Filters'
          });
          var resetBtn = document.getElementById('reset-category-filters');
          if (resetBtn) {
            resetBtn.addEventListener('click', function () {
              if (searchInput) searchInput.value = '';
              selectedDiff = 'all';
              syncFilterPills();
              load();
            });
          }
          return;
        }

        container.innerHTML = '<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md items-stretch">' +
          cats.map(buildCategoryCard).join('') +
        '</div>';
      } catch (err) {
        renderErrorState(container, err.message);
      }
    }

    function syncFilterPills() {
      filterButtons.forEach(function (btn) {
        var isActive = btn.getAttribute('data-diff-filter') === selectedDiff;
        btn.className = isActive
          ? 'px-3 py-1.5 rounded-full bg-primary text-on-primary font-label text-label-md transition-colors duration-state-change'
          : 'px-3 py-1.5 rounded-full bg-surface border border-outline-variant text-on-surface-variant hover:bg-surface-secondary font-label text-label-md transition-colors duration-state-change';
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      });
    }

    filterButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        selectedDiff = btn.getAttribute('data-diff-filter');
        syncFilterPills();
        load();
      });
    });

    if (searchInput) {
      searchInput.addEventListener('input', load);
    }

    syncFilterPills();
    load();
  }

  async function initHistoryPage() {
    var user = ui.requireAuth('user');
    if (!user) return;

    var container = document.getElementById('history-table-container');
    var searchInput = document.getElementById('history-search');
    var catSelect = document.getElementById('history-category-filter');
    var statusSelect = document.getElementById('history-status-filter');
    var summaryTotal = document.getElementById('history-total-count');
    var summaryPassed = document.getElementById('history-passed-count');
    var summaryAvg = document.getElementById('history-avg-score');

    try {
      var categories = await api.getCategories({});
      if (catSelect) {
        categories.forEach(function (c) {
          var opt = document.createElement('option');
          opt.value = c.id;
          opt.textContent = c.name;
          catSelect.appendChild(opt);
        });
      }
    } catch (err) {
      ui.toast(err.message || 'Unable to load category filter list.', 'error');
    }

    async function load() {
      renderLoadingState(container, 'Loading your quiz history...');
      try {
        var res = await api.getHistory({
          search: searchInput ? searchInput.value : '',
          categoryId: catSelect ? catSelect.value : 'all',
          status: statusSelect ? statusSelect.value : 'all'
        });
        var items = res.history || [];

        if (summaryTotal) summaryTotal.textContent = String(items.length);
        if (summaryPassed) summaryPassed.textContent = String(items.filter(function (i) { return i.passed; }).length);
        if (summaryAvg) {
          var avg = items.length > 0
            ? Math.round(items.reduce(function (s, i) { return s + i.percentage; }, 0) / items.length)
            : 0;
          summaryAvg.textContent = avg + '%';
        }

        if (items.length === 0) {
          renderEmptyState(container, {
            icon: 'history',
            title: 'No quiz attempts found',
            message: 'No attempts match your current filters, or you have not completed a quiz yet.',
            actionHref: 'categories.html',
            actionLabel: 'Take a Quiz'
          });
          return;
        }

        var rows = items.map(function (item) {
          return (
            '<tr class="hover:bg-surface-container-low/60 transition-colors duration-state-change ease-state-change">' +
              '<td class="py-3.5 px-gutter-md font-label text-label-lg text-on-surface">' + ui.escapeHtml(item.categoryName) + '</td>' +
              '<td class="py-3.5 px-gutter-md font-body text-body-md text-on-surface-variant tabular-nums">' + ui.formatDate(item.completedAt) + '</td>' +
              '<td class="py-3.5 px-gutter-md font-mono text-mono-md text-on-surface-variant tabular-nums">' + ui.formatDuration(item.timeTaken) + '</td>' +
              '<td class="py-3.5 px-gutter-md font-mono text-mono-md text-on-surface tabular-nums">' + item.percentage + '% (' + item.score + '/' + item.totalQuestions + ')</td>' +
              '<td class="py-3.5 px-gutter-md">' + buildStatusBadge(item.passed) + '</td>' +
              '<td class="py-3.5 px-gutter-md text-right whitespace-nowrap">' +
                '<a href="results.html?id=' + encodeURIComponent(item.id) + '" class="font-label text-label-lg text-primary hover:text-primary-hover mr-3">Review</a>' +
                '<a href="quiz.html?category=' + encodeURIComponent(item.categorySlug || item.categoryId) + '" class="font-label text-label-md text-on-surface-variant hover:text-on-surface">Retake</a>' +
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
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Date</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Time</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Score</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Status</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant text-right">Actions</th>' +
                '</tr>' +
              '</thead>' +
              '<tbody class="divide-y divide-outline-variant">' + rows + '</tbody>' +
            '</table>' +
          '</div>';
      } catch (err) {
        renderErrorState(container, err.message);
      }
    }

    [searchInput, catSelect, statusSelect].forEach(function (el) {
      if (!el) return;
      el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', load);
    });

    load();
  }

  async function initLeaderboardPage() {
    var container = document.getElementById('leaderboard-container');
    var podiumContainer = document.getElementById('leaderboard-podium');
    var catSelect = document.getElementById('leaderboard-category-filter');
    var searchInput = document.getElementById('leaderboard-search');
    var currentUser = api.getCurrentUserSync();

    try {
      var categories = await api.getCategories();
      if (catSelect) {
        categories.forEach(function (c) {
          var opt = document.createElement('option');
          opt.value = c.id;
          opt.textContent = c.name;
          catSelect.appendChild(opt);
        });
      }
    } catch (err) {
      ui.toast(err.message || 'Unable to load categories.', 'error');
    }

    async function load() {
      renderLoadingState(container, 'Calculating rankings...');
      try {
        var rows = await api.getLeaderboard({
          categoryId: catSelect ? catSelect.value : 'all',
          search: searchInput ? searchInput.value : ''
        });

        if (podiumContainer) {
          var topThree = rows.slice(0, 3);
          if (topThree.length > 0 && !(searchInput && searchInput.value.trim())) {
            podiumContainer.removeAttribute('hidden');
            podiumContainer.innerHTML = topThree.map(function (entry) {
              var isFirst = entry.rank === 1;
              var ringClass = isFirst ? 'border-primary bg-surface-secondary/50' : 'border-outline-variant bg-surface';
              return (
                '<article class="p-gutter-lg rounded-md border ' + ringClass + ' shadow-sm flex flex-col gap-gutter-sm">' +
                  '<div class="flex items-center justify-between">' +
                    '<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ' + (isFirst ? 'bg-primary text-on-primary' : 'bg-surface-secondary text-on-primary-container') + ' font-label text-label-sm">' +
                      '<span class="material-symbols-outlined text-label-md" aria-hidden="true">' + (isFirst ? 'emoji_events' : 'workspace_premium') + '</span>' +
                      '<span>Rank #' + entry.rank + '</span>' +
                    '</span>' +
                    '<span class="font-mono text-mono-md text-primary tabular-nums">' + entry.points + ' pts</span>' +
                  '</div>' +
                  '<div class="flex items-center gap-3 mt-1">' +
                    '<div class="w-10 h-10 rounded-full bg-surface-secondary text-on-primary-container flex items-center justify-center font-label text-label-lg shrink-0">' + ui.getInitials(entry.name) + '</div>' +
                    '<div class="min-w-0">' +
                      '<h3 class="font-title text-title-md text-on-surface truncate">' + ui.escapeHtml(entry.name) + '</h3>' +
                      '<p class="font-body text-body-sm text-on-surface-variant tabular-nums">' + entry.quizzesCompleted + ' quizzes · ' + entry.averageScore + '% avg</p>' +
                    '</div>' +
                  '</div>' +
                '</article>'
              );
            }).join('');
          } else {
            podiumContainer.setAttribute('hidden', '');
          }
        }

        if (rows.length === 0) {
          renderEmptyState(container, {
            icon: 'leaderboard',
            title: 'No leaderboard entries yet',
            message: 'No completed quizzes match this category or search filter yet.',
            actionHref: 'categories.html',
            actionLabel: 'Start a Quiz'
          });
          return;
        }

        var tableRows = rows.map(function (entry) {
          var isCurrent = currentUser && currentUser.id === entry.userId;
          var rowClass = isCurrent ? 'bg-surface-secondary/60' : 'hover:bg-surface-container-low/60';
          var youBadge = isCurrent ? ' <span class="ml-2 px-2 py-0.5 rounded-full bg-primary text-on-primary font-label text-label-sm">You</span>' : '';
          return (
            '<tr class="' + rowClass + ' transition-colors duration-state-change ease-state-change">' +
              '<td class="py-3.5 px-gutter-md font-mono text-mono-md text-on-surface tabular-nums">#' + entry.rank + '</td>' +
              '<td class="py-3.5 px-gutter-md">' +
                '<div class="flex items-center gap-3">' +
                  '<span class="w-8 h-8 rounded-full bg-surface-secondary text-on-primary-container inline-flex items-center justify-center font-label text-label-md shrink-0">' + ui.getInitials(entry.name) + '</span>' +
                  '<span class="font-label text-label-lg text-on-surface">' + ui.escapeHtml(entry.name) + youBadge + '</span>' +
                '</div>' +
              '</td>' +
              '<td class="py-3.5 px-gutter-md font-mono text-mono-md text-on-surface-variant tabular-nums">' + entry.quizzesCompleted + '</td>' +
              '<td class="py-3.5 px-gutter-md font-mono text-mono-md text-on-surface tabular-nums">' + entry.averageScore + '%</td>' +
              '<td class="py-3.5 px-gutter-md font-mono text-mono-md text-on-surface-variant tabular-nums">' + entry.bestScore + '%</td>' +
              '<td class="py-3.5 px-gutter-md text-right font-mono text-mono-md text-primary tabular-nums">' + entry.points + '</td>' +
            '</tr>'
          );
        }).join('');

        container.innerHTML =
          '<div class="rounded-md bg-surface border border-outline-variant shadow-sm overflow-x-auto">' +
            '<table class="w-full text-left border-collapse">' +
              '<thead>' +
                '<tr class="border-b border-outline-variant bg-surface-container-low">' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Rank</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Learner</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Quizzes</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Avg Score</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant">Best</th>' +
                  '<th class="py-3 px-gutter-md font-label text-label-md text-on-surface-variant text-right">Points</th>' +
                '</tr>' +
              '</thead>' +
              '<tbody class="divide-y divide-outline-variant">' + tableRows + '</tbody>' +
            '</table>' +
          '</div>';
      } catch (err) {
        renderErrorState(container, err.message);
      }
    }

    if (catSelect) catSelect.addEventListener('change', load);
    if (searchInput) searchInput.addEventListener('input', load);

    load();
  }

  async function initProfilePage() {
    var user = ui.requireAuth('user');
    if (!user) return;

    var initialsEl = document.getElementById('profile-avatar-initials');
    var titleNameEl = document.getElementById('profile-display-name');
    var titleEmailEl = document.getElementById('profile-display-email');
    var joinedEl = document.getElementById('profile-joined-date');
    var statsAttemptsEl = document.getElementById('profile-stat-attempts');
    var statsAvgEl = document.getElementById('profile-stat-avg');

    var profileForm = document.getElementById('profile-details-form');
    var nameInput = document.getElementById('profile-name');
    var emailInput = document.getElementById('profile-email');
    var bioInput = document.getElementById('profile-bio');
    var saveProfileBtn = document.getElementById('save-profile-btn');

    var passwordForm = document.getElementById('profile-password-form');
    var currPassInput = document.getElementById('current-password');
    var newPassInput = document.getElementById('new-password');
    var confirmPassInput = document.getElementById('confirm-new-password');
    var savePassBtn = document.getElementById('save-password-btn');

    function hydrateUserView(u) {
      if (initialsEl) initialsEl.textContent = ui.getInitials(u.name);
      if (titleNameEl) titleNameEl.textContent = u.name;
      if (titleEmailEl) titleEmailEl.textContent = u.email;
      if (joinedEl) joinedEl.textContent = 'Joined ' + ui.formatDate(u.createdAt);
      if (nameInput) nameInput.value = u.name;
      if (emailInput) emailInput.value = u.email;
      if (bioInput) bioInput.value = u.bio || '';
      ui.hydrateSidebarUser(u);
    }

    hydrateUserView(user);
    try {
      var profileData = await api.getProfile();
      if (profileData && profileData.user) {
        hydrateUserView(profileData.user);
      }
      if (profileData && profileData.stats) {
        if (statsAttemptsEl) statsAttemptsEl.textContent = String(profileData.stats.totalAttempts);
        if (statsAvgEl) statsAvgEl.textContent = profileData.stats.averageScore + '%';
      }
    } catch (err) {
      ui.toast(err.message || 'Unable to refresh profile data.', 'error');
    }

    document.querySelectorAll('[data-toggle-password]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var inp = document.getElementById(btn.getAttribute('data-toggle-password'));
        if (!inp) return;
        var isHidden = inp.type === 'password';
        inp.type = isHidden ? 'text' : 'password';
        var icon = btn.querySelector('.material-symbols-outlined');
        if (icon) icon.textContent = isHidden ? 'visibility_off' : 'visibility';
      });
    });

    if (profileForm) {
      [nameInput, emailInput].forEach(function (inp) {
        inp.addEventListener('input', function () { ui.clearFieldError(inp); });
      });

      profileForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        ui.clearFormErrors(profileForm);

        var name = nameInput.value.trim();
        var email = emailInput.value.trim();
        var bio = bioInput.value.trim();
        var invalid = false;

        if (name.length < 2) {
          ui.setFieldError(nameInput, 'Full name must be at least 2 characters.');
          invalid = true;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          ui.setFieldError(emailInput, 'Please enter a valid email address.');
          invalid = true;
        }
        if (invalid) return;

        ui.setButtonLoading(saveProfileBtn, true, 'Saving...');
        try {
          var updated = await api.updateProfile({ name: name, email: email, bio: bio });
          hydrateUserView(updated);
          ui.toast('Profile updated successfully.', 'success');
        } catch (err) {
          ui.showFormBannerError(profileForm, err.message || 'Failed to update profile.');
        } finally {
          ui.setButtonLoading(saveProfileBtn, false);
        }
      });
    }

    if (passwordForm) {
      [currPassInput, newPassInput, confirmPassInput].forEach(function (inp) {
        inp.addEventListener('input', function () { ui.clearFieldError(inp); });
      });

      passwordForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        ui.clearFormErrors(passwordForm);

        var curr = currPassInput.value;
        var next = newPassInput.value;
        var conf = confirmPassInput.value;
        var invalid = false;

        if (!curr) {
          ui.setFieldError(currPassInput, 'Enter your current password.');
          invalid = true;
        }
        if (next.length < 8) {
          ui.setFieldError(newPassInput, 'New password must be at least 8 characters.');
          invalid = true;
        }
        if (conf !== next) {
          ui.setFieldError(confirmPassInput, 'Passwords do not match.');
          invalid = true;
        }
        if (invalid) return;

        ui.setButtonLoading(savePassBtn, true, 'Updating...');
        try {
          await api.updatePassword({
            currentPassword: curr,
            newPassword: next
          });
          passwordForm.reset();
          ui.toast('Password updated successfully.', 'success');
        } catch (err) {
          ui.showFormBannerError(passwordForm, err.message || 'Could not update password.');
        } finally {
          ui.setButtonLoading(savePassBtn, false);
        }
      });
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    var page = document.body.dataset.page;
    if (page === 'dashboard') initDashboard();
    if (page === 'categories') initCategoriesPage();
    if (page === 'history') initHistoryPage();
    if (page === 'leaderboard') initLeaderboardPage();
    if (page === 'profile') initProfilePage();
  });
})(window);
