// Run with node tools/test_rt_engine.cjs. No DOM, random rolls or dependencies.
'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
require('../battle/rt-engine.js');
const E = globalThis.RTEngine;

const gun = Object.freeze({category:'基础', qualities:'', range:100, semi:3, full:10});
function attack(options) {
  return E.strike({w:gun, base:45, mod:20, roll:32, mode:'full', shots:10, ...options});
}

test('pp. 230–231, 244: a pass can have zero degrees and modifiers cap at ±60', () => {
  assert.deepEqual(E.test(42, 0, 42), {target:42, roll:42, ok:true, dos:0, dof:0});
  assert.equal(E.test(42, 0, 33).dos, 0);
  assert.equal(E.test(42, 0, 32).dos, 1);
  assert.equal(E.test(42, 0, 43).ok, false);
  assert.equal(E.test(42, 0, 51).dof, 0);
  assert.equal(E.test(42, 0, 52).dof, 1);
  assert.equal(E.test(49, 90, 65).target, 109);
  assert.equal(E.test(49, -90, 1).target, -11);
});

test('pp. 239, 242–243: Grak, Titus, bonus degree, ammunition and rate caps', () => {
  const grak = attack();
  assert.deepEqual([grak.target, grak.dos, grak.hits], [65, 3, 4]);
  const titus = attack({mode:'semi', base:42, mod:10, roll:23, shots:3});
  assert.deepEqual([titus.target, titus.dos, titus.hits], [52, 2, 2]);
  assert.equal(attack({roll:65}).hits, 1);
  assert.equal(attack({roll:65, addedDegree:true}).hits, 2);
  assert.equal(attack({roll:66, addedDegree:true}).hits, 0);
  assert.equal(attack({mode:'semi', roll:46}).hits, 1);
  assert.equal(attack({mode:'semi', roll:45}).hits, 2);
  assert.equal(attack({mode:'semi', roll:1}).hits, 3);
  assert.equal(attack({shots:2}).hits, 2);
  assert.equal(attack({mode:'single', roll:1}).hits, 1);
});

test('tables 9-5 and 9-6: reverse the actual d100, then resolve all repeated hits', () => {
  for (const [roll,location] of [
    [10,'head'], [1,'head'], [11,'rightArm'], [2,'rightArm'], [12,'leftArm'],
    [3,'leftArm'], [13,'body'], [7,'body'], [17,'rightLeg'], [58,'rightLeg'],
    [68,'leftLeg'], [100,'leftLeg']
  ]) assert.equal(E.hitLocation(roll), location, 'attack roll ' + roll);
  const seq = first => Array.from({length:7}, (_, i) => E.part(first, i));
  assert.deepEqual(seq(E.hitLocation(32)), ['leftArm','leftArm','body','head','body','leftArm','leftArm']);
  assert.deepEqual(seq('head'), ['head','head','arm','body','arm','body','body']);
  assert.deepEqual(seq('body'), ['body','body','arm','head','arm','body','body']);
  assert.deepEqual(seq('rightLeg'), ['rightLeg','rightLeg','body','arm','head','body','body']);
});

test('pp. 114, 247–249: personal weapon range boundaries and engaged pistols', () => {
  assert.deepEqual([2, 3, 49, 50, 200, 201, 300, 301, 400, 401].map(d => E.range(gun,d)),
    [30, 10, 10, 0, 0, -10, -10, -30, -30, null]);
  assert.equal(E.range({range:4}, 2), 0);
  assert.equal(E.range({range:4}, 1), 30);
  assert.equal(E.range({category:'手枪', range:30}, 1, true), 0);
});

test('pp. 116–117, 239, 242, 249: jam, reliable misfire, unreliable and overheat', () => {
  const fire = (roll, qualities, mode='single', reliability=10) =>
    attack({roll, base:55, mod:50, mode, reliability, w:{...gun, qualities}});
  assert.equal(fire(95, '').ok, true);
  assert.equal(fire(96, '').jammed, true);
  for (const mode of ['semi','full']) {
    assert.equal(fire(93, '', mode).ok, true);
    assert.equal(fire(94, '', mode).jammed, true);
    assert.equal(fire(91, '不可靠', mode, 2).jammed, true);
  }
  assert.equal(fire(90, 'Unreliable').ok, true);
  const misfire = fire(100, '可靠', 'single', 9);
  assert.deepEqual([misfire.ok, misfire.jammed, misfire.hits], [false,false,0]);
  assert.equal(fire(100, 'Reliable', 'single', 10).jammed, true);
  const hot = fire(91, '过热');
  assert.deepEqual([hot.ok, hot.jammed, hot.heat], [false,false,true]);
  assert.equal(E.jam(gun, false, true).at, 91);
  assert.ok(E.jam({melee:true}, false).at > 100);
});

