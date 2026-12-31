/* ui-feedback.js — shared toast, confirm modal and input modal primitives.
 * Served as a literal static route from server.js and loaded by renderShell().
 * Replaces native alert() / confirm() / prompt() across the web UI.
 *
 * Design: all user text is inserted via textContent (never innerHTML), styles
 * use the shared design-system tokens with light-mode fallbacks, and modal
 * focus/Escape/backdrop behaviour is handled here so every callsite gets the
 * same accessible interaction for free.
 */
(function () {
  'use strict';

  var STYLE_ID = 'sw-feedback-styles';
  var STYLES = [
    '.sw-fb-toasts{position:fixed;top:16px;right:16px;z-index:2000;display:flex;flex-direction:column;gap:8px;max-width:min(420px,calc(100vw - 32px))}',
    '.sw-fb-toast{display:flex;align-items:flex-start;gap:10px;padding:12px 14px;border-radius:8px;border:1px solid var(--line,#E4E7EB);background:var(--surface,#FFFFFF);color:var(--ink,#14171A);box-shadow:0 8px 24px rgba(0,0,0,.12);font-family:var(--sans,system-ui,sans-serif);font-size:13px;line-height:1.45}',
    '.sw-fb-toast--error{border-color:var(--danger,#B91C1C);background:var(--danger-soft,#FEE2E2);color:var(--ink,#14171A)}',
    '.sw-fb-toast--success{border-color:var(--success,#15803D);background:var(--success-soft,#DCFCE7);color:var(--ink,#14171A)}',
    '.sw-fb-toast-msg{flex:1;white-space:pre-wrap;word-break:break-word}',
    '.sw-fb-toast-close{border:none;background:none;color:inherit;font-size:16px;line-height:1;cursor:pointer;padding:0 2px;opacity:.7}',
    '.sw-fb-toast-close:hover{opacity:1}',
    '.sw-fb-backdrop{position:fixed;inset:0;z-index:2100;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.5)}',
    '.sw-fb-dialog{width:100%;max-width:440px;padding:20px;border-radius:10px;border:1px solid var(--line,#E4E7EB);background:var(--surface,#FFFFFF);color:var(--ink,#14171A);box-shadow:0 16px 48px rgba(0,0,0,.22);font-family:var(--sans,system-ui,sans-serif)}',
    '.sw-fb-title{margin:0 0 8px;font-size:16px;font-weight:600}',
    '.sw-fb-message{margin:0 0 16px;font-size:13px;line-height:1.55;color:var(--ink-2,#3F454C);white-space:pre-wrap;word-break:break-word}',
    '.sw-fb-input{width:100%;box-sizing:border-box;padding:8px 10px;margin:0 0 16px;border:1px solid var(--line,#E4E7EB);border-radius:6px;background:var(--surface,#FFFFFF);color:var(--ink,#14171A);font:inherit;font-size:13px}',
    '.sw-fb-error{margin:-10px 0 14px;font-size:12px;color:var(--danger,#B91C1C)}',
    '.sw-fb-actions{display:flex;justify-content:flex-end;gap:8px}',
    '.sw-fb-btn{padding:8px 14px;border-radius:7px;border:1px solid var(--line,#E4E7EB);background:var(--surface-2,#F2F3F5);color:var(--ink,#14171A);font:inherit;font-size:13px;font-weight:500;cursor:pointer}',
    '.sw-fb-btn--primary{border-color:var(--accent,#2563EB);background:var(--accent,#2563EB);color:var(--bg,#FAFAFA)}',
    '.sw-fb-btn--danger{border-color:var(--danger,#B91C1C);background:var(--danger-soft,#FEE2E2);color:var(--danger,#B91C1C)}',
    '.sw-fb-btn:focus-visible,.sw-fb-input:focus-visible,.sw-fb-toast-close:focus-visible{outline:2px solid var(--accent,#2563EB);outline-offset:2px}'
  ].join('\n');

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = STYLES;
    (document.head || document.documentElement).appendChild(style);
  }

  function ensureToastContainer() {
    var el = document.getElementById('sw-fb-toasts');
    if (!el) {
      el = document.createElement('div');
      el.id = 'sw-fb-toasts';
      el.className = 'sw-fb-toasts';
      el.setAttribute('aria-live', 'polite');
      (document.body || document.documentElement).appendChild(el);
    }
    return el;
  }

  function toast(message, kind) {
    if (typeof document === 'undefined' || !document.body) return null;
    ensureStyles();
    var k = kind === 'error' || kind === 'success' ? kind : 'info';
    var el = document.createElement('div');
    el.className = 'sw-fb-toast sw-fb-toast--' + k;
    el.setAttribute('role', k === 'error' ? 'alert' : 'status');
    var msg = document.createElement('span');
    msg.className = 'sw-fb-toast-msg';
    msg.textContent = String(message == null ? '' : message);
    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'sw-fb-toast-close';
    close.setAttribute('aria-label', 'Dismiss notification');
    close.textContent = '×';
    el.appendChild(msg);
    el.appendChild(close);
    var container = ensureToastContainer();
    container.appendChild(el);
    var timer = setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, k === 'error' ? 8000 : 5000);
    close.addEventListener('click', function () {
      clearTimeout(timer);
      if (el.parentNode) el.parentNode.removeChild(el);
    });
    return el;
  }

  function normalizeOptions(options, defaultTitle) {
    if (typeof options === 'string') return { message: options, title: defaultTitle };
    return options || {};
  }

  var activeModal = null;

  function closeModal(result) {
    if (!activeModal) return;
    var m = activeModal;
    activeModal = null;
    document.removeEventListener('keydown', m.onKeyDown);
    if (m.backdrop.parentNode) m.backdrop.parentNode.removeChild(m.backdrop);
    if (m.prevFocus && typeof m.prevFocus.focus === 'function') {
      try { m.prevFocus.focus(); } catch (_) { /* element may be gone */ }
    }
    m.resolve(result);
  }

  function openModal(config) {
    if (typeof document === 'undefined' || !document.body) return Promise.resolve(config.cancelValue);
    ensureStyles();
    if (activeModal) closeModal(config.cancelValue);

    var prevFocus = document.activeElement;
    var backdrop = document.createElement('div');
    backdrop.className = 'sw-fb-backdrop';
    var dialog = document.createElement('div');
    dialog.className = 'sw-fb-dialog';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    var titleId = 'sw-fb-title-' + Math.random().toString(36).slice(2);
    var msgId = 'sw-fb-msg-' + Math.random().toString(36).slice(2);
    dialog.setAttribute('aria-labelledby', titleId);

    var title = document.createElement('h2');
    title.id = titleId;
    title.className = 'sw-fb-title';
    title.textContent = config.title || '';
    dialog.appendChild(title);

    if (config.message) {
      var message = document.createElement('p');
      message.id = msgId;
      message.className = 'sw-fb-message';
      message.textContent = String(config.message);
      dialog.appendChild(message);
      dialog.setAttribute('aria-describedby', msgId);
    }

    var input = null;
    var errorEl = null;
    if (config.input) {
      input = document.createElement('input');
      input.type = 'text';
      input.className = 'sw-fb-input';
      input.value = config.value == null ? '' : String(config.value);
      if (config.inputLabel) input.setAttribute('aria-label', config.inputLabel);
      dialog.appendChild(input);
      errorEl = document.createElement('div');
      errorEl.className = 'sw-fb-error';
      errorEl.style.display = 'none';
      dialog.appendChild(errorEl);
    }

    var actions = document.createElement('div');
    actions.className = 'sw-fb-actions';
    var cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'sw-fb-btn';
    cancel.textContent = config.cancelLabel || 'Cancel';
    var confirm = document.createElement('button');
    confirm.type = 'button';
    confirm.className = 'sw-fb-btn ' + (config.danger ? 'sw-fb-btn--danger' : 'sw-fb-btn--primary');
    confirm.textContent = config.confirmLabel || (config.input ? 'Save' : 'Confirm');
    actions.appendChild(cancel);
    actions.appendChild(confirm);
    dialog.appendChild(actions);
    backdrop.appendChild(dialog);
    document.body.appendChild(backdrop);

    return new Promise(function (resolve) {
      activeModal = {
        backdrop: backdrop,
        resolve: resolve,
        prevFocus: prevFocus,
        onKeyDown: function (ev) {
          if (ev.key === 'Escape') {
            ev.preventDefault();
            closeModal(config.cancelValue);
          } else if (ev.key === 'Tab') {
            var focusables = [cancel, confirm];
            if (input) focusables.unshift(input);
            var idx = focusables.indexOf(document.activeElement);
            var next = ev.shiftKey ? (idx <= 0 ? focusables.length - 1 : idx - 1) : (idx + 1) % focusables.length;
            ev.preventDefault();
            focusables[next].focus();
          }
        }
      };
      document.addEventListener('keydown', activeModal.onKeyDown);
      cancel.addEventListener('click', function () { closeModal(config.cancelValue); });
      backdrop.addEventListener('click', function (ev) { if (ev.target === backdrop) closeModal(config.cancelValue); });
      confirm.addEventListener('click', function () {
        if (input) {
          var value = input.value.trim();
          if (config.required && !value) {
            errorEl.textContent = 'This field is required.';
            errorEl.style.display = 'block';
            input.focus();
            return;
          }
          closeModal(value);
          return;
        }
        closeModal(true);
      });
      if (input) {
        input.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter') { ev.preventDefault(); confirm.click(); }
        });
        input.focus();
      } else {
        // A destructive dialog starts on Cancel, so Enter on arrival changes nothing.
        (config.danger ? cancel : confirm).focus();
      }
    });
  }

  function confirm(options) {
    var o = normalizeOptions(options, 'Are you sure?');
    return openModal({
      title: o.title || o.message || 'Are you sure?',
      message: o.title ? o.message : '',
      confirmLabel: o.confirmLabel || 'Confirm',
      cancelLabel: o.cancelLabel || 'Cancel',
      danger: !!o.danger,
      cancelValue: false
    });
  }

  function prompt(options) {
    var o = normalizeOptions(options, 'Enter a value');
    return openModal({
      title: o.title || 'Enter a value',
      message: o.message || '',
      input: true,
      inputLabel: o.label || o.title || 'Value',
      value: o.value,
      required: o.required !== false,
      confirmLabel: o.confirmLabel || 'Save',
      cancelLabel: o.cancelLabel || 'Cancel',
      cancelValue: null
    });
  }

  function inlineError(elementId, message) {
    if (typeof document === 'undefined') return;
    var el = document.getElementById(elementId);
    if (!el) return;
    el.textContent = message == null ? '' : String(message);
    el.style.display = el.textContent ? '' : 'none';
  }

  window.swFeedback = { toast: toast, confirm: confirm, prompt: prompt, inlineError: inlineError };
  window.swToast = toast;
  window.swConfirm = confirm;
  window.swPrompt = prompt;
  window.swInlineError = inlineError;
})();
