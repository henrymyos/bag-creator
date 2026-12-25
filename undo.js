// One-level Undo: a bar naming the last change for 5 seconds, or Cmd/Ctrl+Z while it is up.
// offerUndo(text, fn) replaces any earlier offer; without fn it only says something.
// dismissUndo() drops it. Styles: size.css.
(function () {
  let undo = null, timer = null;
  const bar = document.createElement('div');
  bar.className = 'undo-bar';
  bar.setAttribute('role', 'status');
  bar.innerHTML = '<span></span><button type="button">Undo</button>';
  document.body.appendChild(bar);

  window.dismissUndo = () => { undo = null; clearTimeout(timer); bar.classList.remove('show'); };
  window.offerUndo = (text, fn) => {
    undo = fn;
    bar.firstChild.textContent = text;
    bar.lastChild.hidden = !fn;
    bar.classList.add('show');
    clearTimeout(timer);
    timer = setTimeout(dismissUndo, 5000);
  };
  function perform() { const fn = undo; dismissUndo(); if (fn) fn(); }

  bar.lastChild.addEventListener('click', perform);
  document.addEventListener('keydown', e => {
    if (e.key.toLowerCase() !== 'z' || !(e.metaKey || e.ctrlKey) || e.shiftKey || !undo) return;
    // A field you type in keeps its own undo.
    if (e.target.matches?.('input:not([type=range], [type=checkbox]), textarea')) return;
    e.preventDefault();
    perform();
  });
})();
