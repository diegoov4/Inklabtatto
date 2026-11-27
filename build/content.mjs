// Contenido de la web de INKLAB. Los textos proceden de la web original (inklabmadrid.com).
import { readFileSync } from 'node:fs';

const here = new URL('.', import.meta.url);
export const PAGES = JSON.parse(readFileSync(new URL('pages.json', here), 'utf8'));
export const PORTFOLIOS = JSON.parse(readFileSync(new URL('portfolios.json', here), 'utf8'));

// Las fotos que la web original enlazaba desde Google Drive ahora están copiadas en public/img como drive-<id>.webp.
// Se pasan a la lista de imágenes locales; las que no se pudieron copiar (no públicas) se descartan.
import { existsSync } from 'node:fs';
const IMG_DIR = new URL('../public/img/thumb/', import.meta.url);
for (const pg of Object.values(PAGES)) {
  const local = (pg.drive || []).map((id) => 'drive-' + id).filter((k) => existsSync(new URL(k + '.webp', IMG_DIR)));
  pg.imgs = [...new Set([...pg.imgs, ...local])];
  pg.drive = [];
}

export const SITE = {
  name: 'INKLAB Tattoo & Piercing',
  short: 'INKLAB',
  // Dirección pública actual. Al pasar al dominio definitivo: cambia url y pon demo en false.
  url: 'https://inklabtatoo.diemo.dev',
  // demo: true oculta la web a Google (noindex) mientras es una versión para enseñar.
  demo: true,
  phone: '+34622030466',
  phoneText: '622 03 04 66',
  whatsapp: 'https://wa.me/34622030466?text=Hola%20INKLAB,%20quiero%20pedir%20cita',
  email: 'inklabmadrid@gmail.com',
  instagram: 'https://www.instagram.com/inklabmadrid/',
  address: 'Centro Comercial Plaza Aluche · Av. de los Poblados, 58 · 28044 Madrid',
  street: 'Av. de los Poblados, 58',
  postal: '28044',
  city: 'Madrid',
  hours: 'Lunes a sábado',
  maps: 'https://www.google.com/maps/search/?api=1&query=INKLAB+Tattoo+%26+Piercing+Centro+Comercial+Plaza+Aluche+Madrid',
  mapEmbed: 'https://maps.google.com/maps?q=INKLAB%20Tattoo%20Piercing%20Centro%20Comercial%20Plaza%20Aluche%20Madrid&z=16&output=embed',
  reviewsCount: 525,
};

export const TATTOO_STYLES = [
  { slug: 'fine-line', name: 'Fine Line', desc: 'Tatuajes de línea fina para diseños pequeños, elegantes, simbólicos o minimalistas.', img: '2026-08-portada-fine-line-tattoo-loto-tetas-unalome-tatuaje-1' },
  { slug: 'geometria-blackwork', name: 'Geometría & Blackwork', desc: 'Piezas de alto contraste, líneas limpias, estructuras geométricas y masas negras bien trabajadas.', img: '2026-10-portada-geometria' },
  { slug: 'dotwork', name: 'Dotwork', desc: 'Técnica de puntos para sombras, ornamentos, mandalas y piezas con textura.', img: '2026-08-espalda-geometrica-tattoo' },
  { slug: 'cover-up', name: 'Cover Up', desc: 'Valoramos tatuajes antiguos para estudiar opciones reales: cubrir, rediseñar, ampliar o mejorar.', img: '2026-10-tatuaje-blackwoirk-aluche-madrid-16' },
  { slug: 'old-school', name: 'Tradicional / Old School', desc: 'Diseños con línea fuerte, color o negro potente y composición clara.', img: '2026-10-b11-globo-old-school-tattoo' },
  { slug: 'comic', name: 'Anime & Cómic', desc: 'Tatuajes inspirados en personajes, escenas, viñetas o referencias gráficas.', img: '2026-11-1745167605143' },
  { slug: 'lettering', name: 'Lettering', desc: 'Frases, nombres, fechas y palabras con tipografía y grosor pensados para la piel.', img: '2026-08-7bd9a0b6-09c4-4c88-825e-65c9d6fa3653-scaled' },
  { slug: 'realismo-bn', name: 'Realismo B/N', desc: 'Retratos, figuras, animales o composiciones en blanco y negro.', img: '2026-08-2c1e4d7a-0954-4338-bf13-e83c11dcc0cb' },
];

