"""Recover WPS headings and rasterised quotes from image alpha planes, never whole pages."""
from dw_extract import *
from functools import lru_cache
import numpy as np
from rapidocr_onnxruntime import RapidOCR
def run():
    pages=read('pages.json')
    folder=out/'strips'
    folder.mkdir(exist_ok=True)
    pdf=open_pdf()
    @lru_cache(maxsize=100)
    def mask(num):
        pix=fitz.Pixmap(pdf,num)
        im=Image.frombytes('L',(pix.width,pix.height),pix.samples)
        return ImageOps.invert(im).resize((round(pix.width*56/pix.height),56),Image.Resampling.LANCZOS)
    strips=[]
    for p in pages:
        groups=[]
        for a in sorted(p['images'],key=lambda a:(a[1],a[0])):
            if a[7] not in [226,240,304,345,389,475,605] or not a[5] or a[3]-a[1]>42: continue
            if not groups or abs(a[1]-groups[-1][-1][1])>1 or a[0]-groups[-1][-1][2]>50:
                groups.append([])
            groups[-1].append(a)
        for i,group in enumerate(groups,1):
            n=p['n'];key='p%04d-%02d'%(n,i)
            group.sort(key=lambda b:b[0])
            x,y=group[0][:2];X,Y=group[-1][2:4];scale=56/(Y-y)
            filename=folder/(key+'.png')
            if not filename.exists():
                strip=Image.new('L',(round((X-x)*scale)+12,64),255)
                for a in group:strip.paste(mask(a[5]),(6+round((a[0]-x)*scale),4))
                strip.save(filename,compress_level=1)
            strips.append(dict(page=n,id=key,bbox=[x,y,X,Y],height=group[0][7],refs=[a[4] for a in group]))
    write('strips-raw.json',strips)
    rec=RapidOCR(intra_op_num_threads=4,inter_op_num_threads=1).text_rec
    for start in range(0,len(strips),96):
        batch=strips[start:start+96]
        data=[np.asarray(Image.open(folder/(r['id']+'.png')).convert('RGB')) for r in batch]
        texts,_=rec(data)
        for r,(text,score) in zip(batch,texts):r.update(text=text,score=round(float(score),4))
        if start%480==0:print(start,len(strips),flush=True);write('strips-progress.json',strips[:start+96])
    write('strips.json',strips)
if __name__=='__main__':run()
