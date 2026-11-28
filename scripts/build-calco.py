#!/usr/bin/env python3
"""Prepara el calco exacto de inklabmadrid.com para servirlo desde Cloudflare (R2 + Worker).

Uso: python3 scripts/build-calco.py <carpeta_mirror_wget> <carpeta_fotos_drive> <salida>

- Copia tal cual el mirror descargado con wget (HTML, CSS, JS, fuentes, imágenes, vídeos).
- Cambia las URLs absolutas de inklabmadrid.com por rutas relativas a la raíz, para que la
  copia no dependa del WordPress original.
- Las imágenes que la web cargaba desde Google Drive se sirven desde /drive/<id>.<ext>.
- Los recursos de las reseñas (Trustindex) que pasaban por el WordPress se piden directamente
  a su origen (cdn.trustindex.io, lh3.googleusercontent.com).
- Quita el "index.html" que wget añade a los enlaces internos.
"""
import os, re, shutil, sys

src, drive_dir, out = sys.argv[1:4]
TEXT = ('.html', '.css', '.js', '.json', '.xml', '.txt', '.svg')

# Fotos de Drive disponibles
drive = {}
os.makedirs(os.path.join(out, 'drive'), exist_ok=True)
for f in os.listdir(drive_dir):
    if not f.endswith('.bin'):
        continue
    did = f[:-4]
    head = open(os.path.join(drive_dir, f), 'rb').read(8)
    ext = 'png' if head.startswith(b'\x89PNG') else 'webp' if head[:4] == b'RIFF' else 'jpg'
    shutil.copyfile(os.path.join(drive_dir, f), os.path.join(out, 'drive', f'{did}.{ext}'))
    drive[did] = f'/drive/{did}.{ext}'

DOMAIN = r'(?:www\.)?inklabmadrid\.com'
re_trust = re.compile(r'https?:(\\?/)\1' + DOMAIN + r'\1\?(?:s=[0-9a-f]+(?:&amp;|&#038;|&|\\u0026))?trustindex-asset=')
re_lh3 = re.compile(r'https://lh3\.googleusercontent\.com/d/([A-Za-z0-9_-]{20,})(?:=[A-Za-z0-9-]+)?')
re_thumb = re.compile(r'https://drive\.google\.com/thumbnail\?id=([A-Za-z0-9_-]{20,})(?:(?:&amp;|&#038;|&)sz=[A-Za-z0-9-]+)?')
re_abs = re.compile(r'https?:(\\?/)\1' + DOMAIN + r'(\\?/)')
re_bare = re.compile(r'https?://' + DOMAIN + r'(?=["\'\s)<])')
re_index = re.compile(r'((?:href|action)=")((?:\.\./)*(?:[^"#?:]*/)?)index\.html(?=[#"])')

def drive_sub(m):
    return drive.get(m.group(1), m.group(0))

stats = {'files': 0, 'text': 0}
for root, dirs, files in os.walk(src):
    for name in files:
        sp = os.path.join(root, name)
        # wget deja copias con '%3F' literal de archivos que ya existen con '?': se omiten
        if '%3F' in name and os.path.exists(os.path.join(root, name.replace('%3F', '?'))):
            continue
        rel = os.path.relpath(sp, src)
        dp = os.path.join(out, rel)
        os.makedirs(os.path.dirname(dp), exist_ok=True)
        stats['files'] += 1
        if not name.lower().endswith(TEXT) and '.css?' not in name and '.js?' not in name and '.css%3F' not in name and '.js%3F' not in name:
            shutil.copyfile(sp, dp)
            continue
        s = open(sp, encoding='utf-8', errors='surrogateescape').read()
        s = re_trust.sub('https://', s)
        s = re_lh3.sub(drive_sub, s)
        s = re_thumb.sub(drive_sub, s)
        s = re_abs.sub(lambda m: m.group(2), s)
        s = re_bare.sub('/', s)
        if name.endswith('.html'):
            s = re_index.sub(lambda m: m.group(1) + (m.group(2) or './'), s)
        open(dp, 'w', encoding='utf-8', errors='surrogateescape').write(s)
        stats['text'] += 1

# Copias sin "?ver=..." en el nombre: Divi pide algunos CSS sin versión desde JavaScript
for root, dirs, files in os.walk(out):
    for name in files:
        m = re.match(r'^(.+?\.(?:css|js))\?ver=[^/]*$', name)
        if m and not os.path.exists(os.path.join(root, m.group(1))):
            shutil.copyfile(os.path.join(root, name), os.path.join(root, m.group(1)))
            stats['files'] += 1

print(f"Archivos: {stats['files']} (texto procesado: {stats['text']}), fotos de Drive: {len(drive)}")
