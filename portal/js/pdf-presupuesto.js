// Documentos visuales del presupuesto (Por capítulos y Por espacios): la hoja tal cual se ve en el portal de encargos,
// en PDF vectorial con Stolzl incrustada, papel oficio, con el pie del membrete y el cierre de la gestión documental.
// docPresupuesto() solo arma la definición de pdfmake (sin depender del navegador), para poder revisarla fuera del portal.

const TINTA = '#1E221D', GRIS_CAB = '#8E918D', GRIS_TABLA = '#D9D9D9', LINEA = '#BFBFBF';
const ANCHO = 612, MI = 57, MD = 42, W = ANCHO - MI - MD;   // 513 pt de ancho útil, márgenes de la gestión documental
const ET = 113, WR = W - ET;   // secciones del final: título en negrilla a la izquierda y contenido recostado a la derecha (como la propuesta)
const R = 8.5;   // radio de 3 mm, el de todos los rellenos de regenerativo

const n = v => Number(v) || 0;
const cop = v => `${Math.round(n(v)).toLocaleString('es-CO').replace(/,/g, '.')} COP`;
const num = v => (Number.isInteger(n(v)) ? n(v).toLocaleString('es-CO').replace(/,/g, '.') : String(n(v)).replace('.', ','));
const punteada = (w = W) => ({ canvas: [{ type: 'line', x1: 0, y1: 0, x2: w, y2: 0, lineWidth: 0.6, lineColor: LINEA, dash: { length: 1, space: 1.6 } }] });
// «Por ___ regenerativo»: la línea va dibujada como línea, a la altura de la base del texto (es parte de la marca)
const firma = (fs = 9.5) => ({ columns: [
  { text: 'Por', font: 'StolzlLight', fontSize: fs, width: 'auto' },
  { canvas: [{ type: 'line', x1: fs * 0.42, y1: fs * 0.93, x2: fs * 0.42 + fs * 1.37, y2: fs * 0.93, lineWidth: 0.6, lineColor: TINTA }], width: fs * 2.21 },
  { text: 'regenerativo', font: 'Stolzl', bold: true, fontSize: fs, width: 'auto' },
], columnGap: 0 });
const caps = (t, extra = {}) => ({ text: String(t).toUpperCase(), fontSize: 6.8, characterSpacing: 0.8, color: GRIS_CAB, ...extra });

/**
 * @param {object} P  lo que devuelve pres_leer: datos, items, capitulos, espacios, totales
 * @param {{tipo:'capitulos'|'espacios', encargo?:string, codigo?:string, cliente?:string, version?:string, fecha?:string, nombre?:string}} o
 */