test('pp. 114, 246–247: sandbags absorb 8, 11, 8 in order and lose two AP', () => {
  let cover = 8;
  const losses = [8, 11, 8].map(power => {
    const hit = E.wounds({power, cover, ap:0, tb:0, pen:0, hp:10});
    if (hit.breach) cover--;
    return hit.loss;
  });
  assert.deepEqual(losses, [0, 3, 1]);
  assert.equal(cover, 6);
  const body = {power:15, cover:4, ap:5, pen:6, tb:3, hp:12};
  const hit = E.wounds(body);
  assert.deepEqual([hit.shield, hit.plate, hit.loss, hit.hp], [0,3,9,3]);
  assert.equal(E.wounds({...body, pen:20}).loss, 12);
  assert.equal(E.wounds({...body, power:1}).loss, 0);
  assert.equal(E.wounds({...body, cover:0}).breach, false);
});

test('p. 107: True Grit halves only new critical damage, rounded up', () => {
  const hit = {power:10, hp:3, ap:0, pen:0, tb:2, grit:true};
  assert.equal(E.wounds(hit).hp, -3);
  assert.equal(E.wounds({...hit, hp:-2}).hp, -6);
  assert.equal(E.wounds({...hit, hp:10}).hp, 2);
  assert.equal(E.wounds({...hit, grit:false}).hp, -5);
});

test('damage expressions permit d5 and d10, never evaluate code', () => {
  assert.deepEqual(E.dice(' 2D10 + 4 '), {n:2, s:10, add:4});
  assert.deepEqual(E.dice('1d5−2'), {n:1, s:5, add:-2});
  for (const bad of ['0d10','2d12','1d10+3;0','1d10+','']) assert.equal(E.dice(bad), null);
});

const ship = Object.freeze({kind:'护卫舰', hp:35, crew:100, morale:100, armor:18, shields:1,
  speed:8, manoeuvre:20, detection:15, x:0, y:0, heading:0});
const macro = Object.freeze({kind:'macro', range:6, strength:3, crit:5});
const lance = Object.freeze({kind:'lance', range:6, strength:1, crit:4});
function shoot(w, roll, dist=3, attacker=ship) {
  return {w, ...E.voidShot(attacker, w, dist, 48, 0, roll)};
}

test('p. 219: side arcs own all four diagonals, broadside and prow restrictions differ', () => {
  assert.deepEqual([0,44,45,90,135,136,180,224,225,270,315,316,-45,405].map(E.arc),
    ['prow','prow','starboard','starboard','starboard','aft','aft','aft','port','port','port','prow','port','starboard']);
  const arcs = ['prow','starboard','aft','port'];
  const valid = (mount, hull=ship) => arcs.filter(a => E.bears(hull,mount,a));
  assert.deepEqual(valid('keel'), arcs);
  assert.deepEqual(valid('dorsal'), ['prow','starboard','port']);
  assert.deepEqual(valid('port'), ['port']);
  assert.deepEqual(valid('starboard'), ['starboard']);
  assert.deepEqual(valid('prow'), ['prow']);
  assert.deepEqual(valid('prow', {kind:'轻巡洋舰'}), ['prow','starboard','port']);
  assert.deepEqual(valid('prow', {kind:'Cruiser'}), ['prow','starboard','port']);
});

test('pp. 212–214, 219: move, turn then move, and check both hull facings', () => {
  const turned = E.move(ship, 7, -90, 4);
  assert.ok(Math.abs(turned.x + 3) < 1e-8 && Math.abs(turned.y + 4) < 1e-8);
  assert.equal(turned.heading, 270);
  assert.deepEqual(E.relative(ship, turned), {distance:5, side:'prow', facing:'port'});
  assert.deepEqual(E.relative(turned, ship), {distance:5, side:'port', facing:'prow'});
});

test('pp. 219–220 and errata: range limits and lance/battery Strength caps', () => {
  assert.deepEqual([3,4,6,7,12].map(d => shoot(macro,29,d).shift), [10,0,0,-10,-10]);
  assert.equal(E.voidShot(ship,macro,12.1,48,0,29), null);
  assert.equal(shoot(macro,59).hits, 0);
  assert.equal(shoot(macro,58).hits, 1);
  assert.equal(shoot(macro,1).hits, 3);
  assert.equal(shoot(lance,1).hits, 1);
  const battery = {...lance, strength:2};
  assert.equal(shoot(battery,29).hits, 1);
  assert.equal(shoot(battery,28).hits, 2);
  assert.equal(shoot(battery,18).crit, true);
});

