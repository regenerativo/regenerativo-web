// Programación de obra en PDF (31 dic 2026, muestra para Andrés): el mismo lenguaje de los PDF del presupuesto
// (membrete, datos, cifras en recuadros redondeados, tabla con encabezado gris y líneas punteadas, cierre y pie de la
// gestión documental), en UNA sola hoja horizontal continua: el ancho crece con los días y el alto con las actividades.
// docProgramacion() solo arma la definición de pdfmake, para poder revisarla fuera del portal.

const TINTA = '#1E221D', GRIS_CAB = '#8E918D', GRIS_TABLA = '#D9D9D9', LINEA = '#BFBFBF';
const MI = 57, MD = 42, R = 8.5;   // márgenes de la gestión documental y radio de 3 mm
const COLOR_T = { sin_iniciar: '#E7DCE3', retrasada: '#800000', en_curso: '#00758F', en_curso_retraso: '#DFDF3F', fin_antes: '#1E221D', fin_tiempo: '#00A3CB', fin_retraso: '#B36666' };
const ESTADO = { sin_iniciar: 'Sin iniciar', retrasada: 'Retrasada', en_curso: 'En curso', en_curso_retraso: 'En curso con retraso', fin_antes: 'Terminada antes', fin_tiempo: 'Terminada a tiempo', fin_retraso: 'Terminada con retraso' };

const n = v => Number(v) || 0;
// AAAA-MM-DD se lee como día local (new Date('2027-01-05') es medianoche UTC: en Bogotá caería el 4)
const dia = d => { const m = typeof d === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(d); const x = m ? new Date(+m[1], m[2] - 1, +m[3]) : new Date(d); x.setHours(0, 0, 0, 0); return x; };
const ddmm = d => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
const ddmmaa = d => `${ddmm(d)}/${d.getFullYear()}`;
const pct = v => `${Math.round(n(v) * 100)} %`;
const pct1 = v => `${(Math.round(n(v) * 1000) / 10).toLocaleString('es-CO')} %`;   // peso de cada actividad, con un decimal
const MES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
const punteada = w => ({ canvas: [{ type: 'line', x1: 0, y1: 0, x2: w, y2: 0, lineWidth: 0.6, lineColor: LINEA, dash: { length: 1, space: 1.6 } }] });
const caps = (t, extra = {}) => ({ text: String(t).toUpperCase(), fontSize: 6.8, characterSpacing: 0.8, color: GRIS_CAB, ...extra });
const firma = (fs = 9.5) => ({ columns: [
  { text: 'Por', font: 'StolzlLight', fontSize: fs, width: 'auto' },
  { canvas: [{ type: 'line', x1: fs * 0.42, y1: fs * 0.93, x2: fs * 0.42 + fs * 1.37, y2: fs * 0.93, lineWidth: 0.6, lineColor: TINTA }], width: fs * 2.21 },
  { text: 'regenerativo', font: 'Stolzl', bold: true, fontSize: fs, width: 'auto' },
], columnGap: 0 });

/**
 * @param {{capitulos:{nombre:string, actividades:{nombre:string, inicio:string, fin:string, avance?:number, esperado?:number, estado?:string, inicio_real?:string, fin_real?:string, espacio?:string, responsable?:string}[]}[]}} G
 * @param {{encargo:string, codigo:string, cliente?:string, contacto?:string, version?:string, fecha?:string, nombre?:string, publicacion?:string, fase?:'obra'|'diseno', corte:string, esperado?:number, real?:number}} o
 */
