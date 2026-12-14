#!/usr/bin/env python3
"""Genera la página «Sin cita previa» (/sin-cita/) a partir de la página de Tatuajes del calco.

Uso: python3 scripts/pages/sin_cita.py <carpeta_calco>   (normalmente calco-site)

Reutiliza la estructura y los estilos de /tatuajes/ (cabecera, bloque de pasos, rejilla de
tarjetas, bloque de decisión, reseñas, contacto y franja final) y cambia sus textos. Añade una
caja para escribir por WhatsApp y unas preguntas frecuentes con estilos propios.
Inspirada en la sección «walk-in tattoo» de un estudio de referencia, con los datos de INKLAB.
"""
import os, re, sys
from html import escape

site = sys.argv[1]
src = open(os.path.join(site, 'tatuajes', 'index.html'), encoding='utf-8').read()
s = src

WA = 'https://wa.me/34622030466'
WA_TXT = WA + '?text=' + 'Hola%20INKLAB%2C%20quiero%20venir%20sin%20cita%20previa.%20%C2%BFHay%20alguien%20libre%3F'
MAPS = 'https://www.google.com/maps/search/?api=1&amp;query=Google&amp;query_place_id=ChIJibempkCIQQ0RpJymVSsPX6w'


def sub(old, new, count=1):
    """Sustituye un texto de la plantilla; los espacios pueden ser normales o de no separación."""
    global s
    if old in s:
        s = s.replace(old, new, count)
        return
    pat = re.escape(old).replace(r'\ ', r'[ \u00a0]+')
    s, n = re.subn(pat, lambda m: new, s, count=count)
    if not n:
        raise SystemExit(f'No encontrado en la plantilla: {old[:80]!r}')


def between(start_marker, end_marker):
    i = s.find(start_marker)
    j = s.find(end_marker, i)
    if i < 0 or j < 0:
        raise SystemExit(f'Bloque no encontrado: {start_marker[:60]!r}')
    return i, j


# ---------- <head> ----------
s = re.sub(r'<title>[^<]*</title>', '<title>Sin cita previa | INKLAB TATTOO</title>', s, count=1)
sub('<link rel="canonical" href="./" />',
    '<link rel="canonical" href="./" />\n<meta name="description" content="Tatuajes pequeños, piercing, gemas dentales y cambio de joyería sin cita previa en INKLAB, Centro Comercial Plaza Aluche (Madrid). Escríbenos por WhatsApp y te decimos quién está libre.">')

# ---------- Cabecera ----------
sub('<p><a href="../">INICIO</a> / TATUAJES</p>', '<p><a href="../">INICIO</a> / SIN CITA PREVIA</p>')
sub('<h1>TATUAJES PERSONALIZADOS. </h1>', '<h1>SIN CITA PREVIA.</h1>')
sub('<p>INKLAB lleva tatuando desde 2017 en el Centro Comercial Plaza de Aluche.</p>',
    '<p>¿Te apetece hoy? Ven sin cita, de lunes a sábado.</p>')
i, j = between('<p>Diferentes estilos, diferentes artistas y una misma forma de trabajar', '</p>')
s = s[:i] + f'''<p>Tatuajes pequeños, piercing, gemas dentales y cambio de joyería sin reservar. Cuéntanos qué quieres por WhatsApp, te decimos quién está libre y a qué hora pasarte, y vienes directo al estudio.</p>
<form class="iw-msg" action="{WA}" method="get" target="_blank" rel="noopener" data-prefix="Hola INKLAB, quiero venir sin cita previa: " data-default="Hola INKLAB, quiero venir sin cita previa. ¿Hay alguien libre?">
<label class="iw-sr" for="iwText">Tu mensaje para el estudio</label>
<textarea id="iwText" name="text" rows="2" placeholder="Cuéntanos qué te quieres hacer hoy…"></textarea>
<button type="submit">ENVIAR POR WHATSAPP</button>
</form>
<p class="iw-note">Se abre WhatsApp con tu mensaje y te responde el estudio.</p>
<ul class="iw-facts"><li><span>ABIERTO</span>Lunes a sábado</li><li><span>DÓNDE</span>C.C. Plaza Aluche · Av. de los Poblados, 58</li><li><a href="{MAPS}" target="_blank" rel="noopener">CÓMO LLEGAR ↗</a></li></ul>''' + s[j + 4:]

