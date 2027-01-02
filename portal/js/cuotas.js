// Plan de pagos del encargo (Andrés, 27 dic 2026). Solo organizativo:
// · las cuotas salen del valor del encargo (60 / 30 / 10 por defecto, como él estructura sus propuestas) y cada adicional entra como «A1», «A2»…;
// · una cuota queda pagada solo cuando Andrés registra el ingreso a mano y la elige (nada automático);
// · las cuentas de cobro viven dentro del plan (28 dic 2026): cada una se asocia a la cuota que cobra; la cuota queda
//   «Cuenta de cobro enviada», toma el valor y el % de su cuenta de cobro, y si no cuadra con lo planeado las cuotas que faltan
//   se reajustan solas (ponderado) y se avisa.
import * as D from './datos.js?v=421';
import { cop, fecha, esc } from './formato.js?v=421';

export const PLAN_BASE = [
  { codigo: '1', pct: 60, hito: 'Inicio del proyecto' },
  { codigo: '2', pct: 30, hito: 'Entrega de la Etapa 2' },
  { codigo: '3', pct: 10, hito: 'Entrega final' },
];
const esAdic = c => /^A\d+$/i.test(c.codigo);

/* Cada ingreso asociado a una cuota es una fila de abono «N+k» en la misma tabla (p. ej. «2+1», «A1+2»), con el valor y la fecha del
   ingreso. Así una cuota puede pagarse en partes: queda «Abonada · faltan X» y pasa a Pagada cuando sus abonos completan su valor. */
const esAbono = c => String(c.codigo || '').includes('+');
const cuotaDe = c => String(c.codigo).split('+')[0];
/* Cada cuenta de cobro asociada a una cuota es una fila «N#número» (p. ej. «2#5» = la cuenta de cobro No. 5 cobra la cuota 2), con el
   nombre, el valor y la fecha de la cuenta de cobro como respaldo; el valor y la fecha vigentes se leen de cuentas_cobro. */
const esMarca = c => String(c.codigo || '').includes('#');
const partesMarca = c => String(c.codigo).split('#');
const pctTxt = n => String(Math.round(Number(n) * 10) / 10).replace('.', ',');

/** Cuotas del encargo con su estado. guardadas: filas de encargo_cuotas; valor: valorEncargo(); adics: encargo_adicionales;
 *  recibido: ingresos confirmados del encargo. Una cuota se paga SOLO con los ingresos que Andrés le asocia en «Cuota que paga»;
 *  lo recibido sin cuota asociada suma al pagado del encargo pero no marca ninguna cuota (se muestra como «sin asignar»). */
