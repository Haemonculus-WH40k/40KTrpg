(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const systems = {darkheresy: '黑暗异端 1e', deathwatch: '死亡守望', roguetrader: '行商浪人', onlywar: '唯有战争', blackcrusade: '黑色远征'};
  const menus = [...document.querySelectorAll('nav details')];
  const closeMenus = except => menus.forEach(menu => {
    if (menu !== except) menu.open = false;
  });
  document.addEventListener('click', e => {
    closeMenus(e.target.closest('summary')?.parentElement);
    if (e.target.matches('dialog')) {
      const box = e.target.getBoundingClientRect();
      if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) e.target.close();
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeMenus();
    if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.target.closest('input,textarea') && !$('dialog[open]')) {
      e.preventDefault();
      closeMenus();
      $('#phrase').focus();
    }
  });
  document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
  $('#resources').onclick = () => $('#offline').showModal();

  // Keep the reader indexes as the sole source. Ordered classic scripts also
  // work from file://, where fetch() of a neighbouring file can be blocked.
  const cache = new Map();
  function load(system) {
    if (cache.has(system)) return cache.get(system);
    const task = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const key = system === 'darkheresy' ? 'dhData' : 'SEARCH_DOCS';
      script.src = system + '/content/search-data.js';
      script.async = false;
      script.onload = () => {
        const rows = window[key];
        window[key] = undefined;
        script.remove();
        if (!Array.isArray(rows)) return reject(new Error(system));
        // Adventure spoilers stay in the individual reader.
        const publicRows = system === 'blackcrusade' ? rows.filter(row=>!row[4]) : system === 'onlywar' ? rows.filter(row => !/^pages\/b0[34]_/.test(row[0])) : rows;
        resolve(publicRows.map(row => {
          const [url, title, book, text] = Array.isArray(row) ? row : [row.url, row.title, '', row.text];
          const core = /^(pages\/b01_|topic038-|core-bookmark|c\d+\.html)/.test(url);
          return {system, url, title, book, text, core};
        }));
      };
      script.onerror = () => { script.remove(); reject(new Error(system)); };
      document.head.append(script);
    }).catch(error => { cache.delete(system); throw error; });
    cache.set(system, task);
    return task;
  }

  function rank(docs, phrase) {
    const q = phrase.toLowerCase();
    const hits = [];
    for (const entry of docs) {
      const title = entry.title.toLowerCase();
      const text = entry.text.toLowerCase();
      const at = text.indexOf(q);
      if (at === -1 && !title.includes(q)) continue;
      let count = 0;
      for (let i = at; i >= 0 && count < 24; i = text.indexOf(q, i + q.length)) count++;
      const score = (title === q ? 120 : title.includes(q) ? 65 : 0) +
        (entry.core ? 12 : 0) + count * 2 + Math.min(10, 15000 * count / (text.length + 1));
      hits.push({entry, score, at});
    }
    return hits.sort((a, b) => b.score - a.score);
  }

  function highlight(parent, value, q) {
    const text = value.toLowerCase();
    const needle = q.toLowerCase();
    let pos = 0;
    for (let i = text.indexOf(needle); i >= 0; i = text.indexOf(needle, pos)) {
      parent.append(value.slice(pos, i));
      const mark = document.createElement('mark');
      mark.textContent = value.slice(i, i + q.length);
      parent.append(mark);
      pos = i + q.length;
    }
    parent.append(value.slice(pos));
  }
  function render(list, query) {
    const pane = $('#results');
    pane.replaceChildren();
    pane.scrollTop = 0;
    let offset = 0;
    function more() {
      $('#more')?.remove();
      for (const {entry, at} of list.slice(offset, offset + 20)) {
        const item = document.createElement('a');
        item.className = 'match';
        item.href = entry.system + '/index.html?' + new URLSearchParams({doc: entry.url, q: query});
        const label = document.createElement('small');
        label.textContent = systems[entry.system];
        item.append(label);
        const title = document.createElement('b');
        highlight(title, entry.title, query);
        if (entry.book) title.title = entry.book;
        item.append(title);
        const p = document.createElement('p');
        const start = Math.max(0, at - 39), end = start + 115 + query.length;
        highlight(p, (start ? '…' : '') + entry.text.slice(start, end) + (end < entry.text.length ? '…' : ''), query);
        item.append(p);
        pane.append(item);
      }
      offset += 20;
      if (offset < list.length) {
        const button = document.createElement('button');
        button.id = 'more';
        button.textContent = '显示更多（剩余 ' + (list.length - offset) + ' 条）';
        button.onclick = more;
        pane.append(button);
      }
    }
    more();
  }

  const dialog = $('#search');
  const status = $('#status');
  let serial = 0;
  async function search(query, selected = '') {
    const myTurn = ++serial;
    $('#keyword').value = $('#phrase').value = query;
    if (!dialog.open) dialog.showModal();
    $('#results').replaceChildren();
    $('#filters').replaceChildren();
    status.textContent = '正在载入规则索引…';
    const ids = Object.keys(systems);
    const data = await Promise.allSettled(ids.map(load));
    if (myTurn !== serial || !dialog.open) return;
    const missing = ids.filter((s, i) => data[i].status === 'rejected');
    const list = rank(data.flatMap(result => result.value || []), query);
    const filters = new Map();
    const select = key => {
      const matches = key ? list.filter(hit => hit.entry.system === key) : list;
      filters.forEach((button, id) => button.setAttribute('aria-pressed', id === key));
      status.textContent = (matches.length ? '找到 ' + matches.length + ' 个相关条目' : '没有匹配的条目，试试更短的词。') +
        (missing.length ? '　未载入 ' + missing.map(s => systems[s]).join('、') + '，可重新检索。' : '');
      render(matches, query);
    };
    for (const [key, name] of Object.entries({'': '全部', ...systems})) {
      const b = document.createElement('button');
      b.textContent = name;
      b.onclick = () => { save(query, key); select(key); };
      filters.set(key, b);
      $('#filters').append(b);
    }
    select(filters.has(selected) ? selected : '');
  }

  // A result uses ordinary same-tab navigation. Back restores query and scope.
  function save(q, system = '') {
    const hash = q ? '#' + new URLSearchParams({q, system}) : '';
    history.replaceState(null, '', location.href.split('#')[0] + hash);
  }
  dialog.onclose = () => {
    serial++;
    if (location.hash.startsWith('#q=')) save('');
  };
  function submit(input) {
    const value = input.value.trim();
    if (!value) { input.focus(); return; }
    save(value);
    search(value);
  }
  for (const form of [$('#query'), $('#again')]) {
    form.onsubmit = e => { e.preventDefault(); submit(form.querySelector('input')); };
  }
  document.querySelectorAll('.quick button').forEach(button => button.onclick = () => {
    $('#phrase').value = button.textContent;
    submit($('#phrase'));
  });
  const params = new URLSearchParams(location.hash.slice(1));
  const q = params.get('q')?.trim().slice(0, 80);
  if (q) search(q, params.get('system'));
})();
