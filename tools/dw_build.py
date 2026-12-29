"""Assemble the DW 6.3 CHM project and online reader from the same DOM."""
from dw_image_tables import restore_tables
from dw_fixes import fix_legacy_flow
from dw_extract import root,src,out,read,write
from export_chm_web import viewer,parse_hhc
import re,json,html,shutil
from collections import Counter,defaultdict
from pathlib import Path
from lxml import html as H,etree as ET
from html import escape as E
VERSION='死亡守望整合v6.3'
repo=root/'40KTrpg';web=repo/'deathwatch';site=web/'content';old=out/'old'
proj=src/(VERSION+'源工程');proj.mkdir(exist_ok=True)
tree=[];bodies={};files={};assets={};idx=[];references=defaultdict(list)
def dump(el):return H.tostring(el,encoding='unicode',method='html',with_tail=False)
def text(el):return re.sub(r'\s+',' ',el.text_content()).strip()
def title(el):return text(el).strip(' \t\u3000')
def link(url,t):return f'<a href="{E(url)}">{E(t)}</a>'
def group(label,file,parent=None,body=''):
    node={'name':label,'local':file,'children':[]}
    (parent['children'] if parent else tree).append(node)
    if '#' not in file:
        assert file not in files,file
        files[file]=node
        bodies[file]=body or '<h1>'+E(label)+'</h1>'
    return node
def addasset(name):
    for folder in ['art','word','rites','legacy','old']:
        f=out/folder/name
        if f.is_file():assets[name]=f;return
    raise KeyError(name)
def legacy_groups(doc,file):
    """Restore parents of chapter powers, vehicles and advanced specialities."""
    num=int(file[5:8]);scope='';chapter=title(doc.find('h1'))
    groups={30:{'圣血天使无畏','圣血天使智库无畏','无畏概述','铁甲无畏概述'},
            31:{'孤狼','狼团侦察兵','狼牧师','太空野狼小队模式能力'},
            33:{'鸦翼老兵','死翼终结者','黑暗天使小队模式技能'},
            35:{'药剂师','突击战士','毁灭者战士','战术战士','技术军士','智库'}}
    chapters=(6,7,8,12,13,14,15,16,17,18,21)
    for a in doc.xpath('./p[strong]'):
        s=title(a)
        if num in chapters and len(s)<36 and re.search('(?:原体诅咒|单人模式能力|攻击模式|防御模式|防御姿态|举止)：.+',s):
            a.tag='h3' if re.search('模式|姿态',s) else 'h2'
            for bold in a.xpath('./strong'):bold.drop_tag()
    for a in doc.xpath('./h2|./h3|./h4'):
        s=title(a)
        if s==chapter:
            a.tag='span';a.text=''
            for child in list(a):a.remove(child)
            continue
        if re.match(r'^\d+(?:-\d+)?(?:，车辆规则)?$',s):
            a.tag='p';a.set('class','proof')
            continue
        if num in groups:
            a.tag='h2' if s in groups[num] or s.startswith('Rites of Battle') else 'h3'
        elif num in chapters:
            if s in ('编纂者米格尔-格里卡洛','约瑟夫-文森兄弟','科尔本-奈尔兄弟','远古兄弟霍斯特-该隐','技术军士奥威尔-多门斯','老兵兄弟多纳尔·哈格','亚历克西-卡蒙修士','豪尔赫-马丁内斯牧师'):
                a.tag='h3'
            if re.search(r'单人模式(?:能力)?$|灵能(?:力量)?$|装饰$|饰品$|饰物$',s):scope=s
            elif '小队模式' in s:scope=''
            elif scope:a.tag='h3'
        elif num==22:
            if s in ('帝国海军资产','帝国卫队资产','审判庭资产','阿斯塔特资产'):scope=s
            elif s=='忠诚分歧':scope=''
            elif scope:a.tag='h3'
        elif num in (23,28):
            if re.match('兰德劫掠者.+型|(?:暴风雨|风暴)型兰德速攻艇|达摩克利斯指挥犀牛',s):a.tag='h3'
            if num==28 and re.match('装甲（|结构完整性（|武器（|载运容量（|机动性（|载具攻击|载具移动|闪避（|战术机动（|规避机动（|撞击（|加速/|英麦曼|急转弯|侧滑（|扫把星|六点方向',s):a.tag='h3'
            if s in ('举例','示例'):a.tag='p';a.set('class','example')