export function armarPlan(guardadas, valor, adics = [], recibido = 0, ccs = []) {
  const todas = [...(guardadas || [])];
  const abonos = todas.filter(c => esAbono(c) && c.movimiento_id);
  const marcas = todas.filter(esMarca);
  const g = todas.filter(c => !esAbono(c) && !esMarca(c)).sort((a, b) => (a.orden || 0) - (b.orden || 0));
  const base = g.filter(c => !esAdic(c));
  let lista = (base.length ? base : valor.base ? PLAN_BASE.map((c, i) => ({ ...c, orden: i + 1 })) : [])   // sin valor acordado no hay cuotas base
    .map(c => ({ ...c, valor: c.pct != null && valor.base ? Math.round(valor.base * Number(c.pct) / 100) : Number(c.valor) || 0 }));
  // Adicionales: los guardados conservan su código; los nuevos entran al final como A1, A2…
  const ga = g.filter(esAdic);
  let n = ga.reduce((m, c) => Math.max(m, Number(c.codigo.slice(1)) || 0), 0);
  const adic = adics.map(a => {
    // Por su id; los de adenda (sin fila propia) o un id que ya no existe, por su nombre
    const ya = (a.id && ga.find(c => c.adicional_id === a.id)) || ga.find(c => c.hito === a.descripcion && !adics.some(x => x.id && x.id === c.adicional_id));
    return ya ? { ...ya, valor: Number(a.valor) || Number(ya.valor) || 0, hito: ya.hito || a.descripcion }
      : { codigo: 'A' + (++n), pct: null, hito: a.descripcion || 'Adicional', valor: Number(a.valor) || 0, adicional_id: a.id || null };
  });
  ga.filter(c => !adic.some(x => x.codigo === c.codigo) && abonos.some(x => cuotaDe(x) === c.codigo)).forEach(c => adic.push(c));   // adicional ya quitado pero con pagos asociados
  const ccDe = m => { const n = partesMarca(m)[1], r = (ccs || []).find(x => String(x.numero) === n);
    return { id: m.id, numero: n, nombre: r?.nombre || m.hito || '', valor: Number(r?.valor ?? m.valor) || 0, fecha: r?.fecha || m.pagada_en || null }; };
  lista = [...lista, ...adic].map((c, i) => {
    const ab = abonos.filter(x => cuotaDe(x) === c.codigo).sort((x, y) => String(x.pagada_en || '').localeCompare(String(y.pagada_en || '')));
    const abonado = ab.reduce((t, x) => t + (Number(x.valor) || 0), 0);
    const cc = marcas.filter(m => partesMarca(m)[0] === c.codigo).map(ccDe);
    const ccValor = cc.reduce((t, x) => t + x.valor, 0);
    return { ...c, orden: i + 1, plan: c.valor, abonos: ab, abonado, cc, ccValor, valor: cc.length && ccValor ? ccValor : c.valor };   // con cuenta de cobro, manda su valor
  });
  // Ponderado: si una cuenta de cobro no cuadra con su cuota, las cuotas base que faltan (sin cuenta de cobro ni abonos) se reparten
  // lo que queda del valor acordado, en la proporción de sus %; la última se lleva el redondeo para que el total cuadre exacto
  const avisos = [], baseV = Number(valor.base) || 0, esBase = c => c.pct != null, fija = c => c.cc.length > 0 || c.abonado > 0;
  lista.filter(c => c.cc.length && c.ccValor && c.ccValor !== c.plan).forEach(c => avisos.push(`La cuenta de cobro de ${nombreCuota(c)} es por ${cop(c.ccValor)} y la cuota era de ${cop(c.plan)}.`));
  if (baseV) {
    const fijas = lista.filter(c => esBase(c) && fija(c)), libres = lista.filter(c => esBase(c) && !fija(c));
    const resto = baseV - fijas.reduce((t, c) => t + c.valor, 0), sp = libres.reduce((t, c) => t + Number(c.pct), 0);
    if (fijas.some(c => c.valor !== c.plan)) {
      if (libres.length && sp && resto >= 0) {
        let acum = 0;
        libres.forEach((c, k) => { c.valor = k === libres.length - 1 ? resto - acum : Math.round(resto * Number(c.pct) / sp); acum += c.valor; });
        avisos.push(`Las cuotas que faltan se reajustaron para que el total siga siendo ${cop(baseV)}.`);
      } else if (resto < 0) avisos.push(`Las cuentas de cobro superan el valor acordado (${cop(baseV)}) por ${cop(-resto)}.`);
      else if (resto > 0) avisos.push(`Las cuotas suman ${cop(baseV - resto)} y el valor acordado es ${cop(baseV)}: faltan ${cop(resto)} por cobrar en alguna cuota.`);
    }
    lista.filter(esBase).forEach(c => { c.pctReal = Math.round(c.valor / baseV * 1000) / 10; });
  }
  lista.forEach(c => {
    c.pagada = c.valor > 0 && c.abonado >= c.valor;   // Pagada solo con ingresos asociados; si se borra un ingreso, la cuota vuelve atrás
    c.falta = Math.max(0, c.valor - c.abonado);
    c.pagada_en = c.pagada ? c.abonos.at(-1)?.pagada_en || null : null;
    c.estado = c.pagada ? 'pagada' : c.abonado > 0 ? 'abonada' : c.cc.length ? 'enviada' : 'pendiente';
  });
  const sigue = lista.find(c => !c.pagada && c.valor > 0);
  lista.forEach(c => { c.sigue = c === sigue; });
  const pagado = lista.reduce((t, c) => t + Math.min(c.abonado, c.valor || c.abonado), 0);
  const asignado = abonos.reduce((t, x) => t + (Number(x.valor) || 0), 0);
  const usadas = new Set(marcas.map(m => partesMarca(m)[1]));
  return { cuotas: lista, sigue, guardado: !!g.length, pagado, sinAsignar: Math.max(0, Math.round(Number(recibido) || 0) - asignado), avisos,
    ccs: (ccs || []).map(x => ({ ...x, cuota: partesMarca(marcas.find(m => partesMarca(m)[1] === String(x.numero)) || { codigo: '' })[0] || '' })), ccSueltas: (ccs || []).filter(x => !usadas.has(String(x.numero))).length };
}

