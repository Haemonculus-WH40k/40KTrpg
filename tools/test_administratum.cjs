const { test } = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');

// Execute the same data and generator functions the offline page loads.
const page={};
for(const file of ['people','records','objects','signals']) {
  runInNewContext(readFileSync(join(__dirname,'../administratum',file+'.js'),'utf8'),{window:page});
}
const tools=page.ImperialTools;
const asMap=rows=>Object.fromEntries(rows.map(row=>[row.id,row.text]));
function* combinations(fields,selection={}){
  if (!fields.length) { yield selection; return; }
  const [field,...other]=fields;
  const options=field.options || [];
  for(const choice of (field.noRandom ? options : ['',...options])) {
    yield* combinations(other,{...selection,[field.id]:choice});
  }
}

test('Catalogue and scripts agree on the ten generators',()=>{
  const html=readFileSync(join(__dirname,'../administratum/index.html'),'utf8');
  const keys=Array.from(html.matchAll(/href="\?tool=(\w+)"/g),m=>m[1]);
  assert.equal(keys.length,10);
  assert.deepEqual(keys.sort(),Object.keys(tools).sort());
});
for(const [id,tool] of Object.entries(tools)) {
  test(id+' · all filter combinations yield complete records',()=>{
    for(const args of combinations(tool.fields)) {
      const rows=tool.generate(args,{});
      const values=asMap(rows);
      assert.equal(rows.filter(r=>r.hero && !r.secret).length,1);
      assert.equal(rows.length,Object.keys(values).length);
      for(const row of rows) {
        assert(row.label && row.id);
        assert(typeof row.text==='string' && row.text.trim().length);
        assert.doesNotMatch(row.text,/undefined|\[object Object\]|NaN/);
      }
      if(args.secrets==='关闭') assert(!rows.some(r=>r.secret));
      if(id==='ship') {
        const names=[values.name,...values.alternatives.split('\n')];
        assert.equal(new Set(names).size,1+parseInt(args.count,10));
        if(args.faction) assert(values.identity.startsWith(args.faction));
      }
      if(id==='npc') {
        if(args.group) assert.equal(values.group,args.group);
        if(args.world) assert(values.world.startsWith(args.world));
        if(args.rank) assert(values.rank.startsWith(args.rank));
      }
      if(id==='hive') assert.notEqual(values.control.split(' · ')[0],values.rival.split(' · ')[0]);
    }
  });
}
test('The hidden original stays attached when an astropathic message is rerolled',()=>{
  const message='第三号船坞。\n在黎明前撤离。';
  const clear=asMap(tools.astro.generate({message,intensity:'清晰',noise:'讯号脱落'},{}));
  assert.equal(clear.received,message);
  const blocked=tools.astro.generate({message:'',intensity:'亚空间风暴',noise:'讯号脱落'},{original:message});
  assert.equal(asMap(blocked).original,message);
  assert.match(asMap(blocked).received,/▓/);
  assert(blocked.find(row=>row.id==='original').secret);
});

test('Built-in vows are bilingual pairs, custom text keeps its own inscription when locked',()=>{
  const themes=tools.seal.fields.find(f=>f.id==='theme').options;
  const page={};
  let roll=0;
  const math=Object.create(Math);
  math.random=()=>roll;
  runInNewContext(readFileSync(join(__dirname,'../administratum/signals.js'),'utf8'),{window:page,Math:math});
  const seal=page.ImperialTools.seal;
  const pairs=new Map();
  assert.equal(themes.length,8);
  for(const theme of themes)for(const [i,verse] of seal.verses(theme).entries()){
    roll=(i+.5)/seal.verses(theme).length;
    const result=asMap(seal.generate({theme},{}));
    assert.equal(result.oath,verse);
    assert(result.oath.length<=84 && result.latin.length<=220);
    assert.match(result.latin,/[a-z]{3}/i);
    assert.equal(asMap(seal.generate({theme},{oath:result.oath})).latin,result.latin);
    assert.equal(asMap(seal.generate({verse,format:'拉丁碑铭'},{})).latin,result.latin);
    pairs.set(result.oath,result.latin);
  }
  assert.equal(pairs.size,48);
  assert.equal(new Set(pairs.values()).size,48);
  const own={oath:'替故人守到破晓。',latin:'Ad lucem vigilabo.'};
  assert.equal(asMap(seal.generate({oath:own.oath},{})).latin,undefined);
  assert.equal(asMap(seal.generate({latin:'Aliud'},own)).latin,own.latin);
});

test('All seal designs have selectable materials, independent of the locked verse',()=>{
  const seal=tools.seal, fields=Object.fromEntries(seal.fields.map(f=>[f.id,f.options]));
  assert.equal(new Set(seal.styles).size,12);
  assert.equal(fields.wax.length,10);
  assert.equal(fields.arms.length,13);
  assert.equal(fields.paper.length,8);
  const words={oath:'日落以前，守住你的灯。',latin:'Custodi lucernam tuam.'};
  for(const style of seal.styles){
    const preset=seal.preset(style);
    const record=asMap(seal.generate({style},words));
    for(const [key,value] of Object.entries(preset)){
      assert(fields[key].includes(value));
      assert.equal(record[key],value);
    }
    assert.equal(record.oath,words.oath);
    assert.equal(record.latin,words.latin);
    assert.equal(asMap(seal.generate({style},{wax:'靛蓝'})).wax,'靛蓝');
  }
});

test('Long-form statements stay with their subject when pinned',()=>{
  const cases={npc:'voice',hive:'rumour',petition:'statement',death:'statement',casefile:'statement',relic:'legend',ship:'origin',machine:'symptom'};
  for(const [tool,id] of Object.entries(cases)){
    const generator=tools[tool];
    const defaults=Object.fromEntries(generator.fields.map(f=>[f.id,f.default||f.options?.[0]||'']));
    const value=asMap(generator.generate(defaults,{}))[id];
    assert(value.length>=50,tool+' '+value);
    assert.equal(asMap(generator.generate(defaults,{[id]:value}))[id],value,tool);
  }
});
test('A locked role retains its organisation and rank, and a locked district retains its terrain',()=>{
  for(let i=0;i<100;i++){
    const npc=asMap(tools.npc.generate({name:'卢卡'},{}));
    assert.equal(npc.name,'卢卡');
    const other=asMap(tools.npc.generate({}, {role:npc.role}));
    assert.equal(npc.group,other.group);
    assert.equal(npc.rank.split(' · ')[0],other.rank.split(' · ')[0]);
    const hive=asMap(tools.hive.generate({},{}));
    assert.equal(hive.terrain,asMap(tools.hive.generate({},{name:hive.name})).terrain);
  }
});
