"""Read raster type between runs of selectable text. Keep exact original digits."""
from dw_extract import *
import numpy as np
from rapidocr_onnxruntime import RapidOCR
def cy(a):return (a[1]+a[3])/2
dividers={18,80,137,172,251,365,425,503,572,622,658,693,761,824}
def run():
    pages=read('pages.json')
    marks=read('marks.json')
    texts={}
    rec=RapidOCR(intra_op_num_threads=4,inter_op_num_threads=1).text_rec
    jobs=[]
    for a in read('strips.json'):
        n=a['page']; p=pages[n-1];h=a['height'];box=a['bbox'];y=cy(box)
        if n in dividers or h==226 or any(n==i[2] and 0<y-i[4]<27 for i in marks):continue
        imgs=sorted([i for i in p['images'] if i[7]==h and i[4] in a['refs'] and abs(cy(i)-y)<1 and box[0]-.1<=i[0]<box[2]],key=lambda i:i[0])
        runs=[[t[0],t[2]] for t in p['text'] if abs(cy(t)-y)<6 and t[4].strip()]
        pieces=[]
        for i in imgs:
            if not pieces or any(pieces[-1][1]-.4<(x+X)/2<i[0]+.4 for x,X in runs):pieces.append([i[0],i[2]])
            else:pieces[-1][1]=i[2]
        assert pieces,a
        if len(pieces)==1:pieces[0].extend([a['text'],a['score']])
        else:
            for el in pieces:jobs.append((a,el))
        texts[a['id']]=pieces
    print('jobs',len(jobs),flush=True)
    for k in range(0,len(jobs),64):
        batch=jobs[k:k+64];data=[]
        for a,el in batch:
            x,y,X,Y=a['bbox'];scale=56/(Y-y)
            im=Image.open(out/'strips'/(a['id']+'.png')).convert('RGB')
            im=im.crop((6+round((el[0]-x)*scale),0,6+round((el[1]-x)*scale),64))
            im=ImageOps.expand(im,(6,0),fill='white')
            data.append(np.asarray(im))
        results,_=rec(data)
        for (_,el),(text,score)in zip(batch,results):el.extend([text,round(float(score),4)])
    write('pieces.json',texts)
if __name__=='__main__':run()
