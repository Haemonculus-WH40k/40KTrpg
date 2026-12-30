"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const systems = new Map([["darkheresy","黑暗异端 1E"],["deathwatch","死亡守望"],["roguetrader","行商浪人"],["onlywar","唯有战争"],["blackcrusade","黑色远征"]]);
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
  const aliases = {
    location:"命中位置 命中部位 命中区域 击中位置 hitlocation",
    multiple:"多次命中 多发命中 连续命中 连续射击 多重命中 附加命中 额外命中 追加命中 multiplehits",
    actions:"战斗行动 战斗动作 回合行动 瞄准 全自动 半自动 反应动作 擒抱",
    cover:"掩体 掩蔽 掩护 掩蔽类型 掩体类型 掩体示例 掩护物 cover ap",
    modifiers:"战斗难度 战斗修正 战斗调整 攻击修正 射击修正 环境修正",
    size:"体型修正 体型调整 目标体型 目标大小 size",
    phenomena:"灵能现象 亚空间现象 灵能异常 psychicphenomena",
    perils:"灵能事故 灵能危险 亚空间事故 亚空间危险 亚空间的危险 亚空间之祸 perilsofthewarp",
    test:"检定难度 难度修正 难度调整 常规难度 检定修正",
    fear:"恐惧等级 恐惧难度 恐惧检定难度 恐惧判定 fear",
    shock:"震惊 震愕 惊恐 恐惧检定失败 恐惧失败 失败度 shock",
    move:"移动距离 移动力 行动距离 冲锋 奔跑 敏捷加值 ab",
    terrain:"危险环境 危险地形 困难地形 移动修正 敏捷修正",
    zero:"属性伤害 属性归零 零属性 属性降至0",
    critical:"致命伤 致命效果 致命伤害 重伤 暴击 critical",
    scatter:"手雷 投掷 投掷偏离 散布 偏移",
    horde:"集群规模 集群命中调整 horde",
    overheat:"武器过热 过热效果",
    fall:"坠落 跌落 高空"
  };
  const categories = ["全部","战斗","检定","灵能","致命伤","收藏"];
  if (system==="onlywar") categories.splice(5,0,"战友","载具","后勤");
  if (system==="blackcrusade") categories.splice(5,0,"混沌");
  const oldIDs = new Map([
    ["topic038-h0009-7","topic038-h0009-6"],
    ["core-bookmark137-3","core-bookmark137-2"],
    ["b01_0028-3","b01_0245-move"],
    ["b01_0275-2","b01_0262-1"],
    ["b01_0275-3","b01_0230-2"]
  ]);
  const currentID = id => oldIDs.get(id) || id;
  function sectionFor(key) {
    if (key==="critical") return "致命伤";
    if (["phenomena","perils","powers"].includes(key)) return "灵能";
    if (["test","fear","shock"].includes(key)) return "检定";
    return "战斗";
  }
  const rulesURL = path => "../"+system+"/index.html?doc="+encodeURIComponent(path);
  let pins = new Set();
  try { pins = new Set(JSON.parse(localStorage.getItem(cacheKey) || "[]")); } catch {}
  let all, filtered, active, terms, category, visible;
  $("book").href = "../"+system+"/index.html";
  $("combat").href = system==="darkheresy" ? "../forthefalsegod.html" : ["blackcrusade","onlywar"].includes(system) ? "../battle/"+system+".html" : "../battle/index.html?system="+system;
  const powersURL = ["blackcrusade","onlywar"].includes(system) ? urlFor(system,"powers") : "../battle/index.html?system="+system+"&view=powers";
  {
    const powers = el("a", "灵能速查");
    powers.href = system==="darkheresy" ? "../forthefalsegod.html?view=powers" : powersURL;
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
    const requested = params.get("category")==="伤害" ? "致命伤" : params.get("category");
    category = categories.includes(requested) ? requested : "全部";
    for (const s of categories) {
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
    terms = query.split(/\s+/).map(word => norm(word).replace(/表$/,"")).filter(Boolean);
    // Group synonymous critical-hit names without treating words in the
    // descriptions of other injury locations as actual location matches.
    const body = norm(query).replace(/(?:造成的|致命伤害|伤害|致命伤|致命效果|重伤|暴击|表|[·—])/g,"");
    const pair = body.match(/^(能量|冲击|爆炸|劈刺|撕裂)(头部?|手臂|躯干|身体|腿部?)$/)
      || body.match(/^(头部?|手臂|躯干|身体|腿部?)(能量|冲击|爆炸|劈刺|撕裂)$/);
    if (pair) terms = pair.slice(1);
    const specific = Boolean(pair);
    for (const a of $("systems").children) a.href = urlFor(new URL(a.href).searchParams.get("system"),"",query);
    for (const b of $("categories").children) b.setAttribute("aria-pressed",String(b.textContent===category));
    filtered = all.filter(t => (category==="全部" || category===t.section || (category==="收藏" && pins.has(t.id))) &&
      (!specific || t.key==="critical") && terms.every(k => (specific ? t.head : t.content).includes(k)));
    if (terms.length) {
      for (const t of filtered) {
        t.score = terms.reduce((n,k) => n+(t.name===k ? 50 : t.name.includes(k)?30:t.alias.includes(k)?25:t.head.includes(k)?10:0),0);
      }
      filtered.sort((a,b) => b.score-a.score);
    }
    active = filtered.find(t=>t.id===id) || filtered[0];
    renderList();
    show();
  }
  function selectEntry(t) {
    active = t;
    show();
    if (mobile.matches) expand(false);
  }
  function criticalGrid(tables) {
    const block = el("div",undefined,"crit-group");
    block.append(el("h3","致命伤 · 选择伤害类型与部位"));
    for (const damage of new Set(tables.map(t=>t.damage))) {
      const row = el("div",undefined,"crit-row");
      row.append(el("strong",damage));
      for (const limb of ["头部","手臂","躯干","腿部"]) {
        const t = tables.find(t=>t.damage===damage && t.limb===limb);
        if (t) {
          const b = button(limb,()=>selectEntry(t));
          b.setAttribute("aria-label",t.title);
          b.title=t.title;
          visible.set(t,b);
          row.append(b);
        } else {
          row.append(el("i"));
        }
      }
      block.append(row);
    }
    return block;
  }
  function renderList() {
    $("count").textContent = filtered.length + " 张";
    const list = $("list");
    list.replaceChildren();
    visible = new Map();
    const crits = filtered.filter(t=>t.key==="critical");
    for (const t of filtered) {
      if (t.key==="critical" && crits.length>=4) {
        if (t===crits[0]) list.append(criticalGrid(crits));
        continue;
      }
      const b = button("", () => selectEntry(t));
      highlight(t.title,b);
      b.append(el("span",t.number || t.section));
      b.title = t.source+" / "+t.chapter;
      visible.set(t,b);
      list.append(b);
    }
    list.scrollTop=0;
    if (active && filtered.indexOf(active)>5) list.scrollTop=visible.get(active).offsetTop-$("summary").offsetTop-50;
  }
  function interval(s) {
    const m = norm(s).match(/^(\d{1,3})(?:[-~–—至](\d{1,3})|(\+))?$/);
    if (!m) return null;
    const num = n => n==="00" ? 100 : Number(n);
    return [num(m[1]),m[3]?Infinity:num(m[2] || m[1])];
  }
  function buildTable(t) {
    const rows = t.rows.slice(1);
    const table = el("table");
    table.setAttribute("aria-label",t.title);
    const columns = Math.max(...t.rows.map(r=>r.length));
    if (["onlywar","blackcrusade"].includes(system)) {
      table.classList.add("ow-table");
      if (["psyindex","npc","orders","special-orders","actions","vehicle-actions"].includes(t.key)) table.classList.add("reference");
    }
    if (t.key==="multiple") table.classList.add("hits");
    else if (columns>4) table.classList.add("wide");
    if (columns===2 && rows.every(r=>r[0].length<12)) table.classList.add("first-key");
    function appendRow(section,r,tag,row) {
      const tr = el("tr");
      r.forEach((cell,i) => {
        const td = el(tag);
        if (tag==="th") td.scope="col";
        if (r.length < columns && i===r.length-1) td.colSpan=columns-r.length+1;
        if (cell.length>35 && columns>2) td.className="long";
        if (i===1 && t.rowLinks?.[row]) {
          const a = el("a");
          a.href = rulesURL(t.rowLinks[row]);
          a.target="_blank"; a.rel="noopener";
          highlight(cell,a);
          td.append(a);
        } else highlight(cell,td);
        if (tag==="td" && table.classList.contains("reference")) td.dataset.label=t.rows[0][i];
        tr.append(td);
      });
      section.append(tr);
      return tr;
    }
    appendRow(table.createTHead(),t.rows[0],"th");
    const body = table.createTBody();
    const rendered = rows.map((r,i)=>appendRow(body,r,"td",i));
    const box = el("div",undefined,"scroll");
    box.tabIndex=0;
    box.append(table);
    const ranges = rows.map(r=>interval(r[0]));
    const isNumber = rows.length>=2 && ranges.every(Boolean);
    const content = $("detail");
    if (isNumber) {
      const controls = el("div",undefined,"tools");
      const label = el("label", {location:"部位点数",critical:"累计致命伤",shock:"修正后点数",move:"敏捷加值"}[t.key] || t.rows[0][0]);
      const input = el("input");
      input.type="number"; input.inputMode="numeric"; input.min="0"; input.placeholder="查值";
      const feedback = el("output");
      feedback.setAttribute("aria-live","polite");
      label.append(input);
      controls.append(label);
      function select() {
        const value = input.value==="00" && !["move","critical"].includes(t.key) ? 100 : input.valueAsNumber;
        const hits = [];
        rendered.forEach((tr,i) => {
          const ok = Number.isInteger(value) && value>=ranges[i][0] && value<=ranges[i][1];
          if (ok) hits.push(i);
          tr.classList.toggle("selected",ok);
        });
        const first = hits[0];
        const short = first==null ? "" : t.key==="move" ? rows[first].slice(1).map((v,i)=>t.rows[0][i+1]+v).join(" / ") : rows[first][1] || "";
        feedback.textContent = !input.value ? "" : !hits.length ? "原表无对应项" : hits.length>1 ? "原表有重叠，请 GM 裁决" : rows[first][0]+" · "+(short.length>24 ? short.slice(0,23)+"…" : short);
        if (first!=null) {
          box.scrollTop += rendered[first].getBoundingClientRect().top - box.getBoundingClientRect().top - (table.tHead?.offsetHeight||0);
          const excess = rendered[first].getBoundingClientRect().bottom - innerHeight;
          if (excess > 0) window.scrollBy(0,Math.min(excess+12,Math.max(0,controls.getBoundingClientRect().top-10)));
        }
      }
      input.oninput = select;
      const sides = t.sides || {location:100,phenomena:100,perils:100,overheat:10}[t.key];
      if (sides) controls.append(button("掷 D"+sides, () => { input.value = 1+Math.floor(Math.random()*sides); select(); }));
      if (t.key==="location" || t.id==="vehicle-24") {
        const reverse = button("对调十位与个位",()=>{
          const n = input.valueAsNumber;
          if (!input.value || !Number.isInteger(n) || n<0 || n>100) {
            feedback.textContent="请先输入攻击检定的点数";
            return;
          }
          input.value = String(n%100).padStart(2,"0").split("").reverse().join("");
          select();
        });
        controls.append(reverse);
      }
      controls.append(feedback);
      content.append(controls);
    }
    if (t.key==="shock") content.append(el("p","战斗中恐惧检定失败，投 D100，每级失败度再加 10 点。","note"));
    if (t.note) content.append(el("p",t.note,"note"));
    content.append(box);
    if (terms.length && !terms.every(k=>t.head.includes(k))) {
      const firstMatch = (part,match) => rows.findIndex(r=>match(term=>norm(part(r).join(" ")).includes(term)));
      const priority = firstMatch(r=>r.slice(0,2),fn=>terms.every(fn));
      const idx = priority>=0 ? priority : firstMatch(r=>r,fn=>terms.some(fn));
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
    const source = el("a",t.supplement ? "中文对应章节 ↗" : "查看原文 ↗");
    if(t.key==="powers"){
      source.textContent="灵能速查 ↗";
      source.href=powersURL+"&group="+encodeURIComponent(t.group);
    }else source.href=rulesURL(t.url);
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
    all = window.tableLibrary.concat(window.PowerIndex?.tables() || []);
    pins = new Set([...pins].map(currentID).filter(id=>all.some(t=>t.id===id)));
    for (const t of all) {
      t.section=t.section || sectionFor(t.key);
      t.name=norm(t.title).replace(/[·（）()]/g,"");
      t.alias=[aliases[t.key],t.aliases && norm(t.aliases)].filter(Boolean).join(" ");
      if (t.key==="critical") {
        if (["劈刺","撕裂"].includes(t.damage)) t.alias+=" 劈刺 撕裂";
        if (t.limb==="躯干") t.alias+=" 身体";
      }
      t.head=[t.name,norm(t.number),t.alias,t.section].join("|");
      t.content=t.head+"|"+norm(t.rows.flat().join("|"));
    }
    setCategories();
    const requestedID = currentID(params.get("id") || params.get("table"));
    search(requestedID);
    expand(!mobile.matches);
    const value = params.get("value");
    const input = $("detail").querySelector(".tools input");
    if (input && active?.id===requestedID && /^\d{1,6}$/.test(value)) {
      input.value=value;
      input.dispatchEvent(new Event("input"));
    }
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
  // Classic scripts preserve offline use. If a supplement is missing,
  // the combat charts still load.
  if(["roguetrader","deathwatch"].includes(system)){
    for(const src of [system==="deathwatch"?"dw-powers":"rt-powers","power-index"]){
      const script=el("script");
      script.async=false;
      script.src="../battle/"+src+".js";
      document.head.append(script);
    }
    loader.async=false;
  }
  document.head.append(loader);
})();