# ---------- Cómo funciona (bloque crema con 4 pasos) ----------
sub('<h2>TAT</h2>', '<h2>SIN</h2>')
sub('<h2>TOOS</h2>', '<h2>CITA</h2>')
sub('<p>INKLAB · TATUAJES</p>', '<p>INKLAB · SIN CITA PREVIA</p>')
sub('<h2>hechos para quedarse.</h2>', '<h2>entra sin cita. sal con tu pieza.</h2>')
i, j = between('<p data-start="1847"', '</div>\n')
s = s[:i] + '''<p><strong>Cuatro pasos desde tu primer mensaje hasta salir con tu tatuaje o tu piercing.</strong></p>
<p>La espera depende de qué profesional esté libre cuando llegues, por eso un WhatsApp antes de venir nos ayuda a guardarte hueco. Si prefieres, también puedes presentarte directamente en el estudio.</p>''' + s[j:]
for old, new in [
    ('<h3>IDEA</h3>', '<h3>ESCRÍBENOS</h3>'),
    ('<p>Trae una referencia o simplemente una idea. Nosotros te ayudamos a darle forma.</p>',
     '<p>Mándanos por WhatsApp la idea, el tamaño y la zona. Miramos quién está libre y te guardamos hueco.</p>'),
    ('<h3>ZONA</h3>', '<h3>VEN AL ESTUDIO</h3>'),
    ('<p>Tamaño, ubicación, composición y envejecimiento también forman parte del diseño.</p>',
     '<p>Trae tu idea o tu referencia. Piezas pequeñas, fine line, lettering, piercings y gemas encajan bien en una visita del mismo día.</p>'),
    ('<h3>PRECIO</h3>', '<h3>LO CONCRETAMOS</h3>'),
]:
    sub(old, new)
i, j = between('<p>Depende de muchos factores: el diseño, el tamaño, zona del cuerpo, dificultad y tiempo.</p>', '</div>')
s = s[:i] + '<p>Tu artista ajusta contigo tamaño, zona o joya y te confirma el precio antes de empezar.</p>' + s[j:]
sub('<h3>CUIDADOS</h3>', '<h3>TE LO HACEMOS</h3>')
i, j = between('<h3>TE LO HACEMOS</h3>', '<div class="et_pb_text_inner">')
k = s.find('<div class="et_pb_text_inner">', i) + len('<div class="et_pb_text_inner">')
m = s.find('</div>', k)
s = s[:k] + '<p>Trabajamos con la higiene de siempre y, antes de irte, te explicamos los cuidados y te dejamos una vía directa para cualquier duda.</p>' + s[m:]

# ---------- Qué puedes hacerte sin cita (rejilla de 4 tarjetas, se quita la segunda fila) ----------
sub('<p>ESTILOS INKLAB</p>', '<p>LO QUE HACEMOS SIN CITA</p>')
sub('<h2>OCHO CAMINOS.<br />UNA SOLA PIEL.</h2>', '<h2>CUATRO SERVICIOS.<br />EL MISMO DÍA.</h2>')
sub('<p>No necesitas aprenderte nombres técnicos para reservar. Mira qué lenguaje visual se parece a tu idea y nosotros te ayudamos a ajustar tamaño, zona y artista.</p>',
    '<p>Si tu idea es más grande o necesita un diseño propio, la valoramos contigo y te damos cita con el artista que mejor encaje con tu estilo.</p>')
st_i, st_j = between('<div id="tatuajes-compact-styles"', '<div id="tatuajes-compact-decision"')
styles = s[st_i:st_j]
r6 = styles.find('<div class="et_pb_row et_pb_row_6')
if r6 > 0:
    styles = styles[:r6] + '</div>\n'  # cierra la sección tras la primera fila
