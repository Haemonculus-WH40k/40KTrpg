"""Retain diagrams, handouts and figures at a reading size, without page furniture."""
from dw_extract import *
from dw_fragments import dividers
from PIL import ImageDraw
from io import BytesIO
def run():
    pdf=open_pdf();folder=out/'art';folder.mkdir(exist_ok=True)
    images=[(p['n'],i) for p in read('pages.json') for i in p['images'] if (i[3]-i[1]>42 or i[4]==14696) and i[4]!=206 and p['n'] not in dividers]
    im=Image.new('RGB',(1100,((len(images)+10)//11)*89),'white');d=ImageDraw.Draw(im)
    for k,(n,a) in enumerate(images):
        filename=folder/('dw-fig%d.jpg'%a[4])
        if not filename.exists() or a[5]:
            def get(ref):
                im=Image.open(BytesIO(pdf.extract_image(ref)['image']))
                if im.width>5000:im.thumbnail((4500,4500))
                return im
            img=get(a[4]).convert('RGB')
            if a[5]:
                mask=get(a[5])
                img=Image.composite(img,Image.new('RGB',img.size,(255,255,255)),mask)
            size=3400 if n==699 else 1880 if a[2]-a[0]>360 else 850
            img.thumbnail((size,size),Image.Resampling.LANCZOS)
            img.save(filename,quality=89 if size>1000 else 80,optimize=True)
        img=Image.open(filename);x=k%11*100;y=k//11*89;img.thumbnail((98,75))
        im.paste(img,(x,y));d.text((x,y+74),str(n)+'-'+str(a[4]),fill='black')
    im.save(out/'contact2.png')
if __name__=='__main__':run()
