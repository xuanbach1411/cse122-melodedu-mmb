'use strict';
/**
 * modules/auth.js
 * Auth / role guard — đọc thẳng từ localStorage.
 * Không import app.js để tránh circular dependency.
 */

export const Auth = (() => {
  const USERS_KEY   = 'melodedu-users-v1';
  const SESSION_KEY = 'melodedu-session-v1';
  const ROLE_WEIGHT = { student: 1, teacher: 2, admin: 3 };

  /** Trả về user đang đăng nhập, hoặc null. */
  function current() {
    try {
      const session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      if (!session?.userId) return null;
      const users = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
      return Array.isArray(users)
        ? (users.find((u) => u.id === session.userId) ?? null)
        : null;
    } catch {
      return null;
    }
  }

  /** true khi user hiện tại có ít nhất minRole. */
  function can(minRole) {
    if (!minRole) return true;
    const user = current();
    if (!user) return minRole === 'student';
    return (ROLE_WEIGHT[user.role] ?? 0) >= (ROLE_WEIGHT[minRole] ?? 0);
  }

  /** Ẩn/hiện mọi [data-min-role] trong root theo role hiện tại. */
  function applyGuards(root = document) {
    root.querySelectorAll('[data-min-role]').forEach((el) => {
      el.hidden = !can(el.dataset.minRole);
    });
  }

  /** Cập nhật giao diện #account-button. */
  function renderAccountButton(btn, user) {
    if (!btn) return;
    if (user) {
      const parts = String(user.name || '').trim().split(/\s+/).filter(Boolean);
      const abbr  = (
        (parts[0]?.[0] ?? '') +
        (parts.length > 1 ? parts[parts.length - 1][0] : '')
      ).toUpperCase() || 'M';
      btn.innerHTML = `<span class="avatar-initials">${abbr}</span>`;
      btn.setAttribute('aria-label', `Tài khoản: ${user.name}`);
      btn.classList.add('signed-in');
    } else {
      btn.innerHTML = '<svg aria-hidden="true"><use href="#i-user"/></svg>';
      btn.setAttribute('aria-label', 'Đăng nhập hoặc đăng ký');
      btn.classList.remove('signed-in');
    }
  }

  return { current, can, applyGuards, renderAccountButton };
})();
