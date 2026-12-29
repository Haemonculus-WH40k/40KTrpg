// node --test tools/test_rt_powers.cjs (no PDFs or character generator required)
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {readFileSync}=require('node:fs');
const file=require.resolve('../battle/rt-powers.js');
require(file);
const data=globalThis.RTPowers;
function one(en,book=''){
  const hits=data.filter(p=>p.en===en && p.source.startsWith(book));
  assert.equal(hits.length,1,en+' '+book);
  return hits[0];
}
test('RT browser export and Node export contain the same source-labelled entries',()=>{
  const sandbox={window:{}};
  vm.runInNewContext(readFileSync(file,'utf8'),sandbox);
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.window.RTPowers)),data);
  const counts={};
  for(const p of data){
    for(const key of ['name','en','group','source','action','test','range','sustain','effect','extra','aliases']){
      assert.equal(typeof p[key],'string',p.name+' '+key);
      if(!['extra','aliases'].includes(key))assert.ok(p[key].trim(),p.name+' '+key);
    }
    const m=p.source.match(/^(.+) p\.(\d+)(?:–(\d+))?$/);
    assert.ok(m,p.source);
    assert.ok(Number(m[2])>0 && (!m[3] || Number(m[3])>Number(m[2])),p.source);
    counts[m[1]]=(counts[m[1]]||0)+1;
    assert.doesNotMatch(JSON.stringify(p),/�|undefined|NaN/);
  }
  assert.deepEqual(counts,{'Rogue Trader Core Rulebook':44,'Into the Storm':35,'The Navis Primer':98,
    'Lure of the Expanse':3,'Fallen Suns':1,'Edge of the Abyss':8});
  assert.equal(new Set(data.map(p=>p.name)).size,data.length);
  assert.equal(new Set(data.map(p=>p.group+' / '+p.en)).size,data.length,'every favourite needs an independent key');
});
test('RT Living Errata 1.4 pp.5–6 and FAQ p.12',()=>{
  assert.match(one('Thought Sending').range,/10×PR/);
  assert.equal(one('Mind’s Eye').action,'半动作');
  assert.match(one('Mind Probe').effect,/仅对抗一次/);
  assert.match(one('Psychic Scream').effect,/坚韧 −5×PR/);
  assert.match(one('Dominate').sustain,/至多 PR 轮/);
  for(const en of ['Foreshadow','In Harm’s Way']){
    assert.equal(one(en).sustain,'否');
    assert.match(one(en).effect,/5×PR/);
  }
  assert.match(one('In Harm’s Way').effect,/最高 \+20/);
  assert.match(one('Force Bolt').effect,/1d10\+2\+2×PR/);
  assert.match(one('Telekinetic Crush').effect,/无法闪避/);
  assert.match(one('Telekinetic Weapon').effect,/3×PR.*不加力量加值/);
  assert.match(one('Force Shards').effect,/意志.*2×PR/);
  assert.match(one('Storm of Force').effect,/2d10\+3×PR.*可闪避/);
});
test('RT Navigator ranks, errata pp.6 and 9, and starship actions',()=>{
  const eyes=data.filter(p=>p.group.startsWith('导航者'));
  assert.equal(eyes.length,29);
  for(const p of eyes)assert.match(p.extra,/熟练.*大师/,p.en);
  assert.equal(one('The Lidless Stare').action,'全动作');
  assert.equal(one('Tides of Time and Space').action,'自由动作');
  assert.match(one('Stripping the Husk').range,/100米.*直视/);
  const ship=data.filter(p=>p.group==='星语者 · 星舰战');
  assert.equal(ship.length,13);
  for(const p of ship){
    assert.match(p.extra,/非约束级或强推/);
    assert.equal(p.extra.includes('1d5−1'),p.source==='The Navis Primer p.99');
  }
  assert.equal(data.filter(p=>p.action==='星舰扩展动作').length,19);
  assert.match(one('Emergency Jump').effect,/两舰全毁/);
  assert.match(one('Tactical Positioning').effect,/已成功/);
});
test('RT similarly named techniques and module-specific powers retain distinct rules',()=>{
  assert.equal(one('Telekinetic Shield').action,'半动作');
  assert.equal(one('Psycho-Kinetic Shield').action,'全动作');
  assert.equal(one('Void Watcher','Rogue Trader').test,'感知');
  assert.equal(one('Void Watcher','The Navis Primer').test,'灵能感知');
  assert.match(one('Guide','Lure of the Expanse').range,/50×PR/);
  assert.match(one('Guide','Fallen Suns').range,/5×PR/);
  assert.match(one('Doom','The Navis Primer').effect,/均命中/);
  assert.match(one('Doom','Lure of the Expanse').effect,/增伤/);
  assert.equal(one('Reward of the Renegade').action,'反应');
  assert.equal(one('Reward of the Renegade').sustain,'否');
  assert.match(one('Breathstealing Barrage').effect,/穿透4.*疲劳/);
  assert.match(one('Banishment').effect,/5度/);
  assert.match(one('Warpfire').action,/未列/);
});
