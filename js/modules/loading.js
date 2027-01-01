'use strict';
/**
 * modules/loading.js
 * Loading spinner và empty state helpers dùng toàn cục.
 */

export const Loading = (() => {
  const SPINNER_HTML =
    '<span class="state-loading" role="status" aria-live="polite">Đang tải…</span>';

  /** Hiện spinner trong container. */
  function start(container) {
    if (!container) return;
    container.innerHTML = SPINNER_HTML;
    container.hidden = false;
  }

  /** Xóa spinner khỏi container. */
  function stop(container) {
    if (!container) return;
    container.querySelector('.state-loading')?.remove();
  }

  /**
   * Hiện trạng thái rỗng khi không có dữ liệu.
   * @param {HTMLElement} container
   * @param {string} message
   * @param {string} [iconHref]  SVG use href, e.g. '#i-music'
   */
  function empty(container, message, iconHref = '#i-info') {
    if (!container) return;
    container.hidden = false;
    container.innerHTML = `
      <div class="empty-state" role="status">
        <span class="empty-icon">
          <svg aria-hidden="true"><use href="${iconHref}"/></svg>
        </span>
        <p>${String(message ?? '').replace(/[&<>"']/g, (c) =>
          ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))}</p>
      </div>`;
  }

  return { start, stop, empty };
})();
