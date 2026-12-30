'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const I=require('../battle/bc-import.js');

const raw={arch:'混沌巫师',name:'演练',WS:40,BS:38,S:38,T:41,Ag:40,Int:42,Per:43,WP:45,Fel:40,Inf:25,wounds:18,'pick.原型.3':'灵能杖'};
const json=JSON.stringify({system:'BC',version:1,raw,free_powers:['灭亡雷劈']});
const markdown=[
  '# 【黑色远征】混沌巫师 演练',
  '## 背景与身份',
  '| 角色 | 演练　男 |',
  '| 种族与原型 | 混沌星际战士　混沌巫师 |',
  '| 阵营 | 无分 |',
  '| 恶名与堕落 | 恶名 25　恶名加值 2　堕落 0 |',
  '| 承伤与灵能 | 承伤 18/18　灵能等级 2 |',
  '| 护甲 | 头 8　躯干 8　手臂 8　腿 8　　坚韧加值 8 |',
  '## 人物属性',
  ...Object.keys(raw).slice(2,12).map(k=>'| 属性 '+k+' | '+raw[k]+' | +0 | +0 | +0 | '+(raw[k]+(k==='S'?20:0))+' | '+(k==='S'?9:4)+' |'),
  '## 灵能力量',
  '| 灭亡雷劈 | 已掌握 |',
  '## 武器与装备',
  '| 灵能杖 | 已穿戴 | 自选 | 类别 Melee　伤害 1d10+2I　穿甲 2　特性 Force, Balanced　重量 4kg<br>灵能等级 2 已计入伤害与穿甲 |'
].join('\n');
test('BC generator JSON, text and Markdown agree on combat data without stacking Force twice',()=>{
  const a=I.parse(json,'marine.bc.json');
  assert.equal(a.kind,'marine');
  assert.equal(a.ip,2);
  assert.equal(a.tb,8);
  assert.equal(a.sb,9);
  assert.equal(a.pr,2);
  assert.ok(a.powers.includes('灭亡雷劈'));
  for(const card of [markdown,markdown.replace(/\|/g,'│').replace(/^## (.+)$/gm,'【$1】')]){
    const b=I.parse(card);
    for(const k of ['kind','specialty','name','wounds','maxWounds','pr','ws','bs','ag','s','wp','sb','tb','ap','ip','infamy','alignment','powers'])assert.deepEqual(a[k],b[k],k);
    assert.equal(b.weapons[0].pen,0);
    assert.equal(b.weapons[0].damage,'1d10');
    assert.deepEqual(b.weapons[0],a.weapons.find(w=>w.name==='灵能杖'));
  }
  assert.ok(I.presets.length>=107);
});

test('BC refuses cross-system, unknown archetype and empty cards',()=>{
  for(const value of ['{}','【黑色远征】','【唯有战争】',json.replace('"BC"','"DW"'),json.replace('混沌巫师','constructor')])
    assert.throws(()=>I.parse(value));
});