CARDS = [
    ('../tatuajes/', '/drive/1E9kYlzD6gT2eicluJoZgXd87xWU5Ou5o.jpg', 'SIN CITA 01', 'TATUAJES PEQUEÑOS', 'Fine line, lettering, símbolos y diseños pequeños que se hacen en una sola sesión corta.', 'VER TATUAJES'),
    ('../piercing/', '../wp-content/uploads/2026/09/piercing-madrid-inklab-titanio-5.jpg', 'SIN CITA 02', 'PIERCING', 'Oreja, nariz, labio, ombligo… con titanio ASTM F136 de rosca interna y valoración de tu anatomía.', 'VER PIERCING'),
    ('../gemas/', '../wp-content/uploads/2026/09/PHOTO-2025-11-12-19-46-19.jpg', 'SIN CITA 03', 'GEMAS DENTALES', 'Un punto de brillo en tu sonrisa: elegimos contigo la pieza y la posición.', 'VER GEMAS'),
    ('../joyeria/', '../wp-content/uploads/2026/09/img-4385-heic-scaled.jpg', 'SIN CITA 04', 'CAMBIO DE JOYERÍA', 'Cambia o estrena joya cuando tu piercing lo permita. Te asesoramos en material, medida y acabado.', 'VER JOYERÍA'),
]
cols = re.split(r'(?=<div class="et_pb_column et_pb_column_1_4 et_pb_column_\d+ style-card)', styles)
head, cards = cols[0], cols[1:5]
if len(cards) != 4:
    raise SystemExit('La rejilla de la plantilla ha cambiado')
new_cards = []
for card, (href, img, num, title, desc, btn) in zip(cards, CARDS):
    card = re.sub(r'href="[^"]*"', f'href="{href}"', card)
    card = re.sub(r'<img [^>]*>', f'<img decoding="async" loading="lazy" src="{img}" alt="{escape(title)}" title="{escape(title)}" />', card, count=1)
    card = re.sub(r'<div class="num">[^<]*</div>', f'<div class="num">{num}</div>', card)
    card = re.sub(r'<h3>[^<]*</h3>', f'<h3>{escape(title)}</h3>', card)
    card = re.sub(r'(style-card-description-native[^>]*>\s*<div class="et_pb_text_inner">)<p>.*?</p>', lambda m: m.group(1) + f'<p>{escape(desc)}</p>', card, flags=re.S)
    card = re.sub(r'(style-top-link[^>]*>)[^<]*</a>', lambda m: m.group(1) + f'{btn}</a>', card)
    new_cards.append(card)
# La última tarjeta incluye el cierre de la fila y de la sección
s = s[:st_i] + head + ''.join(new_cards) + s[st_j:]

# ---------- El precio, claro (bloque de decisión) ----------
sub('<p>PRIMER TATUAJE · PROCESO · PRESUPUESTO</p>', '<p>PRECIO · SIN SORPRESAS</p>')
sub('<h2>ANTES DE LA AGUJA<br />YA DEBERÍAS TENERLO CLARO.</h2>', '<h2>EL PRECIO,<br />CLARO ANTES DE EMPEZAR.</h2>')
sub('<p>Puedes venir con una idea, una referencia o una duda. Revisamos zona, tamaño, estilo, viabilidad, presupuesto y cuidados antes de reservar. El objetivo es que sepas qué estás decidiendo antes de marcar tu piel.</p>',
    '<p>Cada pieza es distinta, por eso no damos precios cerrados en la web: tu artista te lo confirma antes de empezar, sin sorpresas. Si quieres saberlo antes de venir, mándanos la idea, el tamaño y la zona por WhatsApp.</p>')
