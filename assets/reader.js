(() => {
  'use strict';
  const system = document.currentScript.dataset.system;
  const root = document.querySelector('aside');
  const brand = root.querySelector('.brand');
  const frame = document.querySelector('iframe');
  const toggle = document.getElementById('toggle');
  const menu = document.createElement('nav');
  menu.className = 'tools';
  menu.setAttribute('aria-label', '档案馆');
  const battle = ['blackcrusade','onlywar'].includes(system) ? '../battle/'+system+'.html' : system === 'darkheresy' ? '../forthefalsegod.html' : '../battle/index.html?system=' + system;
  for (const [title, url] of [['‹ 返回首页', '../index.html'], ['战斗终端', battle], ['规则速查', '../tables/index.html?system=' + system]]) {
    const link = document.createElement('a');
    link.href = url;
    link.textContent = title;
    menu.append(link);
  }
  brand.before(menu);
  brand.href = '../index.html';
  root.querySelector('a[href$=".chm"]')?.setAttribute('download', '');
  document.querySelectorAll('.home').forEach(a => {
    a.addEventListener('click', () => document.body.classList.remove('open'));
  });
  toggle.setAttribute('aria-controls', 'tree');
  new MutationObserver(() => {
    toggle.setAttribute('aria-expanded', document.body.classList.contains('open'));
  }).observe(document.body, {attributes: true, attributeFilter: ['class']});
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') document.body.classList.remove('open');
  });

  const params = new URLSearchParams(location.search);
  const doc = params.get('doc') || '';
  const query = (params.get('q') || '').trim().slice(0, 80);
  const destination = /^(?:pages\/)?[a-zA-Z0-9_-]+\.html(?:#[a-zA-Z0-9_.:-]+)?$/.test(doc) ? 'content/' + doc : '';
  function select(url) {
    document.querySelector('#tree [aria-current]')?.removeAttribute('aria-current');
    const links = [...document.querySelectorAll('#tree a')];
    const a = links.find(link => link.href === url) ||
      links.find(link => link.href.split('#')[0] === url.split('#')[0]);
    if (!a) return;
    a.setAttribute('aria-current', 'page');
    for (let node = a.parentElement; node && node !== root; node = node.parentElement) {
      if (node.tagName === 'DETAILS') node.open = true;
    }
    const top = a.getBoundingClientRect().top;
    if (top > root.clientHeight - 56 || top < 0) root.scrollTop += top - root.clientHeight * .45;
  }

  // Do not rewrite the CHM markup, links or images when marking search hits.
  function illuminate(page) {
    const walker = page.createTreeWalker(page.body, NodeFilter.SHOW_TEXT);
    const needle = query.toLowerCase();
    const matches = [];
    let node;
    while ((node = walker.nextNode()) && matches.length < 250) {
      if (node.parentElement.closest('script,style,.nav,nav,.kin-trail,.kin-links,.kin-nav,.kin-list')) continue;
      const text = node.data.toLowerCase();
      for (let i = text.indexOf(needle); i !== -1 && matches.length < 250; i = text.indexOf(needle, i + needle.length)) {
        const range = page.createRange();
        range.setStart(node, i);
        range.setEnd(node, Math.min(i + query.length, node.length));
        matches.push(range);
      }
    }
    if (!matches.length) return;
    const win = frame.contentWindow;
    if (win.CSS?.highlights && win.Highlight) {
      const style = page.createElement('style');
      style.textContent = '::highlight(archive){background:#ffe281;color:#321401}';
      page.head.append(style);
      win.CSS.highlights.set('archive', new win.Highlight(...matches));
    }
    // Search results in a multi-section book can point to a particular paragraph.
    const anchor = page.getElementById(new URL(page.URL).hash.slice(1));
    const target = anchor || matches.find(range => range.startContainer.parentElement.closest('h1,h2,h3,h4,h5,h6,caption')) || matches[0];
    win.requestAnimationFrame(() => {
      win.scrollBy(0, target.getBoundingClientRect().top - win.innerHeight * .32);
    });
  }
  frame.addEventListener('load', () => {
    const page = frame.contentDocument;
    // Local files can have separate opaque origins, even within one folder.
    if (!page?.body || page.URL === 'about:blank') return;
    select(page.URL);
    frame.contentWindow.addEventListener('hashchange', () => select(page.URL));
    if (destination && query && new URL(destination, location.href).href.split('#')[0] === page.URL.split('#')[0]) illuminate(page);
  });
  if (destination) {
    frame.src = destination;
    select(frame.src);
  }
})();
