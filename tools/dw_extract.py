"""Read Deathwatch Chinese core. DW_PDF_PASSWORD is provided at build time."""
from pathlib import Path
import sys,os,re,json,collections
import fitz
from PIL import Image,ImageOps

root=Path(__file__).resolve().parents[2]
src=root/'死亡守望'
out=root/'tmp/dw63'
out.mkdir(exist_ok=True,parents=True)
def open_pdf():
    pdf=fitz.open(next(src.glob('死亡守望*.pdf')))
    if pdf.needs_pass:
        assert pdf.authenticate(os.environ["DW_PDF_PASSWORD"])
    return pdf
def write(name,data):
    (out/name).write_text(json.dumps(data,ensure_ascii=False,indent=1),encoding='utf8')
def read(name):
    return json.loads((out/name).read_text(encoding='utf8'))
def extract():
    pdf=open_pdf()
    pages=[]
    marks=[[n,t.strip(),p,round(d['to'].x,1),round(d['to'].y,1)] for n,t,p,d in pdf.get_toc(False)]
    write('marks.json',marks)
    for num,p in enumerate(pdf,1):
        lines=[]
        for b in p.get_text('dict',flags=0)['blocks']:
            for line in b['lines']:
                if abs(line['dir'][1])>.01:continue
                for s in line['spans']:
                    if s['bbox'][1]>807 and s['font'].startswith("Carol"):continue
                    lines.append([*[round(x,2) for x in s['bbox']],s['text'],round(s['size'],2),s['font'],s['flags']])
        ids=list(map(int,re.findall(rb'/IM(\d+)\s*Do',p.read_contents())))
        images=p.get_image_info()
        assert len(ids)==len(images),(num,len(ids),len(images))
        info={a[0]:a for a in p.get_images()}
        pics=[]
        for ref,v in zip(ids,images):
            if ref in (8,10,13,15,17,19,31):continue
            a=info[ref]
            pics.append([*[round(x,2) for x in v['bbox']],ref,a[1],a[2],a[3]])
        boxes=[[round(c,2) for c in d['rect']] for d in p.get_drawings() if d['type']=='f' and d['fill'] and d['fill'][0]>.80]
        pages.append(dict(n=num,text=lines,images=pics,boxes=boxes))
    write('pages.json',pages)
if __name__=='__main__':extract()
