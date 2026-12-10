# Erby súperov (zo Sportnetu, data/stadiony.json "kluby") -> src/img/kluby/<id>.webp, 128 px, priehľadné okraje orezané nie sú.
#   python -I scripts/erby.py
import json, io, pathlib, urllib.request, re
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
data = json.loads((ROOT / 'data' / 'stadiony.json').read_text(encoding='utf-8'))
out = ROOT / 'src' / 'img' / 'kluby'
out.mkdir(parents=True, exist_ok=True)
for kid, k in data['kluby'].items():
    url = k.get('erb')
    name = re.sub(r'[^a-z0-9-]+', '-', kid.replace('.futbalnet.sk', '').lower()).strip('-')
    dst = out / f'{name}.webp'
    if dst.exists() or not url or not url.startswith('https://api.sportnet.online/'):
        continue
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={'Accept': 'image/*'}), timeout=25) as r:
            raw = r.read(3_000_000)
        im = Image.open(io.BytesIO(raw))
        im.load()
        im = im.convert('RGBA')
        im.thumbnail((128, 128), Image.LANCZOS)
        canvas = Image.new('RGBA', (128, 128), (255, 255, 255, 0))
        canvas.paste(im, ((128 - im.width) // 2, (128 - im.height) // 2), im)
        canvas.save(dst, 'WEBP', quality=86, method=6)
        print('ok', name)
    except Exception as e:
        print('!', name, e)