export const ESTADO_CUOTA = { pagada: ['Pagada', 'verde'], abonada: ['Abonada', 'azul'], enviada: ['Cuenta de cobro enviada', 'azul'], pendiente: ['Pendiente', 'gris'] };
export const chipCuota = c => { const [t, k] = ESTADO_CUOTA[c.estado];
  return `<span class="chip-est ${k}"><i></i>${t}${c.estado === 'pagada' && c.pagada_en ? ` · ${fecha(c.pagada_en)}` : ''}${c.estado === 'abonada' ? ` · faltan ${cop(c.falta)}` : ''}</span>`; };
export const nombreCuota = c => esAdic(c) ? `Adicional ${c.codigo}` : `Cuota ${c.codigo}`;
/** Texto de cada opción de «Cuota que paga»: «Cuota 2 · 30 % · Entrega de la Etapa 2 · 2.460.000 COP». */
export const opcionCuota = c => [nombreCuota(c), c.pct != null ? `${pctTxt(c.pctReal ?? c.pct)} %` : '', c.hito || '', cop(c.valor), c.estado === 'abonada' ? `faltan ${cop(c.falta)}` : ''].filter(Boolean).join(' · ');
/** Código de la cuota que paga un ingreso (por su abono), o ''. */
export const cuotaDeIngreso = (plan, movId) => movId ? (plan?.cuotas.find(c => c.abonos?.some(x => x.movimiento_id === movId))?.codigo || '') : '';

/** Guarda el plan completo (para que los códigos queden fijos). renombres: { códigoAntes: códigoNuevo } al renumerar cuotas. Solo administración. */
export async function guardarPlan(encargoId, cuotas, renombres = {}) {
  const actuales = await D.cuotasEncargo(encargoId);
  const filasAct = actuales.filter(x => !esAbono(x) && !esMarca(x)), abonosAct = actuales.filter(esAbono), marcasAct = actuales.filter(esMarca);
  // Los abonos siguen a su cuota si cambia de número (en dos pasos, para no chocar con un código que ya existe)
  const mover = abonosAct.filter(x => renombres[cuotaDe(x)] && renombres[cuotaDe(x)] !== cuotaDe(x));
  for (const x of mover) await D.guardarCuota({ id: x.id, codigo: `~${x.id}` });
  const filas = cuotas.map(c => {
    const ant = filasAct.find(x => x.codigo === (Object.keys(renombres).find(k => renombres[k] === c.codigo) || c.codigo)) || filasAct.find(x => x.codigo === c.codigo);
    return { ...(ant?.id ? { id: ant.id } : {}), encargo_id: encargoId, orden: c.orden, codigo: c.codigo, pct: c.pct ?? null, hito: c.hito || null, valor: c.valor || 0,
      adicional_id: c.adicional_id || null, movimiento_id: null, pagada_en: null };
  });
  for (const f of filas) await D.guardarCuota(f);
  for (const x of mover) { const [cu, k] = String(x.codigo).split('+'); await D.guardarCuota({ id: x.id, codigo: `${renombres[cu]}+${k}` }); }
  // Las cuentas de cobro siguen a su cuota si cambia de número
  for (const x of marcasAct) { const [cu, n] = partesMarca(x); if (renombres[cu] && renombres[cu] !== cu) await D.guardarCuota({ id: x.id, codigo: `~${x.id}` }); }
  for (const x of marcasAct) { const [cu, n] = partesMarca(x); if (renombres[cu] && renombres[cu] !== cu) await D.guardarCuota({ id: x.id, codigo: `${renombres[cu]}#${n}` }); }
  const quedan = new Set(filas.map(f => f.id).filter(Boolean));
  const conPagos = new Set([...abonosAct.filter(x => x.movimiento_id).map(x => renombres[cuotaDe(x)] || cuotaDe(x)), ...marcasAct.map(x => renombres[partesMarca(x)[0]] || partesMarca(x)[0])]);   // ni una con cuenta de cobro
  for (const x of filasAct) if (!quedan.has(x.id) && !filas.some(f => f.codigo === x.codigo) && !conPagos.has(x.codigo)) await D.borrarCuota(x.id);   // nunca se borra una cuota con pagos
  for (const x of abonosAct) if (!x.movimiento_id) await D.borrarCuota(x.id);   // abono cuyo ingreso se borró
}