def normalize_legacy(file):
    if (out/'legacy'/file).exists():return (out/'legacy'/file).read_text('utf8')
    doc=H.fromstring((old/file).read_text('utf8')).find('body')
    for node in doc.xpath('.//nav|.//*[@class="source-note" or @class="semantic-path" or @class="page-note"]'):
        node.drop_tree()
    for node in doc.xpath('.//*[@style or @width or @height or @align]'):
        for att in ['style','width','height','align','nowrap','bgcolor']:node.attrib.pop(att,None)
    for node in doc.xpath('.//font|.//div[@class="table-scroll"]'):node.drop_tag()
    for p in doc.xpath('./p'):
        s=title(p)
        if not s and not p.xpath('.//img'):p.drop_tree();continue
        if not p.xpath('./strong') or s!=''.join(text(x)for x in p.xpath('./strong')).strip():continue
        if s==title(doc.find('h1')):p.drop_tree();continue
        if re.search(r'[。！？；：“”"…]|[.]$|^[+\-0-9•]|^例[子如]|^(武器|特殊规则|装备|效果|示例|先决条件|条件|描述|特性|特别规则|规则)$',s)or len(s)>33:continue
        if len(s)<2 or re.match('^(动作|射程|范围|伤害|等级|经验|类型|频率|维持|对抗|要求|花费|消耗)[ :]',s):continue
        p.tag='h2';p.attrib.pop('class',None)
        for node in p.xpath('./strong'):node.drop_tag()
    legacy_groups(doc,file)
    fix_legacy_flow(file,doc)
    restore_tables(file,doc,assets,old)
    if file=='topic036.html':
        for i,t in enumerate(doc.xpath('.//table')):
            rows=t.xpath('.//tr');frag=''
            for j in [0,3,6,9]:
                frag+='<h3>'+E(text(rows[0][j]))+'</h3><table><thead><tr><th>致命伤</th><th>致命伤效果</th></tr></thead><tbody>'
                for row in rows[2:]:frag+='<tr><td>'+E(text(row[j]))+'</td><td>'+E(text(row[j+1]))+'</td></tr>'
                frag+='</tbody></table>'
            new=H.fragment_fromstring(frag,create_parent='div');t.getparent().replace(t,new);new.drop_tag()
    for img in doc.xpath('.//img'):
        filename=img.get('src'); path=old/filename
        if filename in ('topic028.media/image-0002.jpg','topic028.media/image-0003.jpg'):
            par=img.getparent()
            img.drop_tree()
            if par.tag=='p' and not title(par):par.drop_tree()
            continue
        name=filename.replace('.media/','-')
        assets[name]=path;img.set('src',name)
    return ''.join(dump(a)for a in doc)
def legacy(node,parent):
    file=node['local'].split('#')[0];p=group(node['name'],file,parent,normalize_legacy(file))
    doc=H.fromstring((old/file).read_text('utf8'))
    for s in doc.xpath('//*[@class="source-note"]'):
        name=re.sub('^来源[：:]','',text(s))
        if name:references[name].append(file)
    for kid in node['children']:legacy(kid,p)
def source_docs(folder,parents):
    for r in read(folder+'/manifest.json'):
        f=r['file'];par=parents[r['source'] if folder=='rites' else r['book']]
        group(r['title'],f,par,(out/folder/f).read_text('utf8'));references[r['source']].append(f)
