/* QUIZLY — Quiz Taking & Results Breakdown Logic */
(function (global) {
  'use strict';

  var Quizly = global.Quizly;
  var api = Quizly.api;
  var ui = Quizly.ui;

  function initQuizPage() {
    if (document.body.dataset.page !== 'quiz') return;

    var user = ui.requireAuth('user');
    if (!user) return;

    var params = new URLSearchParams(window.location.search);
    var categoryParam = params.get('category') || 'web-fundamentals';

    var loadingEl = document.getElementById('quiz-loading');
    var emptyEl = document.getElementById('quiz-empty');
    var workspaceEl = document.getElementById('quiz-workspace');

    var titleEl = document.getElementById('quiz-title');
    var levelBadgeEl = document.getElementById('quiz-level');
    var subtitleEl = document.getElementById('quiz-subtitle');
    var timerEl = document.getElementById('quiz-timer');
    var progressBarEl = document.getElementById('quiz-progress-bar');
    var counterEl = document.getElementById('question-counter');
    var statusEl = document.getElementById('answered-status');
    var questionTextEl = document.getElementById('question-text');
    var optionsListEl = document.getElementById('options-list');
    var navGridEl = document.getElementById('question-nav-grid');
    var navSummaryEl = document.getElementById('nav-summary');
    var prevBtn = document.getElementById('prev-btn');
    var nextBtn = document.getElementById('next-btn');

    var modal = document.getElementById('submit-modal');
    var openModalBtn = document.getElementById('open-submit-modal');
    var closeModalX = document.getElementById('close-modal-x');
    var cancelSubmitBtn = document.getElementById('cancel-submit-btn');
    var confirmSubmitBtn = document.getElementById('confirm-submit-btn');
    var modalAnsweredCount = document.getElementById('modal-answered-count');
    var backLink = document.getElementById('quiz-back-link');

    var attemptId = null;
    var category = null;
    var questions = [];
    var answers = {};
    var currentIdx = 0;
    var expiresAtMs = 0;
    var timerInterval = null;
    var isSubmitting = false;

    function stopTimer() {
      if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
      }
    }

    function openModal() {
      if (!modal || !questions.length) return;
      var answeredCount = Object.keys(answers).length;
      modalAnsweredCount.textContent = answeredCount + ' of ' + questions.length;
      modal.removeAttribute('hidden');
      if (cancelSubmitBtn) cancelSubmitBtn.focus();
    }

    function closeModal() {
      if (!modal) return;
      modal.setAttribute('hidden', '');
    }

    async function handleSubmit(isAutoSubmit) {
      if (isSubmitting || !attemptId) return;
      isSubmitting = true;
      stopTimer();
      ui.setButtonLoading(confirmSubmitBtn, true, 'Submitting...');
      try {
        var result = await api.submitQuiz({
          attemptId: attemptId,
          answers: answers
        });
        if (isAutoSubmit) {
          ui.toast('Time is up! Your quiz has been submitted.', 'warning');
        }
        window.location.href = 'results.html?id=' + encodeURIComponent(result.attempt.id);
      } catch (err) {
        isSubmitting = false;
        ui.setButtonLoading(confirmSubmitBtn, false);
        ui.toast(err.message || 'Unable to submit quiz.', 'error');
      }
    }

    function render() {
      var q = questions[currentIdx];
      var answeredCount = Object.keys(answers).length;
      counterEl.textContent = 'Question ' + (currentIdx + 1) + ' of ' + questions.length;
      statusEl.textContent = answeredCount + ' of ' + questions.length + ' answered';
      navSummaryEl.textContent = answeredCount + '/' + questions.length;
      questionTextEl.textContent = q.questionText;
      progressBarEl.style.width = (((currentIdx + 1) / questions.length) * 100) + '%';

      prevBtn.disabled = currentIdx === 0;
      var nextLabel = nextBtn.querySelector('[data-next-label]');
      if (nextLabel) {
        nextLabel.textContent = currentIdx === questions.length - 1 ? 'Review Submit' : 'Next';
      }

      optionsListEl.innerHTML = '';
      var letters = ['A', 'B', 'C', 'D'];
      q.options.forEach(function (opt, idx) {
        var isSelected = answers[q.id] === idx;
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute('role', 'radio');
        btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
        btn.className = isSelected
          ? 'w-full text-left p-gutter-md rounded border-2 border-primary bg-surface-secondary flex items-center justify-between gap-gutter-md transition-colors duration-state-change ease-state-change'
          : 'w-full text-left p-gutter-md rounded border border-outline-variant bg-surface hover:border-primary/50 hover:bg-surface-container-low flex items-center justify-between gap-gutter-md transition-colors duration-state-change ease-state-change';

        var left = document.createElement('div');
        left.className = 'flex items-center gap-3 min-w-0';

        var badge = document.createElement('span');
        badge.className = isSelected
          ? 'w-7 h-7 rounded bg-primary text-on-primary inline-flex items-center justify-center font-label text-label-md shrink-0'
          : 'w-7 h-7 rounded bg-surface-container text-on-surface-variant inline-flex items-center justify-center font-label text-label-md shrink-0';
        badge.textContent = letters[idx] || String(idx + 1);

        var text = document.createElement('span');
        text.className = isSelected
          ? 'font-label text-label-lg text-on-primary-container'
          : 'font-body text-body-md text-on-surface';
        text.textContent = opt;

        left.appendChild(badge);
        left.appendChild(text);
        btn.appendChild(left);

        if (isSelected) {
          var icon = document.createElement('span');
          icon.className = 'material-symbols-outlined text-primary text-title-md shrink-0';
          icon.setAttribute('aria-hidden', 'true');
          icon.textContent = 'check_circle';
          btn.appendChild(icon);
        }

        btn.addEventListener('click', function () {
          answers[q.id] = idx;
          render();
        });
        optionsListEl.appendChild(btn);
      });

      navGridEl.innerHTML = '';
      questions.forEach(function (item, idx) {
        var isCurrent = idx === currentIdx;
        var isAnswered = Object.prototype.hasOwnProperty.call(answers, item.id);
        var pill = document.createElement('button');
        pill.type = 'button';
        pill.textContent = String(idx + 1);
        pill.setAttribute('aria-label', 'Go to question ' + (idx + 1));
        if (isCurrent) {
          pill.className = 'h-9 rounded bg-primary text-on-primary font-label text-label-md tabular-nums';
        } else if (isAnswered) {
          pill.className = 'h-9 rounded bg-surface-secondary border border-primary/40 text-on-primary-container font-label text-label-md tabular-nums hover:border-primary';
        } else {
          pill.className = 'h-9 rounded bg-surface border border-outline-variant text-on-surface-variant font-label text-label-md tabular-nums hover:border-primary/50';
        }
        pill.addEventListener('click', function () {
          currentIdx = idx;
          render();
        });
        navGridEl.appendChild(pill);
      });
    }

    function startTimer() {
      var timerBox = document.getElementById('quiz-timer-box');
      function updateTick() {
        var remainingSec = Math.max(0, Math.ceil((expiresAtMs - Date.now()) / 1000));
        timerEl.textContent = ui.formatDuration(remainingSec);
        if (remainingSec <= 60 && timerBox) {
          timerBox.className = 'inline-flex items-center gap-2 px-3 py-1.5 rounded bg-error-container border border-error/30';
          timerEl.className = 'font-mono text-mono-md text-on-error-container tabular-nums';
        }
        if (remainingSec <= 0) {
          handleSubmit(true);
        }
      }
      updateTick();
      timerInterval = setInterval(updateTick, 1000);
    }

    prevBtn.addEventListener('click', function () {
      if (currentIdx > 0) {
        currentIdx -= 1;
        render();
      }
    });

    nextBtn.addEventListener('click', function () {
      if (currentIdx < questions.length - 1) {
        currentIdx += 1;
        render();
      } else {
        openModal();
      }
    });

    openModalBtn.addEventListener('click', openModal);
    closeModalX.addEventListener('click', closeModal);
    cancelSubmitBtn.addEventListener('click', closeModal);
    confirmSubmitBtn.addEventListener('click', function () {
      handleSubmit(false);
    });

    if (modal) {
      modal.addEventListener('click', function (e) {
        if (e.target === modal) closeModal();
      });
    }

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && modal && !modal.hasAttribute('hidden')) {
        closeModal();
      }
    });

    if (backLink) {
      backLink.href = 'dashboard.html';
    }

    api.startQuiz(categoryParam).then(function (data) {
      attemptId = data.attemptId;
      category = data.category;
      questions = data.questions || [];
      expiresAtMs = new Date(data.expiresAt).getTime();

      if (loadingEl) loadingEl.setAttribute('hidden', '');

      if (titleEl) titleEl.textContent = category.name;
      if (levelBadgeEl) {
        levelBadgeEl.textContent = category.difficulty;
        levelBadgeEl.className = 'hidden sm:inline-flex items-center px-2 py-0.5 rounded-full ' + ui.difficultyBadgeClass(category.difficulty) + ' font-label text-label-sm';
      }
      if (subtitleEl) subtitleEl.textContent = category.subtitle || 'Timed Assessment';

      if (questions.length === 0) {
        if (emptyEl) emptyEl.removeAttribute('hidden');
        if (openModalBtn) openModalBtn.disabled = true;
        return;
      }

      if (workspaceEl) workspaceEl.removeAttribute('hidden');
      render();
      startTimer();
    }).catch(function (err) {
      if (loadingEl) loadingEl.setAttribute('hidden', '');
      if (emptyEl) {
        var msg = emptyEl.querySelector('p');
        if (msg && err.message) msg.textContent = err.message;
        emptyEl.removeAttribute('hidden');
      }
      if (openModalBtn) openModalBtn.disabled = true;
    });
  }

  async function initResultsPage() {
    if (document.body.dataset.page !== 'results') return;

    var currentUser = ui.requireAuth();
    if (!currentUser) return;

    var params = new URLSearchParams(window.location.search);
    var attemptId = params.get('id');

    var loadingEl = document.getElementById('results-loading');
    var emptyEl = document.getElementById('results-empty');
    var contentEl = document.getElementById('results-content');

    try {
      if (!attemptId) {
        var histRes = await api.getHistory({});
        var hist = histRes.history || [];
        if (hist.length > 0) attemptId = hist[0].id;
      }

      var resultData = attemptId ? await api.getAttemptById(attemptId) : null;
      if (loadingEl) loadingEl.setAttribute('hidden', '');

      if (!resultData) {
        if (emptyEl) emptyEl.removeAttribute('hidden');
        return;
      }

      if (contentEl) contentEl.removeAttribute('hidden');

      var attempt = resultData.attempt;
      var category = resultData.category;
      var questions = resultData.questions || [];
      var letters = ['A', 'B', 'C', 'D'];

      var statusPill = document.getElementById('result-status-pill');
      var titleEl = document.getElementById('result-category-title');
      var metaEl = document.getElementById('result-meta');
      var percentEl = document.getElementById('result-percentage');
      var fractionEl = document.getElementById('result-fraction');
      var durationEl = document.getElementById('result-duration');
      var passMarkEl = document.getElementById('result-pass-mark');
      var retakeLink = document.getElementById('result-retake-link');

      if (currentUser.role === 'admin') {
        if (retakeLink) retakeLink.setAttribute('hidden', '');
        var sidebarNav = document.querySelector('#app-sidebar nav');
        if (sidebarNav) {
          sidebarNav.setAttribute('aria-label', 'Admin navigation');
          sidebarNav.innerHTML =
            '<a href="admin-dashboard.html" class="flex items-center gap-3 px-3 py-2.5 rounded text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface font-label text-label-lg transition-colors duration-state-change"><span class="material-symbols-outlined text-title-md" aria-hidden="true">dashboard</span><span>Overview</span></a>' +
            '<a href="admin-categories.html" class="flex items-center gap-3 px-3 py-2.5 rounded text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface font-label text-label-lg transition-colors duration-state-change"><span class="material-symbols-outlined text-title-md" aria-hidden="true">category</span><span>Categories</span></a>' +
            '<a href="admin-questions.html" class="flex items-center gap-3 px-3 py-2.5 rounded text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface font-label text-label-lg transition-colors duration-state-change"><span class="material-symbols-outlined text-title-md" aria-hidden="true">help_center</span><span>Questions</span></a>' +
            '<a href="admin-users.html" class="flex items-center gap-3 px-3 py-2.5 rounded text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface font-label text-label-lg transition-colors duration-state-change"><span class="material-symbols-outlined text-title-md" aria-hidden="true">group</span><span>Registered Users</span></a>' +
            '<a href="admin-results.html" aria-current="page" class="flex items-center gap-3 px-3 py-2.5 rounded bg-surface-secondary text-on-primary-container font-label text-label-lg"><span class="material-symbols-outlined text-primary text-title-md" aria-hidden="true">fact_check</span><span>Quiz Results</span></a>';
        }
        var logoutBtn = document.getElementById('sidebar-logout-btn');
        if (logoutBtn) logoutBtn.dataset.role = 'admin';
        var topRightLink = document.querySelector('header a[href="categories.html"]');
        if (topRightLink) {
          topRightLink.href = 'admin-results.html';
          topRightLink.innerHTML = '<span>Back to Results</span><span class="material-symbols-outlined text-title-md" aria-hidden="true">arrow_forward</span>';
        }
      }

      if (statusPill) {
        if (attempt.passed) {
          statusPill.className = 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-md';
          statusPill.innerHTML = '<span class="material-symbols-outlined text-title-md" aria-hidden="true">check_circle</span><span>Passed</span>';
        } else {
          statusPill.className = 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-error-container text-on-error-container font-label text-label-md';
          statusPill.innerHTML = '<span class="material-symbols-outlined text-title-md" aria-hidden="true">cancel</span><span>Needs Review</span>';
        }
      }

      if (titleEl) titleEl.textContent = category.name + ' Results';
      if (metaEl) metaEl.textContent = 'Completed by ' + resultData.userName + ' on ' + ui.formatDate(attempt.completedAt);
      if (percentEl) percentEl.textContent = attempt.percentage + '%';
      if (fractionEl) fractionEl.textContent = attempt.score + ' / ' + attempt.totalQuestions + ' correct';
      if (durationEl) durationEl.textContent = ui.formatDuration(attempt.timeTaken);
      if (passMarkEl) passMarkEl.textContent = (category.passPercentage || 70) + '%';
      if (retakeLink) retakeLink.href = 'quiz.html?category=' + encodeURIComponent(category.slug || category.id);

      var reviewList = document.getElementById('results-review-list');
      var filterBtns = document.querySelectorAll('[data-review-filter]');
      var activeFilter = 'all';

      function renderReview() {
        if (!reviewList) return;
        var filtered = questions.filter(function (q) {
          if (activeFilter === 'correct') return q.isCorrect;
          if (activeFilter === 'incorrect') return !q.isCorrect;
          return true;
        });

        if (filtered.length === 0) {
          reviewList.innerHTML =
            '<div class="p-gutter-lg rounded-md bg-surface border border-outline-variant text-center">' +
              '<p class="font-body text-body-md text-on-surface-variant">No questions match this filter.</p>' +
            '</div>';
          return;
        }

        reviewList.innerHTML = filtered.map(function (q) {
          var originalIdx = questions.indexOf(q);
          var chosen = q.selectedOption;
          var isCorrect = q.isCorrect;
          var badge = isCorrect
            ? '<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm"><span class="material-symbols-outlined text-label-md" aria-hidden="true">check_circle</span>Correct</span>'
            : '<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-error-container text-on-error-container font-label text-label-sm"><span class="material-symbols-outlined text-label-md" aria-hidden="true">cancel</span>' + (chosen === null || chosen === undefined ? 'Unanswered' : 'Incorrect') + '</span>';

          var optionsHtml = q.options.map(function (opt, idx) {
            var isChosen = chosen === idx;
            var isAnswer = q.correctAnswer === idx;
            var cls = 'p-3 rounded border flex items-center justify-between gap-3 ';
            var tag = '';
            if (isAnswer) {
              cls += 'border-success/40 bg-success-container text-on-success-container';
              tag = '<span class="font-label text-label-sm">Correct answer</span>';
            } else if (isChosen && !isAnswer) {
              cls += 'border-error/40 bg-error-container text-on-error-container';
              tag = '<span class="font-label text-label-sm">Your answer</span>';
            } else {
              cls += 'border-outline-variant bg-surface text-on-surface-variant';
            }
            return (
              '<div class="' + cls + '">' +
                '<div class="flex items-center gap-2.5 min-w-0">' +
                  '<span class="w-6 h-6 rounded bg-surface/80 border border-outline-variant inline-flex items-center justify-center font-label text-label-sm shrink-0">' + letters[idx] + '</span>' +
                  '<span class="font-body text-body-md">' + ui.escapeHtml(opt) + '</span>' +
                '</div>' +
                tag +
              '</div>'
            );
          }).join('');

          var explanationHtml = q.explanation
            ? '<p class="pt-2 border-t border-outline-variant font-body text-body-sm text-on-surface-variant"><strong class="font-label text-on-surface">Explanation:</strong> ' + ui.escapeHtml(q.explanation) + '</p>'
            : '';

          return (
            '<article class="p-gutter-lg rounded-md bg-surface border border-outline-variant shadow-sm flex flex-col gap-gutter-md">' +
              '<header class="flex items-start justify-between gap-gutter-sm">' +
                '<div class="flex flex-col gap-1">' +
                  '<span class="font-label text-label-md text-primary">Question ' + (originalIdx + 1) + '</span>' +
                  '<h3 class="font-title text-title-md text-on-surface">' + ui.escapeHtml(q.questionText) + '</h3>' +
                '</div>' +
                badge +
              '</header>' +
              '<div class="flex flex-col gap-2">' + optionsHtml + '</div>' +
              explanationHtml +
            '</article>'
          );
        }).join('');
      }

      filterBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          activeFilter = btn.getAttribute('data-review-filter');
          filterBtns.forEach(function (b) {
            var active = b.getAttribute('data-review-filter') === activeFilter;
            b.className = active
              ? 'px-3 py-1.5 rounded-full bg-primary text-on-primary font-label text-label-md'
              : 'px-3 py-1.5 rounded-full bg-surface border border-outline-variant text-on-surface-variant hover:bg-surface-secondary font-label text-label-md';
          });
          renderReview();
        });
      });

      renderReview();
    } catch (err) {
      if (loadingEl) loadingEl.setAttribute('hidden', '');
      if (emptyEl) {
        var p = emptyEl.querySelector('p');
        if (p && err.message) p.textContent = err.message;
        emptyEl.removeAttribute('hidden');
      }
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    initQuizPage();
    initResultsPage();
  });
})(window);