/** Asocia el ingreso a la cuota elegida (o lo suelta con codigo ''): una fila de abono con el valor y la fecha del ingreso. */
export async function asociarIngreso(encargoId, plan, codigo, mov) {
  if (codigo && !plan.guardado) await guardarPlan(encargoId, plan.cuotas);   // primero se fijan los códigos del plan
  const actuales = await D.cuotasEncargo(encargoId);
  for (const x of actuales.filter(x => esAbono(x) && x.movimiento_id === mov.id)) await D.borrarCuota(x.id);
  if (!codigo) return;
  const k = actuales.filter(x => esAbono(x) && cuotaDe(x) === codigo).reduce((m, x) => Math.max(m, Number(String(x.codigo).split('+')[1]) || 0), 0) + 1;
  await D.guardarCuota({ encargo_id: encargoId, orden: 900 + k, codigo: `${codigo}+${k}`, pct: null, hito: null, valor: Number(mov.valor) || 0, movimiento_id: mov.id, pagada_en: mov.fecha || null });
}

/** Asocia la cuenta de cobro a la cuota que cobra (o la suelta con codigo ''). cc: { numero, nombre, valor, fecha }. */
export async function asociarCuentaCobro(encargoId, plan, codigo, cc) {
  if (codigo && !plan.guardado) await guardarPlan(encargoId, plan.cuotas);   // primero se fijan los códigos del plan
  const actuales = await D.cuotasEncargo(encargoId);
  for (const x of actuales.filter(x => esMarca(x) && partesMarca(x)[1] === String(cc.numero))) await D.borrarCuota(x.id);
  if (!codigo) return;
  await D.guardarCuota({ encargo_id: encargoId, orden: 800, codigo: `${codigo}#${cc.numero}`, pct: null, hito: cc.nombre || null, valor: Number(cc.valor) || 0, movimiento_id: null, pagada_en: cc.fecha || null });
}

