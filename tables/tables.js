"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const systems = new Map([["darkheresy","黑暗异端 1E"],["deathwatch","死亡守望"],["roguetrader","行商浪人"]]);
  const params = new URLSearchParams(location.search);
  const system = systems.has(params.get("system")) ? params.get("system") : "darkheresy";
  const mobile = matchMedia("(max-width:760px)");
  const cacheKey = "40k.favorites." + system;
  const norm = s => s.normalize("NFKC").toLowerCase().replace(/\s+/g,"");
  const el = (tag, txt, cls) => {
    const n = document.createElement(tag);
    if (txt !== undefined) n.textContent = txt;
    if (cls) n.className = cls;
    return n;
  };
  function button(text, action) {
    const n = el("button", text);
    n.addEventListener("click", action);
    return n;
  }
  function urlFor(s, id="", q="", section="") {
    const u = new URL("index.html", location.href);
    u.searchParams.set("system",s);
    if (id) u.searchParams.set("id",id);
    if (q) u.searchParams.set("q",q);
    if (section && section!=="全部") u.searchParams.set("category",section);
    return u.href;
  }
  let pins = new Set();
  try { pins = new Set(JSON.parse(localStorage.getItem(cacheKey) || "[]")); } catch {}
  let all, filtered, active, terms, category, index, visible;
  $("book").href = "../"+system+"/index.html";
  $("combat").href = system==="darkheresy" ? "../forthefalsegod.html" : "../battle/index.html?system="+system;
  if (system === "darkheresy") {
    const powers = el("a", "灵能速查");
    powers.href = "../forthefalsegod.html?ref=powers";
    $("combat").before(powers);
  }
  $("q").value = params.get("q") || "";
  for (const [s,title] of systems) {
    const a = el("a", title);
    a.href = urlFor(s,"",$("q").value);
    if (s===system) a.setAttribute("aria-current","page");
    $("systems").append(a);
  }
  function expand(open) {
    $("summary").setAttribute("aria-expanded",String(open));
    $("list").hidden = !open;
  }
  $("summary").onclick = () => expand($("list").hidden);
  mobile.addEventListener("change", () => expand(!mobile.matches));
  function setCategories() {
    const names = ["全部","常用","收藏","战斗","伤害","装备","灵能","角色","敌手","舰船载具","其他"]
      .filter((s,i) => i<3 || all.some(t=>t.section===s));
    category = names.includes(params.get("category")) ? params.get("category") : "全部";
    for (const s of names) {
      const b = button(s, () => {
        category = s;
        search();
        expand(true);
      });
      $("categories").append(b);
    }
  }
  function highlight(txt, n) {
    if (!terms.length || !terms.some(k=>norm(txt).includes(k))) { n.textContent = txt; return; }
    const bits = $("q").value.trim().split(/\s+/).filter(Boolean).map(t=>t.replace(/[.*+?^$()|[\]\\]/g,"\\$&"));
    const re = new RegExp("("+bits.join("|")+")","ig");
    txt.split(re).forEach((part,i) => n.append(i%2 ? el("mark",part) : part));
  }
  function search(id) {
    const query = $("q").value.trim();
    terms = norm(query) ? query.toLowerCase().split(/\s+/).map(norm) : [];
    for (const a of $("systems").children) a.href = urlFor(new URL(a.href).searchParams.get("system"),"",query);
    for (const b of $("categories").children) b.setAttribute("aria-pressed",String(b.textContent===category));
    filtered = all.filter(t => (category==="全部" || category===t.section || (category==="常用" && t.rank<10) ||
      (category==="收藏" && pins.has(t.id))) && terms.every(term => t.content.includes(term)));
    if (terms.length) {
      for (const t of filtered) {
        t.score = terms.reduce((n,k) => n+(t.name===k ? 50 : t.name.includes(k)?30:t.alias.includes(k)?25:t.head.includes(k)?10:0),0);
      }
      filtered.sort((a,b) => b.score-a.score || a.rank-b.rank);
    }
    active = filtered.find(t=>t.id===id) || filtered[0];
    renderList();
    show();
  }
  function renderList() {
    $("count").textContent = filtered.length + " 张";
    $("list").replaceChildren();
    index = 0;
    visible = new Map();
    const end = Math.max(60,filtered.indexOf(active)+1);
    function appendBatch(limit) {
      const list = $("list");
      for (const t of filtered.slice(index,limit)) {
        const b = button("", () => {
          active = t;
          show();
          if (mobile.matches) expand(false);
        });
        highlight(t.title,b);
        const desc = [t.section, t.number, t.chapter!==t.title ? t.chapter : t.source].filter(Boolean).join(" · ");
        b.append(el("span",desc));
        b.title = t.source+" / "+desc;
        visible.set(t,b);
        list.append(b);
        index++;
      }
      if (index<filtered.length) {
        const more = button("展开更多表格 ↓", () => { more.remove(); appendBatch(index+80); });
        list.append(more);
      }
    }
    appendBatch(end);
    $("list").scrollTop = 0;
    if (idOutOfView()) $("list").scrollTop = visible.get(active).offsetTop - $("summary").offsetTop - 50;
    function idOutOfView() { return active && filtered.indexOf(active)>5; }
  }
  function interval(s) {
    const m = norm(s).match(/^(\d{1,3})(?:[-~–—至](\d{1,3})|(\+))?$/);
    if (!m) return null;
    const num = n => n==="00" ? 100 : Number(n);
    return [num(m[1]),m[3]?Infinity:num(m[2] || m[1])];
  }
  function buildTable(t) {
    const rows = t.rows.slice(t.header?1:0);
    const table = el("table");
    table.setAttribute("aria-label",t.title);
    const columns = Math.max(...t.rows.map(r=>r.length));
    if (t.rank===1) table.classList.add("hits");
    else if (columns>4) table.classList.add("wide");
    if (columns===2 && rows.every(r=>r[0].length<12)) table.classList.add("first-key");
    function appendRow(section,r,tag) {
      const tr = el("tr");
      r.forEach((cell,i) => {
        const td = el(tag);
        if (tag==="th") td.scope="col";
        if (r.length < columns && i===r.length-1) td.colSpan=columns-r.length+1;
        if (cell.length>35 && columns>2) td.className="long";
        highlight(cell,td);
        tr.append(td);
      });
      section.append(tr);
      return tr;
    }
    if (t.header) appendRow(table.createTHead(),t.rows[0],"th");
    const body = table.createTBody();
    const rendered = rows.map(r=>appendRow(body,r,"td"));
    const box = el("div",undefined,"scroll");
    box.tabIndex=0;
    box.append(table);
    const ranges = rows.map(r=>interval(r[0]));
    const isNumber = rows.length>=2 && ranges.every(Boolean) && t.header;
    const content = $("detail");
    if (isNumber) {
      const controls = el("div",undefined,"tools");
      const label = el("label", t.rank===0 ? "命中部位骰点" : t.rank===20 ? "致命伤值" : t.rows[0][0].slice(0,12) || "查值");
      const input = el("input");
      input.type="number"; input.inputMode="numeric"; input.min="0"; input.placeholder="查值";
      const feedback = el("output");
      feedback.setAttribute("aria-live","polite");
      label.append(input);
      controls.append(label);
      function select() {
        const value = input.value==="00" ? 100 : input.valueAsNumber;
        const hits = [];
        rendered.forEach((tr,i) => {
          const ok = Number.isInteger(value) && value>=ranges[i][0] && value<=ranges[i][1];
          if (ok) hits.push(i);
          tr.classList.toggle("selected",ok);
        });
        const first = hits[0];
        const short = first==null ? "" : rows[first][1] || "";
        feedback.textContent = !input.value ? "" : !hits.length ? "原表无对应项" : hits.length>1 ? "原表有重叠，请 GM 裁决" : rows[first][0]+" · "+(short.length>24 ? short.slice(0,23)+"…" : short);
        if (first!=null) {
          box.scrollTop += rendered[first].getBoundingClientRect().top - box.getBoundingClientRect().top - (table.tHead?.offsetHeight||0);
        }
      }
      input.oninput = select;
      if (t.rank===0 || t.rank===6 || t.rank===7 || ranges.some(r=>r[1]===100)) {
        controls.append(button("掷 D100", () => { input.value = 1+Math.floor(Math.random()*100); select(); }));
      }
      controls.append(feedback);
      content.append(controls);
    }
    if (t.note) content.append(el("p",t.note,"note"));
    content.append(box);
    if (terms.length && !terms.every(k=>t.head.includes(k))) {
      const idx = rows.findIndex(r=>terms.some(term=>norm(r.join(" ")).includes(term)));
      if (idx>=0) {
        rendered[idx].classList.add("selected");
        box.scrollTop = rendered[idx].getBoundingClientRect().top-box.getBoundingClientRect().top-(table.tHead?.offsetHeight||0);
      }
    }
  }
  function show() {
    const t = active;
    const target = $("detail");
    target.replaceChildren();
    try { history.replaceState(null,"",urlFor(system,t?.id,$("q").value.trim(),category)); } catch {}
    for (const [row,b] of visible) {
      if (row===t) b.setAttribute("aria-current","true");
      else b.removeAttribute("aria-current");
    }
    if (!t) {
      const empty = el("div",undefined,"blank");
      empty.append(el("p",category==="收藏" && !pins.size ? "还没有收藏。打开常用的表格，点「收藏」即可在此查阅。" : "这个分类里没有匹配的表格。可换用短词，或用空格分开多个关键词。"),
        button("查看全部表格", () => { category="全部"; $("q").value=""; search(); }));
      target.append(empty);
      return;
    }
    document.title = t.title+" · "+systems.get(system)+" · 规则速查";
    const head = el("div",undefined,"detailhead");
    const title = el("div");
    title.append(el("div",[t.section,t.number,systems.get(system)].filter(Boolean).join("  /  "),"meta"),el("h2",t.title));
    const actions = el("div",undefined,"actions");
    const source = el("a","查看原文 ↗");
    source.href="../"+system+"/index.html?doc="+encodeURIComponent(t.url);
    source.target="_blank"; source.rel="noopener";
    const pin = button("", () => {
      if (pins.has(t.id)) pins.delete(t.id); else pins.add(t.id);
      try { localStorage.setItem(cacheKey,JSON.stringify([...pins])); } catch {}
      if (category==="收藏") search(); else paintPin();
    });
    function paintPin() {
      const saved = pins.has(t.id);
      pin.setAttribute("aria-pressed", String(saved));
      pin.textContent = saved ? "★ 已收藏" : "☆ 收藏";
    }
    paintPin();
    actions.append(pin,source);
    head.append(title,actions);
    target.append(head);
    buildTable(t);
    target.append(el("p",[t.source,t.chapter].filter(Boolean).join("  ·  "),"source"));
  }
  const loader = el("script");
  loader.src=system+".js";
  loader.onload=() => {
    all = window.tableLibrary;
    for (const t of all) {
      t.name=norm(t.title);
      t.head=norm([t.title,t.number,t.alias,t.chapter].join(" "));
      t.content=t.head+"|"+norm(t.source)+"|"+norm(t.rows.flat().join("|"));
    }
    setCategories();
    search(params.get("id"));
    expand(!mobile.matches);
    $("q").oninput = ev => {
      if (ev.isComposing) return;
      search();
      expand(true);
    };
    $("q").oncompositionend = () => { search(); expand(true); };
    $("q").onkeydown = e=>{
      if (e.key==="Enter" && mobile.matches && !e.isComposing) { expand(false); $("q").blur(); }
    };
    document.addEventListener("keydown",e=>{
      if (e.key==="/" && !e.ctrlKey && !e.metaKey && e.target.tagName!=="INPUT") {
        e.preventDefault(); $("q").focus(); $("q").select();
      }
    });
  };
  loader.onerror=()=>{ $("detail").replaceChildren(el("p","读取表格失败，请检查本地数据文件或刷新页面。","blank")); };
  document.head.append(loader);
})();