sub('href="https://wa.me/34622030466?text=Hola%20INKLAB%2C%20quiero%20contaros%20mi%20idea">CUÉNTANOS TU IDEA</a>', f'href="{WA_TXT}">PREGUNTAR PRECIO</a>')
for old, new in [
    ('<h3>IDEA Y REFERENCIA</h3>', '<h3>TAMAÑO</h3>'),
    ('<p>Nos cuentas qué quieres, dónde lo quieres y qué referencias tienes para entender intención, estilo y viabilidad.</p>', '<p>Un diseño más grande necesita más tiempo de trabajo.</p>'),
    ('<h3>DISEÑO Y PRESUPUESTO</h3>', '<h3>DETALLE</h3>'),
    ('<p>Influyen tamaño, zona, nivel de detalle, tiempo de trabajo, diseño previo y dificultad técnica.</p>', '<p>Sombras, puntillismo o detalles muy pequeños llevan más trabajo que una línea limpia.</p>'),
    ('<h3>TATUAJE Y CUIDADOS</h3>', '<h3>ZONA</h3>'),
    ('<p>Durante la cita trabajamos con higiene y al terminar explicamos limpieza, crema, tiempos y señales a vigilar.</p>', '<p>Costillas, manos, cuello o pies son más delicados que un antebrazo o un gemelo.</p>'),
    ('<h3>HIGIENE Y AFTERCARE</h3>', '<h3>JOYA</h3>'),
]:
    sub(old, new)
i = s.find('<h3>JOYA</h3>')
k = s.find('<div class="et_pb_text_inner">', i) + len('<div class="et_pb_text_inner">')
m = s.find('</div>', k)
s = s[:k] + '<p>En piercing y gemas dentales, la pieza que elijas también cuenta en el precio.</p>' + s[m:]

# ---------- Se quitan el bloque de artistas y la galería de tatuajes ----------
i, j = between('<div id="tatuajes-compact-artists"', '<div class="et_pb_section et_pb_section_6')
s = s[:i] + s[j:]
i, j = between('<div id="tatuajes-compact-gallery"', '<div id="tatuajes-compact-cta"')
s = s[:i] + s[j:]

# ---------- Qué mandarnos + preguntas frecuentes (estilos propios), antes de las reseñas ----------
FAQ = [
    ('¿Puedo hacerme un tatuaje o un piercing sin cita?', 'Sí. De lunes a sábado puedes venir sin reservar. Depende de qué profesionales estén libres cuando llegues, así que un WhatsApp antes de venir nos ayuda a guardarte hueco.'),
    ('¿Qué me puedo hacer sin cita?', 'Tatuajes pequeños (fine line, lettering, símbolos y diseños sencillos), piercing, gemas dentales y cambio de joyería. Las piezas grandes o muy detalladas se hacen con cita, con el artista que mejor encaje con tu estilo.'),
    ('¿Cuánto tengo que esperar?', 'Depende del trabajo y de quién esté libre en ese momento. Escribirnos antes por WhatsApp es la forma más rápida de tener hueco.'),
    ('¿Cuánto cuesta?', 'Depende del tamaño, el detalle, la zona y, en piercing o gemas, de la pieza. Tu artista te confirma el precio antes de empezar. Si quieres una orientación antes de venir, mándanos la idea por WhatsApp.'),
    ('¿Qué tengo que traer?', 'Tu documento de identidad. Si eres menor de edad, consúltanos antes por WhatsApp.'),
    ('¿Podemos venir varias personas?', 'Sí, para tatuajes o piercings a juego con tu pareja o tus amigos. Escríbenos antes para comprobar disponibilidad.'),
    ('¿Cómo cuido mi tatuaje o mi piercing?', 'Al terminar te explicamos los cuidados y te dejamos una vía directa por WhatsApp para cualquier duda durante la cicatrización.'),
]
EXTRA = f'''<div id="sin-cita-guia" class="et_pb_section iw-section">
<div class="iw-wrap iw-two">
<div>
<p class="iw-kicker">PARA GUARDARTE HUECO ANTES</p>
<h2 class="iw-h2">QUÉ MANDARNOS<br />POR WHATSAPP.</h2>
<p class="iw-p">Sin mensaje también puedes venir: si todos están ocupados, te atiende el primero que quede libre. Pero con estos datos te decimos quién y a qué hora.</p>
<a class="iw-btn" href="{WA_TXT}" target="_blank" rel="noopener">ESCRIBIR POR WHATSAPP</a>
</div>
<ol class="iw-list">
<li><b>01</b>Una foto de tu idea o referencia</li>
<li><b>02</b>Tamaño aproximado en centímetros</li>
<li><b>03</b>Zona del cuerpo</li>
<li><b>04</b>A qué hora te gustaría venir</li>
<li><b>05</b>Cuántas personas venís</li>
</ol>
</div>
</div>
<div id="sin-cita-faq" class="et_pb_section iw-section iw-faq">
<div class="iw-wrap">
<p class="iw-kicker">PREGUNTAS SOBRE VENIR SIN CITA</p>
<h2 class="iw-h2">ANTES DE<br />PASARTE POR EL ESTUDIO.</h2>
{''.join(f'<details><summary>{escape(q)}</summary><p>{escape(a)}</p></details>' for q, a in FAQ)}
</div>
</div>
'''
i = s.find('<div class="et_pb_section et_pb_section_6')
s = s[:i] + EXTRA + s[i:]

