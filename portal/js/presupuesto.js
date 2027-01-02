// Presupuesto del encargo en el portal ⇄ Excel interno de la carpeta PRESUPUESTO (OneDrive).
// Todo lo que se cambia aquí se escribe en el Excel; los cálculos los hacen las fórmulas del Excel y se leen de vuelta.
// Solo administración y equipo: el cliente no ve el Excel interno, solo los PDF que se publiquen en PRESUPUESTO.
import * as D from './datos.js?v=422';
import { cop, esc, fecha } from './formato.js?v=422';
import { ico, btnIco } from './iconos.js?v=422';
import { vistaEjecutado, chip as chipEj } from './ejecutado.js?v=422';
import { datosGantt, conDetalle } from './modulos.js?v=422';
import { buscarEnPantalla, olvidarPantalla, mostrarEnPagina } from './buscador-local.js?v=422';
import { docPresupuesto } from './pdf-presupuesto.js?v=422';
import { pdfDeDefinicion } from './pdf.js?v=422';

const n = v => { const x = typeof v === 'number' ? v : Number(String(v ?? '').replace(/\./g, '').replace(',', '.')); return Number.isFinite(x) ? x : 0; };
// Cantidades y coeficientes: decimal con coma o punto (0,33 · 0.33). Precios: entero con punto de miles (43.200).
const dec = v => { if (typeof v === 'number') return v; const x = Number(String(v ?? '').trim().replace(/\s/g, '').replace(',', '.')); return Number.isFinite(x) ? x : 0; };
const num = v => (Math.round(n(v) * 100) / 100).toLocaleString('es-CO', { maximumFractionDigits: 2 });
const pctTxt = v => `${Math.round(n(v) * 1000) / 10} %`;
const cargando = t => `<p class="sub cargando-cli" role="status"><span class="giro" aria-hidden="true"></span>${t}</p>`;
const msg = e => (e && e.message) || String(e || 'Error');
// Unidades: vienen de la hoja LISTAS del Excel (UNIDADES); si el Excel es anterior, esta lista base
const UNIDADES_BASE = [['Un', 'Unidad', 'Cantidad'], ['Gl', 'Global', 'Cantidad'], ['Jgo', 'Juego', 'Cantidad'], ['Paso', 'Paso', 'Cantidad'],
  ['Ml', 'Metro lineal', 'Longitud'], ['M2', 'Metro cuadrado', 'Área'], ['M3', 'Metro cúbico', 'Volumen'], ['Lt', 'Litro', 'Volumen'], ['Gal', 'Galón', 'Volumen'],
  ['Kg', 'Kilogramo', 'Peso'], ['Vj', 'Viaje', 'Transporte'], ['Hr', 'Hora', 'Tiempo'], ['Día', 'Día', 'Tiempo'], ['Mes', 'Mes', 'Tiempo'],
  ['OF', 'Oficial', 'Mano de obra'], ['AY', 'Ayudante', 'Mano de obra']].map(([codigo, nombre, clase]) => ({ codigo, nombre, clase }));
// Busca la unidad de la lista: igual, o igual sin mayúsculas (UN → Un, GL → Gl, que es global)
const unidadDe = (l, v) => { const t = String(v ?? '').trim(); if (!t) return ''; const x = l.find(u => u.codigo === t) || l.find(u => u.codigo.toLowerCase() === t.toLowerCase()); return x ? x.codigo : t; };
function selUnidad(l, valor, attrs, vacio = '—') {
  const v = unidadDe(l, valor), clases = [...new Set(l.map(u => u.clase))];
  const fuera = v && !l.some(u => u.codigo === v) ? `<optgroup label="Sin clasificar"><option value="${esc(v)}" selected>${esc(v)}</option></optgroup>` : '';
  return `<select ${attrs}><option value="">${vacio}</option>${clases.map(c => `<optgroup label="${esc(c)}">${l.filter(u => u.clase === c).map(u => `<option value="${esc(u.codigo)}" ${u.codigo === v ? 'selected' : ''}>${esc(u.codigo)} · ${esc(u.nombre)}</option>`).join('')}</optgroup>`).join('')}${fuera}</select>`;
}

// Pestaña abierta por encargo: el refresco automático del portal vuelve a montar la vista y no debe devolverla a la general
const PESTANA = new Map();

