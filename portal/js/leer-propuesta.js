// Lee los datos de una propuesta económica de regenerativo desde el XML del Word (word/document.xml y encabezados).
// Sirve igual en el navegador (portal) y en Deno (función documentos-word): solo usa texto, sin DOM.
// Formato nuevo (REGPE_2XXXX_PLANTILLA PROPUESTA): en cada celda, un renglón con la etiqueta («Ubicación del encargo»)
// y debajo el valor. Formato anterior: «Etiqueta: valor» en el mismo renglón o filas de tabla [etiqueta | valor].
// Lo que siga entre corchetes ([CIUDAD DEL ENCARGO]) o en XXX se toma como vacío.

const desXml = t => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').replace(/[:.]+$/, '').trim();
const vacio = v => !v || !String(v).trim() || /\[[^\]]*[A-ZÁÉÍÓÚÑ]{2}[^\]]*\]/.test(v) || /^x+$/i.test(String(v).trim());

// Etiqueta (normalizada) → campo del portal
export const ETIQUETAS_PROPUESTA = [
  [/^nombre del propietario$/, 'propietario'], [/^ubicacion del propietario$/, 'ubicacion_propietario'],
  [/^nombre del cliente$/, 'cliente'], [/^documento del cliente$/, 'documento_cliente'], [/^contacto del encargo$/, 'contacto'],
  [/^ubicacion del encargo$/, 'ubicacion'], [/^direccion del encargo$/, 'direccion'],
  [/^area( del)? predio$/, 'area_predio'], [/^area (const\.?|construida) (en )?licencia$/, 'area_licencia'],
  [/^area (const\.?|construida) existente$/, 'area_existente'], [/^area intervenida$/, 'area_intervenida'],
  [/^categoria de trabajo$/, 'categoria_trabajo'], [/^categoria de servicios( regenerativo)?$|^servicios regenerativo$/, 'servicios'],
  [/^costo total del encargo$/, 'honorarios_txt'], [/^tiempos$/, 'duracion'], [/^encargo$/, 'encargo'],
];
const campoDe = etiqueta => { const e = norm(etiqueta); if (!e || e.length > 60) return null; return (ETIQUETAS_PROPUESTA.find(([re]) => re.test(e)) || [])[1] || null; };

// Renglones del documento con su celda: [{ celda, fila, texto }] (celda 0 = fuera de tabla)
export function renglones(xml) {
  const out = []; let celda = 0, fila = 0, enCelda = 0;
  const re = /<w:tr[ >]|<w:tc[ >]|<\/w:tc>|<w:p[ >][\s\S]*?<\/w:p>/g; let m;
  while ((m = re.exec(xml))) {
    const s = m[0];
    if (s.startsWith('<w:tr')) { fila++; continue; }
    if (s.startsWith('<w:tc')) { celda++; enCelda++; continue; }
    if (s === '</w:tc>') { enCelda = Math.max(0, enCelda - 1); continue; }
    const texto = desXml((s.match(/<w:t(?:\s[^>]*)?>[^<]*<\/w:t>|<w:br\/>|<w:tab\/>/g) || []).map(t => /^<w:(br|tab)\/>$/.test(t) ? ' ' : t.replace(/<[^>]+>/g, '')).join('')).replace(/\s+/g, ' ').trim();
    if (texto) out.push({ celda: enCelda ? celda : 0, fila, texto });
  }
  return out;
}