export const PIERCING_ZONES = [
  { slug: 'oreja', name: 'Oreja', desc: 'Lóbulo: 2–3 meses aprox. Cartílago como helix, tragus, conch, rook o daith: 8–12 meses; industrial: 10–12 meses.', img: '2026-07-portada-piercing-madrid-oreja-3-1' },
  { slug: 'nariz-septum', name: 'Nariz & Septum', desc: 'Nostril y doble nostril: 8–12 meses aprox. Septum: 3–4 meses. Siempre con valoración de anatomía y joya inicial.', img: '2026-07-piercing-madrid-inklab-titanio-82-1' },
  { slug: 'labio-lengua', name: 'Labio & Lengua', desc: 'Labio: 3–4 meses aprox. Lengua: 2–3 meses. En estas zonas el seguimiento y el downsize tienen especial importancia.', img: '2026-09-4-piercing-lengua-madrid-ink-lab' },
  { slug: 'ceja-bridge', name: 'Ceja & Bridge', desc: 'Cicatrización aproximada de 4–6 meses. Ángulo, longitud inicial y downsize condicionan el resultado.', img: '2026-10-97add26b-a07f-4120-8014-0f7178551971' },
  { slug: 'ombligo', name: 'Ombligo', desc: 'Cicatrización aproximada de 6–12 meses. Anatomía, ropa y roce condicionan joya, colocación y evolución.', img: '2026-08-piercing-madrid-titanio-aluche-carbanchel-body-4' },
  { slug: 'pezon', name: 'Pezón', desc: 'Cicatrización aproximada de 4–6 meses. Requiere colocación precisa y especial atención al roce y los cuidados.', img: '2026-09-piercing-madrid-titanio-aluche-carbanchel-body-1' },
  { slug: 'microdermal', name: 'Microdermal', desc: 'Cicatrización aproximada de 4–6 meses. Son anclajes dérmicos que necesitan ubicación, seguimiento y cuidados adaptados.', img: '2026-07-piercing-madrid-inklab-titanio-85-1' },
  { slug: 'joyeria', name: 'Joyería', desc: 'Titanio ASTM F136 de grado implante y rosca interna para la primera puesta y los cambios cuando la perforación lo permite.', img: '2026-10-img-4385-heic-scaled' },
];

export const SERVICES = [
  { slug: 'tatuajes', name: 'Tatuajes', desc: 'Diseños personalizados y ejecución precisa para proyectos pequeños o de gran formato.', img: '2026-10-20-koi-tatuaje' },
  { slug: 'piercing', name: 'Piercing', desc: 'Perforación segura con joyería de titanio ASTM F-136 y seguimiento durante la cicatrización.', img: '2026-09-piercing-madrid-inklab-titanio-5' },
  { slug: 'gemas', name: 'Gemas dentales', desc: 'Un punto de brillo con intención: pieza, posición y composición pensadas para tu sonrisa.', img: '2026-09-photo-2025-11-12-19-46-19' },
  { slug: 'joyeria', name: 'Joyería', desc: 'Venta de joyería seleccionada con asesoramiento para elegir materiales, medidas y acabado.', img: '2026-09-img-4385-heic-scaled' },
  { slug: 'laser', name: 'Láser', desc: 'Eliminación o aclarado progresivo de tatuajes con valoración previa y sesiones adaptadas.', img: '2026-09-angel-piercer-y-laser' },
  { slug: 'micropigmentacion', name: 'Micropigmentación', desc: 'Resultados naturales y equilibrados con una técnica adaptada a cada rasgo.', img: 'drive-1wv7A1EP_SFTeBaT_mIjcPUL5kHVGu296' },
];