export async function montarPresupuesto(ctx, el, { bajarBase64, alArchivo = () => {}, tipo = 'obra' }) {
  const { e, admin } = ctx;
  const T = tipo === 'diseno' ? 'diseno' : 'obra', NOM = T === 'diseno' ? 'PPTO DISEÑO' : 'PPTO OBRA', SOLO_EST = T === 'diseno';   // dos presupuestos por encargo, cada uno con su Excel
  const tabs = document.createElement('div');
  tabs.className = 'lv-seg coord-tabs'; tabs.setAttribute('role', 'tablist');   // se pone en la página solo cuando hay Excel (antes quedaba un punto suelto)
  let P = null, pestana = PESTANA.get(e.id) || 'general', capApu = '', uniApu = '';
  const unidades = () => (P?.unidades?.length ? P.unidades : UNIDADES_BASE);
  const pend = new Map();   // fila → {item, espacio, cant, borrar}
  const nuevos = [];        // ítems agregados sin guardar
  const sucio = () => pend.size > 0 || nuevos.length > 0;

  const cargar = async (accion = 'pres_leer') => {
    el.innerHTML = `<div class="ppto-cab"><h3>${NOM} (Excel)</h3></div>${cargando(accion === 'pres_crear' ? 'Creando el Excel del presupuesto desde la plantilla…' : 'Leyendo el Excel del presupuesto…')}`;
    try { P = await D.presupuesto(accion, { encargo_id: e.id, tipo: T }); pend.clear(); nuevos.length = 0; pintar(); }
    catch (err) { el.innerHTML = `<div class="ppto-cab"><h3>${NOM} (Excel)</h3></div><div class="error-cli" role="alert"><p class="sub">No se pudo leer el presupuesto: ${esc(msg(err))}</p><button type="button" class="btn sec mini" id="ppto-reint">Reintentar</button></div>`; $('#ppto-reint').onclick = () => cargar(); }
  };
  const $ = s => el.querySelector(s);
  const guardar = async (cuerpo, boton, aviso = 'Guardado en el Excel.') => {
    const t = boton?.innerHTML; if (boton) { boton.disabled = true; boton.textContent = 'Guardando en el Excel…'; }
    try { P = await D.presupuesto('pres_guardar', { encargo_id: e.id, tipo: T, ...cuerpo }); pend.clear(); nuevos.length = 0; pintar(); avisar(aviso); return true; }
    catch (err) { if (boton) { boton.disabled = false; boton.innerHTML = t; } alert('No se pudo guardar: ' + msg(err)); return false; }
  };
  const avisar = t => { const a = $('.ppto-aviso'); if (a) { a.textContent = t; setTimeout(() => { if (a.textContent === t) a.textContent = ''; }, 5000); } };

  function pintar() {
    if (P?.archivo) { if (!tabs.isConnected) el.before(tabs); } else tabs.remove();
    const R = P?.resumen || {}, d = P?.datos || {};
    const vacio = !(n(R.con_cantidad) > 0) && !(n(R.total) > 0);   // Excel sin ítems con cantidad: no se muestran totales en 0 ni se publica
    alArchivo(P?.archivo ? { ...P.archivo, vacio } : null);   // la barra del componente muestra si el Excel existe; su interruptor lo crea
    if (!P?.archivo) { el.remove(); return; }
    const aiu = (R.total || 0) - (R.capitulos || 0);
    const area = n(d.area);
    // Pestañas con la misma matriz que Coordinación: Presupuesto general · Por espacios · Por capítulos
    // PPTO DISEÑO es solo el estimado: no tiene ejecutado (Andrés, 28 dic 2026). Lo real se llena en PPTO OBRA.
    if (SOLO_EST && pestana === 'ejecutado') pestana = 'general';
    tabs.innerHTML = [['general', 'Presupuesto general', 'General'], ['espacios', 'Por espacios', 'Espacios'], ['capitulos', 'Por capítulos', 'Capítulos'], ...(SOLO_EST ? [] : [['ejecutado', 'Estimado vs ejecutado', 'Ejecutado']])]
      .map(([k, t, c]) => `<button type="button" role="tab" data-tab="${k}" class="${k === pestana ? 'activo' : ''}" aria-selected="${k === pestana}"><span class="t-largo">${t}</span><span class="t-corto">${c}</span></button>`).join('');
    const titulo = { general: 'Presupuesto general', espacios: 'Presupuesto por espacios', capitulos: 'Presupuesto por capítulos', ejecutado: 'Estimado vs ejecutado en obra', apu: 'Análisis de precios unitarios (APU)', datos: 'Datos, condiciones y listas' }[pestana];
    el.innerHTML = `<div class="ppto-cab"><div><h3>${titulo}</h3><span class="sub">${pestana === 'ejecutado' ? `Interno, el cliente no lo ve. Estimado y ejecutado viven en ${esc(P.archivo.nombre.replace(/\.xlsx$/i, ''))} (columnas P a V de la hoja PRESUPUESTO): se llena aquí o en el Excel.` : `${esc(P.archivo.nombre.replace(/\.xlsx$/i, ''))} · Excel interno, el cliente no lo ve`}</span></div>
        <div class="ppto-acc"><a class="acc-folder" href="${esc(P.archivo.web)}" target="_blank" rel="noopener" title="Abrir en Excel" aria-label="Abrir en Excel">${ico('excel')}</a>
          <button type="button" class="btn mini sec ${pestana === 'apu' ? 'activo' : ''}" data-tab="apu">APU</button>
          <button type="button" class="btn mini sec ${pestana === 'datos' ? 'activo' : ''}" data-tab="datos">Datos y listas</button></div></div>
      ${!['apu', 'datos', 'ejecutado'].includes(pestana) && vacio ? '<p class="sub ppto-vacio">Este Excel todavía no tiene ítems con cantidad. Escribe el código, el espacio y la cantidad aquí o en el Excel, y los totales aparecen solos.</p>' : ''}
      ${!['apu', 'datos', 'ejecutado'].includes(pestana) && !vacio ? `<div class="kpis ppto-kpis">
        <div class="kpi"><div class="et">Total capítulos</div><div class="va">${cop(R.capitulos)}</div><div class="su">Directos ${cop(R.directos)} · indirectos ${cop(R.indirectos)}</div></div>
        <div class="kpi"><div class="et" title="Administración, utilidad e IVA">Adm., utilidad e IVA</div><div class="va">${cop(aiu)}</div><div class="su">${pctTxt(d.administracion)} · ${pctTxt(d.utilidad)} · IVA ${pctTxt(d.iva)} de la utilidad</div></div>
        <div class="kpi"><div class="et">Total del encargo</div><div class="va">${cop(R.total)}</div><div class="su">${R.con_cantidad || 0} ítem${R.con_cantidad === 1 ? '' : 's'} con cantidad</div></div>
        <div class="kpi"><div class="et">Valor por m²</div><div class="va">${area ? cop(R.total / area) : '—'}</div><div class="su">${area ? `${num(area)} m² intervenidos` : 'Falta el área en Datos y porcentajes'}</div></div>
      </div>` : ''}
      <p class="aviso ppto-aviso" role="status" aria-live="polite"></p>
      <div class="ppto-cuerpo"></div>`;
    const ir = k => {
      if (k === pestana) return;
      if (pestana === 'general' && sucio() && !confirm('Hay cambios en los ítems sin guardar. ¿Salir sin guardarlos?')) return;
      if (pestana === 'general') { pend.clear(); nuevos.length = 0; }
      pestana = k; PESTANA.set(e.id, k); pintar();
    };
    [...tabs.querySelectorAll('[data-tab]'), ...el.querySelectorAll('[data-tab]')].forEach(b => b.onclick = () => ir(b.dataset.tab));
    olvidarPantalla();
    ({ general: vItems, capitulos: () => vGrupos('capitulos'), espacios: () => vGrupos('espacios'), apu: vApu, datos: vDatos, ejecutado: () => vistaEjecutado($('.ppto-cuerpo'), P, ctx) })[pestana]();
  }

  // PDF de la hoja (Andrés, 31 dic 2026): se elige Cliente o Interno y se descarga ahí mismo. Guarda el Excel con su versión y el PDF
  // en ZL_PUBLICACION INTERNA de la fase, como respaldo; no le llega nada al cliente. Cargarlo a su portal o enviarlo va en «Publicar».
  let pubSel = 'cliente';
  async function pdf(b) {
    const vista = b.dataset.pdf;
    const t = b.innerHTML; b.disabled = true; b.textContent = 'Armando PDF…';
    try {
      const ver = D.MODO_DEMO ? null : await D.presupuesto('version_guardar', { encargo_id: e.id, modulo: 'presupuesto', tipo: T });
      const r = await pdfPublicacion(e, vista, T, pubSel === 'cliente' ? 'pdf_cliente' : 'interna', ver?.v || '');
      bajarBase64(r.base64, r.nombre); avisar(`Listo: ${r.nombre}.`);
      listarPublicaciones(b.parentElement.querySelector('[data-pubs]'));
    } catch (err) { alert('No se pudo armar el PDF: ' + msg(err)); }
    b.disabled = false; b.innerHTML = t;
  }
  async function listarPublicaciones(el) {
    if (!el) return;
    try {
      const l = (await D.presupuesto('pres_publicaciones', { encargo_id: e.id, tipo: T }))?.documentos || [];
      // La última versión de lo elegido (cliente: la que está en su portal; interno: la última interna), con su fecha; se abre en OneDrive
      const vista = el.dataset.pubs || 'capitulos';
      const x = l.filter(y => y.publicacion === (pubSel === 'cliente' ? 'cliente' : 'interna') && y.vista === vista)[0];
      const v = x ? (x.nombre.match(/_v(\d{2,3})(?:_INTERNO|_PUBLICACION (?:CLIENTE|INTERNA))?\.pdf$/i) || [])[1] : '';
      el.innerHTML = x ? `<a href="${esc(x.web)}" target="_blank" rel="noopener">v${v || '?'} · ${esc(new Date(x.fecha).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }))}</a>` : (pubSel === 'cliente' ? 'sin publicar en el portal' : 'sin versión interna');
    } catch (_) { el.textContent = ''; }
  }
  // Condiciones técnicas y comerciales al final de la hoja, como en la propuesta económica (se cambian en Datos y condiciones)
  function condHtml() {
    const c = P.condiciones || {}, l = x => (x || []).map(y => y.texto).filter(t => t && !/^\[.*\]$/.test(t));
    const bloque = (t, x) => l(x).length ? `<h5>${t}</h5><ul>${l(x).map(y => `<li>${esc(y)}</li>`).join('')}</ul>` : '';
    const h = bloque('Técnicas', c.tecnicas) + bloque('Comerciales', c.comerciales);
    return h ? `<section class="hj-cond"><h4>Condiciones</h4><div>${h}</div></section>` : '';
  }

  // ---- Presupuesto general con la misma construcción del cronograma (referente TOTTO): ítems a la izquierda, agrupados por
  //      capítulo, con filtros en píldora; se toca un ítem y se abre su detalle (cantidad, espacio, APU, ejecutado y la actividad
  //      del cronograma de su capítulo); a la derecha el peso de cada capítulo (tocarlo filtra la lista). Todo se guarda en el Excel.
  const fP = { cap: '', esp: '', uni: '' };
  let selFila = null, gCache = null;
  function vItems() {
    const c = $('.ppto-cuerpo');
    const espacios = (P.espacios || []).map(x => x.nombre);
    const apuDe = cod => (P.apu || []).find(a => a.codigo === cod);
    const selEsp = (v, attr) => `<select ${attr} aria-label="Tipo de espacio"><option value="">—</option>${espacios.map(s => `<option ${s === v ? 'selected' : ''}>${esc(s)}</option>`).join('')}${v && !espacios.includes(v) ? `<option selected>${esc(v)}</option>` : ''}</select>`;
    const filas = (P.items || []).map(it => ({ ...it, ...(pend.get(it.fila) || {}) }));
    const opciones = (P.apu || []).map(a => `<option value="${esc(a.codigo)}">${esc(a.codigo)} · ${esc(a.descripcion.slice(0, 90))}</option>`).join('');
    const caps = [...new Set(filas.map(it => it.capitulo).filter(Boolean))];
    const unis = [...new Set(filas.map(it => it.unidad).filter(Boolean))];
    const esps = [...new Set(filas.map(it => it.espacio || 'General'))];
    const pill = (k, et, ops) => `<label class="cr-pill"><span>${et}</span><select data-pf="${k}"><option value="">Todos</option>${ops.map(o => `<option${fP[k] === o ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
    // Fila con la construcción de la tabla TOTTO: código en monoespaciado, descripción con su renglón gris (espacio), unidad, cantidad
    // (se cambia aquí mismo), valores y el estado del ejecutado en un chip. El espacio y quitar el ítem están en su detalle.
    const fila = it => { const b = it.borrar; return `<div class="ppto-fila pg-fila ${b ? 'borrada' : ''} ${pend.has(it.fila) ? 'cambiada' : ''}" data-fila="${it.fila}" data-cap="${esc(it.capitulo || '')}" data-esp="${esc(it.espacio || 'General')}" data-u="${esc(it.unidad || '')}">
          <span class="pg-cod" role="button" tabindex="-1" data-abrir>${esc(it.item)}</span>
          <span class="ppto-it" role="button" tabindex="0" data-abrir>${esc(it.descripcion || apuDe(it.item)?.descripcion || 'Código sin APU')}<span class="sub">${esc(it.espacio || 'General')}${it.obs ? ' · con observación' : ''}${b ? ' · se quita al guardar' : ''}</span></span>
          <span class="pg-u">${esc(it.unidad || '—')}</span>
          <span class="num"><input inputmode="decimal" data-cant value="${it.cant == null || it.cant === '' ? '' : String(it.cant).replace('.', ',')}" aria-label="Cantidad de ${esc(it.item)}"></span>
          <span class="num pg-vu">${cop(it.unitario)}</span>
          <span class="num"><b>${cop(pend.has(it.fila) ? n(it.cant) * n(it.unitario) : it.total)}</b></span>
          <span class="pg-est">${SOLO_EST ? '' : chipEj(it.ej?.estado || 'sin_registrar')}</span></div>`; };
    const porCap = caps.map(cp => ({ cap: cp, its: filas.filter(it => it.capitulo === cp) })).concat(filas.some(it => !it.capitulo) ? [{ cap: '', its: filas.filter(it => !it.capitulo) }] : []);
    const subCap = cp => { const x = (P.capitulos || []).find(y => y.titulo === cp); return x ? n(x.subtotal) : filas.filter(it => it.capitulo === cp).reduce((t, it) => t + n(it.total), 0); };
    const listaH = () => `<div class="cr-cab"><b>Ítems del presupuesto</b><span class="sub">toca un ítem para ver su detalle · cantidad y espacio se cambian aquí mismo</span></div>
      <div class="cr-filtros">${caps.length > 1 ? pill('cap', 'Capítulo', caps) : ''}${esps.length > 1 ? pill('esp', 'Espacio', esps) : ''}${unis.length > 1 ? pill('uni', 'Unidad', unis) : ''}<span class="cr-cuenta" data-pn></span></div>
      <div class="ppto-items pg-items">
        <div class="ppto-fila pg-fila cab"><span>Ítem</span><span>Descripción</span><span>Und</span><span class="num">Cant.</span><span class="num pg-vu">V/ unitario</span><span class="num">Total</span><span>${SOLO_EST ? '' : 'Ejecutado'}</span></div>
        ${porCap.map(g => `<div class="pg-grupo" data-g="${esc(g.cap)}"><span>${esc(g.cap || 'Sin capítulo')}</span><span class="num">${cop(subCap(g.cap))}</span></div>${g.its.map(fila).join('')}`).join('')}
        ${nuevos.map((it, i) => { const d = it.sin_apu ? { descripcion: it.descripcion, unidad: it.unidad, costo: it.unitario } : apuDe(it.item); return `<div class="ppto-fila pg-fila nueva" data-nuevo="${i}"><span class="pg-cod">${esc(it.sin_apu ? it.cap : it.item)}</span><span class="ppto-it">${esc(d?.descripcion || 'Código sin APU: escribe descripción y precio en el Excel')}<span class="sub">${esc(it.espacio || 'General')} · ${it.sin_apu ? 'sin APU · ' : ''}nuevo, sin guardar</span></span>
          <span class="pg-u">${esc(d?.unidad || '—')}</span><span class="num">${num(it.cant)}</span><span class="num pg-vu">${cop(d?.costo)}</span><span class="num">${cop(n(it.cant) * (d?.costo || 0))}</span>
          <span>${btnIco('borrar', 'Quitar', `data-quitar-nuevo="${i}"`)}</span></div>`; }).join('')}
        ${!filas.length && !nuevos.length ? '<p class="sub">Todavía no hay ítems. Agrega el primero aquí abajo.</p>' : ''}
      </div>`;
    const conTot = porCap.filter(g => g.cap && subCap(g.cap) > 0), maxC = Math.max(1, ...conTot.map(g => subCap(g.cap))), totC = conTot.reduce((t, g) => t + subCap(g.cap), 0) || 1;
    // Lado derecho como el referente TOTTO: presupuestado y ejecutado por capítulo (dos barras) y el estado del ejecutado (barra apilada)
    const ejCap = cp => filas.filter(it => it.capitulo === cp && it.ej?.estado && it.ej.estado !== 'sin_registrar').reduce((t, it) => t + n(it.ej.valor_ejec), 0);
    const hayEj = !SOLO_EST && filas.some(it => it.ej?.estado && it.ej.estado !== 'sin_registrar');
    const maxB = Math.max(maxC, ...conTot.map(g => ejCap(g.cap)));
    const lado = `<div class="cr-cab"><b>Peso de cada capítulo</b><span class="sub">toca un capítulo para ver solo sus ítems</span>${hayEj ? '<span class="pg-ley"><i class="e"></i>Presupuestado <i class="x"></i>Ejecutado</span>' : ''}</div>
      <div class="pg-caps">${conTot.sort((x, y) => subCap(y.cap) - subCap(x.cap)).map(g => { const ej = ejCap(g.cap); return `<button type="button" class="pg-cap${fP.cap === g.cap ? ' activo' : ''}" data-pcap="${esc(g.cap)}"><span class="nm">${esc(g.cap)}<small>${g.its.filter(it => n(it.cant) > 0).length} ítems · ${/indirect/i.test(g.its[0]?.grupo || '') ? 'indirecto' : 'directo'} · ${Math.round(subCap(g.cap) / totC * 1000) / 10} %</small></span>
        <span class="br"><i class="e${hayEj ? "" : " solo"}" style="width:${(subCap(g.cap) / maxB * 100).toFixed(1)}%"></i>${hayEj ? `<i class="x" style="width:${(ej / maxB * 100).toFixed(1)}%"></i>` : ''}</span><span class="vl">${cop(subCap(g.cap))}${hayEj ? `<small class="${ej > subCap(g.cap) ? 'mal' : ''}">${ej ? cop(ej) : 'sin ejecutado'}</small>` : ''}</span></button>`; }).join('') || '<p class="sub" style="padding:0 16px">Sin capítulos con valor todavía.</p>'}</div>`;
    const conCant = filas.filter(it => n(it.cant) > 0);
    const cuentaEj = ['ok', 'validar_aclaracion', 'validar_soporte', 'no_ejecutado', 'sin_registrar'].map(k => [k, conCant.filter(it => (it.ej?.estado || 'sin_registrar') === k)]);
    const COL = { ok: '#00758F', validar_aclaracion: '#00A3CB', validar_soporte: '#E7DCE3', no_ejecutado: '#1E221D', sin_registrar: '#D9D9D9' };
    const estadoEj = `<div class="cr-cab"><b>Estado del ejecutado</b><span class="sub">ítems con cantidad</span></div>
      <div class="pg-apilada" aria-hidden="true">${cuentaEj.filter(([, l]) => l.length).map(([k, l]) => `<i style="flex:${l.length};background:${COL[k]}"></i>`).join('')}</div>
      <ul class="pg-est-l">${cuentaEj.map(([k, l]) => `<li>${chipEj(k)}<b>${l.length}</b><span class="num">${cop(l.reduce((t, it) => t + n(it.total), 0))}</span></li>`).join('')}</ul>`;
    // Resumen económico (abajo, a todo el ancho): subtotales por capítulo y cierre, como el formato del Excel
    const R = P.resumen || {}, d0 = P.datos || {}, aiu0 = (R.total || 0) - (R.capitulos || 0), area0 = n(d0.area);
    const resumenEc = `<section class="cr-card pg-resumen"><div class="cr-cab"><b>Resumen económico</b><span class="sub">subtotales por capítulo y cierre, tal como quedan en el Excel</span></div>
      <div class="pg-rt cab"><span>Concepto</span><span class="num">Presupuestado</span><span class="num">%</span></div>
      ${[...conTot].sort((x, y) => (x.cap > y.cap ? 1 : -1)).map(g => `<div class="pg-rt"><span>${esc(g.cap)}</span><span class="num">${cop(subCap(g.cap))}</span><span class="num">${Math.round(subCap(g.cap) / (R.total || totC) * 1000) / 10} %</span></div>`).join('')}
      <div class="pg-rt sub-t"><span>Total capítulos</span><span class="num">${cop(R.capitulos)}</span><span class="num">${R.total ? Math.round(R.capitulos / R.total * 1000) / 10 + ' %' : '—'}</span></div>
      <div class="pg-rt"><span>Administración, utilidad e IVA</span><span class="num">${cop(aiu0)}</span><span class="num">${R.total ? Math.round(aiu0 / R.total * 1000) / 10 + ' %' : '—'}</span></div>
      <div class="pg-rt tot"><span>Total del encargo</span><span class="num">${cop(R.total)}</span><span class="num">100 %</span></div>
      ${area0 ? `<div class="pg-rt"><span>Valor por m² (${num(area0)} m²)</span><span class="num">${cop(R.total / area0)}</span><span class="num"></span></div>` : ''}</section>`;
    c.innerHTML = `<datalist id="ppto-cat">${opciones}</datalist>
      <div class="cr-obra pg-obra"><section class="cr-card cr-act" id="pg-act"></section><div class="pg-lado"><section class="cr-card">${lado}</section>${SOLO_EST ? '' : `<section class="cr-card pg-estado">${estadoEj}</section>`}</div></div>
      <div class="ppto-agregar"><label>Ítem de la base de precios<input list="ppto-cat" id="pn-item" placeholder="Busca por nombre o código (ej.: 2.1-1)" autocomplete="off"></label>
        <label>Tipo de espacio${selEsp('', 'id="pn-esp"')}</label>
        <label>Cantidad<input id="pn-cant" inputmode="decimal" placeholder="0"></label>
        <button type="button" class="btn sec" id="pn-mas">Agregar - desde APU</button>
        <button type="button" class="btn sec" id="pn-nuevo">Agregar - Nuevo APU</button>
        <button type="button" class="btn sec" id="pn-sin">Agregar - sin APU</button></div>
      <p class="sub ppto-ayuda">Un ítem que va en varios espacios se agrega una vez por espacio. Descripción, unidad y precio salen de la base de precios (APU); los cambias en la pestaña APU. Un ítem sin APU lleva su propio precio y va al final del Excel.</p>
      <div class="pie-ppto"${sucio() ? ' data-sin-guardar' : ''}><button type="button" class="btn" id="pi-guardar" ${sucio() ? '' : 'disabled'}>Guardar en el Excel</button>${sucio() ? `<span class="sub">${pend.size + nuevos.length} cambio${pend.size + nuevos.length === 1 ? '' : 's'} sin guardar</span>` : ''}</div>
      ${resumenEc}`;
    const caja = $('#pg-act');
    // Al cambiar una cantidad la lista se vuelve a pintar; el foco y lo que ya se escribió en la siguiente casilla se conservan
    const marca = (f, cambio) => { const it = P.items.find(x => x.fila === f); pend.set(f, { ...(pend.get(f) || { item: it.item, espacio: it.espacio, cant: it.cant }), ...cambio });
      setTimeout(() => { const a = document.activeElement, fila = a?.closest?.('[data-fila]')?.dataset.fila, enCant = !!a?.matches?.('[data-cant]'), val = a?.value, ps = a?.selectionStart;
        vItems();
        if (fila && enCant) { const n = document.querySelector(`[data-fila="${fila}"] [data-cant]`); if (n) { n.value = val; n.focus(); try { n.setSelectionRange(ps, ps); } catch (_) {} } } }, 0); };
    const aplicar = () => {
      let k = 0;
      caja.querySelectorAll('.pg-fila[data-fila]').forEach(r => { const v = (!fP.cap || r.dataset.cap === fP.cap) && (!fP.esp || r.dataset.esp === fP.esp) && (!fP.uni || r.dataset.u === fP.uni); r.hidden = !v; if (v) k++; });
      caja.querySelectorAll('.pg-grupo').forEach(g => { let x = g.nextElementSibling, alguna = false; while (x && x.matches('.pg-fila')) { if (!x.hidden) alguna = true; x = x.nextElementSibling; } g.hidden = !alguna; });
      const cn = caja.querySelector('[data-pn]'); if (cn) cn.textContent = `${k} de ${filas.length}`;
      c.querySelectorAll('[data-pcap]').forEach(b => b.classList.toggle('activo', b.dataset.pcap === fP.cap));
    };
    const montarLista = () => {
      caja.innerHTML = listaH();
      caja.querySelectorAll('[data-fila]').forEach(r => {
        const f = +r.dataset.fila;
        r.querySelector('[data-cant]').onchange = ev => marca(f, { cant: ev.target.value === '' ? '' : dec(ev.target.value) });
        r.querySelectorAll('[data-abrir]').forEach(ab => { ab.onclick = () => abrir(f); ab.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); abrir(f); } }; });
      });
      caja.querySelectorAll('[data-quitar-nuevo]').forEach(b => b.onclick = () => { nuevos.splice(+b.dataset.quitarNuevo, 1); vItems(); });
      caja.querySelectorAll('[data-pf]').forEach(s => s.onchange = () => { fP[s.dataset.pf] = s.value; aplicar(); });
      aplicar();
    };
    // El buscador de colores encuentra los ítems y abre su detalle
    buscarEnPantalla('el presupuesto', () => filas.map(it => ({ titulo: `${it.item} ${it.descripcion || apuDe(it.item)?.descripcion || ''}`, sub: [it.capitulo, it.espacio || 'General'].filter(Boolean).join(' · '),
      texto: it.obs || '', ir: () => { abrir(it.fila); caja.scrollIntoView({ behavior: 'smooth', block: 'start' }); } })));
    // Detalle del ítem: como la actividad del cronograma
    const abrir = f => {
      const it = filas.find(x => x.fila === f); if (!it) return; selFila = f;
      const a = apuDe(it.item), cap = (P.capitulos || []).find(y => y.titulo === it.capitulo), sc = subCap(it.capitulo);
      const ej = it.ej, ESTA = { ok: 'OK', validar_aclaracion: 'Validar · aclaración', validar_soporte: 'Validar · sin soporte', no_ejecutado: 'No ejecutado', sin_registrar: 'Sin registrar' };
      const lineas = (l, t) => l?.length ? `<div class="cr-ptr pg-apu-t"><span>${t}</span><span></span><span></span><span></span></div>${l.map(x => `<div class="cr-ptr"><span>${esc(x.insumo)}<small>${esc(x.unidad || '')} · coef. ${num(x.coef)}</small></span><span>${cop(x.precio)}</span><span>${cop(x.total)}</span><span></span></div>`).join('')}` : '';
      caja.innerHTML = `<div class="cr-det">
        <div class="cr-det-cab"><div><div class="cr-miga">${esc(it.capitulo || 'Sin capítulo')}${it.grupo ? ' · ' + esc(it.grupo) : ''}</div>
          <h3><span>${esc(it.item)}</span> ${esc(it.descripcion || a?.descripcion || '')}</h3>
          <div class="cr-chips"><span class="cr-peso">${esc(it.espacio || 'General')}</span>${it.unidad ? `<span class="cr-peso">${esc(it.unidad)}</span>` : ''}${it.contratista ? `<span class="cr-peso">${esc(it.contratista)}</span>` : ''}</div></div>
          <button type="button" class="cr-x" aria-label="Cerrar el detalle y volver a la lista">×</button></div>
        <div class="cr-mini">
          <div><span class="et">Cantidad</span><b>${it.cant == null || it.cant === '' ? '—' : num(it.cant)} ${esc(it.unidad || '')}</b><small>${pend.has(f) ? 'cambio sin guardar' : 'en el Excel'}</small></div>
          <div><span class="et">Valor unitario</span><b>${cop(it.unitario)}</b><small>${a ? 'sale del APU ' + esc(a.codigo) : 'sin APU'}</small></div>
          <div><span class="et">Total</span><b>${cop(it.total)}</b><small>${sc ? Math.round(n(it.total) / sc * 1000) / 10 + ' % del capítulo' : '—'}</small></div></div>
        <div class="cr-guardar"><label class="cr-pill"><span>Espacio</span>${selEsp(it.espacio, 'id="pg-esp"')}</label><label class="cr-pill"><span>Cantidad</span><input id="pg-cant" inputmode="decimal" value="${it.cant == null || it.cant === '' ? '' : String(it.cant).replace('.', ',')}" aria-label="Cantidad"></label>
          <button type="button" class="btn mini sec" id="pg-quitar">${it.borrar ? 'Recuperar ítem' : 'Quitar ítem'}</button></div>
        ${it.obs ? `<div class="cr-bloque"><span class="et">Observaciones del presupuesto</span><p>${esc(it.obs)}</p></div>` : ''}
        ${SOLO_EST ? '' : `<div class="cr-bloque"><span class="et">Ejecutado en obra</span>${ej && ej.estado && ej.estado !== 'sin_registrar' ? `<p>${ESTA[ej.estado] || ej.estado} · ${ej.cant_ejec != null ? num(ej.cant_ejec) + ' ' + esc(it.unidad || '') : '—'} · ${ej.valor_ejec != null ? cop(ej.valor_ejec) : '—'}${ej.observacion ? ` · «${esc(ej.observacion)}»` : ''}</p>` : '<p class="sub">Sin registrar. Se registra en Estimado vs ejecutado.</p>'}</div>`}
        <div class="cr-sec-t"><b>Actividad del cronograma</b><span class="sub">del mismo capítulo</span></div><div id="pg-crono" style="padding:0 16px"><p class="sub">Buscando en el cronograma…</p></div>
        <div class="cr-sec-t"><b>Análisis de precio (APU)</b><span class="sub">${a ? esc(a.codigo) + ' · ' + esc(a.unidad || '') : 'este código no tiene APU'}</span></div>
        ${a ? `<div style="padding:0 16px"><div class="cr-ptab"><div class="cr-pth"><span>Insumo</span><span>Precio</span><span>Total</span><span></span></div>${lineas(a.mp, 'Materia prima')}${lineas(a.mo, 'Mano de obra')}
          <div class="cr-ptr cr-ptot"><span>Valor unitario</span><span></span><span>${cop(a.costo)}</span><span></span></div></div></div>` : ''}
      </div>`;
      caja.querySelector('.cr-x').onclick = () => { selFila = null; montarLista(); };
      $('#pg-esp').onchange = ev => marca(f, { espacio: ev.target.value });
      $('#pg-cant').onchange = ev => marca(f, { cant: ev.target.value === '' ? '' : dec(ev.target.value) });
      $('#pg-quitar').onclick = () => marca(f, { borrar: !(pend.get(f)?.borrar) });
      // Cruce con el cronograma por el capítulo
      if (!gCache) gCache = datosGantt(ctx).then(async g => { await conDetalle(ctx, g).catch(() => {}); return g; }).catch(() => null);
      gCache.then(g => { const el = $('#pg-crono'); if (!el || selFila !== f) return;
        const cod = String(it.capitulo || '').match(/^\d+(\.\d+)*/)?.[0];
        const acts = (g?.filas || []).filter(t => t.capitulo && (t.capitulo === it.capitulo || (cod && String(t.capitulo).startsWith(cod + ' '))));
        el.innerHTML = acts.length ? `<ul class="cr-docs">${acts.map(t => `<li><span>${esc(t.nombre)}<small>${fecha(t.inicio_esperado)} → ${fecha(t.finEsp)} · avance ${Math.round(Number(t.avance) * 100)} %</small></span><span class="chip-t t-${t.estado}"><i></i>${{ sin_iniciar: 'Sin iniciar', retrasada: 'Retrasada', en_curso: 'En curso', en_curso_retraso: 'En curso con retraso', fin_antes: 'Finalizada antes', fin_tiempo: 'Finalizada a tiempo', fin_retraso: 'Finalizada con retraso' }[t.estado]}</span></li>`).join('')}</ul>`
          : '<p class="sub">Ninguna actividad del cronograma tiene este capítulo. Se asigna en Programación, en el detalle de la actividad.</p>'; });
    };
    if (selFila && filas.some(x => x.fila === selFila)) abrir(selFila); else montarLista();
    c.querySelectorAll('[data-pcap]').forEach(b => b.onclick = () => { fP.cap = fP.cap === b.dataset.pcap ? '' : b.dataset.pcap; if (selFila) { selFila = null; montarLista(); } else { const s = caja.querySelector('[data-pf="cap"]'); if (s) s.value = fP.cap; aplicar(); } });
    $('#pn-mas').onclick = () => {
      const cod = $('#pn-item').value.trim().split(/\s|·/)[0];
      if (!/^\d+(\.\d+)*-\d+$/.test(cod)) { alert('Escribe un código como 2.1-1 (o elígelo de la lista).'); return; }
      nuevos.push({ item: cod, espacio: $('#pn-esp').value, cant: dec($('#pn-cant').value) || '' }); vItems();
      setTimeout(() => $('#pn-item')?.focus(), 30);
    };
    // Ítem sin APU (Andrés, 31 dic 2026): descripción, unidad y precio propios; capítulo, espacio y cantidad. En el Excel va al final.
    $('#pn-nuevo').onclick = () => modalApu(null);   // los tres botones de ítems (Andrés, 31 dic 2026): desde APU, Nuevo APU, sin APU
    $('#pn-sin').onclick = () => {
      const fondo = document.createElement('div'); fondo.className = 'modal-fondo';
      const capsOpc = (P.capitulos || []).map(x => `<option value="${esc(x.codigo)}">${esc(x.titulo)}</option>`).join('');
      fondo.innerHTML = `<form class="modal modal-apu"><h2>Agregar - sin APU</h2>
        <p class="sub">El ítem va al final del Excel con su propio precio, sin análisis de precio. Su código sale solo del capítulo.</p>
        <label>Capítulo<select name="cap" required><option value="">Elige el capítulo</option>${capsOpc}</select></label>
        <label>Descripción<textarea name="descripcion" rows="2" required></textarea></label>
        <label class="apu-und">Unidad${selUnidad(unidades(), 'Un', 'name="unidad" required')}</label>
        <label>Valor unitario<input name="unitario" inputmode="numeric" placeholder="0" required></label>
        <label>Tipo de espacio${selEsp('', 'name="espacio"')}</label>
        <label>Cantidad<input name="cant" inputmode="decimal" placeholder="0"></label>
        <div class="pie-modal"><button class="btn" type="submit">Agregar</button><button type="button" class="btn sec" data-cerrar>Cancelar</button></div></form>`;
      document.body.appendChild(fondo);
      const f = fondo.querySelector('form'), cerrar = () => fondo.remove();
      fondo.onclick = ev => { if (ev.target === fondo) cerrar(); };
      f.querySelector('[data-cerrar]').onclick = cerrar;
      f.onsubmit = ev => { ev.preventDefault();
        const v = Object.fromEntries(new FormData(f)), pu = Number(String(v.unitario).replace(/\D/g, ''));
        if (!pu) { alert('Escribe el valor unitario.'); return; }
        nuevos.push({ sin_apu: true, item: '', cap: v.cap, descripcion: v.descripcion.trim(), unidad: v.unidad, unitario: pu, espacio: v.espacio, cant: dec(v.cant) || '' });
        cerrar(); vItems(); };
      f.querySelector('select[name="cap"]').focus();
    };
    $('#pi-guardar').onclick = ev => guardar({ items: [...[...pend.entries()].map(([fila, v]) => ({ fila, ...v })), ...nuevos] }, ev.currentTarget, 'Ítems guardados en el Excel. Totales recalculados.');
  }

  // ---- Por espacios / por capítulos: la hoja del cliente, aquí mismo (igual que CLIENTE ESPACIOS / CLIENTE CAPITULOS) ----
  function vGrupos(tipo) {
    const c = $('.ppto-cuerpo'), d = P.datos || {};
    const conCant = (P.items || []).filter(it => n(it.cant) > 0);
    const esp = it => it.espacio || 'General';
    const grupos = tipo === 'capitulos'
      ? (P.capitulos || []).map(x => ({ cod: x.codigo, nombre: x.nombre || x.titulo, subtotal: x.subtotal, items: conCant.filter(it => it.capitulo === x.titulo) }))
      : [...(P.espacios || []).map(x => x.nombre), ...new Set(conCant.map(esp))].filter((v, i, a) => a.indexOf(v) === i)
          .map(nom => { const items = conCant.filter(it => esp(it) === nom); const x = (P.espacios || []).find(y => y.nombre === nom); return { cod: '', nombre: nom, subtotal: x ? x.subtotal : items.reduce((t, it) => t + n(it.total), 0), items }; });
    const llenos = grupos.filter(g => g.items.length);
    const fila = it => `<div class="hj-fila" data-u="${esc(it.unidad)}" data-t="${esc(`${it.item} ${it.descripcion} ${it.espacio} ${it.capitulo}`.toLowerCase())}"><span class="hj-it">${esc(it.item)}</span><span class="hj-desc">${esc(it.descripcion)}<span class="sub">${tipo === 'capitulos' ? esc(esp(it)) : esc(it.capitulo)}</span></span>
      <span class="hj-un">${esc(it.unidad)}</span><span class="num hj-cant">${num(it.cant)}</span><span class="num hj-vu">${cop(it.unitario)}</span><span class="num hj-vt">${cop(it.total)}</span></div>`;
    const totalG = llenos.reduce((t, g) => t + n(g.subtotal), 0) || 1;
    const maxG = Math.max(1, ...llenos.map(g => n(g.subtotal)));
    const barras = llenos.length ? `<section class="ppto-barras"><div class="ppto-barras-cab"><b>Peso de cada ${tipo === 'capitulos' ? 'capítulo' : 'espacio'}</b><span class="sub">costo directo · toca una barra para ir a sus ítems</span></div>
      ${[...llenos].sort((a, b) => n(b.subtotal) - n(a.subtotal)).map(g => `<button type="button" class="ppto-barra" data-ir="${esc(g.nombre)}"><span class="bnm">${esc(g.nombre)}<small>${g.items.length} ítem${g.items.length === 1 ? '' : 's'}</small></span>
        <span class="btr"><i style="width:${(n(g.subtotal) / maxG * 100).toFixed(1)}%"></i></span><span class="bpc">${cop(g.subtotal)}<small>${Math.round(n(g.subtotal) / totalG * 1000) / 10} %</small></span></button>`).join('')}</section>` : '';
    const unis = [...new Set(conCant.map(it => it.unidad).filter(Boolean))];
    const filtros = conCant.length ? `<div class="ppto-filtros">${unis.length > 1 ? `<select data-fu aria-label="Unidad"><option value="">Todas las unidades</option>${unis.map(u => `<option>${esc(u)}</option>`).join('')}</select>` : ''}<span class="sub" data-fn>${conCant.length} ítem${conCant.length === 1 ? '' : 's'}</span></div>` : '';
    c.innerHTML = barras + filtros + `<div class="ppto-hoja-acc"><span class="lv-seg" role="tablist" aria-label="Versión del PDF">${[['cliente', 'Cliente'], ['interno', 'Interno']].map(([k, nn]) => `<button type="button" role="tab" data-pubsel="${k}" aria-selected="${pubSel === k}"${pubSel === k ? ' class="activo"' : ''}>${nn}</button>`).join('')}</span>
  <button type="button" class="btn sec" data-pdf="${tipo}">${ico('descargar')} PDF</button>
  <span class="sub ppto-pubs" data-pubs="${tipo}"></span>
</div>
      <article class="ppto-hoja">
        <header class="hj-cab"><span>Presupuesto de obra ${tipo === 'capitulos' ? 'por capítulos' : 'por espacios'}</span><span>${esc(d.codigo || '')}</span><span>${esc(d.fecha || '')}</span></header>
        <h4 class="hj-titulo">${esc(d.encargo || e.nombre || '')}</h4>
        <p class="hj-fase">Fase ${T === 'diseno' ? 'diseño' : 'obra'}</p>
        <dl class="hj-datos"><div><dt>Cliente</dt><dd>${esc(d.cliente || '—')}</dd></div><div><dt>Encargo</dt><dd>${esc(d.codigo || '—')}</dd></div>
          <div><dt>Contacto del encargo</dt><dd>${esc(d.contacto || '—')}</dd></div><div><dt>Área intervenida</dt><dd>${n(d.area) ? num(d.area) + ' m²' : '—'}</dd></div></dl>
        <div class="hj-tabla">
          <div class="hj-fila hj-th"><span>Ítem</span><span>Descripción</span><span>Unidad</span><span class="num">Cant.</span><span class="num hj-vu">Valor unitario</span><span class="num">Valor total</span></div>
          ${llenos.length ? llenos.map(g => `<div class="hj-grupo" data-g="${esc(g.nombre)}"><span>${g.cod ? esc(g.cod) + ' ' : ''}${esc(g.nombre)}</span></div>${g.items.map(fila).join('')}
            <div class="hj-sub"><span>Subtotal ${esc(g.nombre)}</span><span class="num">${cop(g.subtotal)}</span></div>`).join('')
            : `<p class="sub hj-vacio">Todavía no hay ítems con cantidad. Agrégalos en Presupuesto general y aquí se arma solo, ${tipo === 'capitulos' ? 'capítulo por capítulo' : 'espacio por espacio'}.</p>`}
        </div>
        <div class="ppto-cierre">${(P.totales || []).map(t => `<div class="${t.tipo === 'CT' ? 'total' : t.tipo === 'CS' ? 'sub-total' : ''}"><span>${esc(t.texto)}</span><span class="num">${cop(t.valor)}</span></div>`).join('')}</div>
        ${condHtml()}
      </article>
      <p class="sub ppto-ayuda">Es la hoja ${tipo === 'capitulos' ? 'CLIENTE CAPITULOS' : 'CLIENTE ESPACIOS'} del Excel. El PDF sale de ahí mismo, con las condiciones del encargo.</p>`;
    c.querySelector('[data-pdf]').onclick = ev => pdf(ev.currentTarget);
    c.querySelectorAll('[data-pubsel]').forEach(b => b.onclick = () => {
      pubSel = b.dataset.pubsel;
      c.querySelectorAll('[data-pubsel]').forEach(x => { x.setAttribute('aria-selected', String(x === b)); x.classList.toggle('activo', x === b); });
      listarPublicaciones(c.querySelector('[data-pubs]'));
    });
    listarPublicaciones(c.querySelector('[data-pubs]'));
    c.querySelectorAll('[data-ir]').forEach(b => b.onclick = () => { const g = [...c.querySelectorAll('.hj-grupo')].find(x => x.dataset.g === b.dataset.ir); if (g) g.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    const fu = c.querySelector('[data-fu]'), fn = c.querySelector('[data-fn]');
    const filtrar = () => {
      const u = fu?.value || ''; let k = 0;
      c.querySelectorAll('.hj-fila[data-t]').forEach(r => { const ver = !u || r.dataset.u === u; r.hidden = !ver; if (ver) k++; });
      // un grupo sin filas visibles se oculta con su subtotal
      c.querySelectorAll('.hj-grupo').forEach(g => { let x = g.nextElementSibling, alguna = false; while (x && !x.classList.contains('hj-sub')) { if (x.matches('.hj-fila') && !x.hidden) alguna = true; x = x.nextElementSibling; } g.hidden = !alguna; if (x) x.hidden = !alguna; });
      if (fn) fn.textContent = u ? `${k} de ${conCant.length} ítems` : `${conCant.length} ítem${conCant.length === 1 ? '' : 's'}`;
    };
    if (fu) fu.onchange = filtrar;
    buscarEnPantalla(tipo === 'capitulos' ? 'el presupuesto por capítulos' : 'el presupuesto por espacios', () => [...c.querySelectorAll('.hj-fila[data-t]')].map(r => ({
      titulo: `${r.querySelector('.hj-it')?.textContent || ''} ${r.querySelector('.hj-desc')?.firstChild?.textContent || ''}`, sub: r.querySelector('.hj-desc .sub')?.textContent || '',
      ir: () => { if (r.hidden && fu) { fu.value = ''; filtrar(); } mostrarEnPagina(r); } })));
  }

  // ---- APU: ver y ajustar cada análisis de precio; crear uno nuevo ----
  function vApu() {
    const c = $('.ppto-cuerpo');
    const caps = [...new Set((P.apu || []).map(a => a.capitulo).filter(Boolean))];
    const l = (P.apu || []).filter(a => (!capApu || a.capitulo === capApu) && (!uniApu || unidadDe(unidades(), a.unidad) === uniApu));
    const usados = new Set((P.items || []).filter(it => n(it.cant) > 0).map(it => it.item));
    c.innerHTML = `<div class="ppto-apu-filtros"><select id="apu-cap" aria-label="Capítulo"><option value="">Todos los capítulos</option>${caps.map(x => `<option ${x === capApu ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>
        ${selUnidad(unidades(), uniApu, 'id="apu-uni" aria-label="Unidad"', 'Todas las unidades')}
      <button type="button" class="btn" id="apu-nuevo">Agregar - Nuevo APU</button></div>
      <p class="sub">${l.length} de ${P.apu.length} APU · el costo incluye materia prima, mano de obra y el ajuste a la centena</p>
      <ul class="ppto-lista ppto-apus">${l.slice(0, 200).map(a => `<li class="clic" data-apu="${esc(a.codigo)}" tabindex="0"><span><b>${esc(a.codigo)}</b> ${esc(a.descripcion)}<span class="sub">${esc(a.capitulo)} · ${esc(a.unidad)}${usados.has(a.codigo) ? ' · en el presupuesto' : ''}</span></span><span class="num">${cop(a.costo)}</span></li>`).join('')}</ul>`;
    $('#apu-cap').onchange = ev => { capApu = ev.target.value; vApu(); };
    $('#apu-uni').onchange = ev => { uniApu = ev.target.value; vApu(); };
    $('#apu-nuevo').onclick = () => modalApu(null);
    c.querySelectorAll('[data-apu]').forEach(li => { const abrir = () => modalApu(P.apu.find(a => a.codigo === li.dataset.apu)); li.onclick = abrir; li.onkeydown = ev => { if (ev.key === 'Enter') abrir(); }; });
    // Todos los APU, también los que no caben en la lista: el buscador de colores abre el que se busque
    buscarEnPantalla('los APU', () => (P.apu || []).map(a => ({ titulo: `${a.codigo} ${a.descripcion || ''}`, sub: [a.capitulo, a.unidad].filter(Boolean).join(' · '), ir: () => modalApu(a) })));
  }

  function modalApu(a) {
    const nuevo = !a;
    const vacio = () => ({ insumo: '', unidad: '', coef: 0, precio: 0 });
    const mp = nuevo ? Array.from({ length: 5 }, vacio) : a.mp.map(s => ({ ...s }));
    const mo = nuevo ? Array.from({ length: 5 }, vacio) : a.mo.map(s => ({ ...s }));
    const fondo = document.createElement('div'); fondo.className = 'modal-fondo';
    const filaIns = (s, k, i) => `<div class="apu-ins" data-k="${k}" data-i="${i}"><input data-c="insumo" value="${esc(s.insumo)}" placeholder="Insumo" aria-label="Insumo">
      ${selUnidad(unidades(), s.unidad, 'data-c="unidad" aria-label="Unidad"')}<input data-c="coef" inputmode="decimal" value="${s.coef ? String(s.coef).replace('.', ',') : ''}" placeholder="0" aria-label="Cantidad (coeficiente)">
      <input data-c="precio" inputmode="numeric" value="${s.precio ? Math.round(s.precio).toLocaleString('es-CO') : ''}" placeholder="0" aria-label="Precio unitario"><span class="num" data-tot>${cop(n(s.coef) * n(s.precio))}</span>
      ${!nuevo && s.fila ? btnIco('borrar', 'Quitar línea', `data-quitar="${k}" data-fila="${s.fila}"`) : '<span></span>'}</div>`;
    const capsOpc = (P.capitulos || []).map(x => `<option value="${esc(x.codigo)}">${esc(x.titulo)}</option>`).join('');
    fondo.innerHTML = `<form class="modal modal-apu"><h2>${nuevo ? 'Nuevo APU' : `APU ${esc(a.codigo)}`}</h2>
      <p class="sub">${nuevo ? 'Se agrega al final de su hoja de APU en el Excel, con las mismas fórmulas. Su código sale solo.' : `${esc(a.capitulo)} · hoja ${esc(a.hoja)}, fila ${a.fila}`}</p>
      ${nuevo ? `<label>Capítulo<select name="capitulo" required><option value="">Elige el capítulo</option>${capsOpc}<option value="+">+ Capítulo nuevo…</option></select></label>
        <div class="apu-capnuevo" hidden><label>Código del capítulo<input name="cap_codigo" placeholder="Ej.: 2.15"></label><label>Nombre<input name="cap_nombre"></label>
          <label>Grupo<select name="cap_grupo"><option>OBRA CIVIL</option><option>REDES ELECTRICAS</option><option>INDIRECTOS</option></select></label></div>` : ''}
      <label>Descripción<textarea name="descripcion" rows="2" required>${esc(a?.descripcion || '')}</textarea></label>
      <label class="apu-und">Unidad${selUnidad(unidades(), a?.unidad || 'Un', 'name="unidad" required')}</label>
      <h3>Materia prima</h3><div class="apu-ins cab"><span>Insumo</span><span>Unidad</span><span>Cant.</span><span>Precio</span><span class="num">Total</span><span></span></div>${mp.map((s, i) => filaIns(s, 'mp', i)).join('')}
      ${!nuevo ? '<p class="apu-mas"><button type="button" class="btn sec mini" data-mas="mp">+ Línea de materia prima</button></p>' : ''}
      <h3>Mano de obra</h3><div class="apu-ins cab"><span>Insumo</span><span>Unidad</span><span>Cant.</span><span>Precio</span><span class="num">Total</span><span></span></div>${mo.map((s, i) => filaIns(s, 'mo', i)).join('')}
      ${!nuevo ? '<p class="apu-mas"><button type="button" class="btn sec mini" data-mas="mo">+ Línea de mano de obra</button></p>' : ''}
      <div class="apu-total"><span>Costo del APU (con ajuste a la centena)</span><b data-costo></b></div>
      ${!nuevo && (P.items || []).some(it => it.item === a.codigo && n(it.cant) > 0) ? '<p class="sub">Este APU está en el presupuesto: al guardar, sus ítems se recalculan con el costo nuevo.</p>' : ''}
      <div class="aviso" data-aviso></div>
      <div class="pie-modal"><button class="btn" type="submit">${nuevo ? 'Crear APU en el Excel' : 'Guardar en el Excel'}</button><button type="button" class="btn sec" data-cerrar>Cancelar</button>${!nuevo && !(P.items || []).some(it => it.item === a.codigo) ? '<button type="button" class="btn sec peligro" data-borrar-apu>Borrar APU</button>' : ''}</div></form>`;
    document.body.appendChild(fondo);
    const f = fondo.querySelector('form');
    const leer = () => { const out = { mp: mp.map(s => ({ ...s })), mo: mo.map(s => ({ ...s })) };
      fondo.querySelectorAll('.apu-ins[data-k]').forEach(r => { const s = out[r.dataset.k][+r.dataset.i]; r.querySelectorAll('[data-c]').forEach(i => { s[i.dataset.c] = i.dataset.c === 'coef' ? dec(i.value) : i.dataset.c === 'precio' ? n(i.value) : i.value.trim(); }); }); return out; };
    const recalcular = () => { const x = leer(); let t = 0;
      fondo.querySelectorAll('.apu-ins[data-k]').forEach(r => { const s = x[r.dataset.k][+r.dataset.i]; const v = n(s.coef) * n(s.precio); t += v; r.querySelector('[data-tot]').textContent = cop(v); });
      fondo.querySelector('[data-costo]').textContent = cop(Math.ceil(t / 100) * 100); };
    recalcular();
    f.addEventListener('input', recalcular);
    const sc = f.querySelector('[name=capitulo]'); if (sc) sc.onchange = () => { f.querySelector('.apu-capnuevo').hidden = sc.value !== '+'; };
    fondo.querySelector('[data-cerrar]').onclick = () => fondo.remove();
    // Agregar o quitar líneas y borrar el APU: se guarda lo escrito y luego se hace el cambio en el Excel (sin tope de 5 líneas)
    const editados = () => { const x = leer(); return [{ hoja: a.hoja, fila: a.fila, codigo: a.codigo, descripcion: f.descripcion.value.trim(), unidad: f.unidad.value.trim(), mp: x.mp, mo: x.mo }]; };
    const operar = async (apu_op, boton, aviso) => {
      if (await guardar({ apu: editados(), apu_op }, boton, aviso)) { fondo.remove(); const a2 = (P.apu || []).find(z => z.codigo === a.codigo); if (a2) modalApu(a2); }
    };
    if (!nuevo) {
      fondo.querySelectorAll('[data-mas]').forEach(b => b.onclick = () => operar({ hoja: a.hoja, codigo: a.codigo, accion: 'agregar', tipo: b.dataset.mas, insumo: {} }, b, 'Línea agregada en el Excel.'));
      fondo.querySelectorAll('[data-quitar]').forEach(b => b.onclick = () => operar({ hoja: a.hoja, codigo: a.codigo, accion: 'quitar', tipo: b.dataset.quitar, fila_insumo: +b.dataset.fila }, b, 'Línea quitada del Excel.'));
      const bb = fondo.querySelector('[data-borrar-apu]');
      if (bb) bb.onclick = async () => { if (!confirm(`¿Borrar el APU ${a.codigo} del Excel?`)) return; if (await guardar({ apu_op: { hoja: a.hoja, codigo: a.codigo, accion: 'borrar' } }, bb, `APU ${a.codigo} borrado del Excel.`)) fondo.remove(); };
    }
    f.onsubmit = async ev => {
      ev.preventDefault();
      const x = leer(), b = f.querySelector('[type=submit]');
      const base = { descripcion: f.descripcion.value.trim(), unidad: f.unidad.value.trim() };
      let cuerpo;
      if (nuevo) {
        let cap = sc.value, capitulo_nuevo = null;
        if (cap === '+') { cap = f.cap_codigo.value.trim(); capitulo_nuevo = { codigo: cap, nombre: f.cap_nombre.value.trim(), grupo: f.cap_grupo.value }; }
        if (!cap) { fondo.querySelector('[data-aviso]').textContent = 'Elige el capítulo.'; return; }
        cuerpo = { ...(capitulo_nuevo ? { capitulo_nuevo } : {}), apu_nuevo: { capitulo: cap, ...base, mp: x.mp, mo: x.mo } };
      } else cuerpo = { apu: [{ hoja: a.hoja, fila: a.fila, codigo: a.codigo, ...base, mp: x.mp, mo: x.mo }] };
      const antes = new Set((P.apu || []).map(z => z.codigo));
      if (await guardar(cuerpo, b, nuevo ? 'APU creado en el Excel.' : `APU ${a.codigo} guardado en el Excel. Totales recalculados.`)) {
        fondo.remove();
        if (nuevo) { const c2 = (P.apu || []).find(z => !antes.has(z.codigo)); if (c2) avisar(`APU ${c2.codigo} creado en el Excel. Ya lo puedes usar en Ítems.`); }
      }
    };
  }

  // ---- Todo lo que antes solo se cambiaba en el Excel: condiciones del documento, capítulos, tipos de espacio y unidades ----
  const GRUPOS = ['OBRA CIVIL', 'REDES ELECTRICAS', 'INDIRECTOS'];
  function listasHtml() {
    const cond = P.condiciones || {};
    const linea = x => x.editable
      ? `<label class="ppto-cond"><textarea data-cond="${x.fila}" rows="2" aria-label="Condición">${esc(x.texto)}</textarea></label>`
      : `<p class="ppto-cond fija">${esc(x.texto)}<span class="sub">Sale de Validez, Tiempo de ejecución o Plan de pagos.</span></p>`;
    const caps = (P.capitulos || []).map(x => `<div class="ppto-lfila" data-cap="${x.fila}" data-cod="${esc(x.codigo)}"><b>${esc(x.codigo)}</b>
      <input data-c="nombre" value="${esc(x.nombre)}" aria-label="Nombre del capítulo"><select data-c="grupo" aria-label="Grupo">${GRUPOS.map(g => `<option ${g === x.grupo ? 'selected' : ''}>${g}</option>`).join('')}</select>
      <button type="button" class="btn sec mini" data-acc="guardar">Guardar</button>${btnIco('borrar', 'Borrar capítulo', 'data-acc="borrar"')}</div>`).join('');
    const esps = (P.espacios || []).map(x => `<div class="ppto-lfila" data-esp="${esc(x.nombre)}"><input data-c="nombre" value="${esc(x.nombre)}" aria-label="Tipo de espacio">
      <span class="sub">${x.items || 0} ítem${x.items === 1 ? '' : 's'}</span><button type="button" class="btn sec mini" data-acc="guardar">Guardar</button>${btnIco('borrar', 'Borrar espacio', 'data-acc="borrar"')}</div>`).join('');
    const unis = (P.unidades || []).map(x => `<div class="ppto-lfila" data-uni="${esc(x.codigo)}"><b>${esc(x.codigo)}</b><input data-c="nombre" value="${esc(x.nombre)}" aria-label="Nombre de la unidad">
      <input data-c="clase" value="${esc(x.clase)}" aria-label="Clase"><button type="button" class="btn sec mini" data-acc="guardar">Guardar</button>${btnIco('borrar', 'Borrar unidad', 'data-acc="borrar"')}</div>`).join('');
    return `<section class="ppto-listas">
      <div class="ppto-datos-g"><h4>Condiciones del documento</h4><p class="sub">Van al final del presupuesto, como en la propuesta económica.</p>
        <h5>Técnicas</h5>${(cond.tecnicas || []).map(linea).join('')}<h5>Comerciales</h5>${(cond.comerciales || []).map(linea).join('')}
        <div class="pie-ppto"><button type="button" class="btn" data-guardar-cond>Guardar condiciones</button></div></div>
      <div class="ppto-datos-g"><h4>Capítulos</h4><p class="sub">Un capítulo con ítems o APU no se puede borrar.</p>${caps}
        <div class="ppto-lfila nueva" data-cap-nuevo><input data-c="codigo" placeholder="Código, ej.: 2.15" aria-label="Código"><input data-c="nombre" placeholder="Nombre" aria-label="Nombre">
          <select data-c="grupo" aria-label="Grupo">${GRUPOS.map(g => `<option>${g}</option>`).join('')}</select><button type="button" class="btn sec mini" data-acc="crear">Agregar</button></div></div>
      <div class="ppto-datos-g"><h4>Tipos de espacio</h4><p class="sub">Al cambiar un nombre, cambia también en sus ítems. Un espacio con ítems no se puede borrar.</p>${esps}
        <div class="ppto-lfila nueva" data-esp-nuevo><input data-c="nombre" placeholder="Espacio nuevo" aria-label="Espacio nuevo"><button type="button" class="btn sec mini" data-acc="crear">Agregar</button></div></div>
      <div class="ppto-datos-g"><h4>Unidades</h4><p class="sub">Una unidad que use un APU no se puede borrar.</p>${unis}
        <div class="ppto-lfila nueva" data-uni-nueva><input data-c="codigo" placeholder="Abreviatura" aria-label="Abreviatura"><input data-c="nombre" placeholder="Nombre" aria-label="Nombre">
          <input data-c="clase" placeholder="Clase" aria-label="Clase"><button type="button" class="btn sec mini" data-acc="crear">Agregar</button></div></div>
    </section>`;
  }
  function activarListas(c) {
    const v = (f, k) => f.querySelector(`[data-c="${k}"]`)?.value.trim() || '';
    c.querySelector('[data-guardar-cond]')?.addEventListener('click', ev => {
      const condiciones = [...c.querySelectorAll('[data-cond]')].map(t => ({ fila: +t.dataset.cond, texto: t.value.trim() }));
      guardar({ condiciones }, ev.currentTarget, 'Condiciones guardadas en el Excel.');
    });
    c.querySelectorAll('.ppto-lfila').forEach(f => f.querySelectorAll('[data-acc]').forEach(b => b.onclick = async () => {
      const acc = b.dataset.acc;
      if (acc === 'borrar' && !confirm('¿Borrarlo de la lista del Excel?')) return;
      if (f.dataset.cap) guardar({ capitulo_editar: { fila: +f.dataset.cap, codigo: f.dataset.cod, nombre: v(f, 'nombre'), grupo: v(f, 'grupo'), borrar: acc === 'borrar' } }, b, acc === 'borrar' ? 'Capítulo borrado.' : 'Capítulo guardado: cambia en APU, presupuesto y documentos.');
      else if (f.hasAttribute('data-cap-nuevo')) { if (!v(f, 'codigo') || !v(f, 'nombre')) return alert('Escribe el código y el nombre del capítulo.'); guardar({ capitulo_nuevo: { codigo: v(f, 'codigo'), nombre: v(f, 'nombre'), grupo: v(f, 'grupo') } }, b, 'Capítulo agregado.'); }
      else if (f.dataset.esp != null) guardar({ espacio: { antes: f.dataset.esp, nombre: v(f, 'nombre'), borrar: acc === 'borrar' } }, b, acc === 'borrar' ? 'Espacio borrado.' : 'Espacio guardado.');
      else if (f.hasAttribute('data-esp-nuevo')) { if (!v(f, 'nombre')) return; guardar({ espacio: { nuevo: true, nombre: v(f, 'nombre') } }, b, 'Espacio agregado.'); }
      else if (f.dataset.uni) guardar({ unidad: { codigo: f.dataset.uni, nombre: v(f, 'nombre'), clase: v(f, 'clase'), borrar: acc === 'borrar' } }, b, acc === 'borrar' ? 'Unidad borrada.' : 'Unidad guardada.');
      else if (f.hasAttribute('data-uni-nueva')) { if (!v(f, 'codigo')) return; guardar({ unidad: { nuevo: true, codigo: v(f, 'codigo'), nombre: v(f, 'nombre'), clase: v(f, 'clase') } }, b, 'Unidad agregada.'); }
    }));
  }

  // ---- Datos del encargo, condiciones y porcentajes del cierre (hoja DATOS) ----
  function vDatos() {
    const c = $('.ppto-cuerpo'), d = P.datos || {};
    const campo = (k, t, tipo = 'text', extra = '') => `<label>${t}<input name="${k}" ${tipo === 'num' ? 'inputmode="decimal"' : ''} value="${esc(d[k] ?? '')}" ${extra}></label>`;
    const pct = (k, t) => `<label>${t} (%)<input name="${k}" inputmode="decimal" value="${d[k] != null && d[k] !== '' ? Math.round(n(d[k]) * 1000) / 10 : ''}"></label>`;
    c.innerHTML = `<form class="ppto-datos">
      <div class="ppto-datos-g"><h4>Encargo</h4>${campo('codigo', 'Código')}${campo('encargo', 'Nombre del encargo')}${campo('servicio', 'Servicio')}${campo('cliente', 'Cliente')}
        ${campo('contacto', 'Contacto (correo · teléfono)')}${campo('ubicacion', 'Ubicación')}${campo('area', 'Área intervenida (m²)', 'num')}${campo('fecha', 'Fecha (AAAA MM DD)')}</div>
      <div class="ppto-datos-g"><h4>Condiciones</h4>${campo('validez', 'Validez de la oferta (días)', 'num')}${campo('tiempo', 'Tiempo de ejecución (días)', 'num')}
        <label>Plan de pagos<textarea name="plan_pagos" rows="2">${esc(d.plan_pagos || '')}</textarea></label>
        <h4>Cierre</h4>${pct('administracion', 'Administración e imprevistos')}${pct('utilidad', 'Utilidad')}${pct('iva', 'IVA sobre la utilidad')}</div>
      <div class="pie-ppto"><button class="btn" type="submit">Guardar en el Excel</button></div></form>
      ${listasHtml()}
      <p class="sub ppto-plantillas" id="ppto-plantillas">Buscando las plantillas…</p>`;
    activarListas(c);
    // De qué plantillas (v00) salen los presupuestos y cronogramas nuevos
    D.presupuesto('plantillas', { encargo_id: e.id }).then(r => { const el = $('#ppto-plantillas'); if (el) el.textContent = r?.presupuesto || r?.programacion ? `Los presupuestos y cronogramas nuevos salen de ${[r.presupuesto, r.programacion].filter(Boolean).map(x => x.replace(/\.xlsx$/i, '')).join(' y ')}.` : 'No encontré las plantillas en REG  I  GESTION DOCUMENTAL.'; }).catch(() => { const el = $('#ppto-plantillas'); if (el) el.textContent = ''; });
    const f = c.querySelector('form');
    f.onsubmit = ev => {
      ev.preventDefault();
      const datos = {}; new FormData(f).forEach((v, k) => { if (String(v) !== String(k in d && d[k] != null ? (['administracion', 'utilidad', 'iva'].includes(k) ? Math.round(n(d[k]) * 1000) / 10 : d[k]) : '')) datos[k] = v; });
      for (const k of ['area', 'validez', 'tiempo', 'administracion', 'utilidad', 'iva']) if (k in datos && String(datos[k]).trim() !== '' && /^[\d\s.,]+$/.test(String(datos[k]))) datos[k] = dec(datos[k]);
      for (const k of ['administracion', 'utilidad', 'iva']) if (typeof datos[k] === 'number') datos[k] = datos[k] / 100;   // el Excel guarda la fracción (10 % → 0,1)
      if (!Object.keys(datos).length) { avisar('No hay cambios.'); return; }
      guardar({ datos }, f.querySelector('[type=submit]'), 'Datos y porcentajes guardados en el Excel.');
    };
  }

  await cargar();
}

// Arma el PDF de una vista (capítulos o espacios) con la versión que le toca a esa publicación (interna o cliente)
const hoyDoc = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' }).replaceAll('-', ' ');
// destino: dónde queda guardado el PDF, para la ruta del pie: 'portal' (DOC _ CLIENTE), 'enviado' (DOC _ ENV) o 'interna' (ZL_PUBLICACION INTERNA de la fase)
export async function armarPdfPresupuesto(e, P, tipo, vista, publicacion, versionExcel = '', destino = 'interna') {
  // Con la versión del Excel guardado en el Drive (Publicar cliente / interno) el PDF lleva esa misma; sin ella, la siguiente publicada
  let version = versionExcel;
  if (!version) {
    const pubs = (await D.presupuesto('pres_publicaciones', { encargo_id: e.id, tipo }).catch(() => null))?.documentos || [];
    const k = Math.max(0, ...pubs.filter(x => x.publicacion === publicacion && x.vista === vista).map(x => Number((x.nombre.match(/_v(\d{1,3})(?:_INTERNO|_PUBLICACION (?:CLIENTE|INTERNA))?\.pdf$/i) || [])[1]) || 0)) + 1;
    version = `v${String(k).padStart(2, '0')}`;
  }
  const fecha = hoyDoc(), d = P?.datos || {};
  // Sin el nombre del proyecto (Andrés, 31 dic 2026): AAMMDD_REGPE_26018_PPTO DISEÑO POR CAPITULOS_v01(_INTERNO).pdf
  const nombre = `${fecha.replaceAll(' ', '').slice(2)}_${e.codigo}_${tipo === 'diseno' ? 'PPTO DISEÑO' : 'PPTO OBRA'} POR ${vista === 'espacios' ? 'ESPACIOS' : 'CAPITULOS'}_${version}${publicacion === 'interna' ? '_INTERNO' : ''}.pdf`;
  const def = docPresupuesto(P, { tipo: vista, encargo: d.encargo || e.nombre, codigo: d.codigo || e.codigo, cliente: d.cliente || e.cliente?.nombre, version, fecha, nombre,
    publicacion: publicacion === 'cliente' ? 'Publicación cliente' : 'Publicación interna', fase: tipo === 'diseno' ? 'PPTO DISEÑO' : 'PPTO OBRA',
    ruta: [D.carpetaEncargo(e), ...(destino === 'enviado' ? ['DOC _ ENV'] : destino === 'portal' ? ['PRESUPUESTO', 'DOC _ CLIENTE'] : ['PRESUPUESTO', tipo === 'diseno' ? 'FASE DISEÑO' : 'FASE OBRA', 'ZL_PUBLICACION INTERNA'])].join(' _ '),
    autor: await D.autorPdf(), generado: D.momentoPdf() });
  return { base64: await pdfDeDefinicion(def), nombre, version };
}

// ---- Publicar al cliente (barra del componente): estado y publicación ----
// Estado: versión publicada (v01, v02… del último PDF en PRESUPUESTO), su fecha y si el Excel cambió después.
export const estadoPublicacion = (e, tipo = 'obra') => D.presupuesto('pres_cliente', { encargo_id: e.id, tipo, solo_version: true });
// Publica: deja en PRESUPUESTO el PDF de la vista elegida (por capítulos o por espacios) con la versión siguiente y guarda las cifras
// de esa versión para la vista del cliente. Los datos que siguen como en la plantilla ([CORREO · TELÉFONO]…) se dejan vacíos antes.
export async function publicarPresupuesto(e, vista, tipo = 'obra', version = '') {
  const P = await D.presupuesto('pres_leer', { encargo_id: e.id, tipo });
  const marcas = Object.entries(P?.datos || {}).filter(([, v]) => /^\s*\[[^\]]*\]\s*$/.test(String(v ?? '')));
  if (marcas.length) await D.presupuesto('pres_guardar', { encargo_id: e.id, tipo, datos: Object.fromEntries(marcas.map(([k]) => [k, ''])) });
  const P2 = marcas.length ? await D.presupuesto('pres_leer', { encargo_id: e.id, tipo }) : P;
  const pdf = await armarPdfPresupuesto(e, P2, tipo, vista, 'cliente', version, 'portal');
  const r = await D.presupuesto('pres_pdf_guardar', { encargo_id: e.id, tipo, vista, publicacion: 'cliente', base64: pdf.base64, version });
  if (!r?.nombre) throw new Error('El PDF no quedó en la carpeta PRESUPUESTO.');
  await D.presupuesto('pres_cliente', { encargo_id: e.id, tipo }).catch(() => {});
  return { nombre: r.nombre, v: r.v };
}

// Publicar cliente › Generar PDF ('pdf_cliente', sin cargarlo al portal) y Publicar interno ('interna'): los dos quedan en
// PRESUPUESTO/FASE …/ZL_PUBLICACION INTERNA, oculta al cliente. Lleva la versión del Excel guardado en el Drive y queda guardado; devuelve el PDF para descargarlo.
export async function pdfPublicacion(e, vista, tipo, publicacion, version) {
  const P = await D.presupuesto('pres_leer', { encargo_id: e.id, tipo });
  const pdf = await armarPdfPresupuesto(e, P, tipo, vista, publicacion === 'interna' ? 'interna' : 'cliente', version);
  const g = await D.presupuesto('pres_pdf_guardar', { encargo_id: e.id, tipo, vista, publicacion, base64: pdf.base64, version });
  return { base64: pdf.base64, nombre: g?.nombre || pdf.nombre, v: g?.v || version };
}

// PDF del cliente para enviarlo por correo: se arma con la versión del Excel, sin guardarlo; si el envío sale, se guarda en DOC _ ENV
export async function pdfParaEnviar(e, vista, tipo, version) {
  const P = await D.presupuesto('pres_leer', { encargo_id: e.id, tipo });
  const pdf = await armarPdfPresupuesto(e, P, tipo, vista, 'cliente', version, 'enviado');
  return { base64: pdf.base64, nombre: pdf.nombre };
}