export function leerPropuestaXml(xml, encabezados = '') {
  const rs = renglones(xml);
  const r = {};
  const poner = (k, v) => { v = String(v || '').replace(/\s+/g, ' ').trim(); if (!vacio(v) && !r[k]) r[k] = v; };
  // 1) Formato nuevo: etiqueta en un renglón y el valor en los siguientes de la misma celda
  for (let i = 0; i < rs.length; i++) {
    const k = campoDe(rs[i].texto); if (!k || !rs[i].celda) continue;
    const vals = [];
    for (let j = i + 1; j < rs.length && rs[j].celda === rs[i].celda; j++) { if (campoDe(rs[j].texto)) break; vals.push(rs[j].texto); }
    if (!vals.length) continue;
    if (k === 'contacto' || k === 'duracion') poner(k, vals.join(' · '));
    else poner(k, vals[0]);
  }
  // 2) Formato anterior: «Etiqueta: valor» en el mismo renglón
  for (const x of rs) { const i = x.texto.indexOf(':'); if (i > 2 && i < 60) { const k = campoDe(x.texto.slice(0, i)); if (k) poner(k, x.texto.slice(i + 1)); } }
  // 3) Formato anterior: filas de tabla [etiqueta | valor] (una celda con la etiqueta y la siguiente con el valor)
  for (let i = 0; i + 1 < rs.length; i++) if (rs[i].celda && rs[i + 1].celda === rs[i].celda + 1 && rs[i + 1].fila === rs[i].fila) { const k = campoDe(rs[i].texto); if (k) poner(k, rs[i + 1].texto); }

  // Nombre del encargo: «…para el proyecto denominado X.»
  const intro = rs.find(x => /proyecto denominado/i.test(x.texto));
  if (intro) poner('encargo', (intro.texto.match(/proyecto denominado\s+(.+?)\.?\s*$/i) || [])[1]);
  // Honorarios: «Costo total del encargo» (formato nuevo) o el total de la tabla de valores (formato anterior)
  const num = s => { const n = String(s || '').replace(/[^\d]/g, ''); return n ? Number(n) : null; };
  if (r.honorarios_txt) r.honorarios = num(r.honorarios_txt);
  if (!r.honorarios) {
    const filas = {}; for (const x of rs) if (x.celda) (filas[x.fila] = filas[x.fila] || []).push(x.texto);
    const fs = Object.keys(filas).map(Number).sort((a, b) => a - b).map(f => filas[f]);
    const fin = fs.find(c => /^total del encargo$/i.test(c[1] || c[0] || '')) || fs.find(c => /costos? regenerativo/i.test(c[0] || '')) || fs.find(c => /^total$/i.test((c[0] || '').trim()));
    if (fin) r.honorarios = num(fin.filter(Boolean).at(-1));
    if (!r.honorarios) { const h = fs.findIndex(c => c.some(x => /valor total/i.test(x))); if (h >= 0 && fs[h + 1]) r.honorarios = num(fs[h + 1].filter(Boolean).at(-1)); }
  }
  delete r.honorarios_txt;
  // Plan de pagos: % y momento de cada pago
  const plan = [];
  const filas2 = {}; for (const x of rs) if (x.celda) (filas2[x.fila] = filas2[x.fila] || []).push(x.texto);
  for (const c of Object.values(filas2)) { const m = /^(\d{1,3})\s*%$/.exec(c[0] || ''); if (m && Number(m[1]) < 100 && c[1]) plan.push({ pct: Number(m[1]), momento: c[1], valor: num(c[2]) }); }
  if (plan.length) r.plan = plan;
  // Contacto: correo y teléfono
  if (r.contacto) {
    const correo = (r.contacto.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/) || [])[0];
    const tel = (r.contacto.replace(correo || '', ' ').match(/\+?\d[\d\s()-]{6,}\d/) || [])[0];
    if (correo) r.correo = correo; if (tel) r.telefono = tel.replace(/\s+/g, ' ').trim();
  }
  // Fecha del encabezado: «PROPUESTA | REGPE_26019 | 2026 12 17» (o el formato anterior SCREG_)
  const enc = desXml((encabezados.match(/<w:t(?:\s[^>]*)?>[^<]*<\/w:t>/g) || []).map(t => t.replace(/<[^>]+>/g, '')).join(''));
  const f = enc.match(/(20\d{2})\s(\d{2})\s(\d{2})/); if (f) r.fecha = `${f[1]}-${f[2]}-${f[3]}`;
  const cod = enc.match(/(?:REGPE|SCREG)_\d{5}/); if (cod) r.codigo = cod[0].replace(/^SCREG_/i, "REGPE_");
  return r;
}

