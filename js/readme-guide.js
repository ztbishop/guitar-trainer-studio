// Only render shipped guides. No URL parameter can supply a Markdown path.
(async () => {
  const root = new URL('../', document.currentScript.src);
  const guides = new Map([
    ['player', ['README.md', 'README.html']],
    ['media', ['docs/MEDIA-SYNC.md', 'docs/MEDIA-SYNC.html']],
    ['midi', ['docs/MIDI-INPUTS.md', 'README.html?guide=midi']],
    ['reference', ['docs/PLAYER-REFERENCE.md', 'README.html?guide=reference']],
    ['recording', ['docs/MEDIA-SYNC-REFERENCE.md', 'README.html?guide=recording']],
    ['licenses', ['docs/LICENSING.md', 'README.html?guide=licenses']]
  ]);
  const requested = document.body.dataset.guide || new URLSearchParams(location.search).get('guide');
  const key = guides.has(requested) ? requested : 'player';
  const source = new URL(guides.get(key)[0], root);
  const content = document.querySelector('#guide-content');
  const contents = document.querySelector('#contents');
  const nav = contents.querySelector('nav');
  const sourceLink = document.querySelector('#source');
  sourceLink.href = source;
  content.querySelector('a').href = source;
  document.querySelector(`[data-page="${key}"]`)?.setAttribute('aria-current', 'page');
  try {
    const theme = JSON.parse(localStorage.getItem('gts.displayPreferences'))?.ui?.appearance;
    if (theme === 'dark' || theme === 'soft-light') document.documentElement.dataset.theme = theme;
  } catch { /* Use the default appearance when preferences are unavailable. */ }

  function resolveLinks() {
    // Markdown paths belong to the source chapter, even in a viewer at the root.
    for (const link of content.querySelectorAll('a[href]')) {
      const path = link.getAttribute('href');
      if (path.startsWith('#')) continue;
      const url = new URL(path, source);
      link.href = url;
      if (url.href === 'https://ztbishop.github.io/guitar-trainer-studio/' && key !== 'reference') {
        link.href = new URL('index.html', root);
        continue;
      }
      if (!url.href.startsWith(root.href)) continue;
      const file = url.pathname.slice(root.pathname.length);
      const target = [...guides.values()].find(([name]) => name === file);
      if (target) link.href = new URL(target[1] + url.hash, root);
      else if (file.startsWith('docs/examples/')) link.download = '';
      else if (file.endsWith('.md')) link.href = 'https://github.com/ztbishop/guitar-trainer-studio/blob/main/' + file + url.hash;
    }
  }

  function addNavigation() {
    const sections = [];
    const used = new Set();
    for (const heading of content.querySelectorAll('h1,h2,h3,h4,h5,h6')) {
      const label = heading.textContent.trim();
      const base = label.toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, '').replaceAll(' ', '-');
      let id = base, suffix = 0;
      while (used.has(id)) id = base + '-' + (++suffix);
      used.add(id);
      heading.id = id;
      if (heading.tagName !== 'H2') continue;
      const link = document.createElement('a');
      link.href = '#' + id;
      link.textContent = label;
      nav.append(link);
      sections.push({heading, link});
    }
    if (!sections.length) return;
    const small = matchMedia('(max-width: 840px)');
    const layout = () => { contents.open = !small.matches; };
    contents.hidden = false;
    layout();
    small.addEventListener('change', layout);
    nav.addEventListener('click', event => {
      if (small.matches && event.target.closest('a')) contents.open = false;
    });
    let current;
    function highlight() {
      const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
      const active = atEnd ? sections.at(-1) : sections.findLast(({heading}) => heading.getBoundingClientRect().top <= 100);
      if (active === current) return;
      current?.link.removeAttribute('aria-current');
      current = active;
      current?.link.setAttribute('aria-current', 'location');
    }
    addEventListener('scroll', highlight, {passive:true});
    addEventListener('resize', highlight);
    highlight();
  }

  function prepareImages() {
    const images = [...content.querySelectorAll('img[src]')];
    if (!images.length) return [];
    const dialog = document.createElement('dialog');
    dialog.setAttribute('aria-label', 'Enlarged screenshot');
    dialog.innerHTML = '<button type="button" aria-label="Close screenshot">×</button><img alt="">';
    const large = dialog.querySelector('img');
    document.body.append(dialog);
    dialog.addEventListener('click', () => dialog.close());
    return images.map(image => {
      const button = document.createElement('button');
      button.className = 'screenshot';
      button.type = 'button';
      button.setAttribute('aria-label', 'Enlarge ' + image.alt);
      button.title = 'Enlarge screenshot';
      image.replaceWith(button);
      button.append(image);
      button.onclick = () => {
        large.src = image.src;
        large.alt = image.alt;
        dialog.showModal();
      };
      return image.decode();
    });
  }

  try {
    const response = await fetch(source);
    if (!response.ok) throw new Error('Guide unavailable');
    // Parse off the page to avoid requesting document-relative images first.
    const template = document.createElement('template');
    template.innerHTML = marked.parse(await response.text());
    for (const image of template.content.querySelectorAll('img[src]')) {
      image.src = new URL(image.getAttribute('src'), source);
    }
    content.replaceChildren(template.content);
    document.title = content.querySelector('h1').textContent + ' · Guide';
    resolveLinks();
    addNavigation();
    const hash = location.hash;
    await Promise.allSettled(prepareImages());
    if (hash && hash === location.hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
  } catch {
    const message = document.createElement('p');
    message.textContent = 'The guide could not load. Open it from the hosted app, a local launcher or Live Server.';
    const fallback = sourceLink.cloneNode(true);
    fallback.removeAttribute('id');
    content.replaceChildren(message, fallback);
  } finally { content.setAttribute('aria-busy', 'false'); }
})();