export const ARTISTS = [
  {
    id: 'patri', name: 'Patri', full: 'Patri', role: 'Fundadora · tatuadora residente · anilladora',
    ig: ['patri_inklab'], img: '2026-08-chatgpt-image-5-ago-2026-17-31-50-3', tags: ['Old School', 'Blackwork', 'Ornamental'],
    bio: [
      'Especializada en Traditional y Blackwork, disfruta creando piezas con identidad propia, donde el trazo, el mensaje y el contraste tienen todo el protagonismo.',
      'Le gustan los tatuajes con carácter, personalidad y presencia, esos que cuentan algo y que encajan con quien los lleva.',
    ],
  },
  {
    id: 'angel', name: 'Ángel', full: 'Ángel', role: 'Manager · piercing y láser',
    ig: ['donangelillo', 'don_angelillo_laser'], img: '2026-08-chatgpt-image-5-ago-2026-17-31-50-2', tags: ['Piercing', 'Láser', 'Eliminación', 'Titanio'],
    bio: [
      'Más de 20 años de experiencia y una trayectoria respaldada por formación continua y numerosas especializaciones.',
      'Destaca por su precisión, conocimiento anatómico y minuciosidad, cuidando cada detalle del procedimiento y la elección de la joyería.',
    ],
  },
  {
    id: 'miguel', name: 'Miguel', full: 'Miguel Sierra', role: 'Tatuador residente',
    ig: ['miguelsierratatuajes'], img: '2026-08-f29224a3-178b-4e74-a232-824d1837abdf', tags: ['Neotradicional', 'Anime', 'Realismo'],
    bio: [
      'Especialista en Old School y Anime, destaca por su dominio del color, consiguiendo tonos intensos, saturaciones impecables y acabados llenos de fuerza.',
      'También desarrolla trabajos de realismo de gran formato con un nivel de detalle espectacular.',
    ],
  },
  {
    id: 'victor', name: 'Víctor', full: 'Víctor Herrero', role: 'Tatuador residente',
    ig: ['herrerotattoo'], img: '2026-08-chatgpt-image-5-ago-2026-17-31-50-1', tags: ['Tradicional', 'Oriental', 'Maorí'],
    bio: [
      'Licenciado en Bellas Artes, combina su formación artística con su especialización en Oriental, Old School y Maorí.',
      'Desarrolla y personaliza diseños desde cero, especialmente proyectos de gran formato, cuidando la composición y su adaptación a la anatomía.',
    ],
  },
];

export const REVIEWS = [
  { name: 'Araceli Mejías', text: 'Encantada con el servicio. Hace unos meses me hice un piercing y el trato fue muy bueno. Esta vez me hice un par de tatuajes con Miguel y superó las expectativas. Mejoró el diseño que le propuse y el trato ha sido espectacular. 100% recomendable.' },
  { name: 'Alberto Casero Rodríguez', text: 'No se puede ser más profesional que ellos. Fui con mi niña para hacernos un par de piercing y la verdad es que son muy buenos profesionales. Ángel un gran profesional que nos ha aconsejado en todo momento.' },
  { name: 'Cecilia Ateca', text: 'Contacté con ellos buscando un nuevo tatuador, les informé de mi idea y Miguel la mejoró. Buenísimo trato y trabajo. Lo recomiendo 100%.' },
  { name: 'Paloma Martín de las Mulas', text: 'Este es mi tercer tatuaje con ellos y cada vez se superan más. Muy contenta con el servicio y el trato excelente.' },
  { name: 'Andrei', text: 'Muy profesionales, muy buena atención y sobre todo muy higiénicos. Un 10.' },
  { name: 'Al Varo', text: 'Una vez más, de lujo. Miguel, además de gran tatuador, pone buena música. Calidad, buen trato y el sitio está muy bien. Lo dicho, genial 🤘' },
  { name: 'Javier Sánchez', text: 'Perfecto, llevo 4 tatus suyos. De 10.' },
  { name: 'david guerra', text: 'Por cuarta vez, todo genial, y encima descubriendo a Christian, un artista con todas las letras.' },
];