/** Panel «Plan de pagos» de Finanzas del encargo. En celular cada cuota es una tarjeta (CSS). */
export function panelPlan(plan, { admin, codigoProp, folder = '' } = {}) {
  const { cuotas, sigue } = plan;
  const cobrar = c => admin && c === sigue && c.estado !== 'enviada';   // con la cuenta de cobro ya enviada, lo que sigue es el ingreso
  if (!cuotas.some(c => c.valor)) return `<section class="panel plan-pagos"><div class="lv-card-cab"><h3>Plan de pagos</h3></div><p class="sub">Falta el valor del encargo para armar las cuotas.</p></section>`;
  const reparto = cuotas.filter(c => c.pct != null).map(c => pctTxt(c.pctReal ?? c.pct)).join(' / ');
  const fila = c => `<tr class="cuota-${c.estado}${c.sigue ? ' cuota-lista' : ''}">
      <td class="pp-cuota"><b>${esc(nombreCuota(c))}</b>${c.pct != null ? `<span class="sub"> · ${pctTxt(c.pctReal ?? c.pct)} %</span>` : ''}</td>
      <td class="pp-pct num">${c.pct != null ? pctTxt(c.pctReal ?? c.pct) + ' %' : '—'}</td>
      <td class="pp-hito">${esc(c.hito || '')}${c.cc.length ? `<span class="sub pp-cc-n">Cuenta de cobro No. ${c.cc.map(x => esc(x.numero)).join(', ')}</span>` : ''}</td>
      <td class="pp-valor num">${cop(c.valor)}</td>
      <td class="pp-estado">${chipCuota(c)}</td>
      <td class="pp-accion">${cobrar(c) ? `<button type="button" class="btn mini" data-cobrar="${esc(c.codigo)}">Cuenta de cobro</button>` : ''}</td></tr>`;
  // Cada cuenta de cobro del encargo con la cuota que cobra (la que se crea desde una cuota queda asociada sola)
  const listaCc = admin && plan.ccs.length ? `<details class="pp-ccs"${plan.ccSueltas ? ' open' : ''}><summary>Cuenta de cobro de cada cuota</summary>
      ${plan.ccs.map(x => `<div class="pp-cc"><span class="pp-cc-nom"><b>No. ${esc(x.numero)}</b><span class="sub">${cop(x.valor)}${x.fecha ? ` · ${fecha(x.fecha)}` : ''}</span></span>
        <label class="vh" for="pp-cc-${esc(x.numero)}">Cuota que cobra la cuenta de cobro No. ${esc(x.numero)}</label>
        <select id="pp-cc-${esc(x.numero)}" data-cc-cuota="${esc(x.numero)}"><option value="">Sin cuota</option>${cuotas.map(c => `<option value="${esc(c.codigo)}"${c.codigo === x.cuota ? ' selected' : ''}>${esc(nombreCuota(c))}${c.hito ? ' · ' + esc(c.hito) : ''}</option>`).join('')}</select></div>`).join('')}</details>` : '';
  return `<section class="panel plan-pagos">
    <div class="lv-card-cab"><h3>Plan de pagos</h3><span class="sub">${codigoProp ? `De la propuesta ${esc(codigoProp)}` : 'Del valor del encargo'}${reparto ? ` · ${reparto}` : ''}</span>
      ${admin ? `<button type="button" class="btn sec mini" id="pp-editar">Editar cuotas</button>` : ''}</div>
    <div class="tabla-cont"><table class="t-plan"><thead><tr><th>Cuota</th><th class="num">%</th><th>Hito</th><th class="num">Valor</th><th>Estado</th><th><span class="vh">Acción</span></th></tr></thead>
      <tbody>${cuotas.map(fila).join('')}</tbody></table></div>
    ${sigue && cobrar(sigue) ? `<button type="button" class="btn mini pp-cobrar-ipad" data-cobrar="${esc(sigue.codigo)}">Cuenta de cobro · ${esc(nombreCuota(sigue))}</button>` : ''}
    ${plan.avisos.length ? `<p class="aviso pp-aviso" role="status">${plan.avisos.map(esc).join(' ')}</p>` : ''}
    <p class="sub pp-nota">${admin && plan.sinAsignar ? `Hay ${cop(plan.sinAsignar)} recibidos sin cuota asociada: cuentan en Recibido, pero no marcan ninguna cuota hasta que elijas la cuota al editar el ingreso. ` : ''}Una cuota queda pagada cuando los ingresos que le asocias en «Cuota que paga» completan su valor; si llega una parte, queda abonada.</p>
    ${listaCc}${folder}
  </section>`;
}