export function docPresupuesto(P, o) {
  const tipo = o.tipo === 'espacios' ? 'espacios' : 'capitulos';
  const d = P.datos || {}, items = (P.items || []).filter(it => n(it.cant) > 0);
  const esp = it => it.espacio || 'General';
  const grupos = (tipo === 'capitulos'
    ? (P.capitulos || []).map(x => ({ cod: x.codigo, nombre: x.nombre || x.titulo, subtotal: x.subtotal, items: items.filter(it => it.capitulo === x.titulo) }))
    : [...(P.espacios || []).map(x => x.nombre), ...new Set(items.map(esp))].filter((v, i, a) => a.indexOf(v) === i)
        .map(nom => { const l = items.filter(it => esp(it) === nom); const x = (P.espacios || []).find(y => y.nombre === nom); return { cod: '', nombre: nom, subtotal: x ? x.subtotal : l.reduce((t, it) => t + n(it.total), 0), items: l }; })
  ).filter(g => g.items.length);
  const codigo = o.codigo || d.codigo || '', version = o.version || 'v01';
  const costo = it => (it.costo_unit == null ? null : n(it.costo_unit) * n(it.cant));
  const margen = it => (costo(it) == null ? null : n(it.total) - costo(it));
  const ejec = it => { const x = it.ej; if (!x) return null; if (x.valor_ejec != null) return n(x.valor_ejec);
    if (x.estado === 'no_ejecutado') return 0; return x.cant_ejec == null ? null : n(x.cant_ejec) * (x.valor_unit_ejec == null ? n(it.unitario) : n(x.valor_unit_ejec)); };
  const suma = (l, f) => { const v = l.map(f).filter(x => x != null); return v.length ? v.reduce((t, x) => t + x, 0) : null; };
  const pctDe = (a, b) => (b ? `${num(Math.round(a / b * 1000) / 10)} %` : '—');
  const copO = v => (v == null ? '—' : cop(v));
  const ESTADO = { ok: 'Ejecutado', validar_aclaracion: 'Por validar', no_ejecutado: 'No ejecutado', sin_registrar: 'Sin registrar' };

  // Encabezado de la hoja: PRESUPUESTO | código y versión | fecha, y el nombre del encargo
  const sep = { text: '   |   ', color: '#C8C9C7' };
  // Membrete: el encabezado de la hoja del portal, repetido arriba en todas las páginas, con la fase (diseño u obra),
  // la versión y si es la publicación para el cliente o la interna
  // El título es siempre «Presupuesto de obra»; la fase (diseño u obra) va debajo del encargo (Andrés, 30 dic 2026).
  // Fase diseño: el presupuesto previsto. Fase obra: el enfoque es el comparativo de lo ejecutado contra lo previsto.
  const obra = !/DISE/i.test(o.fase || '');
  const interno = !/cliente/i.test(o.publicacion || '');
  const publico = interno ? 'Presupuesto interno' : 'Presupuesto cliente';
  const membrete = () => ({ stack: [
    // A la izquierda solo qué presupuesto es, en Stolzl Medium; a la derecha a quién va, el código con su versión y la fecha
    { columns: [
      caps(`Presupuesto de obra ${tipo === 'capitulos' ? 'por capítulos' : 'por espacios'}`, { font: 'Stolzl', bold: true, width: '*' }),
      { text: [caps(publico), sep, caps(codigo), { text: ` ${version}`, fontSize: 6.8, characterSpacing: 0.8, color: GRIS_CAB }, sep, caps(o.fecha || d.fecha || '')], fontSize: 6.8, alignment: 'right', width: 'auto' },
    ], columnGap: 12 },
    { text: o.encargo || d.encargo || '', font: 'Stolzl', bold: true, fontSize: 13, margin: [0, 7, 0, 0] },
    caps(obra ? 'Fase obra' : 'Fase diseño', { font: 'Stolzl', bold: true, color: TINTA, fontSize: 7.4, margin: [0, 4, 0, 0] }),
  ], margin: [MI, 40, MD, 0] });
  const cab = [];

  // Cliente, Encargo, Contacto, Área: dos columnas como en el portal
  const dato = (t, v) => ({ stack: [caps(t), { text: v || '—', fontSize: 9, margin: [0, 2, 0, 0] }], margin: [0, 0, 0, 8] });
  const datos = { columns: [
    { stack: [dato('Cliente', o.cliente || d.cliente), dato('Contacto del encargo', d.contacto)] },
    { stack: [dato('Encargo', codigo), dato('Área intervenida', n(d.area) ? `${num(d.area)} m²` : '')] },
  ], columnGap: 16, margin: [0, 0, 0, 8] };


  // Cifras del encargo (lo comercial) y peso de cada capítulo o espacio (lo técnico), como en la primera muestra
  const res = P.resumen || {}, tot = P.totales || [];
  const valorDe = re => n(tot.find(t => re.test(t.texto))?.valor);
  const total = n(res.total) || valorDe(/total del encargo/i), totalCap = n(res.capitulos) || valorDe(/^total cap/i);
  const directos = n(res.directos) || valorDe(/costos directos/i), indirectos = n(res.indirectos) || valorDe(/costos indirectos/i);
  const pct = k => { const v = n(d[k]); return `${num(Math.round((v > 1 ? v : v * 100) * 10) / 10)} %`; };
  const kw = (WR - 3 * 6) / 4, kh = 58;
  const kpi = (et, va, su) => ({ width: kw, stack: [
    { canvas: [{ type: 'rect', x: 0, y: 0, w: kw, h: kh, r: R, lineColor: '#E4E4E0', lineWidth: 0.8 }] },
    { stack: [caps(et, { fontSize: 5.8, characterSpacing: 0.5 }), { text: va, font: 'StolzlLight', fontSize: 9.6, margin: [0, 6, 0, 3] }, { text: su, fontSize: 5.8, color: GRIS_CAB }], margin: [7, -kh + 8, 6, 0] },
  ] });
  const utilidad = valorDe(/^utilidad/i);
  const cTot = suma(items, costo), mTot = suma(items, margen), eTot = suma(items, ejec);
  const registrados = items.filter(it => ejec(it) != null).length;
  const kpis = { columns: obra ? [
    kpi('Previsto', cop(totalCap), 'Costo directo e indirecto, fase diseño'),
    kpi('Ejecutado', copO(eTot), `${registrados} de ${items.length} ítems registrados`),
    kpi('Diferencia', copO(eTot == null ? null : eTot - suma(items.filter(it => ejec(it) != null), it => n(it.total))), 'Ejecutado menos previsto, en lo registrado'),
    kpi('Total del encargo', cop(total), `Valor por m² ${n(d.area) ? cop(total / n(d.area)) : '—'}`),
  ] : interno ? [
    kpi('Costo contratistas', copO(cTot), `${items.filter(it => costo(it) != null).length} de ${items.length} ítems`),
    kpi('Margen contratistas', copO(mTot), mTot == null ? 'Falta el costo del contratista' : `${pctDe(mTot, suma(items.filter(it => costo(it) != null), it => n(it.total)))} del valor`),
    kpi('Utilidad total', cop(n(mTot) + utilidad), `Margen más utilidad (${pct('utilidad')})`),
    kpi('Total del encargo', cop(total), `Adm. ${pct('administracion')} · utilidad ${pct('utilidad')} · IVA ${pct('iva')}`),
  ] : [
    kpi('Total capítulos', cop(totalCap), `Directos ${cop(directos)} · indirectos ${cop(indirectos)}`),
    kpi('Adm., utilidad e IVA', cop(total - totalCap), `${pct("administracion")} · ${pct("utilidad")} · IVA ${pct("iva")}`),
    kpi('Total del encargo', cop(total), `${items.length} ítem${items.length === 1 ? '' : 's'} con cantidad`),
    kpi('Valor por m²', n(d.area) ? cop(total / n(d.area)) : '—', n(d.area) ? `${num(d.area)} m² intervenidos` : 'Falta el área'),
  ], columnGap: 6, margin: [0, 0, 0, 10] };
  // En fase obra cada grupo lleva dos barras: lo previsto (gris) y lo ejecutado (azul), con la diferencia a la derecha
  const ejG = g => suma(g.items, ejec);
  const maxG = Math.max(1, ...grupos.map(g => Math.max(n(g.subtotal), obra ? n(ejG(g)) : 0))), sumaG = grupos.reduce((t, g) => t + n(g.subtotal), 0) || 1;
  const barras = (g, w) => obra
    ? [{ type: 'rect', x: 0, y: 3, w, h: 4, r: 2, color: '#ECECEA' }, { type: 'rect', x: 0, y: 3, w: Math.max(4, w * n(g.subtotal) / maxG), h: 4, r: 2, color: '#BDBDBA' },
      { type: 'rect', x: 0, y: 10, w, h: 4, r: 2, color: '#ECECEA' }, ...(ejG(g) == null ? [] : [{ type: 'rect', x: 0, y: 10, w: Math.max(4, w * n(ejG(g)) / maxG), h: 4, r: 2, linearGradient: ['#00A3CB', '#00758F'] }])]
    : [{ type: 'rect', x: 0, y: 6, w, h: 5, r: 2.5, color: '#ECECEA' }, { type: 'rect', x: 0, y: 6, w: Math.max(4, w * n(g.subtotal) / maxG), h: 5, r: 2.5, linearGradient: ['#00A3CB', '#00758F'] }];
  const cifra = (g, f1, f2) => obra
    ? [{ text: copO(ejG(g)), font: 'Stolzl', bold: true, fontSize: f1, alignment: 'right' }, { text: ejG(g) == null ? 'sin registro' : `${ejG(g) - n(g.subtotal) >= 0 ? '+' : ''}${pctDe(ejG(g) - n(g.subtotal), n(g.subtotal))}`, fontSize: f2, color: GRIS_CAB, alignment: 'right' }]
    : [{ text: cop(g.subtotal), font: 'Stolzl', bold: true, fontSize: f1, alignment: 'right' }, { text: `${num(Math.round(n(g.subtotal) / sumaG * 1000) / 10)} %`, fontSize: f2, color: GRIS_CAB, alignment: 'right' }];
  const bw = WR - 24 - 128 - 84;
  const barra = g => ({ unbreakable: true, columns: [
    { width: 128, stack: [{ text: g.nombre, fontSize: 8 }, { text: `${g.items.length} ítem${g.items.length === 1 ? '' : 's'}`, fontSize: 6.6, color: GRIS_CAB }] },
    { width: bw, canvas: barras(g, bw) },
    { width: 84, stack: cifra(g, 7.8, 6.6) },
  ], columnGap: 0, margin: [12, 3, 12, 3] });
  // En la última página el peso va en dos columnas cuando hay muchos grupos, para que todo quepa en una sola hoja
  const dosCol = grupos.length > 8;
  const ph = dosCol ? 34 + Math.ceil(grupos.length / 2) * 22 : 34 + grupos.length * 27;
  const bw2 = (WR - 24) / 2 - 12 - 76 - 66;
  const barra2 = g => ({ unbreakable: true, columns: [
    { width: 76, stack: [{ text: g.nombre, fontSize: 7, maxHeight: 9 }, { text: `${g.items.length} ítem${g.items.length === 1 ? '' : 's'}`, fontSize: 6, color: GRIS_CAB }] },
    { width: bw2, canvas: barras(g, bw2) },
    { width: 66, stack: cifra(g, 6.8, 6) },
  ], columnGap: 0, margin: [12, 1, 6, 1] });
  const pesos = grupos.length ? { unbreakable: true, margin: [0, 0, 0, 0], stack: [
    { canvas: [{ type: 'rect', x: 0, y: 0, w: WR, h: ph, r: R, lineColor: '#E4E4E0', lineWidth: 0.8 }] },
    { stack: [{ text: obra
      ? [caps(`Previsto contra ejecutado por ${tipo === 'capitulos' ? 'capítulo' : 'espacio'}`, { color: TINTA }), { text: '   gris: previsto · azul: ejecutado', fontSize: 7.5, color: GRIS_CAB }]
      : [caps(`Peso de cada ${tipo === 'capitulos' ? 'capítulo' : 'espacio'}`, { color: TINTA }), { text: '   costo directo', fontSize: 7.5, color: GRIS_CAB }], margin: [12, 0, 12, 6] },
      ...(dosCol ? (() => { const l = [...grupos].sort((a, b) => n(b.subtotal) - n(a.subtotal)), m = Math.ceil(l.length / 2);
        return [{ columns: [{ stack: l.slice(0, m).map(barra2) }, { stack: l.slice(m).map(barra2) }], columnGap: 0 }]; })()
        : [...grupos].sort((a, b) => n(b.subtotal) - n(a.subtotal)).map(barra))], margin: [0, -ph + 12, 0, 0] },
  ] } : null;

  // Tabla: encabezado gris redondeado, grupo en negrilla, ítems con línea punteada, subtotal
  // Cuatro tablas según la fase y la publicación:
  // · diseño cliente: el presupuesto previsto (la hoja CLIENTE de la plantilla)
  // · diseño interno: lo mismo, más el costo del contratista y el margen de cada ítem (hoja PRESUPUESTO INTERNO)
  // · obra cliente: comparativo de lo previsto contra lo ejecutado, ítem por ítem
  // · obra interno: el comparativo, más el contratista, el estado y la observación de obra de cada ítem
  const cabT = obra ? ['Ítem', 'Descripción', 'Und.', 'Cant. prevista', 'Cant. ejecutada', 'Previsto', 'Ejecutado', 'Diferencia']
    : interno ? ['Ítem', 'Descripción', 'Und.', 'Cant.', 'Valor unitario', 'Valor total', 'Costo contratista', 'Margen']
    : ['Ítem', 'Descripción', 'Unidad', 'Cant.', 'Valor unitario', 'Valor total'];
  const C = obra ? [32, '*', 24, 40, 40, 64, 64, 60] : interno ? [32, '*', 24, 26, 60, 64, 66, 60] : [40, '*', 36, 40, 74, 82];
  const ancha = C.length > 6, fs = ancha ? 8 : 8.5;
  const fila = celdas => ({ columns: celdas.map((t, i) => ({ width: C[i], alignment: i >= 3 ? 'right' : 'left', ...(typeof t === 'object' ? t : { text: t }) })), columnGap: ancha ? 5 : 6 });
  const tabla = [{ unbreakable: true, stack: [
    { canvas: [{ type: 'rect', x: 0, y: 0, w: W, h: ancha ? 25 : 19, r: R, color: GRIS_TABLA }] },
    { ...fila(cabT.map(t => caps(t, { color: TINTA, ...(ancha ? { fontSize: 6, characterSpacing: 0.4 } : {}) }))), margin: [6, ancha ? -19 : -13.5, 6, 8] },
  ] }];
  const gris = (t, extra = {}) => ({ text: t, fontSize: 7, color: GRIS_CAB, margin: [0, 1, 0, 0], ...extra });
  const dif = (a, b) => (a == null ? null : a - n(b));
  grupos.forEach(g => {
    const titulo = [{ text: `${g.cod ? g.cod + ' ' : ''}${g.nombre}`, font: 'Stolzl', bold: true, fontSize: 9, margin: [6, 6, 6, 5] }, punteada()];
    // el título del grupo nunca queda solo al final de una página: va pegado a su primer ítem
    g.items.forEach((it, k) => {
      const donde = tipo === 'capitulos' ? esp(it) : (it.capitulo || '');
      const sub = [gris(donde)];
      if (interno && it.contratista) sub.push(gris(`Contratista: ${it.contratista}`));
      if (interno && obra && it.ej && it.ej.estado && it.ej.estado !== 'sin_registrar') sub.push(gris(ESTADO[it.ej.estado] || it.ej.estado));
      if (interno && obra && it.ej?.observacion) sub.push(gris(it.ej.observacion, { italics: true }));
      if (interno && it.obs) sub.push(gris(it.obs, { italics: true }));
      const desc = { stack: [{ text: it.descripcion || '', fontSize: fs }, ...sub] };
      const e = ejec(it), m = margen(it);
      const celdas = obra
        ? [{ text: it.item || '', fontSize: fs }, desc, { text: it.unidad || '', fontSize: fs }, { text: num(it.cant), fontSize: fs },
          { text: it.ej?.cant_ejec == null ? (it.ej?.estado === 'no_ejecutado' ? '0' : '—') : num(it.ej.cant_ejec), fontSize: fs },
          { text: cop(it.total), fontSize: fs }, { text: copO(e), fontSize: fs }, { text: copO(dif(e, it.total)), fontSize: fs }]
        : interno
        ? [{ text: it.item || '', fontSize: fs }, desc, { text: it.unidad || '', fontSize: fs }, { text: num(it.cant), fontSize: fs },
          { text: cop(it.unitario), fontSize: fs }, { text: cop(it.total), fontSize: fs }, { text: copO(costo(it)), fontSize: fs },
          { stack: [{ text: copO(m), fontSize: fs }, ...(m == null ? [] : [gris(pctDe(m, it.total), { alignment: 'right' })])] }]
        : [{ text: it.item || '', fontSize: fs }, desc, { text: it.unidad || '', fontSize: fs }, { text: num(it.cant), fontSize: fs }, { text: cop(it.unitario), fontSize: fs }, { text: cop(it.total), fontSize: fs }];
      tabla.push({ unbreakable: true, stack: [...(k ? [] : titulo), { ...fila(celdas), margin: [6, 5, 6, 5] }, punteada()] });
    });
    // Subtotal del grupo: en obra, previsto, ejecutado y diferencia; en el interno de diseño, también costo y margen
    const b9 = t => ({ text: t, font: 'Stolzl', bold: true, fontSize: ancha ? 8 : 9 });
    const st = `Subtotal ${g.nombre}`;
    // el nombre ocupa el ancho libre y las tres cifras quedan bajo sus columnas
    const tres = (t, v) => ({ columns: [{ ...t, width: '*' }, ...v.map((x, i) => ({ ...x, width: C[5 + i], alignment: 'right' }))], columnGap: 5 });
    if (obra) { const e = suma(g.items, ejec);
      tabla.push({ ...tres(b9(st), [b9(cop(g.subtotal)), b9(copO(e)), b9(copO(dif(e, g.subtotal)))]), margin: [6, 6, 6, 10] });
    } else if (interno) { const c = suma(g.items, costo), mm = suma(g.items, margen);
      tabla.push({ ...tres(b9(st), [b9(cop(g.subtotal)), b9(copO(c)), b9(copO(mm))]), margin: [6, 6, 6, 10] });
    } else tabla.push({ columns: [{ text: st, font: 'Stolzl', bold: true, fontSize: 9 }, { text: cop(g.subtotal), font: 'Stolzl', bold: true, fontSize: 9, alignment: 'right', width: 130 }], margin: [6, 6, 6, 10] });
  });

  // Cierre a la derecha; el total del encargo en gris redondeado
  const cw = 300;
  const cierre = { unbreakable: true, margin: [W - cw, 10, 0, 0], stack: (P.totales || []).map(t => {
    const total = t.tipo === 'CT', fuerte = total || t.tipo === 'CS';
    const f = { columns: [{ text: t.texto, fontSize: total ? 10 : 9, bold: fuerte }, { text: cop(t.valor), fontSize: total ? 10 : 9, bold: fuerte, alignment: 'right', width: 110 }] };
    return total
      ? { stack: [{ canvas: [{ type: 'rect', x: 0, y: 0, w: cw, h: 25, r: R, color: GRIS_TABLA }], margin: [0, 5, 0, 0] }, { ...f, margin: [8, -18, 8, 0] }] }
      : { stack: [{ ...f, margin: [0, 5, 0, 5] }, punteada(cw)] };
  }).concat(interno ? [
    // Solo en el interno: lo que el cliente no ve
    { text: 'Interno', font: 'MetronicLight', fontSize: 9, color: '#999999', margin: [0, 14, 0, 0] },
    ...[['Costo de contratistas', copO(cTot)], ['Margen sobre contratistas', copO(mTot)], ['Utilidad total del encargo (margen + utilidad)', cop(n(mTot) + utilidad)]]
      .map(([t, v], i) => ({ stack: [{ columns: [{ text: t, fontSize: 9, bold: i === 2 }, { text: v, fontSize: 9, bold: i === 2, alignment: 'right', width: 110 }], margin: [0, 5, 0, 5] }, punteada(cw)] })),
  ] : []) };


  // Condiciones técnicas y comerciales al final, como en la propuesta económica (se editan desde el portal)
  const cond = P.condiciones || o.condiciones || {};
  const textos = l => (l || []).map(t => (typeof t === 'string' ? t : t?.texto || '').trim()).filter(Boolean);
  const listaCond = (titulo, l0) => { const l = textos(l0); return l.length ? [
    { text: titulo, font: 'MetronicLight', fontSize: 10, color: '#999999', lineHeight: 1.34 },
    ...l.map(t => ({ text: t, font: 'Metronic', fontSize: 10, color: '#262626', lineHeight: 1.34 })),
  ] : []; };
  const tec = listaCond('Técnicas', cond.tecnicas), com = listaCond('Comerciales', cond.comerciales);
  const separa = { canvas: [{ type: 'line', x1: 0, y1: 0, x2: WR, y2: 0, lineWidth: 0.5, lineColor: '#D9D9D9', dash: { length: 0.5, space: 1 } }], margin: [0, 2, 0, 8.7] };
  const bloqueCond = [...tec, ...(tec.length && com.length ? [separa] : []), ...com];
  const condiciones = bloqueCond.length ? { unbreakable: true, margin: [0, 22, 0, 0], columns: [
    { text: 'CONDICIONES', font: 'Stolzl', bold: true, fontSize: 11, color: '#1D1D1B', width: ET, margin: [0, 0.5, 0, 0] },
    { width: WR, stack: bloqueCond },
  ] } : null;

  // Cierre de todos los documentos de regenerativo: atentos, cordialmente, la línea azul y Área de Proyectos
  const despedida = { unbreakable: true, margin: [0, 22, 0, 0], columns: [
    { text: 'Atentos a su revisión y comentarios', font: 'Metronic', fontSize: 10.5, width: '*' },
    { width: 'auto', stack: [
      { text: 'Cordialmente', font: 'Metronic', bold: true, fontSize: 10.5, alignment: 'right' },
      { columns: [{ text: '', width: '*' }, { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 26, y2: 0, lineWidth: 1.5, lineColor: '#007590' }], width: 26 }], margin: [0, 22, 0, 8] },
      { text: 'Área de Proyectos', font: 'Stolzl', bold: true, fontSize: 13, alignment: 'right' },
      { columns: [{ text: '', width: '*' }, { ...firma(10), width: 'auto' }], columnGap: 0, margin: [0, 6, 0, 0] },
    ] },
  ] };

  return {
    pageSize: 'LEGAL',
    pageMargins: [MI, 106, MD, 104],
    header: membrete,
    info: { title: (o.nombre || `Presupuesto ${codigo}`).replace(/\.pdf$/i, ''), author: 'regenerativo' },
    defaultStyle: { font: 'Stolzl', fontSize: 9, color: TINTA, lineHeight: 1.2 },
    // Pie del membrete de la gestión documental: original, «Por ＿ regenerativo», contacto y número de página
    footer: pag => ({ stack: [
      // Igual que en las plantillas de REG  I  GESTION DOCUMENTAL: Metronic Pro Light 8,5, gris #999999, a la derecha
      { text: 'GESTIÓN DOCUMENTAL', font: 'MetronicLight', fontSize: 8.5, color: '#999999', alignment: 'right', lineHeight: 1.15 },
      // Original (ruta en el Drive, como en las plantillas) y, debajo, quién lo generó en el portal y cuándo (Andrés, 1 ene 2027)
      { text: `Original: ${[o.ruta, o.nombre].filter(Boolean).join(' _ ')}`, font: 'MetronicLight', fontSize: 8.5, color: '#999999', alignment: 'right', lineHeight: 1.15 },
      { text: [o.autor ? `Generado por ${o.autor}` : '', o.generado || ''].filter(Boolean).join(' · '), font: 'MetronicLight', fontSize: 8.5, color: '#999999', alignment: 'right', lineHeight: 1.15, margin: [0, 0, 0, 12] },
      { columns: [
        { ...firma(9.5), width: 'auto' },
        { text: 'info@regenerativo.co   |   www.regenerativo.co   |   +57 320 215 0932', font: 'StolzlLight', fontSize: 9, color: '#999999', alignment: 'right', marginTop: 1.5, width: '*' },
        { text: String(pag), font: 'Stolzl', bold: true, fontSize: 8.5, color: '#BFBFBF', alignment: 'right', width: 28, marginTop: 2 },
      ] },
    ], margin: [MI, 18, MD, 0] }),
    // Arriba el presupuesto; la última página siempre lleva el resumen: cifras, peso, condiciones y cierre
    content: [...cab, datos, ...tabla, cierre,
      { pageBreak: 'before', columns: [{ text: obra ? 'COMPARATIVO DEL PRESUPUESTO' : 'RESUMEN DEL PRESUPUESTO', font: 'Stolzl', bold: true, fontSize: 11, width: ET, margin: [0, 2, 8, 0] }, { width: WR, stack: [kpis, pesos].filter(Boolean) }] },
      condiciones, despedida].filter(Boolean),
  };
}