def outline():
    group('首页','index.html',body='<h1>死亡守望</h1><p class="field"><strong>DEATHWATCH　·　规则手册　v6.3</strong></p>')
    core=group('核心规则书 · 短人工匠译','topic038.html')
    for r in read('core/manifest.json'):
        f=r['file'];p=group(r['title'],f,core if r['level']==1 else ch,(out/'core'/f).read_text('utf8'))
        if r['level']==1:ch=p
    references['死亡守望跑团核心规则（密码群号）.pdf'].append('topic038.html')
    original=read('old-tree.json')
    def volume(i):
        a=original[i];p=group(a['name'].replace('DW英雄碎片合集','英雄碎片合集'),a['local'])
        if i==3:
            parents={}
            for j,(f,l)in enumerate([('战斗仪式-战争召唤章.pdf','战争召唤'),('战斗仪式-扩展武备章.pdf','扩展武备')],1):
                parents[f]=group(l,f'topic02{5+j}.html',p)
            source_docs('rites',parents)
        for node in a['children']:
            if node['local']not in ['topic026.html','topic027.html']:legacy(node,p)
    for i in [3,1,2]:volume(i)
    parents={}
    for r in read('word/manifest.json'):
        b=r['book']
        if b not in parents:parents[b]=group(b,'dw-book%d.html'%(len(parents)+1))
    source_docs('word',parents)
    volume(4);volume(0)
    group('版本、译者与原文疑点','about.html')
    group('全文搜索','search.html')
    bodies['topic038.html']+='<p>核心规则由短人工匠翻译。可按章阅读，也可以从下方直接跳到常查的规则表。</p>'
    tools=[('topic038-h0008-s03.html#dw-t511-1','战斗动作'),('topic038-h0008-s04.html#dw-t533-1','命中部位'),('topic038-h0008-s03.html#dw-t519-1','连续命中'),('topic038-h0008-s04.html#dw-t547-1','致命伤害'),('topic038-h0006-s06.html#dw-t382-1','灵能现象'),('topic038-h0006-s06.html#dw-t384-1','亚空间险象')]
    quick='<div class="jump">'+''.join(link(*a)for a in tools)+'</div>'
    bodies['topic038.html']+=quick
    bodies['index.html']+='<h2>常用规则</h2>'+quick+'<h2>书架</h2><div class="rack">'+''.join(link(a['local'],a['name'])for a in tree[1:-2])+'</div><p>'+link('about.html','版本、译者与原文疑点')+'　'+link('search.html','全文搜索')+'</p>'
    bodies['about.html']+='''
<p>死亡守望整合v6.3（6.3指GPT-6.3 Astra），提示词和中文翻译收集为卑微摇铃仆人耶利米，下表文件中前三个文件译者为短人工匠，其余译者包括v2、岩石贸易商、艾丽西亚的航道人、净尘、艾斯魔袋、在驾驶座上对着油门踩一脚、海棠落华、尼克·彩叶·兰德、狼牧师托洛尔夫等；部分来源未知或者愚蠢耶利米看漏了</p>
<h2>查阅提示</h2>
<p>原译本的章节编号、术语与其他译稿有出入。以下均保留底本写法，供主持人裁定。</p>
<ul>
<li>专精升级表有两处标题同为「6 阶专属升级」。</li>
<li>亚空间险象的 79–82 与 84–86 之间缺 83。战斗动作总表与全力攻击、标准攻击和站立条目的耗时有差异。</li>
<li>爆炸致命伤害腿部第 4 项印为「1dD米」。撕裂致命伤害的最后一张腿部表，原题重复使用「冲击」。</li>
<li>剧本部分有属性格分印为「38 0」。部分英文武器名称混有「AP值」，沿用译本。</li>
<li>部分引文与示例使用图片字形，经识别转写。独立文书附原图，方括号内补读仅供参考。旧预设卡中原本缺字的栏位未补写。</li>
<li>《失落灵魂之舟》的中文稿未附表 1–2、4–2、4–5、4–6 和 4–8 至 4–12，未从其他版本补写。</li>
</ul><h2>中文资料</h2><table><thead><tr><th>序号</th><th>文件</th></tr></thead><tbody>'''
    assert list(references)[:3]==['死亡守望跑团核心规则（密码群号）.pdf','战斗仪式-战争召唤章.pdf','战斗仪式-扩展武备章.pdf']
    bodies['about.html']+=''.join(f'<tr><td>{i}</td><td>'+link(fs[0],s)+'</td></tr>' for i,(s,fs) in enumerate(references.items(),1))+'</tbody></table>'
    bodies['search.html']+='<p>可输入规则名称、武器、战团或正文片段。</p>'
