'use strict';
/**
 * main.js  —  Người 3: Tích hợp, UI State & Release
 *
 * Nhiệm vụ:
 *  1. Kết nối auth/role guard cho mọi vai trò
 *  2. Toast & loading/empty state toàn cục
 *  3. Điều phối nav, switchView, page init
 *  4. Dispatch 'melodedu:authchange' sau login/logout từ app.js
 *
 * Load sau app.js (defer + type=module).
 * Không import app.js — gọi qua window để tránh circular.
 *
 * HTML cần thêm:
 *   <script src="../js/app.js" defer></script>
 *   <script type="module" src="../js/main.js"></script>
 */

import { Auth }    from './modules/auth.js';
import { Toast }   from './modules/toast.js';
import { Loading } from './modules/loading.js';

// Expose cho app.js dùng qua window (backward compat)
window.MelodEduMain = { Auth, Toast, Loading };

// ── Bootstrap ─────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', init);

function init() {
  applyAuthUI();
  Auth.applyGuards(document);
  bindAuthEvents();
  bindNavEvents();
  initPageState();
}

// ── Auth UI ───────────────────────────────────────────────────────────────

function applyAuthUI() {
  const user = Auth.current();
  Auth.renderAccountButton(document.getElementById('account-button'), user);

  const greeting = document.getElementById('home-greeting');
  if (greeting) {
    greeting.textContent = user
      ? `Chào ${user.name.trim().split(/\s+/).pop()}, buổi tập hôm nay.`
      : 'Buổi tập hôm nay.';
  }
}

// ── Auth events ───────────────────────────────────────────────────────────

/**
 * app.js phải dispatch CustomEvent('melodedu:authchange')
 * sau mỗi login / logout để main.js cập nhật UI.
 */
function bindAuthEvents() {
  document.addEventListener('melodedu:authchange', () => {
    applyAuthUI();
    Auth.applyGuards(document);
    // Cập nhật submissions nếu đang ở home
    if (document.body.dataset.page === 'home') renderSubmissionsPanel();
  });
}

// ── Nav ───────────────────────────────────────────────────────────────────

function bindNavEvents() {
  ['main-nav', 'mobile-nav'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', (e) => {
      const item = e.target.closest('[data-page]');
      if (!item) return;
      const page = item.dataset.page;
      if (typeof window.switchView === 'function') {
        window.switchView(page);
      } else {
        // Fallback nếu app.js chưa sẵn sàng
        const map = window.PAGES ?? {};
        if (map[page]?.file) location.href = map[page].file;
      }
    });
  });
}

// ── Page init ─────────────────────────────────────────────────────────────

function initPageState() {
  const page = document.body.dataset.page ?? 'home';
  const meta = window.PAGES?.[page];

  // Guard: page yêu cầu role cao hơn
  if (meta?.minRole && !Auth.can(meta.minRole)) {
    showAccessDenied();
    return;
  }

  if (page === 'home') renderSubmissionsPanel();
}

// ── Submissions panel (home) ──────────────────────────────────────────────

function renderSubmissionsPanel() {
  const heading = document.getElementById('submissions-heading');
  const panel   = document.getElementById('home-submissions');
  if (!panel || !heading) return;

  const user = Auth.current();
  if (!user) {
    heading.hidden = true;
    panel.hidden   = true;
    return;
  }

  heading.hidden = false;
  panel.hidden   = false;
  Loading.start(panel);

  // Đọc content từ localStorage (đã được Người 1 seed)
  let submissions = [];
  try {
    const c = JSON.parse(localStorage.getItem('melodedu-content-v1') || 'null');
    submissions = Array.isArray(c?.submissions) ? c.submissions : [];
  } catch { /* ignore */ }

  const mine = submissions.filter((s) => s.studentId === user.id);
  Loading.stop(panel);

  if (!mine.length) {
    Loading.empty(panel, 'Bạn chưa nộp bài tập nào.', '#i-clipboard');
    return;
  }

  panel.innerHTML = mine.map((s) => `
    <div class="submission-row">
      <span class="submission-title">${esc(s.title ?? 'Bài tập')}</span>
      <span class="submission-status ${s.grade != null ? 'graded' : 'pending'}">
        ${s.grade != null ? `${s.grade}/10` : 'Chờ chấm'}
      </span>
      ${s.feedback
        ? `<p class="submission-feedback">${esc(s.feedback)}</p>`
        : ''}
    </div>`).join('');
}

// ── Access denied ─────────────────────────────────────────────────────────

function showAccessDenied() {
  const content = document.getElementById('page-content');
  const denied  = document.getElementById('access-denied');
  if (content) content.hidden = true;
  if (denied)  denied.hidden  = false;
}

// ── Util ──────────────────────────────────────────────────────────────────

function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
