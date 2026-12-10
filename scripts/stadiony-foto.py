# Ortofoto ihrísk zhora (media/stadiony/*.jpg zo scripts/vyjazdy.mjs) -> src/img/stadiony/<id>.webp (640x400) a <id>-s.webp (320x200)
# Zdroj: ZBGIS ortofotomozaika, (c) GKÚ Bratislava, NLC, licencia CC BY 4.0.   python -I scripts/stadiony-foto.py
import pathlib
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parent.parent
src, out = ROOT / 'media' / 'stadiony', ROOT / 'src' / 'img' / 'stadiony'
out.mkdir(parents=True, exist_ok=True)
for f in sorted(src.glob('*.jpg')):
    im = Image.open(f).convert('RGB')
    im.save(out / f'{f.stem}.webp', 'WEBP', quality=68, method=6)
    im.resize((320, 200), Image.LANCZOS).save(out / f'{f.stem}-s.webp', 'WEBP', quality=70, method=6)
print(len(list(out.glob('*-s.webp'))), 'ihrísk')