def grouped_table(t,rows,labels):
    """Group long weapon profiles without collapsing fields or changing their order."""
    n=len(labels)
    cuts={12:[1,5,9,12],8:[1,3,5,8],7:[1,3,5,7]}[n]
    fragment='<thead><tr><th>'+E(labels[0])+'</th>'
    for a,b in zip(cuts,cuts[1:]):fragment+='<th>'+E(' · '.join(labels[a:b]))+'</th>'
    fragment+='</tr></thead><tbody>'
    for row in rows[1:]:
        if len(row)==1:
            row[0].set('colspan','4')
            fragment+=dump(row)
            continue
        fragment+='<tr>'+dump(row[0])
        for a,b in zip(cuts,cuts[1:]):
            fields=[]
            for j in range(a,b):
                c=row[j]
                if len(c)==1 and c[0].tag=='p':c[0].drop_tag()
                val=E(c.text or '')+''.join(H.tostring(x,encoding='unicode',method='html')for x in c)
                fields.append('<b>'+E(labels[j])+'</b> '+val)
            fragment+='<td>'+'<br>'.join(fields)+'</td>'
        fragment+='</tr>'
    fragment+='</tbody>'
    for node in list(t):
        if node.tag!='caption':t.remove(node)
    for node in H.fragments_fromstring(fragment):t.append(node)
def table_layout(t):
    rows=t.xpath('./tr|./thead/tr|./tbody/tr')
    if not rows:return
    if t.find('colgroup') is not None:
        for i,row in enumerate(rows):
            if i and i%2==0:row.set('class','alt')
        return
    headers=rows[0]
    if len(headers)==1 and len(rows)>1 and int(headers[0].get('colspan','1'))>1:
        cap=ET.Element('caption');cap.text=text(headers);t.insert(0,cap)
        headers.drop_tree();rows=rows[1:];headers=rows[0]
    n=max(sum(int(c.get('colspan','1')) for c in row)for row in rows)
    labels=[text(x) for x in headers]
    regular=n>=2 and len(headers)==n and all(len(r)==n or len(r)==1 and r[0].get('colspan')==str(n) for r in rows) and not t.xpath('.//*[@rowspan]')
    if regular and n>=7 and n!=9 and n in (7,8,12) and labels[0] in ('名称','型号'):
        grouped_table(t,rows,labels)
        return table_layout(t)
    if regular and n>=2 and (headers[0].tag=='th' or (n>=3 and len(rows)>1 and labels[0] not in ('警觉','警觉*')) or labels[0]in ('出目','1d5出目','1d10结果')):
        for el in headers:el.tag='th';el.set('scope','col')
        if headers.getparent().tag!='thead':
            h=ET.Element('thead');h.append(headers);t.insert(1 if t.find('caption') is not None else 0,h)
        if n>=4 and n!=9 and all(labels):
            t.set('class',(t.get('class','')+' cards').strip())
            for row in rows[1:]:
                if len(row)==n:
                    for item,head in zip(row,labels):
                        if item.find('b') is None:item.set('data-head',head)
    if n==9:t.set('class','stats')
    for i,row in enumerate(rows):
        if i and i%2==0:row.set('class','alt')
    if not regular:return
    samples=[[len(text(r[j]))for r in rows[1:] if len(r)==n] for j in range(n)]
    sizes=[sum(a)/max(1,len(a)) for a in samples]
    ratios=None
    if n==2:
        share=15 if sizes[1]>32 and sizes[0]<6 else 23 if sizes[1]>20 and sizes[0]<12 else 31 if sizes[1]>sizes[0]*2 else 43 if sizes[1]>sizes[0] else 50
        if labels[0]in ('序号','致命伤害','D100','D10','致命伤','结果','投掷结果','1D5结果','1d5结果','出目'):share=16
        ratios=[share,100-share]
    elif n==4 and labels[0]=='升级':ratios=[37,15,16,32]
    elif n==4 and labels[0]in ('名称','型号'):ratios=[22,24,28,26]
    elif n==5 and labels[0]=='中文':ratios=[22,23,12,14,29]
    elif n==3 and labels[0]=='动作':ratios=[44,16,40]
    elif n==3 and sizes[2]>sizes[0]*2 and sizes[2]>sizes[1]*2:ratios=[22,21,57]
    elif n==3 and sizes[1]>sizes[0]*2 and sizes[1]>sizes[2]*2:ratios=[21,58,21]
    elif n==3 and sizes[0]>sizes[1]*2 and sizes[0]>sizes[2]*2:ratios=[56,22,22]
    if ratios:
        for c,w in zip(headers,ratios):c.set('style',f'width:{w}%')