export const HOME_FAQ = [
  { q: '¿Cómo sé qué profesional encaja con mi idea?', a: 'Envíanos tu idea, zona y referencias. Revisaremos el caso y te orientaremos hacia la persona adecuada.' },
  { q: '¿Puedo pedir valoración antes de reservar?', a: 'Sí. El objetivo es que conozcas el planteamiento, las condiciones y el siguiente paso antes de reservar.' },
  { q: '¿Hacéis seguimiento después de la sesión?', a: 'Sí. Recibes indicaciones de cuidados y una vía para consultar dudas sobre la evolución.' },
  { q: '¿Puedo consultar tatuaje, piercing, micropigmentación, gemas o láser desde el mismo contacto?', a: 'Sí. Explícanos qué necesitas y te dirigimos al servicio o especialista correspondiente.' },
  { q: '¿Para qué sirve crear una cuenta?', a: 'Con tu cuenta puedes enviar tu idea con fotos de referencia, ver en qué punto está tu solicitud (valoración, presupuesto, cita confirmada), recibir la respuesta del estudio y guardar los diseños de la galería que más te gustan.' },
];

export const PROCESS = [
  { t: 'Nos cuentas qué quieres hacer', p: 'Puedes enviarnos una foto de referencia, una historia, una zona del cuerpo o un trabajo que quieras transformar. Cuanta más info, mejor.' },
  { t: 'Elegimos al especialista adecuado', p: 'Revisamos estilo, tamaño, zona, complejidad y objetivo para asignarte al profesional que mejor encaje.' },
  { t: 'Te decimos la verdad', p: 'Si creemos que funciona, adelante. Si creemos que puede quedar mejor de otra manera, también te lo diremos.' },
  { t: 'Confirmamos sesión y presupuesto', p: 'Conoces precio, duración estimada, preparación previa si fuera necesaria y condiciones antes de reservar.' },
  { t: 'Te acompañamos después', p: 'Recibes cuidados, tiempos orientativos y una vía directa para consultar cualquier duda sobre la evolución.' },
];

// Imágenes del estudio
export const STUDIO = {
  interior: '2026-08-2ba60069-5262-409b-896e-ba755ab98d54',
  storefront: '2026-07-kak01896-scaled-1',
  consult: '2026-08-asesoria-clientes-vertical-03',
  work: '2026-08-captura-2026-03-04-a-las-18-09-14',
  piercer: '2026-08-foto-angel-ink-lab-marca-de-agua-1',
  jewelry: ['2026-10-img-4382-heic-scaled', '2026-10-img-4383-heic-scaled', '2026-10-img-4384-heic-scaled', '2026-10-img-4385-heic-scaled', '2026-10-img-4387-heic-scaled', '2026-10-img-4388-heic-scaled', '2026-09-cartel-rosca-interna'],
};

// Galería destacada de la portada (mezcla de estilos y artistas)
export const HOME_GALLERY = [
  '2026-10-20-koi-tatuaje', '2026-11-1745165151358-scaled', '2026-08-captura-2026-03-04-a-las-18-04-37', '2026-10-b8-ojo-tradi-color-tatuaje',
  '2026-10-img-3360', '2026-09-piercing-madrid-inklab-titanio-16', '2026-11-1745168123416-scaled', '2026-10-tatuaje-blackwoirk-aluche-madrid-15',
  '2026-08-india-tradicional-tauaje', '2026-09-piercing-madrid-inklab-titanio-7', '2026-11-foto-3-2-scaled', '2026-10-14-corazon-daga-rosas-tradi',
];

export const SERVICE_OPTIONS = ['Tatuaje', 'Cover up', 'Piercing', 'Joyería', 'Gemas dentales', 'Láser', 'Micropigmentación', 'Otro'];
