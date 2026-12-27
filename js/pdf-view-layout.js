// Both score panes keep their own scroll container and use the existing practice session.
export function initPdfViewLayout(native, view, closeMenus, chooseView) {
  const stage = view.parentElement;
  const button = document.getElementById('pdf-view-button');
  const menu = document.getElementById('pdf-view-menu');
  const divider = document.getElementById('pdf-divider');
  const choices = [...menu.querySelectorAll('[data-view]')];
  let displayed, selected, share = 50, drag;

  // PDF zoom can wrap. Keep the instrument shortcut above it and clear of the divider.
  const zoom = view.querySelector('.pdf-zoom-control');
  new ResizeObserver(() => {
    stage.style.setProperty('--pdf-zoom-height', zoom.offsetHeight + 'px');
    stage.classList.toggle('narrow-pdf', zoom.offsetWidth > 0 && zoom.offsetWidth < 170);
  }).observe(zoom);

  function setShare(value) {
    share = Math.max(20, Math.min(80, Math.round(value)));
    stage.style.setProperty('--notation-share', share + 'fr');
    stage.style.setProperty('--pdf-share', (100 - share) + 'fr');
    divider.setAttribute('aria-valuenow', String(share));
    divider.setAttribute('aria-valuetext', share + '% notation');
  }
  function endDrag() {
    if (!drag) return;
    const id = drag.id;
    drag = null;
    divider.classList.remove('dragging');
    divider.style.removeProperty('transform');
    if (divider.hasPointerCapture(id)) divider.releasePointerCapture(id);
  }
  function draggedShare(x) {
    return Math.max(20, Math.min(80, drag.share + 100 * (x - drag.x) / drag.width));
  }
  divider.onpointerdown = event => {
    if (drag || !event.isPrimary || event.button !== 0) return;
    const width = native.offsetWidth + view.offsetWidth;
    if (!width) return;
    drag = {id:event.pointerId, x:event.clientX, width, share};
    divider.setPointerCapture(event.pointerId);
    divider.classList.add('dragging');
  };
  // Move a guide during the drag. Reflow notation and rasterize PDF pages once on release.
  divider.onpointermove = event => {
    if (drag?.id !== event.pointerId) return;
    const distance = (draggedShare(event.clientX) - drag.share) * drag.width / 100;
    divider.style.transform = 'translateX(' + distance + 'px)';
  };
  divider.onpointerup = event => {
    if (drag?.id !== event.pointerId) return;
    setShare(draggedShare(event.clientX));
    endDrag();
  };
  divider.onlostpointercapture = divider.onpointercancel = endDrag;
  divider.onkeydown = event => {
    const values = {ArrowLeft:share - 5, ArrowRight:share + 5, Home:20, End:80};
    if (!Object.hasOwn(values, event.key)) return;
    event.preventDefault();
    setShare(values[event.key]);
  };
  button.addEventListener('click', event => {
    event.stopPropagation();
    if (!menu.matches(':popover-open')) closeMenus();
  });
  for (const choice of choices) choice.onclick = () => {
    chooseView(choice.dataset.view);
    button.focus({preventScroll:true});
  };
  return function display(mode,choiceMode=mode) {
    // The marking tools can temporarily reveal the PDF without changing
    // the player's checked reading view.
    if(selected!==choiceMode){
      selected=choiceMode;
      for(const choice of choices)choice.setAttribute('aria-pressed',String(choice.dataset.view===selected));
    }
    if (displayed === mode) return;
    displayed = mode;
    endDrag();
    button.hidden = !mode;
    if (!mode) menu.hidePopover();
    native.inert = mode === 'pdf';
    native.classList.toggle('pdf-covered', native.inert);
    view.hidden = mode !== 'pdf' && mode !== 'split';
    divider.hidden = mode !== 'split';
    stage.classList.toggle('pdf-split', !divider.hidden);
    return true;
  };
}