def normalize(f,body):
    dom=H.fragment_fromstring(body,create_parent='div')
    assert len(dom.xpath('.//h1'))==1,f
    page=files[f];lv=0;heads=[];last=None;seq=0
    for el in dom.xpath('.//h1|.//h2|.//h3|.//h4|.//h5|.//h6'):
        label=title(el)
        if not label:el.drop_tree();continue
        level=min(int(el.tag[-1]),lv+1,4);el.tag='h'+str(level);lv=level
        if lv==1:continue
        seq+=1
        key=el.get('id') or 'part-%d'%seq;el.set('id',key)
        if len(label)>40 or label in ['机制','效果','特殊说明','前提条件','描述','武器','装备','属性','特殊规则','技能','天赋','特质','背景','示例','特殊']:continue
        idx.append((label,f+'#'+key))
        if lv==2:
            heads.append((label,key));last=group(label,f+'#'+key,page)
        elif lv==3 and last and len(label)<30:
            group(label,f+'#'+key,last)
    for t in dom.xpath('.//table'):
        caption=t.find('caption')
        if caption is not None and re.match('^dw-t29[1-7]-',t.get('id','')):
            label=title(caption)
            idx.append((label,f+'#'+t.get('id')))
            group(label,f+'#'+t.get('id'),page)
        table_layout(t)
    for img in dom.xpath('.//img'):
        fn=img.get('src')
        if fn not in assets:addasset(fn)
        if not img.get('alt'):img.set('alt',page['name'])
    for a in dom.xpath('.//a[@href]'):
        fn=a.get('href')
        if fn.lower().endswith(('.jpg','.png')) and fn not in assets:addasset(fn)
    original=''.join(dump(a) for a in dom)
    lookup=re.sub(r'\s+',' ',' '.join(s.strip()for s in dom.itertext()if s.strip()))
    navigable=[a for a in page['children']if '#'not in a['local']]
    links=''
    if navigable:links+='<div class="links">'+''.join(link(a['local'],a['name']) for a in navigable)+'</div>'
    if len(heads)>=4 and not f.startswith(('topic029','topic034','topic037')):
        jump='<div class="jump">'+''.join(link('#'+key,label) for label,key in heads)+'</div>'
        if len(heads)>15:jump=f'<details><summary>本节条目（{len(heads)}）</summary>'+jump+'</details>'
        links+=jump
    if links:original=original.replace('</h1>','</h1>'+links,1)
    return original,lookup
def pathmap(branch,trail=()):
    for a in branch:
        f=a['local']
        if '#' in f:continue
        yield f,trail
        yield from pathmap(a['children'],trail+(f,))
def searchpage():
    return '''<form onsubmit="findText();return false"><input class="searchbox" type="text" id="q" aria-label="搜索关键词"><input type="submit" value="搜索" class="searchbtn"></form><div id="status"></div><div id="results"></div><script src="search-data.js"></script>
<script>
function safe(s){return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}
function findText(){
 var q=document.getElementById('q').value.toLowerCase().replace(/\\s/g,''),out=[],hits=0;
 if(q)for(var i=0;i<SEARCH_DOCS.length;i++){
  var d=SEARCH_DOCS[i],s=d.text.replace(/\\s/g,''),k=s.toLowerCase().indexOf(q);
  if(k<0&&d.title.toLowerCase().replace(/\\s/g,'').indexOf(q)<0)continue;
  hits++;out.push('<h3><a href="'+d.url+'">'+safe(d.title)+'</a></h3><p>'+safe(s.substring(Math.max(0,k-45),k+q.length+85))+'</p>');
 }
 document.getElementById('status').innerHTML=q?'找到 '+hits+' 篇':'请输入要查找的内容';
 document.getElementById('results').innerHTML=out.join('');
}
</script>'''
def emit(name,s):
    # Match export_chm_web's whitespace normalization of the UTF-8 mirror.
    (site/name).write_text(re.sub(r'[ \t]+(?=\r?$)','',s,flags=re.M),encoding='utf8')
    if name.endswith('.html'):s=s.replace('charset="utf-8"','charset="gb2312"')
    if name.endswith('.js'):s=s.encode('gbk','backslashreplace').decode('gbk')
    (proj/name).write_bytes(s.encode('gbk','xmlcharrefreplace'))
