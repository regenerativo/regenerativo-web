// Lectura del RUT (formulario 001 de la DIAN) en el navegador, con pdf.js.
// El PDF no se sube ni se guarda: solo se leen sus textos para prellenar la ficha, que la persona revisa antes de guardar.
const LIB = './lib/pdfjs/pdf-4.10.38.min.js', WORKER = './lib/pdfjs/pdf.worker-4.10.38.min.js';
let pdfjs = null;
async function cargar() {
  if (!pdfjs) {
    pdfjs = await import(new URL(LIB, import.meta.url).href);
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(WORKER, import.meta.url).href;
  }
  return pdfjs;
}

const norm = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
// Casillas del formulario que se leen: número de la casilla y palabras de su título
const CASILLAS = {
  nit: [5, /identificaci/], dv: [6, /^dv\b|digito/], tipo: [24, /tipo de contribuyente/],
  ape1: [31, /primer apellido/], ape2: [32, /segundo apellido/], nom1: [33, /primer nombre/], nom2: [34, /otros nombres/],
  razon: [35, /razon social/], ciudad: [40, /ciudad|municipio/], direccion: [41, /direccion/],
  correo: [42, /correo/], telefono: [44, /telefono/], actividad: [46, /codigo/],
};
const esTitulo = t => /^\d{1,3}\s*\.\s*\S/.test(t.trim());

// items: [{ str, x, y, w, h }] de una página, con y medida de arriba hacia abajo
export function extraerRut(items) {
  const its = items.filter(i => i.str && i.str.trim()).map(i => ({ ...i, n: norm(i.str) }));
  const titulos = its.filter(i => esTitulo(i.str));
  const tituloDe = ([num, rx]) => titulos.find(i => new RegExp(`^${num}\\s*\\.`).test(i.n) && rx.test(i.n.replace(/^\d+\s*\.\s*/, '')))
    || titulos.find(i => new RegExp(`^${num}\\s*\\.`).test(i.n));
  const valorBajo = t => {
    if (!t) return '';
    // la casilla va desde su título hasta el siguiente título de la misma fila
    const fila = titulos.filter(o => o !== t && Math.abs(o.y - t.y) < 3 && o.x > t.x + 1).sort((a, b) => a.x - b.x);
    const fin = fila.length ? fila[0].x - 1 : Infinity;
    const debajo = its.filter(i => !esTitulo(i.str) && i.y > t.y + 1 && i.y <= t.y + Math.max(16, t.h * 3) && i.x >= t.x - 2 && i.x < fin);
    if (!debajo.length) return '';
    const y0 = Math.min(...debajo.map(i => i.y));
    return debajo.filter(i => i.y - y0 < 4).sort((a, b) => a.x - b.x).map(i => i.str.trim()).join(' ').replace(/\s+/g, ' ').trim();
  };
  const v = {}; for (const [k, c] of Object.entries(CASILLAS)) v[k] = valorBajo(tituloDe(c));
  const todo = its.map(i => i.str).join(' ');
  const digitos = s => (s || '').replace(/\D/g, '');
  const r = {};
  r.nit = digitos(v.nit) || '';
  r.dv = digitos(v.dv).slice(0, 1) || '';
  const tp = norm(v.tipo);
  r.tipo_persona = /juridica/.test(tp) ? 'juridica' : /natural/.test(tp) ? 'natural' : '';
  const natural = [v.nom1, v.nom2, v.ape1, v.ape2].filter(Boolean).join(' ').trim();
  if (!r.tipo_persona) r.tipo_persona = v.razon && !natural ? 'juridica' : natural ? 'natural' : '';
  r.nombre = r.tipo_persona === 'juridica' ? (v.razon || '') : (natural ? titulo(natural) : (v.razon || ''));
  r.actividad = digitos(v.actividad).slice(0, 4);
  const correos = (v.correo + ' ' + todo).match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) || [];
  r.correo = (correos.find(c => !/dian\.gov\.co$/i.test(c)) || '').toLowerCase();
  r.telefono = digitos(v.telefono).slice(0, 15);
  r.direccion = v.direccion || '';
  r.ciudad = titulo(v.ciudad.replace(/\b\d+\b/g, '').replace(/\s+/g, ' ').trim());
  Object.keys(r).forEach(k => { if (!r[k]) delete r[k]; });
  return r;
}
const MENORES = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e']);
function titulo(s) {
  return String(s || '').toLowerCase().split(/\s+/).filter(Boolean)
    .map((w, i) => w.includes('.') ? w.toUpperCase() : i && MENORES.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

// Devuelve los datos leídos (puede faltar cualquiera). Si el PDF no tiene texto (escaneado) devuelve {}.
export async function leerRut(archivo) {
  const lib = await cargar();
  const doc = await lib.getDocument({ data: new Uint8Array(await archivo.arrayBuffer()), isEvalSupported: false }).promise;
  try {
    const pag = await doc.getPage(1);
    const vp = pag.getViewport({ scale: 1 });
    const { items } = await pag.getTextContent();
    const its = items.map(i => ({ str: i.str, x: i.transform[4], y: vp.height - i.transform[5], w: i.width, h: Math.abs(i.transform[3]) || i.height || 6 }));
    return extraerRut(its);
  } finally { doc.destroy(); }
}
