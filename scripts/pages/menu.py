#!/usr/bin/env python3
"""Ajusta el menú de todas las páginas del calco.

Uso: python3 scripts/pages/menu.py <carpeta_calco>   (normalmente calco-site)

- Añade «SIN CITA» después de «LÁSER» en el menú de ordenador y en el de móvil.
- Los enlaces antiguos «contactanos.html» y «piercing.html» pasan a /contactanos/ y /piercing/.
Se puede ejecutar varias veces: no duplica el botón.
"""
import glob, os, re, sys

site = sys.argv[1]
ITEM = '<li class="inklab-walkin"><a href="/sin-cita/">SIN CITA</a></li>'
re_laser = re.compile(r'(<li><a href="[^"]*">LÁSER</a></li>)')
re_old = re.compile(r'href="(?:\.\./)*(contactanos|piercing)\.html"')

changed = 0
for f in glob.glob(os.path.join(site, '**', '*.html'), recursive=True):
    s = open(f, encoding='utf-8', errors='surrogateescape').read()
    t = s
    if ITEM not in t:
        t = re_laser.sub(lambda m: m.group(1) + ITEM, t)
    t = re_old.sub(lambda m: f'href="/{m.group(1)}/"', t)
    if t != s:
        open(f, 'w', encoding='utf-8', errors='surrogateescape').write(t)
        changed += 1
print('Páginas con el menú actualizado:', changed)
