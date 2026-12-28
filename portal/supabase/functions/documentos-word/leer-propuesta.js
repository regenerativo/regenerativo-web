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
    if (!vals.length) { (r.vacios = r.vacios || []).push(k); continue; }   // etiqueta sin valor: el dato se borró en el Word
    if (k === 'contacto' || k === 'duracion') poner(k, vals.join(' · '));
    else poner(k, vals[0]);
  }
  // 2) Formato anterior: «Etiqueta: valor» en el mismo renglón
  for (const x of rs) { const i = x.texto.indexOf(':'); if (i > 2 && i < 60) { const k = campoDe(x.texto.slice(0, i)); if (k) poner(k, x.texto.slice(i + 1)); } }
  // 3) Formato anterior: filas de tabla [etiqueta | valor] (una celda con la etiqueta y la siguiente con el valor)
  for (let i = 0; i + 1 < rs.length; i++) if (rs[i].celda && rs[i + 1].celda === rs[i].celda + 1 && rs[i + 1].fila === rs[i].fila) { const k = campoDe(rs[i].texto); if (k && !campoDe(rs[i + 1].texto)) poner(k, rs[i + 1].texto); }

  // Nombre del encargo: «…para el proyecto denominado X.»
  const intro = rs.find(x => /proyecto denominado/i.test(x.texto));
  if (intro) poner('encargo', (intro.texto.match(/proyecto denominado\s+(.+?)\.?\s*$/i) || [])[1]);
  if (intro && intro.celda) {
    const cli = (intro.texto.match(/servicios (?:de .+? de|solicitados por)\s+(.+?),\s+para el proyecto denominado/i) || [])[1];
    if (cli) poner('cliente', cli);
    // Portada: [propietario] y [cliente] en los renglones de la misma celda, encima de la introducción
    const arriba = rs.filter(x => x.celda === intro.celda && rs.indexOf(x) < rs.indexOf(intro));
    if (cli && arriba.length && arriba[arriba.length - 1].texto === cli.trim()) {
      if (arriba.length >= 2) poner('propietario', arriba[arriba.length - 2].texto);
      else (r.vacios = r.vacios || []).push('propietario');
    }
  }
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
  const fechas = [...new Set([...enc.matchAll(/(20\d{2})\s(\d{2})\s(\d{2})/g)].map(f => `${f[1]}-${f[2]}-${f[3]}`))];
  if (fechas.length) { r.fecha = fechas[0]; r.fechas = fechas; }
  const cod = enc.match(/(?:REGPE|SCREG)_\d{5}/); if (cod) r.codigo = cod[0].replace(/^SCREG_/i, "REGPE_");
  return r;
}

// ---------------- Escribir en el Word lo que cambió en el portal ----------------
// valores: { encargo, propietario, cliente, documento_cliente, ubicacion, direccion, area_*, categoria_trabajo, servicios_txt, honorarios }
// antes: los mismos datos como estaban (para cambiarlos también donde el Word los repite sin etiqueta: portada, introducción, encabezado)
const escXml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const copTxt = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

// Recorre los párrafos (con su celda y fila) y aplica fn: null = igual · string = texto nuevo de todo el párrafo · [[viejo, nuevo], …] = reemplazos dentro del párrafo
export function editarParrafos(xml, fn) {
  const re = /<w:tr[ >]|<w:tc[ >]|<\/w:tc>|<w:p[ >][\s\S]*?<\/w:p>/g; let m, celda = 0, fila = 0, enCelda = 0, out = '', ult = 0, cambios = 0;
  const lista = [];
  while ((m = re.exec(xml))) {
    const s = m[0];
    if (s.startsWith('<w:tr')) { fila++; continue; }
    if (s.startsWith('<w:tc')) { celda++; enCelda++; continue; }
    if (s === '</w:tc>') { enCelda = Math.max(0, enCelda - 1); continue; }
    const ts = [...s.matchAll(/<w:t(\s[^>]*)?>([^<]*)<\/w:t>/g)].map(t => ({ i: t.index, len: t[0].length, attr: t[1] || '', txt: t[2] }));
    const texto = desXml(ts.map(t => t.txt).join('')).replace(/\s+/g, ' ').trim();
    lista.push({ ini: m.index, s, ts, texto, celda: enCelda ? celda : 0, fila });
  }
  for (let k = 0; k < lista.length; k++) {
    const p = lista[k]; if (!p.texto && !p.ts.length) continue;
    const r = fn(p, k, lista); if (r == null) continue;
    const nuevos = p.ts.map(t => t.txt);
    if (typeof r === 'string') { if (r === p.texto) continue; nuevos.forEach((_, j) => nuevos[j] = j === 0 ? escXml(r) : ''); }
    else {
      // Reemplazos que pueden cruzar varios pedazos de texto
      const raw = p.ts.map(t => desXml(t.txt)).join(''); const reps = [];
      for (const [viejo, nuevo] of r) { if (!viejo || viejo === nuevo) continue; let i = raw.indexOf(viejo); while (i >= 0) { reps.push({ s: i, e: i + viejo.length, v: nuevo }); i = raw.indexOf(viejo, i + viejo.length); } }
      if (!reps.length) continue; reps.sort((a, b) => a.s - b.s);
      let pos = 0, ri = 0;
      p.ts.forEach((t, j) => { const tx = desXml(t.txt); let s = ''; for (let c = 0; c < tx.length; c++) { const q = pos + c; while (ri < reps.length && reps[ri].e <= q) ri++; const rp = reps[ri]; if (rp && q >= rp.s && q < rp.e) { if (q === rp.s) s += rp.v; } else s += tx[c]; } nuevos[j] = escXml(s); pos += tx.length; });
    }
    let ns = '', u = 0;
    p.ts.forEach((t, j) => { ns += p.s.slice(u, t.i); ns += nuevos[j] === t.txt ? p.s.slice(t.i, t.i + t.len) : `<w:t${/xml:space=/.test(t.attr) ? t.attr : t.attr + ' xml:space="preserve"'}>${nuevos[j]}</w:t>`; u = t.i + t.len; });
    ns += p.s.slice(u);
    if (ns !== p.s) { out += xml.slice(ult, p.ini) + ns; ult = p.ini + p.s.length; cambios++; }
  }
  return { xml: out + xml.slice(ult), cambios };
}