def sitemap(nodes):
    items=[]
    for a in nodes:
        item='<LI><OBJECT type="text/sitemap">\n<param name="Name" value="'+E(a['name'])+'">\n<param name="Local" value="'+E(a['local'])+'">\n</OBJECT>'
        if a['children']:item+='\n'+sitemap(a['children'])
        items.append(item)
    return '<UL>\n'+'\n'.join(items)+'\n</UL>'
def assemble():
    outline()
    contents={};docs=[]
    for name,page in files.items():
        idx.append((page['name'],name))
        contents[name],plain=normalize(name,bodies[name])
        if name not in ['index.html','search.html','about.html'] and len(plain)>len(page['name'])+1:
            docs.append({'title':page['name'],'url':name,'text':plain})
    emit('style.css',Path(__file__).with_name('dw_handbook.css').read_text('utf8'))
    emit('search-data.js','var SEARCH_DOCS='+json.dumps(docs,ensure_ascii=False,separators=(',',':'))+';')
    path=list(pathmap(tree))
    for i,(f,trail) in enumerate(path):
        title=files[f]['name'] if f!='index.html' else VERSION
        crumbs=(''+link('index.html','死亡守望 · 6.3')+''.join(link(a,files[a]['name']) for a in trail)+link('search.html','全文搜索')) if i else ''
        if crumbs:crumbs='<div class="crumb" id="top">'+crumbs+'</div>'
        links=[]
        if i>0:links.append(link(path[i-1][0],'‹ '+files[path[i-1][0]]['name']))
        if i:links.append(link('#top','回到页首'))
        if 0<i<len(path)-1:links.append(link(path[i+1][0],files[path[i+1][0]]['name']+' ›'))
        footer='<div class="turn">'+''.join(links)+'</div>' if links else ''
        body=contents[f]+(searchpage() if f=='search.html' else '')
        emit(f,'<!doctype html>\n<html lang="zh-CN"><head><meta http-equiv="X-UA-Compatible" content="IE=edge"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+E(title)+'</title><link rel="stylesheet" href="style.css"></head>\n<body>'+crumbs+body+footer+'</body></html>')
    for name,orig in assets.items():
        for folder in (site,proj):shutil.copyfile(orig,folder/name)
    keys=sorted(set(idx));keywords=[dict(name=t,local=f,children=[])for t,f in keys]
    for ext,branch in [('hhc',tree),('hhk',keywords)]:
        s='<!DOCTYPE HTML PUBLIC "-//IETF//DTD HTML//EN">\n<HTML><HEAD><meta http-equiv="Content-Type" content="text/html; charset=gb2312"></HEAD><BODY>\n'+sitemap(branch)+'\n</BODY></HTML>\n'
        (proj/('deathwatch.'+ext)).write_bytes(s.encode('gbk','xmlcharrefreplace'))
    names=sorted(list(files)+list(assets)+['style.css','search-data.js'])
    config=f'''[OPTIONS]
Compatibility=1.1 or later
Compiled file=deathwatch63.chm
Contents file=deathwatch.hhc
Index file=deathwatch.hhk
Default Window=deathwatch_v63
Default topic=index.html
Display compile progress=No
Full-text search=Yes
Language=0x804 Chinese (Simplified)
Title={VERSION}

[WINDOWS]
deathwatch_v63="{VERSION}","deathwatch.hhc","deathwatch.hhk","index.html","index.html",,,,,0x63520,,0x304e,[90,70,1280,850],0x0,,,,,,0

[FILES]
'''+'\n'.join(names)+'\n'
    (proj/'deathwatch.hhp').write_bytes(config.replace('\n','\r\n').encode('gbk'))
    assert parse_hhc(proj/'deathwatch.hhc')==tree
    (web/'index.html').write_text(viewer(VERSION,tree,'deathwatch'),encoding='utf8')
    write('project.json',dict(pages=list(files),assets=sorted(assets),index=len(keys),search=len(docs),tree=tree))
    print('Pages',len(files),'graphics',len(assets),'search pages',len(docs),'keywords',len(keys))
    print('Previous build entries',len([p for p in site.rglob('*')if p.is_file() and p.name not in names]))
if __name__=='__main__':assemble()
