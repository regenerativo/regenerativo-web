// Plan de pagos del encargo (Andrés, 27 dic 2026). Solo organizativo:
// · las cuotas salen del valor del encargo (60 / 30 / 10 por defecto, como él estructura sus propuestas) y cada adicional entra como «A1», «A2»…;
// · una cuota queda pagada solo cuando Andrés registra el ingreso a mano y la elige (nada automático);
// · no está atado a la cuenta de cobro: el botón «Cuenta de cobro» solo abre el flujo de siempre con el valor y el hito puestos.
import * as D from './datos.js?v=382';
import { cop, fecha, esc } from './formato.js?v=382';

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

/** Cuotas del encargo con su estado. guardadas: filas de encargo_cuotas; valor: valorEncargo(); adics: encargo_adicionales;
 *  recibido: ingresos confirmados del encargo. Una cuota se paga SOLO con los ingresos que Andrés le asocia en «Cuota que paga»;
 *  lo recibido sin cuota asociada suma al pagado del encargo pero no marca ninguna cuota (se muestra como «sin asignar»). */
export function armarPlan(guardadas, valor, adics = [], recibido = 0) {
  const todas = [...(guardadas || [])];
  const abonos = todas.filter(c => esAbono(c) && c.movimiento_id);
  const g = todas.filter(c => !esAbono(c)).sort((a, b) => (a.orden || 0) - (b.orden || 0));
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
  lista = [...lista, ...adic].map((c, i) => {
    const ab = abonos.filter(x => cuotaDe(x) === c.codigo).sort((x, y) => String(x.pagada_en || '').localeCompare(String(y.pagada_en || '')));
    const abonado = ab.reduce((t, x) => t + (Number(x.valor) || 0), 0);
    const pagada = c.valor > 0 && abonado >= c.valor;   // si se borra un ingreso, su abono se suelta y la cuota vuelve a abonada o pendiente
    return { ...c, orden: i + 1, abonos: ab, abonado, falta: Math.max(0, c.valor - abonado), pagada, pagada_en: pagada ? ab.at(-1)?.pagada_en || null : null };
  });
  const sigue = lista.find(c => !c.pagada && c.valor > 0);
  lista.forEach(c => { c.sigue = c === sigue; c.estado = c.pagada ? 'pagada' : c.abonado > 0 ? 'abonada' : c === sigue ? 'lista' : 'pendiente'; });
  const pagado = lista.reduce((t, c) => t + Math.min(c.abonado, c.valor || c.abonado), 0);
  const asignado = abonos.reduce((t, x) => t + (Number(x.valor) || 0), 0);
  return { cuotas: lista, sigue, guardado: !!g.length, pagado, sinAsignar: Math.max(0, Math.round(Number(recibido) || 0) - asignado) };
}

export const ESTADO_CUOTA = { pagada: ['Pagada', 'verde'], abonada: ['Abonada', 'azul'], lista: ['Lista para cobrar', 'azul'], pendiente: ['Pendiente', 'gris'] };
export const chipCuota = c => { const [t, k] = ESTADO_CUOTA[c.estado];
  return `<span class="chip-est ${k}"><i></i>${t}${c.estado === 'pagada' && c.pagada_en ? ` · ${fecha(c.pagada_en)}` : ''}${c.estado === 'abonada' ? ` · faltan ${cop(c.falta)}` : ''}</span>`; };
export const nombreCuota = c => esAdic(c) ? `Adicional ${c.codigo}` : `Cuota ${c.codigo}`;
/** Texto de cada opción de «Cuota que paga»: «Cuota 2 · 30 % · Entrega de la Etapa 2 · 2.460.000 COP». */
export const opcionCuota = c => [nombreCuota(c), c.pct != null ? `${Number(c.pct)} %` : '', c.hito || '', cop(c.valor), c.estado === 'abonada' ? `faltan ${cop(c.falta)}` : ''].filter(Boolean).join(' · ');
/** Código de la cuota que paga un ingreso (por su abono), o ''. */
export const cuotaDeIngreso = (plan, movId) => movId ? (plan?.cuotas.find(c => c.abonos?.some(x => x.movimiento_id === movId))?.codigo || '') : '';

/** Guarda el plan completo (para que los códigos queden fijos). renombres: { códigoAntes: códigoNuevo } al renumerar cuotas. Solo administración. */
export async function guardarPlan(encargoId, cuotas, renombres = {}) {
  const actuales = await D.cuotasEncargo(encargoId);
  const filasAct = actuales.filter(x => !esAbono(x)), abonosAct = actuales.filter(esAbono);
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
  const quedan = new Set(filas.map(f => f.id).filter(Boolean));
  const conPagos = new Set(abonosAct.filter(x => x.movimiento_id).map(x => renombres[cuotaDe(x)] || cuotaDe(x)));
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

/** Panel «Plan de pagos» de Finanzas del encargo. En celular cada cuota es una tarjeta (CSS). */
export function panelPlan(plan, { admin, codigoProp } = {}) {
  const { cuotas, sigue } = plan;
  if (!cuotas.some(c => c.valor)) return `<section class="panel plan-pagos"><div class="lv-card-cab"><h3>Plan de pagos</h3></div><p class="sub">Falta el valor del encargo para armar las cuotas.</p></section>`;
  const reparto = cuotas.filter(c => c.pct != null).map(c => Number(c.pct)).join(' / ');
  const fila = c => `<tr class="cuota-${c.estado}${c.sigue && c.estado !== 'lista' ? ' cuota-lista' : ''}">
      <td class="pp-cuota"><b>${esc(nombreCuota(c))}</b>${c.pct != null ? `<span class="sub"> · ${Number(c.pct)} %</span>` : ''}</td>
      <td class="pp-pct num">${c.pct != null ? Number(c.pct) + ' %' : '—'}</td>
      <td class="pp-hito">${esc(c.hito || '')}</td>
      <td class="pp-valor num">${cop(c.valor)}</td>
      <td class="pp-estado">${chipCuota(c)}</td>
      <td class="pp-accion">${admin && c === sigue ? `<button type="button" class="btn mini" data-cobrar="${esc(c.codigo)}">Cuenta de cobro</button>` : ''}</td></tr>`;
  return `<section class="panel plan-pagos">
    <div class="lv-card-cab"><h3>Plan de pagos</h3><span class="sub">${codigoProp ? `De la propuesta ${esc(codigoProp)}` : 'Del valor del encargo'}${reparto ? ` · ${reparto}` : ''}</span>
      ${admin ? `<button type="button" class="btn sec mini" id="pp-editar">Editar cuotas</button>` : ''}</div>
    <div class="tabla-cont"><table class="t-plan"><thead><tr><th>Cuota</th><th class="num">%</th><th>Hito</th><th class="num">Valor</th><th>Estado</th><th><span class="vh">Acción</span></th></tr></thead>
      <tbody>${cuotas.map(fila).join('')}</tbody></table></div>
    ${admin && sigue ? `<button type="button" class="btn mini pp-cobrar-ipad" data-cobrar="${esc(sigue.codigo)}">Cuenta de cobro · ${esc(nombreCuota(sigue))}</button>` : ''}
    <p class="sub pp-nota">${admin && plan.sinAsignar ? `Hay ${cop(plan.sinAsignar)} recibidos sin cuota asociada: cuentan en Recibido, pero no marcan ninguna cuota hasta que elijas la cuota al editar el ingreso. ` : ''}Una cuota queda pagada cuando los ingresos que le asocias en «Cuota que paga» completan su valor; si llega una parte, queda abonada.</p>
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
      <div class="pp-ed">${filas.map(filaF).join('')}</div>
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
