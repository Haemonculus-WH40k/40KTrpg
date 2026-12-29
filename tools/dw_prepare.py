"""Prepare the unmodified legacy input in a fresh checkout, using the last v2.0 reader."""
import io,json,re,subprocess,zipfile
from pathlib import Path
repo=Path(__file__).resolve().parents[1]
out=repo.parent/'tmp/dw63'
snapshot='02676779ca4ce6da33fc240e5c8bf7d25d38f6a6'
def prepare():
    raw=subprocess.check_output(['git','archive','--format=zip',snapshot,'deathwatch/index.html','deathwatch/content'],cwd=repo)
    with zipfile.ZipFile(io.BytesIO(raw))as z:
        index=z.read('deathwatch/index.html').decode('utf8')
        files={f.removeprefix('deathwatch/content/'):z.read(f) for f in z.namelist()
               if f.startswith('deathwatch/content/') and not f.endswith('/')}
    tree=json.loads(re.search(r'var TREE=(.*?);\r?\n',index)[1])
    for name,blob in files.items():
        p=out/'old'/name
        if not p.resolve().is_relative_to((out/'old').resolve()):raise ValueError(name)
        p.parent.mkdir(parents=True,exist_ok=True)
        if p.exists():
            if p.read_bytes().replace(b'\r\n',b'\n')!=blob.replace(b'\r\n',b'\n'):raise ValueError(name)
        else:p.write_bytes(blob)
    (out/'old-tree.json').write_text(json.dumps(tree,ensure_ascii=False,indent=1),encoding='utf8')
    print(len(files),'legacy files')
if __name__=='__main__':prepare()
