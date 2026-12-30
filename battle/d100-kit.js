// D100 v1.0.11 character JSON. Build only combat state, without changing the draft.
const D100Kit=(()=>{
  'use strict';
  const catalog=typeof D100Profiles==='undefined'?require('./d100-profiles.js'):D100Profiles;
  const str=v=>typeof v==='string'?v.trim().slice(0,300):'';
  const n=(v,d=0)=>Number.isSafeInteger(+v)&&v!=null&&v!==''?Math.min(9999999,Math.max(0,+v)):d;
  const list=v=>Array.isArray(v)?v:[];
  const qty=s=>n(str(s).match(/(?:×\s*|[（(])(\d+)(?:[剂枚件支匣个包发根颗瓶罐][）)])?$/)?.[1],1);
  const bare=s=>str(s).replace(/\s*×\s*\d+$/,'');
  const rank=q=>/^(?:劣质|粗劣|粗制|低劣|粗糙|poor)/i.test(q)?-1:/^(?:最佳|极品|大师|best|master)/i.test(q)?2:/^(?:优秀|精良|特制|优质|良好|精工|good|exceptional)/i.test(q)?1:0;
  const grade=s=>str(s).match(/^(?:粗劣|劣质|优质|极品|普通|最佳|精良|优秀|大师|特制)(?=.)/)?.[0]||'';
  const labelFor=(system,key)=>{
    const path=key.split('/');
    if(system==='rt'||system==='dw')return path[0]==='issue'?path.slice(system==='dw'?2:1,-1).join('/'):path.slice(1).join('/');
    return path.slice(system==='ow'?4:system==='dh'?3:2).join('/');
  };
  function detail(text,sb){
    return String(text||'').slice(0,4000).normalize('NFKC').replace(/[–—−]/g,'-')
      .replace(/[\s:]+/g,' ').replace(/武器类别|武器类型|类型/g,'类别').replace(/弹夹|弹容量/g,'弹匣')
      .replace(/类别\s*(基本|基础|步枪|手枪|重型|近战|投掷)(?:武器)?/g,(_,k)=>'类别 '+(({手枪:'Pistol',重型:'Heavy',近战:'Melee',投掷:'Thrown'})[k]||'Basic'))
      .replace(/射程\s*SB\s*[x×*]\s*(\d+)/gi,(_,x)=>'射程 '+(sb==null?'SBx'+x:sb*x))
      .replace(/射程\s*(\d+)\s*(?:米|m)(?=\s|$)/gi,'射程 $1').replace(/射速\s*([s1-])\s*\/\s*(\d+|-)\s*\/\s*(\d+|-)/gi,(_,a,b,c)=>'射速 '+(a==='-'?'-':'S')+'/'+b+'/'+c)
      .replace(/(\d+)[dD](10|5)\s*([+-]\s*\d+)?\s*([ierx])\b/gi,(_,a,b,c,t)=>a+'d'+b+(c||'').replace(/ /g,'')+t.toUpperCase())
      .replace(/弹匣\s*(\d+)\s*发/g,'弹匣 $1').replace(/\bAP\s*(\d+)/gi,(v,x)=>/伤害/.test(text)?'穿甲 '+x:v).trim();
  }
  function profile(s){
    const get=re=>s.match(re)?.[1]||'';
    const cat=get(/类别\s*([a-z/]+)/i).replace('Melee/Thr','Melee');
    const damage=get(/伤害\s*(\d{1,2}d(?:10|5)(?:[+-]\d+)?[IERX])\b/i);
    const range=get(/射程\s*(\d+)/),rate=get(/射速\s*([S-]\/(?:-|\d+)\/(?:-|\d+))/i),clip=get(/弹匣\s*(\d+)/);
    const pen=get(/穿甲\s*(\d+)/),reload=get(/装填\s*(\d*\s*(?:Full|Half|完整|半动作|全动作|整动作|自由动作)|\S+)/i).trim();
    if(!damage||!pen||!['Melee','Heavy','Pistol','Basic','Thrown'].includes(cat)||parseInt(damage)>20||!parseInt(damage))return;
    if(cat!=='Melee'&&(!+range||cat!=='Thrown'&&(!rate||!+clip||rate==='-/-/-')))return;
    return [cat,range,rate||'S/-/-',damage,pen,clip,reload,get(/特性\s*(.+?)(?=\s+(?:重量|网站|价格|工艺|来源|说明|备注)|$)/)];
  }
  function armor(row){
    const s=row.desc+' '+str(row.item.custom?.wear||row.item.wear||row.state.effect);
    const ap=[0,0,0,0];
    for(const [,en,zh,value] of s.matchAll(/(?:部位\s*(.+?)\s*AP|护甲\s*([全身头部躯干手臂腿、左右, ]+))\s*(\d+)/gi)){
      const zone=en||zh;
      const alt=zone.match(/\(([^)]+)\)/)?.[1]||'Body';
      const second=en&&s.match(/\bAP\s*\d+\s*\((\d+)\)/i)?.[1];
      [/all|head|全身|头/i,/all|body|全身|躯干/i,/all|arms?|全身|臂/i,/all|legs?|全身|腿/i].forEach((re,i)=>{
        if(re.test(zone))ap[i]=Math.max(ap[i],Number(second&&re.test(alt)?second:value));
      });
    }
    return ap.some(Boolean)?ap:null;
  }
  function prepare(system,d,issued,u,warn=()=>{}){
    const mission=system==='dw'?d.missions?.[d.current??0]:null;
    const wear=(mission?mission.wear:d.loadout)||{};
    if(Object.keys(wear).length>5000)throw Error('穿戴清单过长。');
    const records=[],used=new Set(),candidates=new Map(),counts=new Map();
    const add=(item,label,state,base={},issued=false)=>{
      if(!state||typeof state!=='object')state={};
      const more=list(state.units);
      const count=n(item.qty??base.qty,qty(label));
      if(more.length>500||records.length+more.length>=5000)throw Error('逐件装备数量过多，请核对存档。');
      const desc=item.custom?.detail??item.detail??base.desc;
      const original=str(item.quality)||(issued?grade(label):'');
      for(const [i,x] of [state,...more].entries()){
        if(!x||typeof x!=='object')throw Error('逐件配置有误，请核对 '+label);
        const q=str(x.unit_quality||x.quality||state.quality||original);
        const on=x.on??(i===0?item.equipped:undefined)??(issued?base.on!==false:i===0&&(system==='ow'||system==='bc'));
        records.push({...base,item,label,state:x,on:!!on,issued,desc:detail(desc,u.sb),q,original,
          count:more.length?1:count,custom:!!item.custom,nick:str(x.nickname),split:!!more.length});
      }
    };
    for(const [k,v] of Object.entries(wear)){
      const name=labelFor(system,k);
      if(!candidates.has(name))candidates.set(name,[]);
      candidates.get(name).push(k);
    }
    for(const line of issued){
      const b=typeof line==='string'?{label:line}:line;
      if(!b?.label)continue;
      const label=b.label;
      const copy=(counts.get(label)||0)+1;counts.set(label,copy);
      const exact=b.key||({dh:'start/'+u.role+'/'+copy+'/'+label,rt:'issue/'+label+'/'+copy,bc:u.specialty+'/'+copy+'/'+label})[system];
      const match=exact&&Object.hasOwn(wear,exact)?exact:candidates.get(label)?.find(k=>!used.has(k)&&(!exact||system==='bc'&&!k.startsWith(u.specialty+'/')));
      if(match)used.add(match);
      add({},label,match?wear[match]:{},b,true);
    }
    // Includes ammo issued by a mission and supplies absent from the core gear lists.
    for(const [k,s] of Object.entries(wear))if(!used.has(k)&&s&&typeof s==='object'){
      if(mission&&/^task\/\d+$/.test(k)&&mission.items?.[+k.slice(5)])continue;
      const label=labelFor(system,k);
      if(label)add({},label,s,{stockOnly:true},true);
    }
    const extra=mission?[...list(mission.items),...Object.values(d.signatures||{})]:list(d.items);
    if(extra.length>5000)throw Error('装备清单过长。');
    for(const [i,it] of extra.entries()){
      if(it==null)continue;
      const item=typeof it==='string'?{name:it}:it;
      const state=item.wear_state??(mission?wear['task/'+i]:null)??item;
      const id=item.id==null||item.id===''?NaN:Number(item.id);
      const entry=!item.custom&&Number.isInteger(id)&&id>=0?catalog[system][id]:null;
      const model=str(item.name||item.label||item.item);
      const known=entry&&(!model||entry.slice(0,2).includes(model)||model===entry[1]+' / '+entry[0]);
      const label=str(item.custom?.name)||model||(known?entry[1]:'')||(Number.isInteger(id)?'装备 #'+id:'');
      if(label)add(item,label,state,{id,model,desc:known?entry[2]:'',kind:str(item.custom?.category),index:i});
    }
    // Count inaccessible containers once, including bags packed inside other bags.
    const bag=v=>v?.bag??v?.bag_id??v;
    const away=new Set(),children=new Map(),queue=[];
    for(const {state:s} of records)if(s.bag_id){
      if(s.stowed||s.packed_away)queue.push(s.bag_id);
      const parent=bag(s.packed)||bag(s.anchor);
      if(!parent)continue;
      if(!children.has(parent))children.set(parent,[]);
      children.get(parent).push(s.bag_id);
    }
    for(const id of queue)if(!away.has(id)){
      away.add(id);
      queue.push(...(children.get(id)||[]));
    }
    const byId=new Map(),pools=[];
    for(const r of records){
      const s=r.state,stock=s.stock;
      const left=r.count*n(stock?.unit,1)-n(stock?.spent);
      const packed=list(s.allocations).reduce((v,a)=>v+(away.has(bag(a))?n(a.n):0),0);
      r.left=s.stowed||s.packed_away||away.has(bag(s.packed))||away.has(bag(s.anchor))?0:Math.max(0,left-n(s.stored)-n(s.away_count)-packed);
      if(stock?.id){
        if(byId.has(stock.id))throw Error('装备库存批次重复，请核对存档。');
        byId.set(stock.id,r);
        if(stock.ammo){
          r.pool=pools.length;
          pools.push({name:r.nick?r.nick+' · '+r.label:r.label,left:r.left});
        }
      }
    }
    for(const r of records){
      r.links=[];r.loaded=0;
      for(const mount of list(r.state.mounts)){
        const source=byId.get(mount?.id);
        if(!source){
          if(mount?.n!=null){
            warn(r.label+' 的装配来源不完整，请核对弹量。');
            if(mount.ammo||catalog.fits[system][mount.name]?.kind==='ammo'||n(mount.n)>1){
              r.unlinked=true;r.loaded+=n(mount.n);
            }
          }
          continue;
        }
        if(source.pool==null)continue; // accessories also have mounts
        const p=pools[source.pool];
        const take=n(mount.n);
        if(take>p.left)warn(p.name+' 的装填数超过现存量，请核对。');
        r.loaded+=Math.min(take,p.left);p.left=Math.max(0,p.left-take);
        if(!r.links.includes(source.pool))r.links.push(source.pool);
      }
    }
    if(pools.length)u.ammoStock=pools;
    return records.filter(r=>!r.stockOnly&&r.left>0&&r.pool==null);
  }
  function bonus(expr,delta){
    return expr.replace(/([+-]\d+)?$/,v=>{
      const x=Number(v)+delta;return x>0?'+'+x:x?String(x):'';
    });
  }
  // A fit can be listed on both the weapon and its stock mount. Apply once.
  function fittings(w,r,system){
    const names=[...new Set([...list(r.state.weapon_fit),...list(r.state.mounts).map(m=>m?.name)].map(str).filter(Boolean))];
    if(!names.length)return;
    const dh=system==='dh',key=dh?'rangeM':'range',rules=catalog.fits[system];
    w.fit=names.join('、').slice(0,240);
    const traits=s=>(s||'').split(/[,，、]\s*/).map(v=>v.trim()).filter(Boolean);
    const flag={Primitive:'old',Scatter:'scatter',Accurate:'exact',Inaccurate:'inaccurate',Tearing:'tear',Shocking:'shock',Toxic:'toxic'};
    for(const name of names){
      if(!Object.hasOwn(rules,name))continue;
      const f=rules[name];
      w.pen=Math.max(0,(f.set_pen??w.pen)+(f.pen||0));
      if(w[key])w[key]=Math.max(1,Math.floor((f.set_range??w[key])*(f.range_mul||1))+(f.range_add||0));
      if(w.clip&&(f.clip_mul||f.set_clip)){
        w.clip=Math.max(1,Math.floor(+(f.set_clip??w.clip)*(f.clip_mul||1)));
        w.ammo=w.clip;
      }
      const d=f.set_damage?.match(/^(\d+)d(5|10)([+-]\d+)?([IXRE])?$/);
      if(d){
        if(dh){w.dice=+d[1];w.half=d[2]==='5';w.bonus=+(d[3]||0);}
        else w.damage=d[1]+'d'+d[2]+(d[3]||'');
      }
      const type=f.damage_type||d?.[4];
      if(type)w.type=dh?'EIXR'.indexOf(type):type;
      if(f.dmg){
        if(dh)w.bonus+=f.dmg;
        else w.damage=bonus(w.damage,f.dmg);
      }
      if(f.set_rof==='S/-/-'){
        if(w.rof)w.rof=[1,0,0];
        else Object.assign(w,{single:true,semi:0,full:0});
      }
      if(f.set_class)w.category=w.rof?f.set_class:({Pistol:'手枪',Basic:'基础'})[f.set_class];
      if(f.reload)w.reload=dh?2:f.reload;
      const add=traits(f.add),remove=traits(f.remove);
      if(dh){
        if(remove.includes('Reliable')&&w.reliability===1)w.reliability=0;
        if(add.includes('Reliable'))w.reliability=1;
        if(add.includes('Unreliable'))w.reliability=2;
        for(const [t,k] of Object.entries(flag)){
          if(remove.includes(t))w[k]=false;
          if(add.some(a=>a.split(' ')[0]===t))w[k]=true;
        }
      }else if(add.length||remove.length){
        const kept=traits(w.qualities).filter(v=>!remove.some(t=>v===t||v.startsWith(t+' (')));
        w.qualities=[...new Set([...kept,...add])].join(', ');
      }
    }
    if(dh){
      if(/red.dot|红点/i.test(w.fit))w.dot=true;
      if(/telescopic|望远/i.test(w.fit))w.scope=true;
      if(/extra grip|附加握把/i.test(w.fit))w.grip=true;
    }
  }
  function copies(r,thrown=false){
    return thrown||r.split?1:Math.min(20,r.left);
  }
  function apply(u,w,r,system,pregraded=false){
    const dh=system==='dh',dw=system==='dw',melee=dh?w.kind==='近战':w.melee;
    const thrown=w.thrown||['投掷','Thrown'].includes(w.category);
    fittings(w,r,system);
    const g=rank(r.q);
    const original=dh?w.weapon:w.name;
    const label=r.issued&&r.original&&r.q&&g!==rank(r.original)&&original.startsWith(r.original)
      ?original.slice(r.original.length).replace(/^(?:工艺|品质)/,''):original;
    const renamed=r.nick?r.nick+' · '+label:label;
    if(dh){
      w.weapon=renamed;
      if(r.q)w.quality=g;
    }else{
      w.name=renamed;
      if(r.nick)w.modelName=original;
      if(r.q){
        w.craft=r.q;w.grade=g;
        if(melee)w.craftHit=[-10,0,5,10][g+1];
        const damage=t=>dw?Math.max(0,t):melee&&t===2?1:0;
        const delta=damage(g)-(pregraded?damage(rank(r.original)):0);
        if(delta)w.damage=bonus(w.damage,delta);
        if(!melee&&!thrown&&g===1&&/不可靠|unreliable/i.test(w.qualities)){
          w.qualities=w.qualities.replace(/不可靠|unreliable/ig,'');
          w.cancelUnreliable=true;
        }
      }
    }
    if(melee)return w;
    if(thrown){
      w.clip=w.ammo=Math.min(9999,r.left);
      return w;
    }
    if(!w.clip)return w;
    const explicit=r.state.ammo??r.state.loaded;
    if(r.links.length||r.unlinked){
      w.ammo=Math.min(w.clip,r.loaded);
      w.sources=r.links;
    }else if(u.ammoStock?.length){
      // The generator removes the last mount after the final shot. A loose
      // stock record is not evidence that a particular weapon is loaded.
      w.sources=[];
      w.ammo=Math.min(w.clip,n(explicit));
    }else if(explicit!=null||Array.isArray(r.state.mounts)&&!r.state.mounts.length){
      w.ammo=Math.min(w.clip,n(explicit));
    }
    return w;
  }
  function meta(w){
    const out={};
    if(Array.isArray(w.sources))out.sources=[...new Set(w.sources.filter(i=>Number.isInteger(i)&&i>=0&&i<5000))];
    if(w.craft){out.craft=str(w.craft);out.grade=rank(out.craft);}
    if(w.craftHit)out.craftHit=[-10,0,5,10].includes(w.craftHit)?w.craftHit:0;
    if(w.cancelUnreliable)out.cancelUnreliable=true;
    if(w.modelName)out.modelName=str(w.modelName);
    if(w.fit)out.fit=str(w.fit);
    return out;
  }
  function stock(u){
    return list(u.ammoStock).slice(0,5000).map(p=>({name:str(p?.name),left:n(p?.left)}));
  }
  function reserve(u,w){
    if(!Array.isArray(w.sources))return null;
    return w.sources.reduce((s,i)=>s+n(u.ammoStock?.[i]?.left),0);
  }
  function problem(u,w){
    if(w.thrown||['投掷','Thrown'].includes(w.category))return '投掷物是消耗品，请在管理装备中调整数量。';
    if(reserve(u,w)===0)return w.sources.length?'随身备弹已用完，请在装备中更换弹药来源。':'请在装备中选择弹药来源，或改为 GM 手动管理。';
    return '';
  }
  function refill(u,w){
    const why=problem(u,w);
    if(why)throw Error(why);
    if(!Array.isArray(w.sources)){w.ammo=w.clip;return;}
    for(const i of w.sources){
      const p=u.ammoStock?.[i];
      if(!p)continue;
      const take=Math.max(0,Math.min(w.clip-w.ammo,n(p.left)));
      w.ammo+=take;p.left-=take;
    }
  }
  function summary(u,w){
    const left=reserve(u,w);
    const craft=w.craft||(w.kind&&['劣质','','优质','极品'][w.quality+1]);
    const pool=w.sources?.length===1?u.ammoStock?.[w.sources[0]]?.name:'';
    return [craft&&!w.name?.startsWith(craft)?craft:'',w.fit,pool&&!w.fit?.includes(pool)?pool:'',
      left==null?'':!w.sources.length?'待选备弹':'备弹 '+left].filter(Boolean).map(s=>' · '+s).join('');
  }
  function options(u,w){
    if(!u.ammoStock?.length||w.melee||w.kind==='近战'||!w.clip||w.thrown||['投掷','Thrown'].includes(w.category))return [];
    return [['keep','保持现状'+summary(u,w)],['manual','GM 手动管理'],
      ...u.ammoStock.map((p,i)=>['pool'+i,(i+1)+' · '+p.name+' · 余 '+p.left+' 发'])];
  }
  function bind(w,value){
    if(value==='manual'||w.melee||w.kind==='近战')delete w.sources;
    else if(/^pool\d+$/.test(value))w.sources=[+value.slice(4)];
  }
  return {prepare,apply,detail,bare,rank,grade,profile,armor,copies,refill,problem,stock,meta,summary,options,bind,reserve};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=D100Kit;
