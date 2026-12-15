// Evidence hooks (inject through CDP, never shipped): log keydowns at window capture ("first") and window bubble ("last").
(() => {
  if (window.__kl) return 'already';
  window.__kl = [];
  const push = (e) => window.__kl.push(e);
  const mk = (phase) => (e) =>
    push({ phase, key: e.key, ctrl: e.ctrlKey, shift: e.shiftKey, alt: e.altKey, trusted: e.isTrusted, prevented: e.defaultPrevented, target: (e.target.tagName || '') + (e.target.className ? '.' + String(e.target.className).slice(0, 20) : '') });
  window.addEventListener('keydown', mk('first'), true);
  window.addEventListener('keydown', mk('last'), false);
  return 'installed';
})()


