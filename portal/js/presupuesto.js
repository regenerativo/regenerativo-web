// Presupuesto del encargo en el portal ⇄ Excel interno de la carpeta PRESUPUESTO (OneDrive).
// Todo lo que se cambia aquí se escribe en el Excel; los cálculos los hacen las fórmulas del Excel y se leen de vuelta.
// Solo administración y equipo: el cliente no ve el Excel interno, solo los PDF que se publiquen en PRESUPUESTO.
import * as D from './datos.js?v=292';
import { cop, esc, fecha } from './formato.js?v=292';
import { ico } from './iconos.js?v=292';
import { vistaEjecutado } from './ejecutado.js?v=292';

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

export async function montarPresupuesto(ctx, el, { bajarBase64 }) {
  const { e, admin } = ctx;
  const tabs = document.createElement('div');
  tabs.className = 'lv-seg coord-tabs'; tabs.setAttribute('role', 'tablist'); tabs.hidden = true;
  el.before(tabs);
  let P = null, pestana = 'general', filtroApu = '', capApu = '', uniApu = '';
  const unidades = () => (P?.unidades?.length ? P.unidades : UNIDADES_BASE);
  const pend = new Map();   // fila → {item, espacio, cant, borrar}
  const nuevos = [];        // ítems agregados sin guardar
  const sucio = () => pend.size > 0 || nuevos.length > 0;

  const cargar = async (accion = 'pres_leer') => {
    el.innerHTML = `<div class="ppto-cab"><h3>Presupuesto</h3></div>${cargando(accion === 'pres_crear' ? 'Creando el Excel del presupuesto desde la plantilla…' : 'Leyendo el Excel del presupuesto…')}`;
    try { P = await D.presupuesto(accion, { encargo_id: e.id }); pend.clear(); nuevos.length = 0; pintar(); }
    catch (err) { el.innerHTML = `<div class="ppto-cab"><h3>Presupuesto</h3></div><div class="error-cli" role="alert"><p class="sub">No se pudo leer el presupuesto: ${esc(msg(err))}</p><button type="button" class="btn sec mini" id="ppto-reint">Reintentar</button></div>`; $('#ppto-reint').onclick = () => cargar(); }
  };
  const $ = s => el.querySelector(s);
  const guardar = async (cuerpo, boton, aviso = 'Guardado en el Excel.') => {
    const t = boton?.innerHTML; if (boton) { boton.disabled = true; boton.textContent = 'Guardando en el Excel…'; }
    try { P = await D.presupuesto('pres_guardar', { encargo_id: e.id, ...cuerpo }); pend.clear(); nuevos.length = 0; pintar(); avisar(aviso); return true; }
    catch (err) { if (boton) { boton.disabled = false; boton.innerHTML = t; } alert('No se pudo guardar: ' + msg(err)); return false; }
  };
  const avisar = t => { const a = $('.ppto-aviso'); if (a) { a.textContent = t; setTimeout(() => { if (a.textContent === t) a.textContent = ''; }, 5000); } };

  function pintar() {
    tabs.hidden = !P?.archivo;
    if (!P?.archivo) {
      el.innerHTML = `<div class="ppto-cab"><h3>Presupuesto</h3></div>
        <p class="sub">Este encargo todavía no tiene presupuesto. Se crea en la carpeta PRESUPUESTO desde la plantilla de REG I GESTION DOCUMENTAL, con los datos del encargo ya puestos.</p>
        <button type="button" class="btn" id="ppto-crear">Crear presupuesto desde la plantilla</button>`;
      $('#ppto-crear').onclick = () => cargar('pres_crear');
      return;
    }
    const R = P.resumen || {}, d = P.datos || {};
    const aiu = (R.total || 0) - (R.capitulos || 0);
    const area = n(d.area);
    // Pestañas con la misma matriz que Coordinación: Presupuesto general · Por espacios · Por capítulos
    const cuenta = { general: R.con_cantidad || 0, espacios: (P.espacios || []).filter(x => x.items > 0).length, capitulos: (P.capitulos || []).filter(x => x.items > 0).length, ejecutado: 0 };
    tabs.innerHTML = [['general', 'Presupuesto general', 'General'], ['espacios', 'Por espacios', 'Espacios'], ['capitulos', 'Por capítulos', 'Capítulos'], ['ejecutado', 'Estimado vs ejecutado', 'Ejecutado']]
      .map(([k, t, c]) => `<button type="button" role="tab" data-tab="${k}" class="${k === pestana ? 'activo' : ''}" aria-selected="${k === pestana}"><span class="t-largo">${t}</span><span class="t-corto">${c}</span>${cuenta[k] ? ` <i>${cuenta[k]}</i>` : ''}</button>`).join('');
    const titulo = { general: 'Presupuesto general', espacios: 'Presupuesto por espacios', capitulos: 'Presupuesto por capítulos', ejecutado: 'Estimado vs ejecutado en obra', apu: 'Análisis de precios unitarios (APU)', datos: 'Datos y cierre' }[pestana];
    el.innerHTML = `<div class="ppto-cab"><div><h3>${titulo}</h3><span class="sub">${pestana === 'ejecutado' ? `Interno, el cliente no lo ve. Estimado y ejecutado viven en ${esc(P.archivo.nombre.replace(/\.xlsx$/i, ''))} (columnas P a V de la hoja PRESUPUESTO): se llena aquí o en el Excel.` : `${esc(P.archivo.nombre.replace(/\.xlsx$/i, ''))} · Excel interno, el cliente no lo ve`}</span></div>
        <div class="ppto-acc"><a class="btn mini sec" href="${esc(P.archivo.web)}" target="_blank" rel="noopener">Abrir en Excel ↗</a>
          <button type="button" class="btn mini sec ${pestana === 'apu' ? 'activo' : ''}" data-tab="apu">APU</button>
          <button type="button" class="btn mini sec ${pestana === 'datos' ? 'activo' : ''}" data-tab="datos">Datos y cierre</button></div></div>
      ${!['apu', 'datos', 'ejecutado'].includes(pestana) ? `<div class="kpis ppto-kpis">
        <div class="kpi"><div class="et">Total capítulos</div><div class="va">${cop(R.capitulos)}</div><div class="su">Directos ${cop(R.directos)} · indirectos ${cop(R.indirectos)}</div></div>
        <div class="kpi"><div class="et">Administración, utilidad e IVA</div><div class="va">${cop(aiu)}</div><div class="su">${pctTxt(d.administracion)} · ${pctTxt(d.utilidad)} · IVA ${pctTxt(d.iva)} de la utilidad</div></div>
        <div class="kpi"><div class="et">Total del encargo</div><div class="va">${cop(R.total)}</div><div class="su">${R.con_cantidad || 0} ítem${R.con_cantidad === 1 ? '' : 's'} con cantidad</div></div>
        <div class="kpi"><div class="et">Valor por m²</div><div class="va">${area ? cop(R.total / area) : '—'}</div><div class="su">${area ? `${num(area)} m² intervenidos` : 'Falta el área en Datos y cierre'}</div></div>
      </div>` : ''}
      <p class="aviso ppto-aviso" role="status" aria-live="polite"></p>
      <div class="ppto-cuerpo"></div>`;
    const ir = k => {
      if (k === pestana) return;
      if (pestana === 'general' && sucio() && !confirm('Hay cambios en los ítems sin guardar. ¿Salir sin guardarlos?')) return;
      if (pestana === 'general') { pend.clear(); nuevos.length = 0; }
      pestana = k; pintar();
    };
    [...tabs.querySelectorAll('[data-tab]'), ...el.querySelectorAll('[data-tab]')].forEach(b => b.onclick = () => ir(b.dataset.tab));
    ({ general: vItems, capitulos: () => vGrupos('capitulos'), espacios: () => vGrupos('espacios'), apu: vApu, datos: vDatos, ejecutado: () => vistaEjecutado($('.ppto-cuerpo'), P, ctx) })[pestana]();
  }

  async function pdf(b) {
    const t = b.innerHTML; b.disabled = true; b.textContent = 'Armando PDF…';
    const publicar = !!$('#ppto-pub')?.checked;
    try {
      const r = await D.presupuesto('pres_pdf', { encargo_id: e.id, vista: b.dataset.pdf, publicar });
      bajarBase64(r.base64, r.nombre);
      avisar(r.publicado ? `Listo: ${r.nombre} quedó también en PRESUPUESTO y el cliente lo ve en Documentos.` : `Listo: ${r.nombre}.`);
    } catch (err) { alert('No se pudo armar el PDF: ' + msg(err)); }
    b.disabled = false; b.innerHTML = t;
  }

  // ---- Ítems: código (del catálogo de APU), tipo de espacio y cantidad; lo demás lo calcula el Excel ----
  function vItems() {
    const c = $('.ppto-cuerpo');
    const espacios = (P.espacios || []).map(x => x.nombre);
    const apuDe = cod => (P.apu || []).find(a => a.codigo === cod);
    const selEsp = (v, attr) => `<select ${attr} aria-label="Tipo de espacio"><option value="">—</option>${espacios.map(s => `<option ${s === v ? 'selected' : ''}>${esc(s)}</option>`).join('')}${v && !espacios.includes(v) ? `<option selected>${esc(v)}</option>` : ''}</select>`;
    const filas = (P.items || []).map(it => ({ ...it, ...(pend.get(it.fila) || {}) }));
    const opciones = (P.apu || []).map(a => `<option value="${esc(a.codigo)}">${esc(a.codigo)} · ${esc(a.descripcion.slice(0, 90))}</option>`).join('');
    c.innerHTML = `<datalist id="ppto-cat">${opciones}</datalist>
      <div class="ppto-items">
        <div class="ppto-fila cab"><span>Ítem</span><span>Espacio</span><span class="num">Cant.</span><span class="num">V/ unitario</span><span class="num">Total</span><span></span></div>
        ${filas.map(it => { const b = it.borrar; return `<div class="ppto-fila ${b ? 'borrada' : ''} ${pend.has(it.fila) ? 'cambiada' : ''}" data-fila="${it.fila}">
          <span class="ppto-it"><b>${esc(it.item)}</b> ${esc(it.descripcion || apuDe(it.item)?.descripcion || 'Código sin APU')}<span class="sub">${esc(it.capitulo || '')}${it.unidad ? ' · ' + esc(it.unidad) : ''}</span></span>
          <span>${selEsp(it.espacio, 'data-esp')}</span>
          <span class="num"><input inputmode="decimal" data-cant value="${it.cant == null || it.cant === '' ? '' : String(it.cant).replace('.', ',')}" aria-label="Cantidad"></span>
          <span class="num">${cop(it.unitario)}</span>
          <span class="num"><b>${cop(it.total)}</b></span>
          <span><button type="button" class="btn mini sec ico" data-borrar title="${b ? 'Recuperar' : 'Quitar'} este ítem" aria-label="${b ? 'Recuperar' : 'Quitar'} este ítem">${b ? '↺' : '×'}</button></span></div>`; }).join('')}
        ${nuevos.map((it, i) => `<div class="ppto-fila nueva" data-nuevo="${i}"><span class="ppto-it"><b>${esc(it.item)}</b> ${esc(apuDe(it.item)?.descripcion || 'Código sin APU: escribe descripción y precio en el Excel')}<span class="sub">Nuevo, sin guardar</span></span>
          <span>${esc(it.espacio || '—')}</span><span class="num">${num(it.cant)}</span><span class="num">${cop(apuDe(it.item)?.costo)}</span><span class="num">${cop(n(it.cant) * (apuDe(it.item)?.costo || 0))}</span>
          <span><button type="button" class="btn mini sec ico" data-quitar-nuevo="${i}" aria-label="Quitar">×</button></span></div>`).join('')}
        ${!filas.length && !nuevos.length ? '<p class="sub">Todavía no hay ítems. Agrega el primero aquí abajo.</p>' : ''}
      </div>
      <div class="ppto-agregar"><label>Código del ítem<input list="ppto-cat" id="pn-item" placeholder="Ej.: 2.1-1 o busca por nombre" autocomplete="off"></label>
        <label>Tipo de espacio${selEsp('', 'id="pn-esp"')}</label>
        <label>Cantidad<input id="pn-cant" inputmode="decimal" placeholder="0"></label>
        <button type="button" class="btn sec" id="pn-mas">+ Agregar</button></div>
      <p class="sub ppto-ayuda">Un ítem que va en varios espacios se agrega una vez por espacio. Descripción, unidad y precio salen del APU del código; los cambias en la pestaña APU.</p>
      <div class="pie-ppto"><button type="button" class="btn" id="pi-guardar" ${sucio() ? '' : 'disabled'}>Guardar en el Excel</button>${sucio() ? `<span class="sub">${pend.size + nuevos.length} cambio${pend.size + nuevos.length === 1 ? '' : 's'} sin guardar</span>` : ''}</div>`;
    const marca = (f, cambio) => { const it = P.items.find(x => x.fila === f); pend.set(f, { ...(pend.get(f) || { item: it.item, espacio: it.espacio, cant: it.cant }), ...cambio }); vItems(); };
    c.querySelectorAll('[data-fila]').forEach(r => {
      const f = +r.dataset.fila;
      r.querySelector('[data-esp]').onchange = ev => marca(f, { espacio: ev.target.value });
      r.querySelector('[data-cant]').onchange = ev => marca(f, { cant: ev.target.value === '' ? '' : dec(ev.target.value) });
      r.querySelector('[data-borrar]').onclick = () => marca(f, { borrar: !(pend.get(f)?.borrar) });
    });
    c.querySelectorAll('[data-quitar-nuevo]').forEach(b => b.onclick = () => { nuevos.splice(+b.dataset.quitarNuevo, 1); vItems(); });
    $('#pn-mas').onclick = () => {
      const cod = $('#pn-item').value.trim().split(/\s|·/)[0];
      if (!/^\d+(\.\d+)*-\d+$/.test(cod)) { alert('Escribe un código como 2.1-1 (o elígelo de la lista).'); return; }
      nuevos.push({ item: cod, espacio: $('#pn-esp').value, cant: dec($('#pn-cant').value) || '' }); vItems();
      setTimeout(() => $('#pn-item')?.focus(), 30);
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
    const filtros = conCant.length ? `<div class="ppto-filtros"><input type="search" data-fq placeholder="Buscar ítem o descripción" aria-label="Buscar en el presupuesto">
      ${unis.length > 1 ? `<select data-fu aria-label="Unidad"><option value="">Todas las unidades</option>${unis.map(u => `<option>${esc(u)}</option>`).join('')}</select>` : ''}<span class="sub" data-fn>${conCant.length} ítems</span></div>` : '';
    c.innerHTML = barras + filtros + `<div class="ppto-hoja-acc"><button type="button" class="btn sec" data-pdf="${tipo}">${ico('descargar')} PDF ${tipo === 'capitulos' ? 'por capítulos' : 'por espacios'}</button>
        ${admin ? '<label class="ppto-publicar"><input type="checkbox" id="ppto-pub"> Dejar el PDF también en la carpeta PRESUPUESTO (el cliente lo ve en Documentos)</label>' : ''}</div>
      <article class="ppto-hoja">
        <header class="hj-cab"><span>Presupuesto</span><span>${esc(d.codigo || '')}</span><span>${esc(d.fecha || '')}</span></header>
        <h4 class="hj-titulo">${esc(d.encargo || e.nombre || '')}</h4>
        <dl class="hj-datos"><div><dt>Cliente</dt><dd>${esc(d.cliente || '—')}</dd></div><div><dt>Encargo</dt><dd>${esc(d.codigo || '—')}</dd></div>
          <div><dt>Contacto del encargo</dt><dd>${esc(d.contacto || '—')}</dd></div><div><dt>Área intervenida</dt><dd>${n(d.area) ? num(d.area) + ' m²' : '—'}</dd></div></dl>
        <div class="hj-tabla">
          <div class="hj-fila hj-th"><span>Ítem</span><span>Descripción</span><span>Unidad</span><span class="num">Cant.</span><span class="num hj-vu">Valor unitario</span><span class="num">Valor total</span></div>
          ${llenos.length ? llenos.map(g => `<div class="hj-grupo" data-g="${esc(g.nombre)}"><span>${g.cod ? esc(g.cod) + ' ' : ''}${esc(g.nombre)}</span></div>${g.items.map(fila).join('')}
            <div class="hj-sub"><span>Subtotal ${esc(g.nombre)}</span><span class="num">${cop(g.subtotal)}</span></div>`).join('')
            : `<p class="sub hj-vacio">Todavía no hay ítems con cantidad. Agrégalos en Presupuesto general y aquí se arma solo, ${tipo === 'capitulos' ? 'capítulo por capítulo' : 'espacio por espacio'}.</p>`}
        </div>
        <div class="ppto-cierre">${(P.totales || []).map(t => `<div class="${t.tipo === 'CT' ? 'total' : t.tipo === 'CS' ? 'sub-total' : ''}"><span>${esc(t.texto)}</span><span class="num">${cop(t.valor)}</span></div>`).join('')}</div>
      </article>
      <p class="sub ppto-ayuda">Es la hoja ${tipo === 'capitulos' ? 'CLIENTE CAPITULOS' : 'CLIENTE ESPACIOS'} del Excel. El PDF sale de ahí mismo, con las condiciones del encargo.</p>`;
    c.querySelector('[data-pdf]').onclick = ev => pdf(ev.currentTarget);
    c.querySelectorAll('[data-ir]').forEach(b => b.onclick = () => { const g = [...c.querySelectorAll('.hj-grupo')].find(x => x.dataset.g === b.dataset.ir); if (g) g.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    const fq = c.querySelector('[data-fq]'), fu = c.querySelector('[data-fu]'), fn = c.querySelector('[data-fn]');
    const filtrar = () => {
      const q = (fq?.value || '').trim().toLowerCase(), u = fu?.value || ''; let k = 0;
      c.querySelectorAll('.hj-fila[data-t]').forEach(r => { const ver = (!q || r.dataset.t.includes(q)) && (!u || r.dataset.u === u); r.hidden = !ver; if (ver) k++; });
      // un grupo sin filas visibles se oculta con su subtotal
      c.querySelectorAll('.hj-grupo').forEach(g => { let x = g.nextElementSibling, alguna = false; while (x && !x.classList.contains('hj-sub')) { if (x.matches('.hj-fila') && !x.hidden) alguna = true; x = x.nextElementSibling; } g.hidden = !alguna; if (x) x.hidden = !alguna; });
      if (fn) fn.textContent = q || u ? `${k} de ${conCant.length} ítems` : `${conCant.length} ítems`;
    };
    if (fq) fq.oninput = filtrar; if (fu) fu.onchange = filtrar;
  }

  // ---- APU: ver y ajustar cada análisis de precio; crear uno nuevo ----
  function vApu() {
    const c = $('.ppto-cuerpo');
    const caps = [...new Set((P.apu || []).map(a => a.capitulo).filter(Boolean))];
    const q = filtroApu.toLowerCase();
    const l = (P.apu || []).filter(a => (!capApu || a.capitulo === capApu) && (!uniApu || unidadDe(unidades(), a.unidad) === uniApu) && (!q || `${a.codigo} ${a.descripcion}`.toLowerCase().includes(q)));
    const usados = new Set((P.items || []).filter(it => n(it.cant) > 0).map(it => it.item));
    c.innerHTML = `<div class="ppto-apu-filtros"><input type="search" id="apu-q" placeholder="Buscar por código o descripción" value="${esc(filtroApu)}" aria-label="Buscar APU">
        <select id="apu-cap" aria-label="Capítulo"><option value="">Todos los capítulos</option>${caps.map(x => `<option ${x === capApu ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>
        ${selUnidad(unidades(), uniApu, 'id="apu-uni" aria-label="Unidad"', 'Todas las unidades')}
      <button type="button" class="btn" id="apu-nuevo">+ Nuevo APU</button></div>
      <p class="sub">${l.length} de ${P.apu.length} APU · el costo incluye materia prima, mano de obra y el ajuste a la centena</p>
      <ul class="ppto-lista ppto-apus">${l.slice(0, 200).map(a => `<li class="clic" data-apu="${esc(a.codigo)}" tabindex="0"><span><b>${esc(a.codigo)}</b> ${esc(a.descripcion)}<span class="sub">${esc(a.capitulo)} · ${esc(a.unidad)}${usados.has(a.codigo) ? ' · en el presupuesto' : ''}</span></span><span class="num">${cop(a.costo)}</span></li>`).join('')}</ul>`;
    const qi = $('#apu-q'); qi.oninput = () => { filtroApu = qi.value; const pos = qi.selectionStart; vApu(); const x = $('#apu-q'); x.focus(); x.setSelectionRange(pos, pos); };
    $('#apu-cap').onchange = ev => { capApu = ev.target.value; vApu(); };
    $('#apu-uni').onchange = ev => { uniApu = ev.target.value; vApu(); };
    $('#apu-nuevo').onclick = () => modalApu(null);
    c.querySelectorAll('[data-apu]').forEach(li => { const abrir = () => modalApu(P.apu.find(a => a.codigo === li.dataset.apu)); li.onclick = abrir; li.onkeydown = ev => { if (ev.key === 'Enter') abrir(); }; });
  }

  function modalApu(a) {
    const nuevo = !a;
    const vacio = () => ({ insumo: '', unidad: '', coef: 0, precio: 0 });
    const mp = nuevo ? Array.from({ length: 5 }, vacio) : a.mp.map(s => ({ ...s }));
    const mo = nuevo ? Array.from({ length: 5 }, vacio) : a.mo.map(s => ({ ...s }));
    const fondo = document.createElement('div'); fondo.className = 'modal-fondo';
    const filaIns = (s, k, i) => `<div class="apu-ins" data-k="${k}" data-i="${i}"><input data-c="insumo" value="${esc(s.insumo)}" placeholder="Insumo" aria-label="Insumo">
      ${selUnidad(unidades(), s.unidad, 'data-c="unidad" aria-label="Unidad"')}<input data-c="coef" inputmode="decimal" value="${s.coef ? String(s.coef).replace('.', ',') : ''}" placeholder="0" aria-label="Cantidad (coeficiente)">
      <input data-c="precio" inputmode="numeric" value="${s.precio ? Math.round(s.precio).toLocaleString('es-CO') : ''}" placeholder="0" aria-label="Precio unitario"><span class="num" data-tot>${cop(n(s.coef) * n(s.precio))}</span></div>`;
    const capsOpc = (P.capitulos || []).map(x => `<option value="${esc(x.codigo)}">${esc(x.titulo)}</option>`).join('');
    fondo.innerHTML = `<form class="modal modal-apu"><h2>${nuevo ? 'Nuevo APU' : `APU ${esc(a.codigo)}`}</h2>
      <p class="sub">${nuevo ? 'Se agrega al final de su hoja de APU en el Excel, con las mismas fórmulas. Su código sale solo.' : `${esc(a.capitulo)} · hoja ${esc(a.hoja)}, fila ${a.fila}`}</p>
      ${nuevo ? `<label>Capítulo<select name="capitulo" required><option value="">Elige el capítulo</option>${capsOpc}<option value="+">+ Capítulo nuevo…</option></select></label>
        <div class="apu-capnuevo" hidden><label>Código del capítulo<input name="cap_codigo" placeholder="Ej.: 2.15"></label><label>Nombre<input name="cap_nombre"></label>
          <label>Grupo<select name="cap_grupo"><option>OBRA CIVIL</option><option>REDES ELECTRICAS</option><option>INDIRECTOS</option></select></label></div>` : ''}
      <label>Descripción<textarea name="descripcion" rows="2" required>${esc(a?.descripcion || '')}</textarea></label>
      <label class="apu-und">Unidad${selUnidad(unidades(), a?.unidad || 'Un', 'name="unidad" required')}</label>
      <h3>Materia prima</h3><div class="apu-ins cab"><span>Insumo</span><span>Unidad</span><span>Cant.</span><span>Precio</span><span class="num">Total</span></div>${mp.map((s, i) => filaIns(s, 'mp', i)).join('')}
      <h3>Mano de obra</h3><div class="apu-ins cab"><span>Insumo</span><span>Unidad</span><span>Cant.</span><span>Precio</span><span class="num">Total</span></div>${mo.map((s, i) => filaIns(s, 'mo', i)).join('')}
      <div class="apu-total"><span>Costo del APU (con ajuste a la centena)</span><b data-costo></b></div>
      ${!nuevo && (P.items || []).some(it => it.item === a.codigo && n(it.cant) > 0) ? '<p class="sub">Este APU está en el presupuesto: al guardar, sus ítems se recalculan con el costo nuevo.</p>' : ''}
      <div class="aviso" data-aviso></div>
      <div class="pie-modal"><button class="btn" type="submit">${nuevo ? 'Crear APU en el Excel' : 'Guardar en el Excel'}</button><button type="button" class="btn sec" data-cerrar>Cancelar</button></div></form>`;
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
      <div class="pie-ppto"><button class="btn" type="submit">Guardar en el Excel</button></div></form>`;
    const f = c.querySelector('form');
    f.onsubmit = ev => {
      ev.preventDefault();
      const datos = {}; new FormData(f).forEach((v, k) => { if (String(v) !== String(k in d && d[k] != null ? (['administracion', 'utilidad', 'iva'].includes(k) ? Math.round(n(d[k]) * 1000) / 10 : d[k]) : '')) datos[k] = v; });
      for (const k of ['area', 'validez', 'tiempo', 'administracion', 'utilidad', 'iva']) if (k in datos && String(datos[k]).trim() !== '' && /^[\d\s.,]+$/.test(String(datos[k]))) datos[k] = dec(datos[k]);
      for (const k of ['administracion', 'utilidad', 'iva']) if (typeof datos[k] === 'number') datos[k] = datos[k] / 100;   // el Excel guarda la fracción (10 % → 0,1)
      if (!Object.keys(datos).length) { avisar('No hay cambios.'); return; }
      guardar({ datos }, f.querySelector('[type=submit]'), 'Datos y cierre guardados en el Excel.');
    };
  }

  await cargar();
}