// valores.<campo> = '' borra ese dato en el Word (si se borró en el portal)
// valores.fecha = 'AAAA MM DD' (fecha de envío, en el encabezado «PROPUESTA | código | fecha» de todas las páginas)
// valores.intro = { servicios, cliente, encargo }: reescribe la introducción «…para los servicios de X de CLIENTE, para el proyecto denominado NOMBRE.»
export function escribirPropuestaXml(xml, valores, antes = {}, parte = 'document') {
  const v = { ...valores };
  if (v.honorarios) v.honorarios_txt = `${copTxt(v.honorarios)} COP`;
  if (v.servicios_txt) v.servicios = v.servicios_txt;
  const tiene = c => Object.prototype.hasOwnProperty.call(v, c);
  const globales = ['encargo', 'propietario', 'cliente'].filter(k => antes[k] && v[k] && String(antes[k]).trim().length >= 4 && antes[k] !== v[k]).map(k => [String(antes[k]).trim(), String(v[k]).trim()]);
  let intro = -2;
  return editarParrafos(xml, (p, k, lista) => {
    if (intro === -2) intro = parte === 'document' ? lista.findIndex(x => x.celda && /proyecto denominado/i.test(x.texto)) : -1;
    // Fecha de envío: en el encabezado de cada página
    if (v.fecha && /PROPUESTA\s*\|/.test(p.texto)) { const f = (p.texto.match(/\b20\d{2} \d{2} \d{2}\b/) || [])[0]; if (f && f !== v.fecha) return [[f, v.fecha]]; }
    // Servicios del encabezado: el renglón encima de «Servicios»
    if (parte === 'header' && v.servicios_txt && lista[k + 1]?.texto === 'Servicios' && p.texto !== 'Servicios') return v.servicios_txt;
    if (intro >= 0) {
      const ip = lista[intro];
      // Portada: propietario y cliente, los dos renglones de la misma celda encima de la introducción
      if (k === intro - 2 && p.celda === ip.celda && tiene('propietario')) return String(v.propietario || '').trim();
      if (k === intro - 1 && p.celda === ip.celda && v.cliente) return String(v.cliente).trim();
      if (k === intro && v.intro) {
        const raw = p.ts.map(t => desXml(t.txt)).join('');
        const i = raw.search(/para los servicios/i);
        if (i >= 0) {
          const m = raw.slice(i).match(/servicios (?:de .+? de|solicitados por)\s+(.+?),\s+para el proyecto denominado\s+(.+?)\.?\s*$/i) || [];
          const cli = String(v.intro.cliente || m[1] || '[NOMBRE DEL CLIENTE]').trim(), nom = String(v.intro.encargo || m[2] || '').trim();
          const cola = `para los servicios ${v.intro.servicios ? `de ${v.intro.servicios} de` : 'solicitados por'} ${cli}, para el proyecto denominado ${nom}.`;
          if (raw.slice(i) !== cola) return [[raw.slice(i), cola]];
        }
        return null;
      }
    }
    // Ubicación repetida en la portada (fuera de las tablas)
    if (parte === 'document' && !p.celda && tiene('ubicacion') && antes.ubicacion && p.texto === String(antes.ubicacion).trim() && antes.ubicacion !== v.ubicacion) return String(v.ubicacion || '').trim();
    if (parte === 'document' && p.celda) {
      // Valor debajo de su etiqueta (formato nuevo): solo el primer renglón del valor; vacío en el portal = vacío en el Word
      const ant = lista[k - 1];
      if (ant && ant.celda === p.celda && !campoDe(p.texto)) {
        const c = campoDe(ant.texto);
        if (c && c !== 'contacto' && c !== 'duracion' && c !== 'encargo' && tiene(c)) {
          let nuevo = String(v[c] ?? '').trim();
          if (vacio(nuevo)) return '';
          if (/^area_/.test(c) && /^\d[\d.,]*$/.test(nuevo)) nuevo += ' m²';
          return nuevo;
        }
      }
      // Plan de pagos: el valor de cada fila sale del % y del costo total
      if (v.honorarios && /COP\s*$/.test(p.texto) && /^\d[\d.]*\s*COP$/.test(p.texto)) {
        const fila = lista.filter(x => x.fila === p.fila && x.celda && x.texto);
        const celdas = [...new Set(fila.map(x => x.celda))];
        const m = /^(\d{1,3})\s*%$/.exec(fila[0]?.texto || '');
        if (m && celdas.indexOf(p.celda) === 2) return `${copTxt(v.honorarios * Number(m[1]) / 100)} COP`;
      }
    }
    return globales.length ? globales : null;
  });
}
