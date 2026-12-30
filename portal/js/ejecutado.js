// Estimado vs. ejecutado en obra (interno: el cliente nunca lo ve).
// El estimado y lo ejecutado viven en el mismo Excel interno de PRESUPUESTO (columnas P a V de la hoja PRESUPUESTO, en la fila de
// cada ítem). Se registra aquí o a mano en el Excel; al guardar, el portal escribe solo las celdas de ese ítem y, si alguien las
// cambió en el Excel mientras tanto, no las pisa: muestra lo que hay en el Excel.
import * as D from './datos.js?v=405';
import { cop, esc } from './formato.js?v=405';
import { buscarEnPantalla } from './buscador-local.js?v=405';

const n = v => { const x = typeof v === 'number' ? v : Number(String(v ?? '').replace(/\./g, '').replace(',', '.')); return Number.isFinite(x) ? x : 0; };
const dec = v => { if (typeof v === 'number') return v; const t = String(v ?? '').trim(); if (!t) return null; const x = Number(t.replace(/\s/g, '').replace(',', '.')); return Number.isFinite(x) ? x : null; };
const num = v => v == null || v === '' ? '—' : (Math.round(n(v) * 100) / 100).toLocaleString('es-CO', { maximumFractionDigits: 2 });
const pct1 = v => `${(Math.round(v * 10) / 10).toLocaleString('es-CO')} %`;
const corto = v => { const a = Math.abs(v); return a >= 1e6 ? `${(Math.round(v / 1e5) / 10).toLocaleString('es-CO')} M` : a >= 1e3 ? `${Math.round(v / 1e3).toLocaleString('es-CO')} mil` : Math.round(v).toLocaleString('es-CO'); };

export const ESTADOS = [
  ['ok', 'OK', 'ok'],
  ['validar_aclaracion', 'Validar · aclaración', 'aclara'],
  ['validar_soporte', 'Validar · sin soporte', 'soporte'],
  ['no_ejecutado', 'No ejecutado', 'no'],
  ['sin_registrar', 'Sin registrar', 'sin'],
];
const ESTADO = Object.fromEntries(ESTADOS.map(([k, t, c]) => [k, { t, c }]));
export const chip = k => `<span class="ej-chip ej-${ESTADO[k]?.c || 'sin'}"><i></i>${esc(ESTADO[k]?.t || k)}</span>`;
const clave = (item, espacio) => `${item}|${espacio || ''}`;

