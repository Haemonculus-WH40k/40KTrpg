"""Check the rebuilt text, links and compiled files; run after hh.exe -decompile."""
from dw_build import *
import sys
def source_audit():
    # Count the selectable layer separately from the raster quotes and captions.
    # Split table continuations at their original page boundaries for comparison.
    pages=read('pages.json')
    texts=defaultdict(str)
    def significant(s):return Counter(re.findall('[\u3400-\u9fff0-9a-zA-Z+/×-]',s))
    for n,k,data in read('stream.json'):
        if k in ('line','heading'):texts[n]+=data[1]
        elif k=='aside':texts[n]+=data
    for t in read('tables.json'):texts[t['page']]+=H.fromstring(t['html']).text_content()
    alt=out/'text-review.txt'
    second=alt.read_text('utf8').split('\f') if alt.exists() else None
    audit=[]
    for page in pages:
        n=page['n']
        src=significant(''.join(s[4]for s in page['text']))
        restored=significant(texts[n])
        assert not src-restored, (n,src-restored)
        if second:
            other=significant(second[n-1])
            assert not src-other and other-src in (Counter(),Counter(str(n))),n
        audit.append([n,sum(src.values()),sum(restored.values())])
    write('core-pages-verified.json',dict(second_parser=bool(second),pages=audit))
    print('Selectable text inventory',len(audit),'pages, compared with pdftotext:',bool(second))
def verify(extracted):
    source_audit()
    manifest=read('project.json')
    names=set(manifest['pages']+manifest['assets']+['style.css','search-data.js'])
    audit=Counter();errs=[];docs={};ids={};links=[];cols=[];problems=[];outline=[]
    def check(ok,*args):
        if not ok:errs.append(args)
    for name in names:
        orig=proj/name;copy=extracted/name
        check(copy.is_file() and orig.read_bytes()==copy.read_bytes(),'compiled',name)
        if name not in manifest['pages']:continue
        text=(site/name).read_text('utf8')
        check('\ufffd'not in text and '\x00'not in text,'unicode',name)
        dom=H.fromstring(text)
        check(len(dom.xpath('//h1'))==1,'h1',name)
        headings=dom.xpath('//h1|//h2|//h3|//h4|//h5|//h6')
        audit['headings']+=len(headings)
        last=0
        chain=[]
        for h in headings:
            level=int(h.tag[1]);check(level<=last+1 and level<=4 and title(h),'level',name,h.tag,title(h));last=level
            chain=chain[:level-1]+[title(h)]
            outline.append((name,h.get('id',''),level,' > '.join(chain)))
            following=h.getnext()
            if level>1:check(following is not None and (not re.fullmatch('h[1-6]',following.tag) or following.tag>h.tag),'empty heading',name,title(h))
        found=dom.xpath('//@id');ids[name]=set(found)
        check(len(found)==len(ids[name]),'duplicate',name,[k for k,v in Counter(found).items() if v>1])
        docs[name]=dom
        for href in dom.xpath('//@href|//@src'):
            links.append((name,href))
        for t in dom.xpath('//table'):
            audit['tables']+=1;rows=t.xpath('./tr|./thead/tr|./tbody/tr')
            audit['rows']+=len(rows)
            ns=[sum(int(c.get('colspan',1)) for c in r) for r in rows]
            if len(set(ns))>1 and not t.xpath('.//*[@rowspan]'):cols.append((name,t.get('id'),ns[:12]))
            if t.get('id','').startswith('dw-t'):audit['core tables']+=1
            for tr in rows:
                if not title(tr) and not tr.xpath('.//img'):problems.append((name,t.get('id'),'empty row'))
        audit['images']+=len(dom.xpath('//img'))
        audit['pages']+=1
    for ext in ['hhc','hhk']:
        f=proj/('deathwatch.'+ext)
        check((extracted/f.name).read_bytes()==f.read_bytes(),'compiled index',f.name)
        def flatten(nodes):
            for a in nodes:
                links.append((f.name,a['local']));flatten(a['children'])
        flatten(parse_hhc(f))
    for name,href in links:
        dest,_,anchor=href.partition('#');dest=dest or name
        check(dest in names and (not anchor or anchor in ids.get(dest,())),'anchor',name,href)
    audit['links']=len(links)
    audit['compiled']=len(names)
    audit['index']=manifest['index']
    audit['search']=manifest['search']
    write('outline.json',outline)
    print(audit)
    print('errors',len(errs),errs[:15]);print('columns',len(cols),cols[:12],'empty rows',len(problems),problems[:5])
    write('verify.json',dict(total=audit,errors=errs,columns=cols,empty=problems))
    if errs or cols or problems:raise SystemExit(2)
if __name__=='__main__':verify(out/sys.argv[1])