/** Editar % e hito de las cuotas base (los adicionales salen de sus adicionales). */
export function modalEditarPlan(e, plan, alGuardar) {
  const base = plan.cuotas.filter(c => !esAdic(c));
  const fondo = document.createElement('div'); fondo.className = 'modal-fondo';
  const filaF = (c, i) => `<div class="pp-ed-fila" data-i="${i}"><span class="pp-ed-n">${i + 1}</span>
      <label class="vh" for="pp-pct-${i}">Porcentaje</label><input id="pp-pct-${i}" name="pct" inputmode="decimal" value="${c.pct ?? ''}" ${c.abonado ? 'disabled' : ''} aria-label="Porcentaje de la cuota ${i + 1}">
      <label class="vh" for="pp-hito-${i}">Hito</label><input id="pp-hito-${i}" name="hito" value="${esc(c.hito || '')}" ${c.abonado ? 'disabled' : ''} aria-label="Hito de la cuota ${i + 1}">
      ${c.abonado ? `<span class="sub">${c.pagada ? 'Pagada' : 'Abonada'}</span>` : '<button type="button" class="btn sec mini" data-quitar>Quitar</button>'}</div>`;
  let filas = base.map(c => ({ ...c }));
  const pintar = () => {
    fondo.innerHTML = `<form class="modal" id="fpp" style="max-width:560px"><h2>Cuotas del encargo</h2>
      <p class="sub">El porcentaje es sobre el valor acordado, sin adicionales. Los adicionales entran solos como A1, A2…</p>
      <div class="pp-ed"><div class="pp-ed-cab" aria-hidden="true"><span>Cuota</span><span>%</span><span>Hito</span><span></span></div>${filas.map(filaF).join('')}</div>
      <button type="button" class="btn sec mini" id="pp-mas">Agregar cuota</button>
      <p class="sub" id="pp-suma"></p><div class="aviso" id="pp-aviso"></div>
      <div class="pie-modal"><button class="btn" type="submit">Guardar</button><button type="button" class="btn sec" id="pp-cancelar">Cancelar</button></div></form>`;
    const f = fondo.querySelector('#fpp');
    const leer = () => f.querySelectorAll('.pp-ed-fila').forEach(r => { const c = filas[r.dataset.i]; if (c.abonado) return; c.pct = r.querySelector('[name=pct]').value.replace(',', '.'); c.hito = r.querySelector('[name=hito]').value; });
    const suma = () => { leer(); const s = filas.reduce((a, c) => a + (Number(c.pct) || 0), 0); f.querySelector('#pp-suma').textContent = `Suman ${s} %`; return s; };
    f.addEventListener('input', suma); suma();
    f.querySelector('#pp-mas').onclick = () => { leer(); filas.push({ codigo: '', pct: '', hito: '' }); pintar(); };
    f.querySelectorAll('[data-quitar]').forEach(b => b.onclick = () => { leer(); filas.splice(Number(b.closest('.pp-ed-fila').dataset.i), 1); pintar(); });
    f.querySelector('#pp-cancelar').onclick = () => fondo.remove();
    f.onsubmit = async ev => {
      ev.preventDefault();
      const s = suma(); if (Math.round(s) !== 100) return void (f.querySelector('#pp-aviso').textContent = `Las cuotas deben sumar 100 %; hoy suman ${s} %.`);
      const b = f.querySelector('[type=submit]'); b.disabled = true; b.textContent = 'Guardando…';
      // Los códigos de las cuotas base se renumeran 1, 2, 3…; una pagada conserva su pago
      const nuevas = filas.map((c, i) => ({ ...c, codigo: String(i + 1), pct: Number(c.pct) }));
      const renombres = Object.fromEntries(filas.map((c, i) => [c.codigo, String(i + 1)]).filter(([a]) => a));
      try { await guardarPlan(e.id, [...nuevas, ...plan.cuotas.filter(esAdic)].map((c, i) => ({ ...c, orden: i + 1 })), renombres); fondo.remove(); alGuardar?.(); }
      catch (err) { b.disabled = false; b.textContent = 'Guardar'; f.querySelector('#pp-aviso').textContent = err.message; }
    };
  };
  document.body.appendChild(fondo); pintar();
}