export async function vistaEjecutado(c, P, { e }) {
  c.innerHTML = '<p class="sub cargando-cli" role="status"><span class="giro" aria-hidden="true"></span>Leyendo lo ejecutado en obra…</p>';
  const enExcel = P.ejecutado_columnas !== undefined;   // portal conectado: lo ejecutado viene en cada ítem del Excel
  let reg = [];
  if (!enExcel) {
    try { reg = await D.ejecutadoLeer(e.id); }
    catch (err) { c.innerHTML = `<div class="error-cli" role="alert"><p class="sub">No se pudo leer lo ejecutado: ${esc(err?.message || err)}</p></div>`; return; }
  }
  let mapa = new Map();
  const armarMapa = () => { mapa = enExcel ? new Map((P.items || []).filter(it => it.ej).map(it => [clave(it.item, it.espacio || ''), it.ej])) : new Map(reg.map(r => [clave(r.item, r.espacio), r])); };
  armarMapa();
  const R = P.resumen || {}, d = P.datos || {};
  // Factor del cierre (administración, utilidad e IVA sobre la utilidad), el mismo del Excel
  const factor = n(R.capitulos) ? n(R.total) / n(R.capitulos) : 1 + n(d.administracion) + n(d.utilidad) + n(d.utilidad) * n(d.iva);
  const st = { estado: '', por: 'capitulo', orden: null, dir: 1, capAbierto: null, q: '', abiertos: new Set() };
  // Celular (propuesta de Figma, 27 dic 2026): resumen por capítulo plegado y un buscador para llegar rápido a la actividad en obra
  const esCel = () => matchMedia('(max-width: 699px), (max-width: 1023px) and (max-height: 599px)').matches;
  const sinTilde = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  const filas = () => (P.items || []).filter(it => n(it.cant) > 0).map(it => {
    const r = mapa.get(clave(it.item, it.espacio || '')) || (enExcel ? null : mapa.get(clave(it.item, '')));
    const estado = r?.estado || 'sin_registrar';
    const unitEj = r?.valor_unit_ejec != null ? n(r.valor_unit_ejec) : n(it.unitario);
    // Solo cuenta como registrado lo que tiene estado: el Excel trae la cantidad ejecutada igual a la estimada mientras nadie la registra
    const cantEj = estado === 'no_ejecutado' ? 0 : (estado !== 'sin_registrar' && r?.cant_ejec != null ? n(r.cant_ejec) : null);
    const valEj = cantEj == null ? null : cantEj * unitEj;
    const valEst = n(it.total);
    const indirecto = /indirect/i.test(it.grupo || '');
    return { it, r, estado, cantEst: n(it.cant), cantEj, unitEj, valEst, valEj, dif: valEj == null ? null : valEj - valEst, espacio: it.espacio || 'General', capitulo: it.capitulo || 'Sin capítulo', indirecto };
  });

  function pintar() {
    const F = filas();
    const sumEst = F.reduce((t, f) => t + f.valEst, 0);
    const registradas = F.filter(f => f.valEj != null);
    const sumEj = registradas.reduce((t, f) => t + f.valEj, 0);
    const sumEstReg = registradas.reduce((t, f) => t + f.valEst, 0);
    const totEst = n(R.total) || sumEst * factor, totEj = sumEj * factor;
    const difReg = (sumEj - sumEstReg) * factor;   // diferencia solo sobre lo ya registrado: no castiga lo que falta por medir
    const ejecutadas = F.filter(f => f.cantEj > 0).length;
    const cuenta = Object.fromEntries(ESTADOS.map(([k]) => [k, F.filter(f => f.estado === k).length]));
    const m2 = F.filter(f => /^m2$/i.test(f.it.unidad || ''));
    const m2Est = m2.reduce((t, f) => t + f.cantEst, 0), m2Ej = m2.reduce((t, f) => t + (f.cantEj || 0), 0);

    // Por capítulo
    const caps = [...new Set(F.map(f => f.capitulo))].map(cap => {
      const fs = F.filter(f => f.capitulo === cap);
      return { cap, est: fs.reduce((t, f) => t + f.valEst, 0), ej: fs.reduce((t, f) => t + (f.valEj || 0), 0), reg: fs.filter(f => f.valEj != null).length, total: fs.length, fs };
    });
    const maxCap = Math.max(1, ...caps.map(x => Math.max(x.est, x.ej)));

    // Anillo de estados
    const totalAct = F.length || 1; let acum = 0;
    const R0 = 52, C0 = 2 * Math.PI * R0;
    const arcos = ESTADOS.filter(([k]) => cuenta[k]).map(([k]) => { const l = cuenta[k] / totalAct * C0; const s = `<circle class="ej-arco ej-${ESTADO[k].c}" r="${R0}" cx="64" cy="64" stroke-dasharray="${l} ${C0 - l}" stroke-dashoffset="${-acum}"/>`; acum += l; return s; }).join('');

    const flecha = v => v == null || Math.abs(v) < 1 ? '<span class="ej-dif">—</span>' : `<span class="ej-dif ${v > 0 ? 'sube' : 'baja'}">${v > 0 ? '▲' : '▼'} ${cop(Math.abs(v))}</span>`;

    // Tabla
    const qq = sinTilde(st.q).trim();
    let vis = F.filter(f => (!st.estado || f.estado === st.estado) && (!qq || sinTilde(`${f.it.item} ${f.it.descripcion} ${f.capitulo} ${f.espacio}`).includes(qq)));
    if (st.orden) {
      const val = { item: f => f.it.item, desc: f => f.it.descripcion || '', est: f => f.valEst, ej: f => f.valEj ?? -Infinity, dif: f => f.dif ?? -Infinity, estado: f => ESTADOS.findIndex(([k]) => k === f.estado) }[st.orden];
      vis = [...vis].sort((a, b) => { const x = val(a), y = val(b); return (typeof x === 'string' ? x.localeCompare(y, 'es', { numeric: true }) : x - y) * st.dir; });
    }
    const grupos = [...new Set(vis.map(f => f[st.por]))];
    const th = (k, t, cls = '') => `<button type="button" class="ej-th ${cls} ${st.orden === k ? 'activo' : ''}" data-orden="${k}">${t}${st.orden === k ? (st.dir > 0 ? ' ↑' : ' ↓') : ''}</button>`;
    const fila = f => `<div class="ej-fila" data-k="${esc(clave(f.it.item, f.it.espacio || ''))}" tabindex="0" role="button" aria-label="Registrar lo ejecutado de ${esc(f.it.item)}">
      <span class="ej-it"><b>${esc(f.it.item)}</b><span class="ej-desc">${esc(f.it.descripcion)}<small>${esc(st.por === 'capitulo' ? f.espacio : f.capitulo)}${f.r?.observacion ? ' · ' + esc(f.r.observacion) : ''}</small></span></span>
      <span class="ej-un">${esc(f.it.unidad)}</span>
      <span class="num ej-c" data-l="Cant. est.">${num(f.cantEst)}</span>
      <span class="num ej-c ${f.cantEj != null && f.cantEj !== f.cantEst ? 'ej-ojo' : ''}" data-l="Cant. ejec.">${num(f.cantEj)}</span>
      <span class="num ej-v" data-l="Estimado">${cop(f.valEst)}</span>
      <span class="num ej-v" data-l="Ejecutado">${f.valEj == null ? '—' : cop(f.valEj)}</span>
      <span class="num ej-v" data-l="Diferencia">${flecha(f.dif)}</span>
      <span class="ej-est">${chip(f.estado)}</span></div>`;

    const top5 = st.capAbierto ? caps.find(x => x.cap === st.capAbierto) : null;
    c.innerHTML = `
      <div class="kpis ej-kpis">
        <div class="kpi"><div class="et">Total estimado</div><div class="va">${cop(totEst)}</div><div class="su">Con administración, utilidad e IVA · ${F.length} actividades</div></div>
        <div class="kpi"><div class="et">Total ejecutado</div><div class="va">${cop(totEj)}</div><div class="su">${registradas.length} de ${F.length} actividades registradas</div></div>
        <div class="kpi ${difReg > 0 ? 'ej-mal' : difReg < 0 ? 'ej-bien' : ''}"><div class="et">Diferencia en lo registrado</div><div class="va">${difReg > 0 ? '+' : ''}${cop(difReg)}</div><div class="su">${sumEstReg ? `${difReg > 0 ? '+' : ''}${pct1(difReg / (sumEstReg * factor) * 100)} frente a lo estimado de esas actividades` : 'Aún no hay nada registrado'}</div></div>
        <div class="kpi"><div class="et">Avance</div><div class="va">${pct1(ejecutadas / (F.length || 1) * 100)}</div><div class="su">${ejecutadas} de ${F.length} actividades ejecutadas</div><div class="barra-mini"><i style="width:${ejecutadas / (F.length || 1) * 100}%"></i></div></div>
        <div class="kpi"><div class="et">m² estimados · ejecutados</div><div class="va">${num(m2Est)} · ${num(m2Ej)}</div><div class="su">Ítems medidos en M2</div></div>
      </div>
      <div class="ej-graficos">
        <section class="ej-card ej-caps"><header><b>Estimado y ejecutado por capítulo</b><span class="sub">toca un capítulo para ver sus 5 actividades más costosas</span>
          <span class="ej-ley"><i class="e"></i>Estimado <i class="x"></i>Ejecutado</span></header>
          ${caps.map(x => `<button type="button" class="ej-cap ${st.capAbierto === x.cap ? 'activo' : ''}" data-cap="${esc(x.cap)}"><span class="nm">${esc(x.cap)}<small>${x.reg} de ${x.total} registradas</small></span>
            <span class="br"><i class="e" style="width:${x.est / maxCap * 100}%"></i><i class="x" style="width:${x.ej / maxCap * 100}%"></i></span>
            <span class="vl">${corto(x.est)}<small>${corto(x.ej)}</small></span></button>
            ${top5 && top5.cap === x.cap ? `<div class="ej-top">${[...x.fs].sort((a, b) => b.valEst - a.valEst).slice(0, 5).map(f => `<div><span>${esc(f.it.item)} ${esc(f.it.descripcion)}</span><span class="num">${cop(f.valEst)}</span><span class="num">${f.valEj == null ? '—' : cop(f.valEj)}</span>${chip(f.estado)}</div>`).join('')}</div>` : ''}`).join('')}
        </section>
        <section class="ej-card ej-anillo"><header><b>Estado de la liquidación</b></header>
          <div class="ej-dona"><svg viewBox="0 0 128 128" aria-hidden="true"><circle class="ej-fondo" r="${R0}" cx="64" cy="64"/>${arcos}</svg>
            <div class="ej-dona-c"><b>${cuenta.ok}</b><span>de ${F.length} OK</span></div></div>
          <ul class="ej-leyenda">${ESTADOS.map(([k, t]) => `<li><button type="button" data-est="${k}" class="${st.estado === k ? 'activo' : ''}">${chip(k)}<b>${cuenta[k]}</b></button></li>`).join('')}</ul>
        </section>
      </div>
      <section class="ej-card ej-resumen"><header><b>Resumen económico</b><span class="sub">estimado del Excel · ejecutado registrado en obra</span></header>
        <div class="ej-rt cab"><span>Capítulo</span><span class="num">Estimado</span><span class="num">Ejecutado</span><span class="num">Diferencia en lo registrado</span></div>
        ${caps.map(x => `<div class="ej-rt"><span>${esc(x.cap)}</span><span class="num">${cop(x.est)}</span><span class="num">${cop(x.ej)}</span><span class="num">${flecha(x.reg ? x.ej - x.fs.filter(f => f.valEj != null).reduce((t, f) => t + f.valEst, 0) : null)}</span></div>`).join('')}
        ${['directo', 'indirecto'].map(k => { const fs = F.filter(f => (k === 'indirecto') === f.indirecto), rg = fs.filter(f => f.valEj != null); const es = fs.reduce((t, f) => t + f.valEst, 0), ej = rg.reduce((t, f) => t + f.valEj, 0);
          return `<div class="ej-rt sub-t"><span>Costo ${k}${k === 'indirecto' ? ' (capítulos de indirectos)' : ' (obra)'}</span><span class="num">${cop(es)}</span><span class="num">${cop(ej)}</span><span class="num">${flecha(rg.length ? ej - rg.reduce((t, f) => t + f.valEst, 0) : null)}</span></div>`; }).join('')}
        <div class="ej-rt sub-t"><span>Total capítulos (directo + indirecto)</span><span class="num">${cop(sumEst)}</span><span class="num">${cop(sumEj)}</span><span class="num">${flecha(registradas.length ? sumEj - sumEstReg : null)}</span></div>
        <div class="ej-rt"><span>AIU · administración, utilidad e IVA</span><span class="num">${cop(totEst - sumEst)}</span><span class="num">${cop(totEj - sumEj)}</span><span></span></div>
        <div class="ej-rt total"><span>Total del encargo</span><span class="num">${cop(totEst)}</span><span class="num">${cop(totEj)}</span><span class="num">${flecha(registradas.length ? difReg : null)}</span></div>
      </section>
      <section class="ej-card ej-detalle"><header><b>Detalle por actividad</b><span class="sub">toca una actividad para registrar lo ejecutado</span></header>
        <div class="ej-barra">
          <div class="lv-seg ej-por" role="tablist"><button type="button" data-por="capitulo" class="${st.por === 'capitulo' ? 'activo' : ''}">Por capítulo</button><button type="button" data-por="espacio" class="${st.por === 'espacio' ? 'activo' : ''}">Por espacio</button></div>
        </div>
        <label class="ej-buscar"><span class="vh">Buscar actividad</span><input type="search" id="ej-q" value="${esc(st.q)}" placeholder="Buscar actividad, ítem o capítulo" autocomplete="off"></label>
        <div class="ej-filtros"><button type="button" data-est="" class="${!st.estado ? 'activo' : ''}">Todos</button>${ESTADOS.map(([k, t]) => `<button type="button" data-est="${k}" class="${st.estado === k ? 'activo' : ''}">${t}</button>`).join('')}<span class="sub">${vis.length} de ${F.length}</span></div>
        <div class="ej-tabla">
          <div class="ej-fila ej-cab">${th('item', 'Ítem · descripción', 'ej-it')}<span class="ej-un">Un</span><span class="num ej-c">Cant. est.</span><span class="num ej-c">Cant. ejec.</span>${th('est', 'Estimado', 'num ej-v')}${th('ej', 'Ejecutado', 'num ej-v')}${th('dif', 'Diferencia', 'num ej-v')}${th('estado', 'Estado', 'ej-est')}</div>
          ${vis.length ? grupos.map(g => { const fs = vis.filter(f => f[st.por] === g), abierto = !esCel() || qq || grupos.length === 1 || st.abiertos.has(g);
            return `<button type="button" class="ej-grupo ${abierto ? 'abierto' : ''}" data-grupo="${esc(g)}" aria-expanded="${abierto}"><span>${esc(g)}</span><span class="ej-grupo-n">${fs.length} · ${cop(fs.reduce((t, f) => t + f.valEst, 0))}</span></button>${abierto ? fs.map(fila).join('') : ''}`; }).join('') : '<p class="sub ej-vacio">Ninguna actividad cumple este filtro. Quita el filtro.</p>'}
        </div>
      </section>`;

    // El buscador de colores encuentra las actividades y abre su registro de lo ejecutado
    buscarEnPantalla('el ejecutado', () => F.map(f => ({ titulo: `${f.it.item} ${f.it.descripcion || ''}`, sub: [f.capitulo, f.espacio].filter(Boolean).join(' · '), texto: f.r?.observacion || '', ir: () => modal(f) })));
    c.querySelectorAll('[data-est]').forEach(b => b.onclick = () => { st.estado = st.estado === b.dataset.est ? '' : b.dataset.est; pintar(); });
    c.querySelectorAll('[data-grupo]').forEach(b => b.onclick = () => { if (!esCel()) return; const g = b.dataset.grupo; st.abiertos.has(g) ? st.abiertos.delete(g) : st.abiertos.add(g); pintar(); });
    const q = c.querySelector('#ej-q'); if (q) q.oninput = () => { st.q = q.value; const pos = q.selectionStart; pintar(); const n2 = c.querySelector('#ej-q'); n2.focus(); try { n2.setSelectionRange(pos, pos); } catch (_) {} };
    c.querySelectorAll('[data-por]').forEach(b => b.onclick = () => { st.por = b.dataset.por; pintar(); });
    c.querySelectorAll('[data-orden]').forEach(b => b.onclick = () => { if (st.orden === b.dataset.orden) st.dir = -st.dir; else { st.orden = b.dataset.orden; st.dir = ['est', 'ej', 'dif'].includes(b.dataset.orden) ? -1 : 1; } pintar(); });
    c.querySelectorAll('[data-cap]').forEach(b => b.onclick = () => { st.capAbierto = st.capAbierto === b.dataset.cap ? null : b.dataset.cap; pintar(); });
    c.querySelectorAll('.ej-fila[data-k]').forEach(r => { const abrir = () => modal(F.find(f => clave(f.it.item, f.it.espacio || '') === r.dataset.k)); r.onclick = abrir; r.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); abrir(); } }; });
  }

  function modal(f) {
    if (!f) return;
    const r = f.r || {};
    const fondo = document.createElement('div'); fondo.className = 'modal-fondo modal-lado sobre';   // iPad: el registro queda al lado de la tabla
    document.querySelectorAll('.modal-fondo.modal-lado').forEach(x => x.remove());
    fondo.innerHTML = `<form class="modal ej-modal"><h2>${esc(f.it.item)} · ${esc(f.espacio)}</h2>
      <p class="sub">${esc(f.it.descripcion)}</p>
      <dl class="ej-est-dl"><div><dt>Cantidad estimada</dt><dd>${num(f.cantEst)} ${esc(f.it.unidad)}</dd></div><div><dt>Valor unitario</dt><dd>${cop(f.it.unitario)}</dd></div><div><dt>Valor estimado</dt><dd>${cop(f.valEst)}</dd></div></dl>
      <button type="button" class="btn sec ej-igual">Se ejecutó igual a lo presupuestado</button>
      <div class="ej-campos"><label>Cantidad ejecutada (${esc(f.it.unidad)})<input name="cant" inputmode="decimal" value="${r.cant_ejec != null ? String(r.cant_ejec).replace('.', ',') : ''}" placeholder="${num(f.cantEst)}"></label>
      <label>Valor unitario real <span class="sub">(vacío: el del presupuesto)</span><input name="unit" inputmode="numeric" value="${r.valor_unit_ejec != null ? Math.round(r.valor_unit_ejec).toLocaleString('es-CO') : ''}" placeholder="${Math.round(n(f.it.unitario)).toLocaleString('es-CO')}"></label></div>
      <fieldset class="ej-estados"><legend>Estado</legend>${ESTADOS.map(([k, t]) => `<label><input type="radio" name="estado" value="${k}" ${(r.estado || 'sin_registrar') === k ? 'checked' : ''}>${chip(k)}</label>`).join('')}</fieldset>
      <label>Observación<textarea name="obs" rows="2" placeholder="Ej.: se agregaron 2 tomas en la isla">${esc(r.observacion || '')}</textarea></label>
      <label>Soporte <span class="sub">(enlace a la factura, foto o acta en OneDrive)</span><input name="soporte" type="url" value="${esc(r.soporte || '')}" placeholder="https://…"></label>
      <p class="ej-calc" data-calc></p>
      <div class="aviso" data-aviso></div>
      <div class="pie-modal"><button class="btn" type="submit">Guardar</button><button type="button" class="btn sec" data-cerrar>Cancelar</button></div></form>`;
    document.body.appendChild(fondo);
    const fm = fondo.querySelector('form');
    const calc = () => {
      const ca = dec(fm.cant.value), u = dec(String(fm.unit.value).replace(/\./g, '')) ?? n(f.it.unitario);
      const est = fm.estado.value;
      if (est === 'no_ejecutado') { fondo.querySelector('[data-calc]').innerHTML = `Ejecutado 0 COP · diferencia ${cop(-f.valEst)}`; return; }
      if (ca == null) { fondo.querySelector('[data-calc]').textContent = ''; return; }
      const v = ca * u, df = v - f.valEst;
      fondo.querySelector('[data-calc]').innerHTML = `Ejecutado <b>${cop(v)}</b> · diferencia <b class="${df > 0 ? 'sube' : df < 0 ? 'baja' : ''}">${df > 0 ? '+' : ''}${cop(df)}</b>`;
    };
    calc(); fm.addEventListener('input', calc); fm.addEventListener('change', calc);
    fondo.querySelector('.ej-igual').onclick = () => { fm.cant.value = String(f.cantEst).replace('.', ','); fm.unit.value = ''; fm.querySelector('[value=ok]').checked = true; calc(); };
    fondo.querySelector('[data-cerrar]').onclick = () => fondo.remove();
    fondo.onclick = ev => { if (ev.target === fondo) fondo.remove(); };
    fm.onsubmit = async ev => {
      ev.preventDefault();
      const b = fm.querySelector('[type=submit]'); b.disabled = true; b.textContent = 'Guardando…';
      let estado = fm.estado.value; const cant = dec(fm.cant.value);
      if (estado === 'sin_registrar' && cant != null) estado = fm.soporte.value.trim() ? 'ok' : 'validar_soporte';   // con cantidad y sin soporte queda por validar
      const fila = { item: f.it.item, espacio: f.it.espacio || '', cant_ejec: estado === 'no_ejecutado' ? 0 : cant, valor_unit_ejec: dec(String(fm.unit.value).replace(/\./g, '')), estado, observacion: fm.obs.value.trim(), soporte: fm.soporte.value.trim() };
      try {
        if (enExcel) {
          const L = await D.presupuesto('pres_guardar', { encargo_id: e.id, ejecutado: { fila: f.it.fila, item: f.it.item, espacio: f.it.espacio || '', antes: f.r || null, nuevo: fila } });
          Object.assign(P, L); armarMapa();
          if (L.conflicto) {
            fondo.remove(); pintar();
            const x = L.conflicto.excel;
            alert(`No guardé tu cambio en ${f.it.item}: mientras lo editabas, alguien cambió esta actividad en el Excel.\n\nQuedó lo del Excel: ${x ? `cantidad ${x.cant_ejec ?? '—'}, estado ${ESTADO[x.estado]?.t || x.estado}${x.observacion ? ', «' + x.observacion + '»' : ''}` : 'sin registrar'}.\n\nÁbrela de nuevo si quieres cambiarla.`);
            return;
          }
        } else { const g = await D.ejecutadoGuardar(e.id, fila); mapa.set(clave(fila.item, fila.espacio), { ...fila, ...(g || {}) }); }
        fondo.remove(); pintar();
      }
      catch (err) { b.disabled = false; b.textContent = 'Guardar'; fondo.querySelector('[data-aviso]').textContent = 'No se pudo guardar: ' + (err?.message || err); }
    };
    setTimeout(() => fm.cant.focus(), 30);
  }

  pintar();
}
