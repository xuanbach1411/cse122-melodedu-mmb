'use strict';
/**
 * modules/toast.js
 * Wrapper gọn quanh #toast element.
 * Cho phép main.js và mọi module gọi Toast.show() mà không cần biết DOM.
 */

export const Toast = (() => {
  let _timer = null;

  /**
   * Hiện toast message.
   * @param {string} message
   * @param {number} duration  ms, mặc định 3200
   */
  function show(message, duration = 3200) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(_timer);
    _timer = setTimeout(() => el.classList.remove('show'), duration);
  }

  /** Ẩn toast ngay lập tức. */
  function hide() {
    clearTimeout(_timer);
    document.getElementById('toast')?.classList.remove('show');
  }

  return { show, hide };
})();
