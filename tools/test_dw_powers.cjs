// Run with node --test tools/test_dw_powers.cjs. No local books or generator required.
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {readFileSync}=require('node:fs');
const file=require.resolve('../battle/dw-powers.js');
require(file);
const powers=globalThis.DWPowers;
function power(name) {
  const entry=powers.find(p=>p.name===name);
  assert.ok(entry,'Missing power '+name);
  return entry;
}

test('DW Librarian reference exports the same records in the browser and Node',()=>{
  const sandbox={window:{}};
  vm.runInNewContext(readFileSync(file,'utf8'),sandbox);
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.window.DWPowers)),powers);
  assert.equal(powers.length,118);
  for (const key of ['name','en']) assert.equal(new Set(powers.map(p=>p[key])).size,powers.length);
  for (const p of powers){
    for (const key of ['name','en','group','source','action','test','range','sustain','effect']){
      assert.equal(typeof p[key],'string',p.name+' '+key);
      assert.ok(p[key].trim(),p.name+' '+key);
    }
    assert.match(p.en,/^[A-Za-z]/);
    assert.match(p.source,/^DW\d{2} .+ p\.\d+/);
    assert.doesNotMatch(p.range,/见书|公米|特殊/);
    assert.ok(['否','半动作','自由动作','原文 x'].includes(p.sustain),p.name);
  }
});

test('Character generator and enemy groups have complete sets',()=>{
  const countBy=selector=>powers.reduce((totals,p)=>{
    const key=selector(p);
    totals[key]=(totals[key]||0)+1;
    return totals;
  },{});
  assert.deepEqual(countBy(p=>p.source.slice(0,4)),{DW01:52,DW04:8,DW07:14,DW12:29,DW05:15});
  assert.deepEqual(countBy(p=>p.group),{
    '传心':10,'占卜':6,'圣典':9,'圣血天使':6,'暗黑天使':6,'太空野狼':5,'风暴守望者':6,'极限战士':6,
    '帝国之拳':6,'钢铁之手':3,'暗鸦守卫':3,'火蜥蜴':4,'白疤':4,'血鸦':3,'红蝎':3,'游侠战士':3,
    '撕肉者':3,'绯红之拳':3,'咆哮狮鹫':3,'新星战士':3,'猛禽':3,'噬人鲨':2,'圣典战团':3,'敌方 · 泰伦虫族':10,'敌方 · 混沌巫术':5
  });
  assert.match(power('星间传讯').aliases,/星语通讯/);
  assert.match(power('救赎星的鸦群').aliases,/拯救星之怒/);
  assert.match(power('圣洁列斯之翼').aliases,/圣吉列斯之翼/);
  assert.match(power('帝皇怒涛').aliases,/Storm of the Emperor's Wrath/);
  for(const name of ['异星思维','兄弟情谊']) assert.match(power(name).extra,/Epistolary/);
});

test('Living Errata v1.1 and exceptional sustain rules',()=>{
  for(const name of ['复仇','圣洁列斯之翼','力量屏障','风暴呼唤者','暴风雨之怒','帝皇之锤']){
    assert.match(power(name).source,/Living Errata v1\.1 p\.4/);
  }
  assert.match(power('复仇').extra,/集群.*8\+1d5/);
  assert.match(power('圣洁列斯之翼').effect,/PR\+5/);
  assert.match(power('力量屏障').extra,/不能闪避/);
  assert.match(power('风暴呼唤者').extra,/随其移动/);
  assert.match(power('暴风雨之怒').extra,/中心固定/);
  assert.match(power('帝皇之锤').effect,/视线内/);
  assert.match(power('黄金之子').extra,/超过通常上限/);
  assert.deepEqual(powers.filter(p=>p.sustain==='自由动作').map(p=>p.name).sort(),
    ['长距离传心','短距离传心','圣洁列斯之翼'].sort());
  assert.equal(power('忏悔之潮').sustain,'原文 x');
});

test('Do not mix opposed attributes, dice, or additive and multiplicative ranges',()=>{
  assert.equal(powers.slice(0,103).filter(p=>p.test.includes('对抗')).length,22);
  assert.equal(power('剥皮').test,'意志对抗坚韧');
  assert.equal(power('长距离传心').range,'50×PR 公里');
  assert.equal(power('短距离传心').range,'50×PR 米');
  assert.equal(power('帝皇怒涛').range,'(5+PR) 米');
  assert.equal(power('无效领域').range,'(50+PR) 米');
  assert.match(power('惩击').effect,/PRd10 E/);
  assert.match(power('亚空间低语').extra,/亚空间危险.*\+20/);
  assert.match(power('夜曲星之火').extra,/必须继续维持/);
  assert.match(power('兄弟情谊').effect,/每点聚焦成功度恢复 1 凝聚力/);
});

test('Enemy powers are separate and core Hive Tyrant entries include the DW05 replacement',()=>{
  assert.ok(powers.slice(0,103).every(p=>!p.group.startsWith('敌方')));
  const enemies=powers.slice(103);
  assert.equal(enemies.length,15);
  assert.ok(enemies.every(p=>p.source.startsWith('DW05 Mark of the Xenos')));
  for(const name of ['催化','灵能尖啸','恐惧']){
    assert.match(power(name).source,/DW01 Core Rulebook p\.370/);
    assert.match(power(name).extra,/扩展.*正常聚焦.*1d10 E.*只用核心.*免聚焦/);
  }
  assert.match(power('灵能尖啸').effect,/忽略护甲，坚韧加值照常/);
  assert.match(power('恐惧').effect,/凝聚力 −1/);
  assert.match(power('亚空间长矛').effect,/\(2×PR\)d10 E，穿透 5×PR/);
  assert.equal(power('混沌之风').test,'意志对抗敏捷');
  assert.equal(power('纳垢腐疫').range,'(5+PR) 米半径');
  assert.match(power('末日之箭').effect,/额外命中最多 2×PR/);
});