export function docProgramacion(G, o) {
  const obra = o.fase !== 'diseno';
  const acts = G.capitulos.flatMap(c => c.actividades);
  const corte = dia(o.corte);
  const ini = dia(Math.min(...acts.map(a => +dia(a.inicio)), +corte)), fin = dia(Math.max(...acts.map(a => +dia(a.fin)), +corte));
  // La gráfica va del primer al último día de la programación (o hasta el corte, si cae después), sin días de relleno
  const dias = Math.round((fin - ini) / 864e5) + 1;
  const D = 13;                                   // puntos por día: la escala es por días y la hoja se alarga con la obra
  // Columnas: N°, actividad y responsable; lo programado (inicio, fin, días) y, en obra, su avance esperado al corte y lo real
  // (inicio, fin, días, avance) (Andrés, 31 dic 2026: avance programado y real en fase obra)
  const COLS = obra ? [20, 164, 84, 90, 30, 30, 22, 32, 36, 30, 30, 22, 36, 32] : [20, 170, 96, 100, 34, 34, 28, 34], GAP = 6, SEP = 26, PAD = 8;
  const IZQ = 4;                                  // N°, actividad, espacio y responsable van a la izquierda; las cifras, a la derecha
  const TW = COLS.reduce((t, x) => t + x, 0) + GAP * (COLS.length - 1) + PAD * 2;   // ancho de la tabla de la izquierda
  const GW = dias * D;                            // ancho del cronograma
  const W = TW + SEP + GW, ANCHO = MI + W + MD;
  const x = d => Math.round((dia(d) - ini) / 864e5) * D;
  const xc = x(corte) + D / 2;
  const FH = 22, CH = 26, HC = 32;                // alto de fila de actividad, de capítulo y del encabezado
  const sep = { text: '   |   ', color: '#C8C9C7' };
  const version = o.version || 'v01';

  const membrete = () => ({ stack: [
    { columns: [
      caps(`Programación de ${obra ? 'obra' : 'diseño'}`, { font: 'Stolzl', bold: true, width: '*' }),
      { text: [caps(o.codigo || ''), { text: ` ${version}`, fontSize: 6.8, characterSpacing: 0.8, color: GRIS_CAB }, sep, caps(o.fecha || '')], fontSize: 6.8, alignment: 'right', width: 'auto' },
    ], columnGap: 12 },
    { text: o.encargo || '', font: 'Stolzl', bold: true, fontSize: 13, margin: [0, 7, 0, 0] },
    caps(obra ? 'Fase obra' : 'Fase diseño', { font: 'Stolzl', bold: true, color: TINTA, fontSize: 7.4, margin: [0, 4, 0, 0] }),
  ], margin: [MI, 40, MD, 0] });

  // Datos: Cliente y Contacto; Encargo y Fecha de corte (la misma del portal)
  const dato = (t, v) => ({ stack: [caps(t), { text: v || '—', fontSize: 9, margin: [0, 2, 0, 0] }], margin: [0, 0, 0, 8] });
  const datos = { columns: [
    { width: 260, stack: [dato('Cliente', o.cliente), dato('Contacto del encargo', o.contacto)] },
    { width: 260, stack: [dato('Encargo', o.codigoEncargo || o.codigo), dato('Fecha de corte', ddmmaa(corte))] },
    { width: '*', text: '' },
  ], columnGap: 16, margin: [0, 0, 0, 14] };

  // Cifras al corte, en los mismos recuadros redondeados del presupuesto
  const iniPlan = dia(Math.min(...acts.map(a => +dia(a.inicio)))), finPlan = dia(Math.max(...acts.map(a => +dia(a.fin))));
  // Avance programado: lo que debía llevar cada actividad a la fecha de corte según lo planeado (por días)
  const esperadoDe = a => { if (a.esperado != null) return n(a.esperado); const ai = +dia(a.inicio), af = +dia(a.fin), c = +corte;
    return c >= af ? 1 : c < ai ? 0 : (Math.round((c - ai) / 864e5) + 1) / (Math.round((af - ai) / 864e5) + 1); };
  // Peso de cada actividad (Andrés, 31 dic 2026): sus días sobre los días de todas las actividades; entre todas suman 100 %
  const diasDe = a => a.dias != null ? Number(a.dias) || 0 : Math.round((+dia(a.fin) - +dia(a.inicio)) / 864e5) + 1;   // los días de trabajo del portal, si vienen
  const TD = acts.reduce((t, a) => t + diasDe(a), 0) || 1;
  const pesoDe = a => diasDe(a) / TD;
  // Del encargo: lo que debía llevar al corte y lo que lleva, cada actividad según su peso
  const espTot = acts.reduce((t, a) => t + pesoDe(a) * esperadoDe(a), 0), realTot = acts.reduce((t, a) => t + pesoDe(a) * n(a.avance), 0);
  const kw = Math.floor((TW - 6 * (obra ? 4 : 3) - 1) / (obra ? 5 : 4)), kh = 58;   // los recuadros llenan el ancho de la tabla
  const kpi = (et, va, su, color) => ({ width: kw, stack: [
    { canvas: [{ type: 'rect', x: 0, y: 0, w: kw, h: kh, r: R, lineColor: '#E4E4E0', lineWidth: 0.8 }] },
    { stack: [caps(et, { fontSize: 5.8, characterSpacing: 0.5 }), { text: va, font: 'StolzlLight', fontSize: 9.6, color: color || TINTA, margin: [0, 6, 0, 3] }, { text: su, fontSize: 5.8, color: GRIS_CAB }], margin: [7, -kh + 8, 6, 0] },
  ] });
  const atiempo = realTot + 0.005 >= espTot;
  const kpis = { columns: [{ width: 0.01, canvas: [{ type: 'line', x1: 0, y1: 0, x2: 0, y2: kh, lineWidth: 0.01, lineColor: '#FFFFFF' }] }, ...(obra ? [
    kpi('Fecha de corte', ddmmaa(corte), `Versión ${version} publicada`),
    kpi('Esperado al corte', pct(espTot), 'Lo planeado hasta la fecha de corte'),
    kpi('Avance real', pct(realTot), `${acts.filter(a => a.fin_real).length} de ${acts.length} actividades terminadas`),
    kpi('Estado de la obra', atiempo ? 'A tiempo' : 'Con retraso', `${Math.round(realTot * 100) - Math.round(espTot * 100)} % frente a lo esperado`, atiempo ? '#00758F' : '#800000'),
    kpi('Plazo', `${ddmm(iniPlan)} → ${ddmmaa(finPlan)}`, `${Math.round((finPlan - iniPlan) / 864e5) + 1} días calendario`),
  ] : [
    kpi('Inicio planeado', ddmmaa(iniPlan), ''), kpi('Fin planeado', ddmmaa(finPlan), ''),
    kpi('Duración', `${Math.round((finPlan - iniPlan) / 864e5) + 1} días`, 'calendario'), kpi('Actividades', String(acts.length), ''),
  ])], columnGap: 6, margin: [0, 0, 0, 14] };

  // Encabezado de la tabla (gris redondeado, como el presupuesto) y, encima del cronograma, meses y semanas
  const cabT = obra ? ['N°', 'Actividad', 'Espacio', 'Responsable', 'Inicio', 'Fin', 'Días', 'Peso', 'Al corte', 'Inicio', 'Fin', 'Días', 'Avance', 'Dif.'] : ['N°', 'Actividad', 'Espacio', 'Responsable', 'Inicio', 'Fin', 'Días', 'Peso'];
  const celdas = (l, extra = () => ({})) => ({ width: TW, columns: l.map((t, i) => ({ width: COLS[i], alignment: i >= IZQ ? 'right' : 'left', ...(typeof t === 'object' ? t : { text: t }), ...extra(i) })), columnGap: GAP });
  // Encima del cronograma: el mes y debajo cada día; los fines de semana van sombreados en todo el cronograma
  const meses = [], semanas = [], finde = [], numeros = [];
  for (let i = 0; i < dias; i++) {
    const d = new Date(ini); d.setDate(d.getDate() + i);
    if (i === 0 || d.getDate() === 1) meses.push({ _x: i * D, t: `${MES[d.getMonth()]} ${d.getFullYear()}` });
    if (d.getDay() === 1) semanas.push({ _x: i * D });
    if (d.getDay() === 0 || d.getDay() === 6) finde.push(i * D);
    numeros.push({ text: String(d.getDate()), width: D, alignment: 'center', fontSize: 5.4, color: d.getDay() === 0 || d.getDay() === 6 ? '#A3A5A2' : '#55584F', noWrap: true });
  }
  const regla = { width: GW, stack: [
    { canvas: [{ type: 'rect', x: 0, y: 0, w: GW, h: HC, r: R, color: GRIS_TABLA },
      ...meses.slice(1).map(m => ({ type: 'line', x1: m._x, y1: 4, x2: m._x, y2: HC - 4, lineWidth: 0.6, lineColor: '#A9ABA7' }))] },
    { columns: meses.map((m, k) => { const w = (meses[k + 1]?._x ?? GW) - m._x; return { text: w < 44 ? '' : m.t, font: 'Stolzl', bold: true, fontSize: 6.4, characterSpacing: 0.6, color: TINTA, noWrap: true, width: w, margin: [5, 0, 0, 0] }; }), columnGap: 0, margin: [0, -HC + 6, 0, 0] },
    { columns: numeros, columnGap: 0, margin: [0, 5, 0, 0] },
  ] };
  // Barra que separa la tabla de texto del cronograma, de arriba abajo
  const barra = h => ({ width: SEP, canvas: [{ type: 'rect', x: SEP / 2 - 1.5, y: 0, w: 3, h, color: GRIS_TABLA }] });
  const cabecera = { columns: [
    { width: TW, stack: [{ canvas: [{ type: 'rect', x: 0, y: 0, w: TW, h: HC, r: R, color: GRIS_TABLA }] },
      ...(obra ? [{ columns: [{ text: '', width: COLS.slice(0, IZQ).reduce((t, w) => t + w + GAP, 0) },
          ...['Programado', 'Real'].map(t => caps(t, { color: GRIS_CAB, fontSize: 5.6, characterSpacing: 0.5, noWrap: true, alignment: 'center', width: COLS.slice(IZQ, IZQ + 5).reduce((t, w) => t + w, 0) + GAP * 4 }))], columnGap: GAP, margin: [PAD, -HC + 5, PAD, 0] },
        { canvas: [IZQ, IZQ + 5].map(k => { const x0 = PAD + COLS.slice(0, k).reduce((t, w) => t + w + GAP, 0); const w = COLS.slice(k, k + 5).reduce((t, ww) => t + ww, 0) + GAP * 4; return { type: 'line', x1: x0, y1: 2, x2: x0 + w, y2: 2, lineWidth: 0.5, lineColor: '#A9ABA7' }; }) },
        { ...celdas(cabT.map(t => caps(t, { color: TINTA, fontSize: 6.2, characterSpacing: 0.5, noWrap: true }))), margin: [PAD, 2, PAD, 0] }]
        : [{ ...celdas(cabT.map(t => caps(t, { color: TINTA, fontSize: 6.2, characterSpacing: 0.5, noWrap: true }))), margin: [PAD, -HC / 2 - 4, PAD, 0] }])] },
    barra(HC), regla,
  ], columnGap: 0, margin: [0, 0, 0, 3] };

  // Filas: capítulo en negrilla con su barra; cada actividad con lo planeado (gris) y lo real (color según estado).
  // La fecha de corte cruza todo el cronograma como una línea continua.
  const rejilla = h => [
    ...finde.map(xx => ({ type: 'rect', x: xx, y: 0, w: D, h, color: '#F3F3F1' })),
    ...semanas.map(sm => ({ type: 'line', x1: sm._x, y1: 0, x2: sm._x, y2: h, lineWidth: 0.4, lineColor: '#DCDCD9' })),
    { type: 'line', x1: 0, y1: h - 0.3, x2: GW, y2: h - 0.3, lineWidth: 0.6, lineColor: LINEA, dash: { length: 1, space: 1.6 } },
    { type: 'line', x1: xc, y1: 0, x2: xc, y2: h, lineWidth: 1.2, lineColor: TINTA },
  ];
  // Cada fila mide lo mismo en la tabla, la barra y el cronograma, para que la barra y el corte sigan sin cortes
  // La diferencia resaltada (Andrés, 1 ene 2027): la columna Dif. lleva un fondo gris claro en cada fila de la fase obra
  const xDif = PAD + COLS.slice(0, -1).reduce((t, w) => t + w + GAP, 0);
  const fondoDif = h => obra ? [{ type: 'rect', x: xDif - 4, y: 1.5, w: COLS[COLS.length - 1] + 8, h: h - 3.5, r: 3, color: '#ECEDEB' }] : [];
  const celdaT = (l, h, top, extra) => ({ width: TW, stack: [
    { canvas: [...fondoDif(h), { type: 'line', x1: 0, y1: h - 0.3, x2: TW, y2: h - 0.3, lineWidth: 0.6, lineColor: LINEA, dash: { length: 1, space: 1.6 } }] },
    { ...celdas(l, extra), margin: [PAD, -h + top, PAD, 0] }] });
  // Lo programado va delgado y lo real grueso (fase obra); en diseño solo lo programado
  // Lo real de una actividad o de un capítulo: inicio real más temprano y fin real solo si todo terminó
  const realDe = l => { const ii = l.filter(a => a.inicio_real).map(a => +dia(a.inicio_real)); const ff = l.map(a => a.fin_real ? +dia(a.fin_real) : null);
    return { i: ii.length ? new Date(Math.min(...ii)) : null, f: ff.every(v => v != null) ? new Date(Math.max(...ff)) : null }; };
  // Del capítulo: el promedio de sus actividades ponderado por los días de cada una
  const ponderado = (l, f) => { const w = l.map(diasDe); const t = w.reduce((s, x) => s + x, 0);
    return t ? l.reduce((s, a, i) => s + f(a) * w[i], 0) / t : 0; };
  // Diferencia entre lo real y lo que debía llevar al corte: en rojo si va atrás, en azul si va adelante
  const dif = (r, e, extra = {}) => { const d = Math.round(n(r) * 100) - Math.round(n(e) * 100);   // con las cifras ya redondeadas, para que cuadre a la vista
    return { text: `${d > 0 ? '+' : ''}${d} %`, color: d < 0 ? '#800000' : d > 0 ? '#00758F' : '#6E716D', font: 'Stolzl', bold: true, ...extra }; };
  const filas = []; let k = 0;
  for (const c of G.capitulos) {
    const ci = dia(Math.min(...c.actividades.map(a => +dia(a.inicio)))), cf = dia(Math.max(...c.actividades.map(a => +dia(a.fin))));
    const neg = { font: 'Stolzl', bold: true, fontSize: 7.6 };
    filas.push({ columns: [
      celdaT(['', { text: c.nombre, ...neg, fontSize: 8, noWrap: true }, '', '', { text: ddmm(ci), ...neg }, { text: ddmm(cf), ...neg }, { text: String(c.actividades.reduce((t, a) => t + diasDe(a), 0)), ...neg },   // los días de sus actividades: con ellos se pesa
        { text: pct1(c.actividades.reduce((t, a) => t + pesoDe(a), 0)), ...neg },
        ...(obra ? (r => { const e = ponderado(c.actividades, esperadoDe), av = ponderado(c.actividades, a => n(a.avance));
          return [{ text: pct(e), ...neg }, { text: r.i ? ddmm(r.i) : '—', ...neg }, { text: r.f ? ddmm(r.f) : '—', ...neg }, { text: r.i && r.f ? String(Math.round((r.f - r.i) / 864e5) + 1) : '—', ...neg },
            { text: pct(av), ...neg }, dif(av, e, neg)]; })(realDe(c.actividades)) : [])], CH, 9),
      barra(CH),
      { width: GW, canvas: [...rejilla(CH), { type: 'rect', x: x(ci), y: CH / 2 - 2.5, w: x(cf) - x(ci) + D, h: 5, r: 2.5, color: TINTA }] },
    ], columnGap: 0 });
    for (const a of c.actividades) {
      k++;
      const ai = dia(a.inicio), af = dia(a.fin);
      const plan = obra ? { type: 'rect', x: x(ai), y: 4, w: x(af) - x(ai) + D, h: 3, r: 1.5, color: '#BDBFBB' } : { type: 'rect', x: x(ai), y: FH / 2 - 3.5, w: x(af) - x(ai) + D, h: 7, r: 3.5, color: '#BDBFBB' };
      const real = obra && a.inicio_real ? [{ type: 'rect', x: x(a.inicio_real), y: 9, w: Math.max(D, x(a.fin_real || corte) - x(a.inicio_real) + D), h: 9, r: 3, color: COLOR_T[a.estado] || '#00758F' }] : [];
      filas.push({ columns: [
        celdaT([{ text: String(k), color: GRIS_CAB }, { text: a.nombre, noWrap: true }, { text: a.espacio || '—', color: '#6E716D', noWrap: true }, { text: a.responsable || '—', color: '#6E716D', noWrap: true }, ddmm(ai), ddmm(af), String(diasDe(a)),
          { text: pct1(pesoDe(a)), color: '#6E716D' },
          ...(obra ? (r => [{ text: pct(esperadoDe(a)), color: '#6E716D' }, r.i ? ddmm(r.i) : '—', r.f ? ddmm(r.f) : '—', r.i && r.f ? String(Math.round((r.f - r.i) / 864e5) + 1) : '—', pct(a.avance), dif(a.avance, esperadoDe(a))])(realDe([a])) : [])], FH, 6.5, () => ({ fontSize: 7.8 })),
        barra(FH),
        { width: GW, canvas: [...rejilla(FH), plan, ...real] },
      ], columnGap: 0 });
    }
  }
  // Total: el peso suma 100 %; en obra, lo que debía llevar todo el encargo al corte y lo que lleva, ponderado por días
  { const neg = { font: 'Stolzl', bold: true, fontSize: 7.8 };
    filas.push({ columns: [
      celdaT(['', { text: 'TOTAL', ...neg }, '', '', { text: ddmm(iniPlan), ...neg }, { text: ddmm(finPlan), ...neg }, { text: String(TD), ...neg }, { text: pct(1), ...neg },
        ...(obra ? [{ text: pct(espTot), ...neg }, '', '', '', { text: pct(realTot), ...neg }, dif(realTot, espTot, neg)] : [])], CH, 9),
      barra(CH), { width: GW, canvas: rejilla(CH) },
    ], columnGap: 0 }); }
  // Leyenda: la misma del portal
  const usados = [...new Set(acts.map(a => a.estado).filter(Boolean))];
  const pastilla = (color, t, h = 4.5) => ({ columns: [{ canvas: [{ type: 'rect', x: 0, y: 6 - h / 2, w: 16, h, r: Math.min(3, h / 2), color }], width: 20 }, { text: t, fontSize: 6.8, color: '#6E716D', noWrap: true, width: 'auto' }], columnGap: 0, width: 'auto' });
  const leyenda = { margin: [0, 10, 0, 0], columns: [
    pastilla('#BDBFBB', 'Programado', obra ? 3 : 7), ...(obra ? usados.map(e => pastilla(COLOR_T[e], `Real · ${ESTADO[e]}`, 9)) : []),
    { columns: [{ canvas: [{ type: 'line', x1: 4, y1: 0, x2: 4, y2: 10, lineWidth: 1, lineColor: TINTA }], width: 12 }, { text: `Corte ${ddmmaa(corte)}`, fontSize: 6.8, color: '#6E716D', noWrap: true, width: 'auto' }], columnGap: 0, width: 'auto' },
  ], columnGap: 10 };

  // Parte de abajo (Andrés, 31 dic 2026), en diseño y en obra: los resúmenes globales y, debajo, a la izquierda el peso (diseño) o el
  // programado contra real por capítulo (obra); a la derecha, en obra, el avance total, y en los dos la ruta crítica con sus observaciones.
  const fijo = h => ({ width: 0.01, canvas: [{ type: 'line', x1: 0, y1: 0, x2: 0, y2: h, lineWidth: 0.01, lineColor: '#FFFFFF' }] });   // alto fijo del renglón
  const caja = (w, h) => ({ canvas: [{ type: 'rect', x: 0, y: 0, w, h, r: R, lineColor: '#E4E4E0', lineWidth: 0.8 }] });
  const titulo = (t, sub, w) => ({ columns: [fijo(22), { text: [caps(t, { color: TINTA }), { text: `   ${sub}`, fontSize: 7.5, color: GRIS_CAB }] }], margin: [w, 0, w, 0] });
  const enCaja = (w, h, contenido) => ({ width: w, stack: [caja(w, h), { stack: contenido, margin: [0, -h + 12, 0, 0] }] });
  const WD = W - TW - SEP;
  const azul = ['#00A3CB', '#00758F'];
  const pesoCap = c => c.actividades.reduce((t, a) => t + pesoDe(a), 0);
  const dd = d => `${d} día${d === 1 ? '' : 's'}`;

  // Ruta crítica: desde la actividad que termina de última hacia atrás, la que termina justo antes de que empiece la siguiente.
  // Holgura: los días libres entre su fin y el inicio de la siguiente (0 = un día de retraso corre la entrega). Luego, las demás con observación.
  const ruta = []; { let cur = [...acts].sort((a, b) => +dia(b.fin) - +dia(a.fin) || diasDe(b) - diasDe(a))[0];
    while (cur && ruta.length < 8) { ruta.unshift({ a: cur }); cur = acts.filter(a => +dia(a.fin) < +dia(cur.inicio)).sort((a, b) => +dia(b.fin) - +dia(a.fin) || diasDe(b) - diasDe(a))[0]; }
    ruta.forEach((r, i) => { const sig = ruta[i + 1]; r.holgura = sig ? Math.max(0, Math.round((+dia(sig.a.inicio) - +dia(r.a.fin)) / 864e5) - 1) : 0; r.ultima = !sig; }); }
  const conObs = acts.filter(a => a.observacion && !ruta.some(r => r.a === a)).map(a => ({ a, obs: true }));
  const renglones = [...ruta, ...conObs];
  const filaRuta = (r, i) => ({ unbreakable: true, columns: [fijo(32),
    { width: 18, text: String(i + 1), fontSize: 7.4, color: GRIS_CAB },
    { width: '*', stack: [
      { text: [{ text: r.a.nombre, font: 'Stolzl', bold: true, fontSize: 7.8 }, { text: `   ${ddmm(dia(r.a.inicio))} → ${ddmm(dia(r.a.fin))} · ${dd(diasDe(r.a))} · ${pct1(pesoDe(r.a))}`, fontSize: 6.8, color: GRIS_CAB }] },
      { text: r.a.observacion || (r.ultima ? 'Es la última: su fecha es la de entrega.' : r.holgura ? `Tiene ${dd(r.holgura)} de holgura antes de la siguiente.` : 'Sin holgura: un día de retraso corre la entrega final.'), fontSize: 7, color: r.a.observacion ? TINTA : '#6E716D', margin: [0, 1, 0, 0] },
    ] },
    { width: 58, text: r.obs ? 'Observación' : r.holgura ? `${r.holgura} d holgura` : 'Crítica', fontSize: 6.6, alignment: 'right', color: r.obs || r.holgura ? '#6E716D' : '#800000', noWrap: true },
  ], columnGap: 6, margin: [16, 0, 16, 0] });
  const rutaAlto = 12 + 22 + renglones.length * 32 + 10;
  const cajaRuta = h => enCaja(WD, h, [titulo('Ruta crítica y observaciones', 'las actividades que definen la fecha de entrega y las notas de cada una', 16), ...renglones.map(filaRuta)]);

  let izq, izqAlto, der;
  if (obra) {
    // Izquierda: cada capítulo con dos barras (gris: lo que debía llevar al corte; azul: lo que lleva), como el previsto contra ejecutado del presupuesto
    const bwc = TW - 24 - 150 - 70;
    const filaCap = c => { const e = ponderado(c.actividades, esperadoDe), av = ponderado(c.actividades, a => n(a.avance));
      return { unbreakable: true, columns: [fijo(26),
        { width: 150, stack: [{ text: c.nombre, fontSize: 8, noWrap: true }, { text: `Peso ${pct1(pesoCap(c))} · debía ${pct(e)}`, fontSize: 6.6, color: GRIS_CAB, noWrap: true }] },
        { width: bwc, canvas: [{ type: 'rect', x: 0, y: 4, w: bwc, h: 4, r: 2, color: '#ECECEA' }, ...(e > 0 ? [{ type: 'rect', x: 0, y: 4, w: Math.max(4, bwc * e), h: 4, r: 2, color: '#BDBDBA' }] : []),
          { type: 'rect', x: 0, y: 11, w: bwc, h: 4, r: 2, color: '#ECECEA' }, ...(av > 0 ? [{ type: 'rect', x: 0, y: 11, w: Math.max(4, bwc * av), h: 4, r: 2, linearGradient: azul }] : [])] },
        { width: 70, stack: [{ text: pct(av), font: 'Stolzl', bold: true, fontSize: 7.8, alignment: 'right', noWrap: true }, dif(av, e, { fontSize: 6.6, alignment: 'right' })] },
      ], columnGap: 0, margin: [12, 0, 12, 0] }; };
    // Derecha arriba: el avance total de la obra al corte
    const AH = 152, bt = WD - 48;
    const total = enCaja(WD, AH, [{ stack: [
      { text: [caps('Avance total de la obra al corte', { color: TINTA }), { text: `   ${ddmmaa(corte)}`, fontSize: 7.5, color: GRIS_CAB }] },
      { columns: [
        { width: 'auto', stack: [caps('Debía llevar', { fontSize: 5.8 }), { text: pct(espTot), font: 'StolzlLight', fontSize: 20, margin: [0, 3, 0, 0] }] },
        { width: 'auto', stack: [caps('Lleva', { fontSize: 5.8 }), { text: pct(realTot), font: 'StolzlLight', fontSize: 20, color: '#00758F', margin: [0, 3, 0, 0] }] },
        { width: 'auto', stack: [caps('Diferencia', { fontSize: 5.8 }), dif(realTot, espTot, { font: 'StolzlLight', fontSize: 20, margin: [0, 3, 0, 0] })] },
      ], columnGap: 36, margin: [0, 12, 0, 12] },
      { canvas: [
        { type: 'rect', x: 0, y: 0, w: bt, h: 9, r: 4.5, color: '#ECECEA' }, ...(espTot > 0 ? [{ type: 'rect', x: 0, y: 0, w: Math.max(9, bt * espTot), h: 9, r: 4.5, color: '#BDBDBA' }] : []),
        { type: 'rect', x: 0, y: 14, w: bt, h: 9, r: 4.5, color: '#ECECEA' }, ...(realTot > 0 ? [{ type: 'rect', x: 0, y: 14, w: Math.max(9, bt * realTot), h: 9, r: 4.5, linearGradient: azul }] : []),
        ...[0, 0.25, 0.5, 0.75, 1].map(t => ({ type: 'line', x1: bt * t, y1: 28, x2: bt * t, y2: 31, lineWidth: 0.6, lineColor: '#A9ABA7' })),
      ] },
      { columns: [0, 25, 50, 75, 100].map((t, i) => ({ text: `${t} %`, fontSize: 6, color: GRIS_CAB, noWrap: true, width: i % 4 ? bt / 4 : bt / 8, alignment: i === 0 ? 'left' : i === 4 ? 'right' : 'center' })), columnGap: 0, margin: [0, 2, 0, 0] },
      { text: 'gris: lo que debía llevar según lo programado · azul: lo que lleva en sitio · cada actividad pesa según sus días', fontSize: 6.4, color: GRIS_CAB, margin: [0, 8, 0, 0] },
    ], margin: [24, 2, 24, 0] }]);
    const capAlto = 12 + 22 + G.capitulos.length * 26 + 10;
    izqAlto = Math.max(capAlto, AH + 10 + rutaAlto - kh - 10);
    izq = enCaja(TW, izqAlto, [titulo('Programado contra real por capítulo', 'gris: debía llevar al corte · azul: real', 12), ...G.capitulos.map(filaCap)]);
    der = { width: WD, stack: [total, { text: '', margin: [0, 10, 0, 0] }, cajaRuta(kh + 10 + izqAlto - AH - 10)] };
  } else {
    // Izquierda: el peso de cada capítulo y las actividades que más pesan; derecha: la ruta crítica
    const topAct = [...acts].sort((a, b) => pesoDe(b) - pesoDe(a)).slice(0, 6);
    const bwd = TW - 24 - 170 - 50, maxP = Math.max(...topAct.map(pesoDe), ...G.capitulos.map(pesoCap));
    const barraPeso = (t, sub, p, fuerte) => ({ unbreakable: true, columns: [fijo(fuerte ? 18 : 25),
      { width: 170, stack: [{ text: t, fontSize: fuerte ? 8 : 7.6, ...(fuerte ? { font: 'Stolzl', bold: true } : {}), noWrap: true }, ...(sub ? [{ text: sub, fontSize: 6.2, color: GRIS_CAB, noWrap: true }] : [])] },
      { width: bwd, canvas: [{ type: 'rect', x: 0, y: 5, w: bwd, h: 5, r: 2.5, color: '#ECECEA' }, { type: 'rect', x: 0, y: 5, w: Math.max(5, bwd * p / maxP), h: 5, r: 2.5, ...(fuerte ? { linearGradient: azul } : { color: '#BDBDBA' }) }] },
      { width: 50, text: pct1(p), font: 'Stolzl', bold: fuerte, fontSize: 7.6, alignment: 'right', noWrap: true },
    ], columnGap: 0, margin: [12, 0, 12, 0] });
    const pesoAlto = 12 + 22 + G.capitulos.length * 18 + 10 + topAct.length * 25 + 10;
    izqAlto = Math.max(pesoAlto, rutaAlto - kh - 10);
    izq = enCaja(TW, izqAlto, [titulo('Peso de cada capítulo y de las actividades que más pesan', 'según sus días', 12),
      ...[...G.capitulos].sort((a, b) => pesoCap(b) - pesoCap(a)).map(c => barraPeso(c.nombre, '', pesoCap(c), true)),
      { canvas: [{ type: 'line', x1: 12, y1: 3, x2: TW - 12, y2: 3, lineWidth: 0.6, lineColor: LINEA, dash: { length: 1, space: 1.6 } }, { type: 'line', x1: 0, y1: 0, x2: 0, y2: 10, lineWidth: 0.01, lineColor: '#FFFFFF' }] },
      ...topAct.map(a => barraPeso(a.nombre, `${dd(diasDe(a))} · ${a.responsable || '—'}`, pesoDe(a), false))]);
    der = cajaRuta(kh + 10 + izqAlto);
  }
  // Los resúmenes globales van encima del recuadro de la izquierda; a la derecha, lo que sigue ocupa todo el alto
  const resumen = { unbreakable: true, margin: [0, 18, 0, 0], columns: [
    { width: TW, stack: [{ ...kpis, margin: [0, 0, 0, 10] }, izq] }, { width: SEP, text: '' }, der,
  ], columnGap: 0 };

  // Cierre de todos los documentos de regenerativo
  const despedida = { unbreakable: true, margin: [0, 26, 0, 0], columns: [
    { text: 'Atentos a su revisión y comentarios', font: 'Metronic', fontSize: 10.5, width: '*' },
    { width: 'auto', stack: [
      { text: 'Cordialmente', font: 'Metronic', bold: true, fontSize: 10.5, alignment: 'right' },
      { columns: [{ text: '', width: '*' }, { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 26, y2: 0, lineWidth: 1.5, lineColor: '#007590' }], width: 26 }], margin: [0, 22, 0, 8] },
      { text: 'Área de Proyectos', font: 'Stolzl', bold: true, fontSize: 13, alignment: 'right' },
      { columns: [{ text: '', width: '*' }, { ...firma(10), width: 'auto' }], columnGap: 0, margin: [0, 6, 0, 0] },
    ] },
  ] };

  const nCap = G.capitulos.length;
  const ALTO = 106 + 30 + HC + 4 + (nCap + 1) * CH + acts.length * FH + 40 + 26 + 120 + 104 + 18 + kh + 10 + izqAlto;
  return {
    pageSize: { width: ANCHO, height: ALTO },
    pageMargins: [MI, 106, MD, 104],
    header: membrete,
    info: { title: (o.nombre || `Programación ${o.codigo}`).replace(/\.pdf$/i, ''), author: 'regenerativo' },
    defaultStyle: { font: 'Stolzl', fontSize: 9, color: TINTA, lineHeight: 1.2 },
    footer: pag => ({ stack: [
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
    content: [datos, cabecera, ...filas, leyenda, resumen, despedida],
  };
}