# ---------- Franja final ----------
sub('<p>CUÉNTANOS TU IDEA</p>', '<p>SIN CITA PREVIA</p>')
sub('<h2>NO HACE FALTA<br />TENERLO TODO CLARO.</h2>', '<h2>¿TE PASAS<br />HOY?</h2>')
sub('<p>A veces solo tienes una idea, una referencia o incluso una duda. Es suficiente para empezar.</p>', '<p>Escríbenos y te decimos quién está libre y a qué hora venir.</p>')
sub('<p>Envíanos una referencia, una foto del tatuaje actual o simplemente cuéntanos qué tienes en mente y te ayudamos a encontrar el camino.</p>', '<p>Estamos en el Centro Comercial Plaza Aluche, de lunes a sábado.</p>')
sub('href="https://wa.me/34622030466?text=Hola%20INKLAB%2C%20quiero%20contaros%20mi%20idea">HABLAR DE MI IDEA</a>', f'href="{WA_TXT}">ESCRIBIR POR WHATSAPP</a>')

# ---------- Estilos y script propios de la página ----------
CSS = '''<style id="sin-cita-css">
#tatuajes-01{background-image:url("/wp-content/uploads/2026/08/2BA60069-5262-409B-896E-BA755AB98D54.png")!important;background-position:center!important}
.iw-sr{position:absolute;left:-9999px}
.iw-msg{display:flex;gap:8px;max-width:620px;margin:26px 0 8px;background:rgba(255,255,255,.06);border:1px solid rgba(184,155,94,.55);padding:8px}
.iw-msg textarea{flex:1;min-height:48px;resize:vertical;background:transparent;border:0;color:#fff;font:400 16px/1.45 Arial,Helvetica,sans-serif;padding:10px 12px;outline:none}
.iw-msg textarea::placeholder{color:rgba(255,255,255,.55)}
.iw-msg button{background:#b89b5e;color:#050505;border:0;padding:0 20px;font:700 11px/1 Arial,Helvetica,sans-serif;letter-spacing:1px;cursor:pointer;white-space:nowrap}
.iw-msg button:hover{background:#d2b46e}
.iw-note{font:400 13px/1.4 Arial,Helvetica,sans-serif!important;color:rgba(255,255,255,.6)!important;margin:0 0 18px!important}
.iw-facts{list-style:none;margin:0!important;padding:0!important;display:flex;flex-wrap:wrap;gap:10px 28px;font:400 14px/1.4 Arial,Helvetica,sans-serif;color:#fff}
.iw-facts li{padding:0!important;list-style:none!important;margin:0!important}.iw-facts li::before,.iw-facts li::marker{content:none!important;display:none!important}.iw-facts span{display:block;font:700 10px/1.2 Arial,Helvetica,sans-serif;letter-spacing:1.7px;color:#b89b5e;margin-bottom:4px}
.iw-facts a{font:700 10px/1.2 Arial,Helvetica,sans-serif;letter-spacing:1.7px;color:#b89b5e!important;text-decoration:none;display:inline-block;margin-top:14px}
.iw-section{padding:90px 0;background:#050505;color:#fff}
.iw-faq{background:#f2efe8;color:#050505}
.iw-wrap{width:88%;max-width:1180px;margin:0 auto}
.iw-two{display:grid;grid-template-columns:1fr 1fr;gap:60px;align-items:start}
.iw-kicker{font:700 10px/1.2 Arial,Helvetica,sans-serif!important;letter-spacing:1.7px;color:#b89b5e!important;margin:0 0 14px!important;padding:0!important}
.iw-h2{font:600 clamp(34px,4.6vw,58px)/.92 Arial,Helvetica,sans-serif!important;letter-spacing:-.06em!important;text-transform:uppercase;color:inherit!important;margin:0 0 22px!important;padding:0!important}
.iw-p{font:400 16px/1.55 Arial,Helvetica,sans-serif!important;color:rgba(255,255,255,.78)!important;max-width:520px}
.iw-btn{display:inline-block;margin-top:14px;background:#b89b5e;color:#050505!important;font:700 11px/1 Arial,Helvetica,sans-serif;letter-spacing:1px;padding:16px 22px;text-decoration:none}
.iw-btn:hover{background:#d2b46e}
.iw-list{list-style:none;margin:0!important;padding:0!important;border-top:1px solid rgba(255,255,255,.15)}
.iw-list li{display:flex;gap:18px;align-items:baseline;padding:18px 0!important;border-bottom:1px solid rgba(255,255,255,.15);font:600 20px/1.3 Arial,Helvetica,sans-serif;letter-spacing:-.02em;color:#fff}
.iw-list b{font:700 12px/1 Arial,Helvetica,sans-serif;color:#b89b5e;letter-spacing:1px;min-width:22px}
.iw-faq details{border-bottom:1px solid #d9d2c6}
.iw-faq details:first-of-type{border-top:1px solid #d9d2c6;margin-top:10px}
.iw-faq summary{list-style:none;cursor:pointer;position:relative;padding:22px 48px 22px 0;font:700 18px/1.3 Arial,Helvetica,sans-serif;letter-spacing:-.02em;color:#050505}
.iw-faq summary::-webkit-details-marker{display:none}
.iw-faq summary::after{content:"+";position:absolute;right:6px;top:16px;font:400 28px/1 Arial,sans-serif;color:#b89b5e;transition:transform .2s}
.iw-faq details[open] summary::after{transform:rotate(45deg)}
.iw-faq details p{font:400 16px/1.6 Arial,Helvetica,sans-serif!important;color:#333!important;margin:0 0 22px!important;max-width:820px;padding:0!important}
@media (max-width:980px){.iw-two{grid-template-columns:1fr;gap:36px}.iw-section{padding:64px 0}}
@media (max-width:600px){.iw-msg{flex-direction:column}.iw-msg button{padding:16px}.iw-list li{font-size:17px}.iw-faq summary{font-size:16px}}
</style>
'''
JS = '''<script>
document.addEventListener('submit',function(e){var f=e.target;if(!f.classList||!f.classList.contains('iw-msg'))return;e.preventDefault();
var t=f.querySelector('textarea').value.trim();var msg=t?f.dataset.prefix+t:f.dataset.default;
window.open(f.action+'?text='+encodeURIComponent(msg),'_blank','noopener');});
document.addEventListener('keydown',function(e){if(e.key==='Enter'&&!e.shiftKey&&e.target.id==='iwText'){e.preventDefault();e.target.form.requestSubmit();}});
</script>
'''
sub('</head>', CSS + '</head>')
sub('</body>', JS + '</body>')

out = os.path.join(site, 'sin-cita', 'index.html')
os.makedirs(os.path.dirname(out), exist_ok=True)
open(out, 'w', encoding='utf-8').write(s)
print('Página generada:', out, len(s), 'bytes')
