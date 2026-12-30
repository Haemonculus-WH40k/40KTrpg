'use strict';
// Minimal v1.0.11 drafts. All names and inventory records are synthetic.
module.exports=function card(system){
  const raw={name:'试射员',WS:'40',BS:'44',S:'32',T:'36',Ag:'32',Int:'39',Per:'37',WP:'36',Fel:'31',wounds:'12',fate:'4'};
  const draft={version:1,system,raw,seed:'1000',history:[],items:[]};
  if(system==='DH'){
    delete draft.system;
    Object.assign(raw,{career:'8',home:'29',divination:'94','执法者/job.arbites.talent':'即时备战','执法者/job.arbites.armor':'链甲外套'});
  }
  if(system==='RT')Object.assign(raw,{species:'人类',career:'行商浪人',
    'origin.home':'帝国世界','origin.birth':'学者','origin.birth.attr':'智力','origin.birth.learn':'逻辑',
    'origin.lure':'被命运选中','origin.lure.destiny':'天命不凡','origin.trials':'血仇','origin.trials.feud':'命硬',
    'origin.motive':'地位','origin.motive.prestige':'同伴','origin.motive.group0':'帝国海军',
    'origin.wounds':'4','origin.fate':'6','extra_fate':'0'});
  if(system==='OW'){
    draft.regiment={preset:'卡迪安突击兵'};
    Object.assign(raw,{career:'武器专家',logistics:'10'});
  }
  if(system==='BC')Object.assign(raw,{arch:'变节者',Inf:'22'});
  if(system==='DW'){
    draft.chapter={preset:'极限战士'};
    Object.assign(raw,{specialty:'战术陆战队员',xp:'13000',renown:'18',wounds:'23',armor_mark:'Mk VI'});
  }
  const custom={name:'试验枪',category:'远程',price:'0',
    detail:'类别 Basic　射程 88　射速 S/3/6　伤害 1d10+6X　穿甲 3　弹匣 19　装填 Full　特性 Tearing, Accurate　重量 4kg'};
  const mount=n=>[{id:'batch',name:'训练弹',n,bolt:false}];
  const wear={nickname:'左手',unit_quality:({DW:'大师',BC:'最佳'})[system]||'极品',on:true,mounts:mount(3),
    units:[{nickname:'右手',on:true,mounts:mount(4)}]};
  const gun={qty:2,custom,equipped:true,quality:'普通'};
  const ammo={name:'训练弹',qty:2,stock:{id:'batch',unit:10,spent:3,ammo:true},stored:4};
  const other={...gun,qty:1,custom:{...custom,name:'仓库枪'},stowed:true};
  if(system==='DW'){
    draft.current=1;
    draft.missions=[{items:[{...gun,qty:1,custom:{...custom,name:'旧任务'}}]},
      {items:[{...gun,wear_state:wear},ammo,other],wear:{}}];
    delete draft.items;
  }else draft.items=[{...gun,...wear},ammo,other];
  return draft;
};