test('p. 221: Sabre fires macrobattery then lance at a shielded raider', () => {
  const raider = {...ship, armor:15, shields:1};
  const salvo = E.volley([shoot(macro,29),shoot(lance,11)], raider, raider.armor, false);
  assert.deepEqual(salvo.hits.map(h => [h.target,h.dos,h.hits,h.blocked,h.through]),
    [[58,2,3,1,2],[58,4,1,0,1]]);
  assert.deepEqual(salvo.groups.map(g => [g.armor,g.crit]), [[15,false],[0,true]]);
  const result = E.hullDamage(raider, salvo.groups.map((g,i) => ({...g, power:[16,9][i]})));
  assert.deepEqual(result.events.map(e => e.lost), [1,9]);
  assert.deepEqual([result.hp,result.crew,result.morale], [25,90,90]);
  assert.equal(raider.hp, 35);
  assert.equal(salvo.shields, 0);
  // Another ship firing in the same round faces the original shields.
  assert.equal(E.volley([shoot(lance,50)], raider, 15, false).hits[0].through, 0);
});

test('pp. 220–221: shield order, combined macrobatteries and individual lance hits', () => {
  const attacks = [shoot(macro,8), shoot(macro,7), shoot({...lance,strength:2},15)];
  const defender = {...ship, shields:4};
  const combined = E.volley(attacks,defender,15,true);
  assert.deepEqual(combined.hits.map(h => h.through), [0,2,2]);
  assert.deepEqual(combined.groups.map(g => [g.members.length, g.armor, g.crit]),
    [[2,15,true],[1,0,true],[1,0,false]]);
  assert.deepEqual(E.volley(attacks,defender,15,false).groups.map(g => g.armor), [15,15,0,0]);
  const blockedCrit = E.hullDamage(ship, [{power:9,armor:15,crit:true}]);
  assert.equal(blockedCrit.events[0].lost, 1);
});

test('p. 221: damage after crippling becomes critical, loss cannot exceed remaining hull', () => {
  const result = E.hullDamage({...ship,hp:3}, [{armor:5,power:10},{armor:3,power:10}]);
  assert.deepEqual(result.events.map(e => [e.lost,e.critical]), [[3,0],[0,7]]);
  assert.deepEqual([result.hp,result.crew,result.morale], [0,97,97]);
  const damaged = {...ship, hp:0};
  const status = E.status(damaged);
  assert.deepEqual([status.crippled,status.speed,status.manoeuvre,status.detection], [true,4,10,5]);
  assert.equal(shoot(macro,1,3,damaged).hits, 2);
  assert.equal(shoot(lance,1,3,damaged).hits, 1);
});

test('pp. 224–225: personnel and morale penalties start below each threshold and stack', () => {
  const status = (crew, morale) => E.status({...ship,crew,morale});
  assert.equal(status(20,80).crippled, false);
  assert.equal(status(19,80).crippled, true);
  assert.equal(status(0,80).disabled, true);
  assert.equal(status(60,60).repairs, 0);
  assert.equal(status(59,60).repairs, -5);
  assert.equal(status(9,60).repairs, -25);
  assert.equal(status(50,40).manoeuvre, 20);
  assert.equal(status(49,39).manoeuvre, 0);
  assert.deepEqual([80,79,50,49,10,9].map(m => status(100,m).command), [0,-5,-5,-15,-15,-30]);
  assert.deepEqual([60,59,40,39].map(m => status(100,m).gunnery), [0,-5,-5,-10]);
  assert.equal(status(19,9).manoeuvre, -20);
  assert.equal(status(19,9).detection, -5);
  assert.equal(status(19,9).speed, 0);
});

test('Focus Power: fettered rounds up, doubles and 00 still trigger on a failed unfettered test', () => {
  const focus = {rating:5, level:'half'};
  assert.deepEqual(E.focusPower(focus,99), {pr:3,bonus:15,mod:0,trigger:false,autoFail:true});
  focus.level = 'full';
  for (let r=1; r<=100; r++) {
    const result = E.focusPower(focus,r);
    assert.equal(result.trigger, r===100 || r%11===0);
    assert.equal(result.autoFail, r>=91);
  }
});

test('Focus Power: push and sustained powers use the selected RT rule for renegades', () => {
  const focus = {rating:6,level:'push',push:3,keep:2};
  assert.deepEqual(E.focusPower(focus,41), {pr:7,bonus:35,mod:25,trigger:true,autoFail:false});
  assert.equal(E.focusPower({...focus,push:4,renegadeTable:true},41).mod,50);
  assert.equal(E.focusPower({rating:4,level:'full',renegadeTable:true},33).mod,20);
  assert.equal(E.focusPower({rating:3,level:'half',keep:2},55).pr,0);
});

test('Fear: degrees of failure add 10 each to the combat shock roll', () => {
  assert.equal(100+E.test(40,-20,55).dof*10,130);
  assert.equal(1+E.test(40,0,49).dof*10,1);
});
