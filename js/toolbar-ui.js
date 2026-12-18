// toolbar-ui.js
// Owns: popup menu open/close behavior and responsive toolbar collapse wiring
// Do NOT: put trainer, MIDI routing, or alphaTab business logic here

const PANEL_BY_BUTTON = {
  'btn-scores': 'scores-panel',
  'btn-practice': 'practice-popup',
  'practice-status': 'results-popup',
  'btn-tempo': 'tempo-popup',
  'btn-looper': 'looper-popup',
  'btn-audio': 'audio-popup',
  'btn-display': 'display-popup',
  'btn-help': 'help-popup',
  'btn-more': 'more-popup',
  'btn-options': 'options-overlay',
  'start-midi': 'options-overlay',
  'start-guide': 'help-popup',
};

function setPopupState(element, isOpen) {
  if (!element) return;
  element.classList.toggle('hidden', !isOpen);
  element.classList.toggle('is-open', isOpen);
  element.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
}

// Read only the bundled player guide, and only when Help is first opened.
async function showQuickStart(content) {
  if (content.dataset.loaded || content.getAttribute('aria-busy') === 'true') return;
  content.setAttribute('aria-busy', 'true');
  content.textContent = 'Loading Quick start…';
  try {
    const [response] = await Promise.all([
      fetch('./README.md'),
      import('../assets/vendor/marked/marked.umd.js')
    ]);
    if (!response.ok) throw new Error('Guide unavailable');
    const markdown = await response.text();
    const section = markdown.split(/^## Quick start[ \t]*\r?$/m)[1]?.split(/^## /m)[0].trim();
    if (!section) throw new Error('Quick start missing');

    const template = document.createElement('template');
    template.innerHTML = globalThis.marked.parse(section);
    for (const list of template.content.querySelectorAll('ol, ul')) list.classList.add('menu-help-list');
    for (const link of template.content.querySelectorAll('a[href]')) {
      const path = link.getAttribute('href');
      if (path.startsWith('#')) link.setAttribute('href', './README.html' + path);
      link.target = '_blank';
      link.rel = 'noopener';
    }
    content.replaceChildren(template.content);
    content.dataset.loaded = 'true';
  } catch {
    content.textContent = 'Quick start could not load. Choose Try a demo or open a song in Scores. Reopen Help to try again.';
  } finally {
    content.setAttribute('aria-busy', 'false');
  }
}

export function initToolbar({ onIntent } = {}) {
  void onIntent;

  const toolbar = document.getElementById('static-menu');
  const backdrop = document.getElementById('toolbar-backdrop');
  const more = document.getElementById('btn-more');
  const media = document.getElementById('btn-media-sync');
  const buttonIds = Object.keys(PANEL_BY_BUTTON);
  const buttons = buttonIds
    .map((id) => document.getElementById(id))
    .filter(Boolean);
  const launchButtons = Array.from(document.querySelectorAll('[data-launch-panel]'));
  const panelIds = new Set([
    ...Object.values(PANEL_BY_BUTTON),
    ...launchButtons.map((button) => button.dataset.launchPanel),
  ]);
  const panels = Array.from(panelIds)
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  let activeButtonId = null;
  let activePanelId = null;
  function updateTriggers() {
    for (const button of buttons) {
      const panelId = PANEL_BY_BUTTON[button.id];
      const active = activeButtonId === button.id;
      button.classList.toggle('is-open', active);
      button.setAttribute('aria-controls', active ? activePanelId : panelId);
      button.setAttribute('aria-expanded', String(activePanelId === panelId || active));
    }
    for (const button of launchButtons) {
      button.setAttribute('aria-controls', button.dataset.launchPanel);
      button.setAttribute('aria-expanded', String(activePanelId === button.dataset.launchPanel));
    }
  }
  updateTriggers();

  const scoreActions = document.querySelectorAll('.score-action-list');
  for (const list of scoreActions) {
    const trigger = document.querySelector(`button[popovertarget="${list.id}"]`);
    function position() {
      const button = trigger.getBoundingClientRect();
      const menu = list.getBoundingClientRect();
      const gap = 4;
      const width = document.documentElement.clientWidth;
      const height = document.documentElement.clientHeight;
      const left = button.left + menu.width <= width - gap ? button.left : button.right - menu.width;
      const below = button.bottom + gap;
      const top = below + menu.height <= height - gap ? below : button.top - gap - menu.height;
      list.style.left = Math.max(gap, Math.min(left, width - menu.width - gap)) + 'px';
      list.style.top = Math.max(gap, Math.min(top, height - menu.height - gap)) + 'px';
    }
    list.addEventListener('toggle', event => {
      if (event.newState === 'open') {
        position();
        window.addEventListener('resize', position);
        document.addEventListener('scroll', position, true);
      } else {
        window.removeEventListener('resize', position);
        document.removeEventListener('scroll', position, true);
      }
    });
    list.addEventListener('click', event => {
      if (event.target.closest('button') && !event.target.closest('#pdf-clear-controls')) list.hidePopover();
    });
  }

  function blurFocusedDescendant(root) {
    const active = document.activeElement;
    if (root && active instanceof HTMLElement && root.contains(active)) {
      active.blur();
    }
  }

  function closeAllPopups() {
    for (const list of scoreActions) list.hidePopover();
    if (!activePanelId) return;
    panels.forEach((panel) => {
      blurFocusedDescendant(panel);
      setPopupState(panel, false);
    });
    activeButtonId = null;
    activePanelId = null;
    updateTriggers();
    if (backdrop) {
      backdrop.classList.add('hidden');
    }
  }

  function openPanelById(panelId, sourceButtonId, keyboard) {
    const nextPanel = document.getElementById(panelId);
    if (!nextPanel) return;

    const isSamePanel = activePanelId === panelId;
    closeAllPopups();
    if (isSamePanel) return;

    activeButtonId = sourceButtonId;
    activePanelId = panelId;
    setPopupState(nextPanel, true);
    if (panelId === 'practice-popup') nextPanel.scrollTop = 0;
    if (panelId === 'help-popup') {
      nextPanel.scrollTop = 0;
      showQuickStart(document.getElementById('quick-start-content'));
    }
    const suggestionError = nextPanel.querySelector?.('.suggestion-error');
    if (suggestionError) suggestionError.textContent = '';
    updateTriggers();
    if (backdrop) {
      backdrop.classList.remove('hidden');
    }

    if (sourceButtonId === 'start-guide' || sourceButtonId === 'start-midi') {
      nextPanel.scrollTop = 0;
      const target = sourceButtonId === 'start-guide' ? document.getElementById('quick-start')
        : nextPanel.querySelector('#midi-input-select:enabled') || nextPanel.querySelector('h2');
      if (target.tagName === 'H2') target.tabIndex = -1;
      target.focus({preventScroll: true});
    } else if (panelId === 'results-popup') {
      nextPanel.scrollTop = 0;
      if (keyboard) document.getElementById('practice-result-title').focus({preventScroll: true});
    } else if (keyboard) {
      // Native activation fires click after Space is released. Move focus only then.
      const controls = nextPanel.querySelectorAll('button:enabled, input:enabled, select:enabled, textarea:enabled, summary, a[href]');
      const first = Array.from(controls).find(control => control.getClientRects().length);
      if (!first) nextPanel.tabIndex = -1;
      (first || nextPanel).focus();
    }
  }

  document.getElementById('results-close')?.addEventListener('click', () => {
    closeAllPopups();
    document.getElementById('practice-status').focus({preventScroll: true});
  });
  document.getElementById('results-history')?.addEventListener('click', () => {
    openPanelById('practice-popup', 'btn-practice', false);
    const history = document.getElementById('practice-history');
    history.open = true;
    history.scrollIntoView({block:'start'});
    history.querySelector('summary').focus({preventScroll: true});
  });

  buttons.forEach((button) => {
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      if (button === more) updateToolbarLayout();
      openPanelById(PANEL_BY_BUTTON[button.id], button.id, event.detail === 0);
    });
  });

  launchButtons.forEach((button) => {
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      // Opening an empty sync editor activates Load / options automatically.
      // Return to the toolbar then, or to Load / options if opened there.
      let source = more;
      if (button.dataset.launchPanel === 'media-popup') {
        if (event.isTrusted) source = button;
        else if (media.getClientRects().length) source = media;
      }
      openPanelById(button.dataset.launchPanel, source.id, event.detail === 0);
    });
  });

  panels.forEach((panel) => {
    panel.addEventListener('click', (event) => {
      event.stopPropagation();
    });
  });

  // The CSS controls which tools fit. Pair the entries by tool, including
  // Media Sync, which opens an editor instead of a toolbar popup.
  const overflowShortcuts = Array.from(document.querySelectorAll('#more-popup [data-tool]'), shortcut => ({
    shortcut, trigger: toolbar.querySelector('[data-tool="' + shortcut.dataset.tool + '"]'),
    panel: shortcut.dataset.launchPanel || 'media-popup',
  }));
  const updateToolbarLayout = () => {
    if (!toolbar) return;
    document.documentElement?.style?.setProperty('--toolbar-height', toolbar.getBoundingClientRect().height + 'px');
    if (toolbar.hidden) return;
    const focused = document.activeElement;
    for (const {shortcut, trigger, panel} of overflowShortcuts) {
      const direct = trigger.getClientRects().length > 0;
      shortcut.hidden = direct;
      if (activePanelId === 'more-popup' && direct && focused === shortcut) {
        closeAllPopups();
        trigger.focus({preventScroll:true});
      } else if (panel === activePanelId &&
                 (activeButtonId === more.id || activeButtonId === trigger.id)) {
        activeButtonId = direct ? trigger.id : more.id;
        updateTriggers();
      }
    }
    if (activePanelId === 'more-popup' && !more.getClientRects().length) {
      closeAllPopups();
      document.getElementById('btn-help').focus({preventScroll:true});
    }
  };
  updateToolbarLayout();
  window.addEventListener('resize', updateToolbarLayout);
  if (typeof ResizeObserver !== 'undefined' && toolbar) {
    const toolbarObserver = new ResizeObserver(updateToolbarLayout);
    toolbarObserver.observe(toolbar);
  }

  backdrop?.addEventListener('click', closeAllPopups);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && activePanelId && !event.defaultPrevented) {
      if (event.target?.closest('dialog[open]')) return;
      if (Array.from(scoreActions).some(list => list.matches(':popover-open'))) return;
      let trigger = document.getElementById(activeButtonId);
      // The toolbar may have collapsed while its panel was open.
      if (trigger?.getClientRects?.().length === 0) {
        const direct = overflowShortcuts.find(item => item.panel === activePanelId)?.trigger;
        trigger = direct?.getClientRects().length ? direct :
          (more.getClientRects().length ? more : document.getElementById('btn-practice'));
      }
      closeAllPopups();
      trigger?.focus?.({preventScroll: true});
    }
  });
  document.addEventListener('click', closeAllPopups);
  return {closeAllPopups};
}
