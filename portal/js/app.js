import * as D from './datos.js?v=422';
import * as M from './modulos.js?v=422';
import { vistaFinanzas, modalMov, icoCat as icoCatF, cuentasEncargo, informeFinanzas } from './finanzas.js?v=422';
import { vistaPersonal } from './personal.js?v=422';
import { MK_TABS, planHTML, enlazarPlan } from './marketing.js?v=422';
import { cop, fecha, pct, iso, diasDeTrabajo, fechaCorte, DIAS_TRABAJO, ESTADOS_TAREA as ESTADOS_TAREA_TXT, ESTADOS_ENCARGO, AYUDA_ESTADOS, faseEncargo, esc } from './formato.js?v=422';
import { ico, icoMenu, icoNav, icoSol, btnIco, enlaceFolder, btnFolder } from './iconos.js?v=422';
import { leerPropuestaXml } from './leer-propuesta.js?v=422';
import { montarPresupuesto, estadoPublicacion, publicarPresupuesto, pdfPublicacion, pdfParaEnviar } from './presupuesto.js?v=422';
import { fuenteActual, olvidarPantalla, enPantalla } from './buscador-local.js?v=422';
import { armarPlan, panelPlan, modalEditarPlan, nombreCuota, asociarCuentaCobro } from './cuotas.js?v=422';
import './campos.js?v=422';   // selectores propios de mes, año, fecha y hora en Finanzas, Finanzas personales y Presupuesto

// Avisos con la gráfica de regenerativo (no la ventana gris del sistema): aparecen abajo y se van solos
window.alert = m => {
  const t = document.createElement('div'); t.className = 'lv-toast'; t.setAttribute('role', 'status');
  t.textContent = String(m ?? '').trim();
  document.body.appendChild(t);
  const dura = 3500 + t.textContent.length * 35;
  t.onclick = () => t.remove();
  setTimeout(() => t.classList.add('fuera'), dura); setTimeout(() => t.remove(), dura + 600);
};

// Ventanas de confirmación y de pregunta con la gráfica de regenerativo (en vez de las grises del sistema)
function dialogo(mensaje, { ok = 'Aceptar', peligro = false, campo = false, valor = '', opcional = false, opciones = null } = {}) {
  if (opciones) campo = true;   // con opciones se elige de una lista en vez de escribir
  return new Promise(res => {
    const fondo = document.createElement('div'); fondo.className = 'modal-fondo dialogo-fondo';
    const [tit, ...resto] = String(mensaje).split('\n\n');
    const e = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    fondo.innerHTML = `<form class="modal dialogo" role="dialog" aria-modal="true"><h2>${e(tit)}</h2>${resto.length ? `<p class="sutil">${e(resto.join(' '))}</p>` : ''}
      ${opciones ? `<select name="v" style="width:100%">${opciones.map(([v, t]) => `<option value="${e(v)}"${v === valor ? ' selected' : ''}>${e(t)}</option>`).join('')}</select>`
        : campo ? `<input name="v" value="${e(valor)}" autocomplete="off" style="width:100%">` : ''}
      <div class="pie-modal pie-dialogo"><button type="button" class="btn sec" data-no>Cancelar</button><button class="btn${peligro ? ' peligro' : ''}" type="submit">${e(ok)}</button></div></form>`;
    document.body.appendChild(fondo);
    const f = fondo.querySelector('form'), inp = f.querySelector('input, select');
    const cerrar = v => { fondo.remove(); document.removeEventListener('keydown', tecla, true); res(v); };
    const tecla = ev => { if (ev.key === 'Escape') { ev.stopPropagation(); cerrar(campo ? null : false); } };
    document.addEventListener('keydown', tecla, true);
    f.querySelector('[data-no]').onclick = () => cerrar(campo ? null : false);
    fondo.addEventListener('click', ev => { if (ev.target === fondo) cerrar(campo ? null : false); });
    f.onsubmit = ev => { ev.preventDefault(); if (!campo) return cerrar(true); const v = inp.value.trim(); if (!v && !opcional && !opciones) { inp.focus(); return; } cerrar(v); };
    setTimeout(() => (inp || f.querySelector('[type=submit]')).focus(), 50);
  });
}
// Buscador general (el botón de colores): es el único buscador del portal. Busca en todo lo que cada quien puede ver
// (la base aplica los permisos) y, arriba, en la pantalla abierta (actividades, ítems, movimientos… que la pantalla registra).
// Busca donde está la persona (Andrés, 25 dic 2026): en el Inicio, en todo; dentro de un encargo, solo en ese encargo; en Finanzas,
// solo finanzas; en Propuestas, solo propuestas. El ámbito sale como etiqueta en el campo y con un toque se amplía a todo el portal.
let encAbierto = null, soloPantalla = false;   // encargo de la página abierta; el cliente solo busca en su pantalla
function ambitoBus() {
  if (encAbierto) return { nombre: encAbierto.nombre, encargo: encAbierto.id };
  const s = location.hash.replace(/^#\/?/, '').split(/[/?]/)[0];
  if (s === 'finanzas') return { nombre: 'Finanzas', tipo: 'Movimiento' };
  if (s === 'propuestas') return { nombre: 'Propuestas', tipo: 'Propuesta' };
  if (s === 'encargos') return { nombre: 'Encargos', tipo: 'Encargo' };
  if (s === 'personal') return { nombre: 'Finanzas personales', soloPantalla: true };   // lo personal no está en la búsqueda de la base
  return null;   // Inicio y lo demás: todo el portal
}
const PLURAL_BUS = { Movimiento: 'Movimientos', Archivo: 'Archivos de OneDrive' };
// Buscador de la barra de arriba: en celular es la lupa de colores en círculo; en iPad y escritorio, la misma lupa dentro de un campo con texto (y ⌘K en escritorio)
// Claude: una píldora con la palabra, igual en celular, iPad y escritorio (Andrés, 28 dic 2026)
const btnClaudeTop = () => `<a class="lv-claude-top" href="https://claude.ai/project/01a07ee0-6e6e-76ae-8f6f-875a422348d9" target="_blank" rel="noopener" title="Abrir el chat de regenerativo con Claude" aria-label="Abrir el chat de regenerativo con Claude">Claude</a>`;
const btnBuscarTop = () => `<button type="button" class="lv-buscar-top" data-buscar aria-label="Buscar" title="Buscar (Ctrl + K)"><span class="lv-lupa">${icoMenu('buscar')}</span></button>`;
const btnOrbe = () => `<button type="button" class="lv-orbe" data-buscar aria-label="Buscar en el portal" title="Buscar (Ctrl + K)"><span class="lv-orbe-luz" aria-hidden="true"></span>${icoMenu('buscar')}</button>`;
// El cliente no tiene buscador general; en las pantallas con lista (presupuesto, programación) aparece el botón para buscar en ellas
addEventListener('reg-buscar-pantalla', () => {
  const lv = document.querySelector('.lv'); if (!lv || lv.querySelector('[data-buscar]')) return;
  lv.querySelector('.lv-top')?.insertAdjacentHTML('beforeend', btnBuscarTop());
  lv.querySelector('.main')?.insertAdjacentHTML('beforebegin', btnOrbe());
});
async function abrirBuscador() {
  if (document.querySelector('.buscador-fondo')) return;
  const local = fuenteActual(), soloLocal = soloPantalla, admin = !soloLocal && await D.esAdmin();
  let amb = soloLocal ? null : ambitoBus();
  const fondo = document.createElement('div'); fondo.className = 'modal-fondo buscador-fondo';
  fondo.innerHTML = `<div class="bus-envoltura"><span class="bus-luz" aria-hidden="true"></span><div class="modal buscador" role="dialog" aria-modal="true" aria-label="Buscar en el portal">
    <label class="bus-campo">${icoMenu('buscar')}<input type="text" placeholder="${soloLocal ? `Buscar en ${esc(local?.nombre || 'esta pantalla')}` : amb ? `Buscar en ${esc(amb.nombre)}…` : 'Buscar encargos, clientes, documentos, códigos…'}" autocomplete="off" enterkeyhint="search"></label>
    <div class="bus-ambito"></div>
    <div class="bus-res" aria-live="polite"><p class="sub">Escribe al menos 2 letras.</p></div></div></div>`;
  document.body.appendChild(fondo);
  const inp = fondo.querySelector('input'), res = fondo.querySelector('.bus-res');
  const caja = fondo.querySelector('.bus-ambito');
  const pintarAmbito = () => { caja.hidden = !amb && !soloLocal; caja.innerHTML = soloLocal ? `<span class="bus-chip">En ${esc(local?.nombre || 'esta pantalla')}</span>`
    : amb ? `<span class="bus-chip">En ${esc(amb.nombre)}</span><button type="button" class="bus-ampliar">Buscar en todo el portal</button>` : '';
    const b = caja.querySelector('.bus-ampliar'); if (b) b.onclick = () => { amb = null; inp.placeholder = 'Buscar encargos, clientes, documentos, códigos…'; pintarAmbito(); buscarYa(); inp.focus(); }; };
  const cerrar = () => { fondo.remove(); document.removeEventListener('keydown', tecla, true); removeEventListener('hashchange', cerrar); };
  const tecla = ev => { if (ev.key === 'Escape') { ev.stopPropagation(); cerrar(); } };
  document.addEventListener('keydown', tecla, true); addEventListener('hashchange', cerrar);
  fondo.addEventListener('click', ev => { if (ev.target === fondo) cerrar(); });
  const enlace = r => {
    if (r.tipo === 'Propuesta') return '#/propuestas';
    if (r.tipo === 'Movimiento' && (!r.encargo_nombre || r.modulo === 'finanzas')) return `#/finanzas/${(r.fecha || '').slice(0, 7)}`;
    if (!r.encargo_nombre) return r.tipo === 'Cliente' ? '#/recursos/clientes' : '#/';
    const slug = D.slugEncargo({ nombre: r.encargo_nombre });
    return `#/${slug}${r.modulo && r.modulo !== 'resumen' ? '/' + r.modulo : ''}`;
  };
  const sub = t => String(t || '').replace(/(-?\d{4,}) COP/g, (_, n) => `${Number(n).toLocaleString('es-CO')} COP`);
  let turno = 0, t, locales = [];
  const buscarYa = () => {
    clearTimeout(t); const q = inp.value.trim();
    if (q.length < 2) { res.innerHTML = '<p class="sub">Escribe al menos 2 letras.</p>'; return; }
    t = setTimeout(async () => {
      const mio = ++turno; res.classList.add('cargando');
      const encargo = amb?.encargo || '', tipo = amb?.tipo || '', encNom = encargo ? amb.nombre : '';
      try {
        // En esta pantalla: lo que la página abierta registró (sin pedir nada al servidor)
        locales = enPantalla(q);
        const enServidor = !soloLocal && !amb?.soloPantalla;
        const conArchivos = admin && q.length >= 3 && !tipo && !amb?.soloPantalla;   // archivos de OneDrive: en todo el portal o en el encargo
        const [l0, arch] = await Promise.all([enServidor ? D.buscar(q, { encargo, tipo }) : [], conArchivos ? D.buscarArchivos(q) : []]); if (mio !== turno) return;
        // Archivos de OneDrive (por nombre o código, p. ej. REGAD): se abren en OneDrive
        const l = [...l0, ...arch.filter(a => !encargo || a.encargo_nombre === encNom).map(a => ({ tipo: 'Archivo', titulo: a.nombre, sub: a.carpeta, encargo_nombre: a.encargo_nombre, web: a.web }))];
        const grupos = {}; l.forEach(r => (grupos[r.tipo] ||= []).push(r));
        const enPag = locales.length ? `<p class="bus-grupo">En esta pantalla · ${esc(local?.nombre || '')}</p>
          <ul>${locales.map((r, i) => `<li><button type="button" data-local="${i}"><b>${esc(r.titulo || '(sin nombre)')}</b><span class="sub">${esc(r.sub || '')}</span></button></li>`).join('')}</ul>` : '';
        res.innerHTML = enPag + Object.entries(grupos).map(([g, rs]) => `<p class="bus-grupo">${esc(PLURAL_BUS[g] || g + 's')}</p>
          <ul>${rs.map(r => `<li><a href="${esc(r.web || enlace(r))}"${r.web ? ' target="_blank" rel="noopener"' : ''}><b>${esc(r.titulo || '(sin nombre)')}</b><span class="sub">${esc([sub(r.sub), r.tipo !== 'Encargo' && r.encargo_nombre && !encargo ? r.encargo_nombre : ''].filter(Boolean).join(' · '))}</span></a></li>`).join('')}</ul>`).join('')
          || `<p class="sub">No encontré nada con «${esc(q)}»${amb ? ` en ${esc(amb.nombre)}` : soloLocal ? ` en ${esc(local?.nombre || 'esta pantalla')}` : ''}.</p>`;
        res.querySelectorAll('[data-local]').forEach(b => b.onclick = () => { const r = locales[+b.dataset.local]; cerrar(); r?.ir?.(); });
      } catch (err) { if (mio === turno) res.innerHTML = `<p class="sub">${esc(msg(err))}</p>`; }
      finally { if (mio === turno) res.classList.remove('cargando'); }
    }, 250);
  };
  inp.oninput = buscarYa;
  pintarAmbito();
  setTimeout(() => inp.focus(), 50);
}
// Portal como app en el celular: service worker y notificaciones de este dispositivo
const esIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const comoApp = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pushPosible = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
let swReg = null;
if ('serviceWorker' in navigator && !D.MODO_DEMO) navigator.serviceWorker.register('sw.js', { scope: './' }).then(r => { swReg = r; }).catch(() => {});
// iPhone Duo (plegable): con el teléfono abierto (pantalla grande) la barra de pestañas va vertical en el borde derecho;
// cerrado (pantalla exterior) queda abajo, como en cualquier iPhone.
// Se reconoce por la forma de la pantalla: los iPhone normales son alargados (≈2:1); el Duo es casi cuadrado.
function barraDuo() {
  const sw = screen.width, sh = screen.height, corto = Math.min(sw, sh), largo = Math.max(sw, sh);
  const duo = /iPhone/.test(navigator.userAgent) && largo / corto < 1.6;
  const exterior = duo && corto < 600;
  const lado = duo && !exterior;   // pedido de Andrés: barra a la derecha solo con el Duo abierto; cerrado, abajo
  const r = document.documentElement, antes = r.classList.contains('barra-lado');
  r.classList.toggle('duo', duo); r.classList.toggle('barra-lado', lado);
  if (antes !== lado && window.__tabInd) requestAnimationFrame(() => window.__tabInd());
}
barraDuo();
addEventListener('resize', barraDuo);
addEventListener('orientationchange', () => setTimeout(barraDuo, 150));

// Sin señal: franja arriba que avisa que se está viendo la última copia guardada
function franjaRed() {
  let f = document.getElementById('lv-sinred');
  if (navigator.onLine) { if (f) f.remove(); return; }
  if (f) return;
  f = document.createElement('div'); f.id = 'lv-sinred'; f.setAttribute('role', 'status');
  f.textContent = 'Sin conexión · información guardada';
  document.body.appendChild(f);
}
addEventListener('offline', franjaRed);
addEventListener('online', () => { franjaRed(); if (!document.body.classList.contains('ingreso')) ir(); });
if (document.body) franjaRed(); else addEventListener('DOMContentLoaded', franjaRed);
async function pushActivo() { try { const r = swReg || await navigator.serviceWorker.getRegistration(); return !!(r && await r.pushManager.getSubscription()); } catch (_) { return false; } }
const nomDispositivo = () => esIOS ? (/iPad/.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && !/iPhone/.test(navigator.userAgent) ? 'iPad' : 'iPhone') + (comoApp ? ' · app' : ' · navegador')
  : /Android/.test(navigator.userAgent) ? 'Android' + (comoApp ? ' · app' : ' · navegador') : /Mac/.test(navigator.platform) ? 'Mac' : /Win/.test(navigator.platform) ? 'Windows' : 'Este equipo';
// ---------------- Avisos (campana): historial de notificaciones, preferencias y recordatorios ----------------
let avisosN = 0, avisosT = 0;
async function refrescarAvisos(forzar) {
  if (D.MODO_DEMO || (!forzar && Date.now() - avisosT < 30000)) return;
  avisosT = Date.now();
  const n = await D.avisosSinLeer().catch(() => avisosN);
  if (n === avisosN && !forzar) return;
  avisosN = n;
  document.querySelectorAll('.lv-badge').forEach(b => { b.hidden = !n; b.textContent = n > 99 ? '99+' : n || ''; });
  try { if (navigator.setAppBadge) n ? navigator.setAppBadge(n) : navigator.clearAppBadge(); } catch (_) {}   // número sobre el ícono de la app
}
setInterval(() => { if (document.visibilityState === 'visible' && document.querySelector('.lv-badge')) refrescarAvisos(); }, 60000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && document.querySelector('.lv-badge')) refrescarAvisos(true); });

const TIPOS_AVISO = [
  ['correo', 'Correos', 'Lo que llega al buzón de regenerativo (menos los avisos del banco)'],
  ['clientes', 'Clientes', 'Comentarios y pendientes que dejan los clientes'],
  ['finanzas', 'Finanzas', 'Gastos e ingresos por confirmar'],
  ['equipo', 'Equipo', 'Cambios que hacen otras personas en los encargos'],
  ['recordatorios', 'Mis recordatorios', 'Los que creas en Inicio, a su hora'],
  ['comite', 'Comité', 'Lunes a las 8:00 a. m.'],
  ['cuentas', 'Cuentas del día', 'Todos los días a las 9:00 p. m.'],
];
const NOM_TIPO = Object.fromEntries(TIPOS_AVISO.map(([k, n]) => [k, n]).concat([['prueba', 'Prueba'], ['general', 'Aviso']]));

// Solo se muestran los avisos sin ver. Al abrir esta página quedan vistos: se ven esta vez y ya no vuelven a salir.
async function vistaAvisos(s) {
  const lista = (await D.avisos(150).catch(() => [])).filter(a => !a.leido);
  if (lista.length) D.marcarAvisos(lista.map(a => a.id)).then(() => refrescarAvisos(true)).catch(() => {});
  const dia = f => { const d = new Date(f), h = new Date(); const a = new Date(h); a.setDate(h.getDate() - 1);
    const k = x => x.toLocaleDateString('es-CO', { timeZone: 'America/Bogota' });
    return k(d) === k(h) ? 'Hoy' : k(d) === k(a) ? 'Ayer' : d.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Bogota' }); };
  const hora = f => new Date(f).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' });
  let ult = '';
  const filas = lista.map(a => { const g = dia(a.fecha); const cab = g !== ult ? `<li class="av-dia">${esc(g.charAt(0).toUpperCase() + g.slice(1))}</li>` : ''; ult = g;
    return `${cab}<li><a class="av-item${a.leido ? '' : ' nuevo'}" href="${esc(a.url || '#/')}" data-aviso="${a.id}"${/^https?:/.test(a.url || '') ? ' target="_blank" rel="noopener"' : ''}>
      <span class="av-punto" aria-hidden="true"></span><span class="av-txt"><span class="av-tipo">${esc(NOM_TIPO[a.tipo] || 'Aviso')} · ${esc(hora(a.fecha))}</span><b>${esc(a.titulo)}</b>${a.cuerpo ? `<span class="sub">${esc(a.cuerpo)}</span>` : ''}</span></a></li>`; }).join('');
  const sinLeer = lista.filter(a => !a.leido).length;
  marco(s, { titulo: 'Notificaciones', ruta: 'Notificaciones', activo: 'avisos', eyebrow: sinLeer ? `${sinLeer} sin ver` : 'Al día',
    acciones: `${s.admin ? '<a class="btn sec" href="#/ajustes">Elegir qué notificaciones recibo</a>' : ''}`,
    // Activar o apagar las notificaciones de este dispositivo, a la vista en la página de la campana (Andrés, 2 ene 2027:
    // «no veo ninguna opción para activarlas en ninguno de los 3 equipos»); antes solo estaba escondida en Ajustes
    html: `<section class="panel" id="avisos-disp-pag"></section><section class="panel avisos-lista">${lista.length ? `<ul>${filas}</ul>` : '<p class="sub">No tienes notificaciones nuevas. Las que ya viste no vuelven a aparecer.</p>'}</section>` });
  panelAvisos($('#avisos-disp-pag'));
  document.querySelectorAll('[data-aviso]').forEach(a => a.addEventListener('click', ev => {
    const u = a.getAttribute('href') || '';
    if (u.startsWith('/portal/#') || u === '/portal/') { ev.preventDefault(); location.hash = u.replace(/^\/portal\/?/, '').replace(/^#?/, '#') || '#/'; }
    else if (u.startsWith('/portal/')) { ev.preventDefault(); location.href = u; }   // p. ej. abrir el correo en Mail
  }));
}

// Ajustes → qué avisos recibir (se aplica a la cuenta, en todos sus dispositivos)
// Ajustes · verificación en dos pasos de la cuenta con la que se entró
async function panelDosPasos(caja) {
  if (!caja) return;
  const cab = `<div class="od-cab"><h3>Verificación en dos pasos</h3><span class="sub">Al entrar con correo, además de la contraseña pide el código de tu app autenticadora.</span></div>`;
  if (D.MODO_DEMO) { caja.innerHTML = cab + '<p class="sub">Disponible con la cuenta real.</p>'; return; }
  let f = null; try { f = await D.mfaEstado(); } catch (_) {}
  if (f) {
    caja.innerHTML = cab + `<div class="dp-fila"><span class="etiqueta despego">Activa</span><span class="sub">Desde ${fecha(f.created_at)}</span><button type="button" class="btn sec mini" id="dp-quitar" style="margin-left:auto">Desactivar</button></div><div class="aviso" id="dp-aviso"></div>`;
    $('#dp-quitar').onclick = async ev => {
      const b = ev.currentTarget;
      if (!b.dataset.ok) { b.dataset.ok = '1'; b.textContent = '¿Seguro? Toca de nuevo'; return; }
      b.disabled = true;
      try { await D.mfaQuitar(f.id); panelDosPasos(caja); } catch (e) { $('#dp-aviso').textContent = msg(e); b.disabled = false; }
    };
    return;
  }
  caja.innerHTML = cab + `<div class="dp-fila"><span class="etiqueta">Sin activar</span><button type="button" class="btn mini" id="dp-activar" style="margin-left:auto">Activar</button></div><div class="aviso" id="dp-aviso"></div>`;
  $('#dp-activar').onclick = async ev => {
    ev.currentTarget.disabled = true;
    let n; try { n = await D.mfaInscribir(); } catch (e) { $('#dp-aviso').textContent = msg(e); ev.currentTarget.disabled = false; return; }
    const qr = n.qr.startsWith('data:') ? n.qr : 'data:image/svg+xml;utf8,' + encodeURIComponent(n.qr);
    caja.innerHTML = cab + `<div class="dp-paso">
      <img class="dp-qr" src="${qr}" alt="Código QR para la app autenticadora" width="180" height="180">
      <div class="dp-txt">
        <p><b>1.</b> En la app autenticadora toca «Agregar» y escanea el código. En el mismo celular, copia la clave y pégala en la app.</p>
        <p class="dp-clave"><span class="clave-vis">${esc(n.secreto)}</span> <button type="button" class="btn mini sec copiar" data-copia="${esc(n.secreto)}">Copiar</button></p>
        <p><b>2.</b> Escribe el código de 6 dígitos que muestra la app.</p>
        <form id="dp-f" class="dp-form"><input id="dp-codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="000000" aria-label="Código de 6 dígitos" required><button class="btn mini" type="submit">Confirmar</button><button class="btn sec mini" type="button" id="dp-cancelar">Cancelar</button></form>
        <div class="aviso" id="dp-aviso"></div>
      </div></div>`;
    caja.querySelector('.copiar').onclick = e => { navigator.clipboard?.writeText(n.secreto).then(() => { e.target.textContent = 'Copiada'; }).catch(() => {}); };
    $('#dp-cancelar').onclick = () => { D.mfaQuitar(n.id).catch(() => {}); panelDosPasos(caja); };
    $('#dp-f').onsubmit = async e => {
      e.preventDefault(); const b = $('#dp-f .btn'); b.disabled = true; $('#dp-aviso').textContent = '';
      try { await D.mfaConfirmar(n.id, $('#dp-codigo').value); panelDosPasos(caja); } catch (err) { $('#dp-aviso').textContent = msg(err); b.disabled = false; }
    };
  };
}

async function panelPrefsAvisos(caja) {
  if (!caja) return;
  const p = await D.prefsAvisos().catch(() => ({}));
  caja.insertAdjacentHTML('beforeend', `<div class="av-prefs"><div class="od-cab"><h3>Qué notificaciones recibir</h3></div><p class="sub">Se aplica a tu cuenta en todos tus dispositivos. Lo que apagues no te llega ni queda en Notificaciones.</p>
    ${TIPOS_AVISO.map(([k, n, d]) => `<label class="lv-check av-pref"><input type="checkbox" data-pref="${k}" ${p[k] === false ? '' : 'checked'}><span><b>${n}</b><small>${d}</small></span></label>`).join('')}</div>`);
  caja.querySelectorAll('[data-pref]').forEach(c => c.onchange = async () => {
    c.disabled = true;
    try { await D.guardarPrefAviso(c.dataset.pref, c.checked); } catch (err) { c.checked = !c.checked; alert(msg(err)); }
    c.disabled = false;
  });
}

// Inicio → recordatorio nuevo con fecha y hora
function modalRecordatorio(r = null) {
  const fondo = document.createElement('div'); fondo.className = 'modal-fondo';
  const base = r ? new Date(r.cuando) : new Date(Date.now() + 3600e3);
  const loc = new Date(base.getTime() - base.getTimezoneOffset() * 60000).toISOString();
  fondo.innerHTML = `<form class="modal" id="frec"><h2>${r ? 'Recordatorio' : 'Nuevo recordatorio'}</h2>
    <p class="sub">Te llega como notificación a la hora que elijas.</p>
    <div class="grilla-form">
      <div class="ancho"><label>Qué te recuerdo</label><input name="texto" required maxlength="200" placeholder="Ej.: Llamar al proveedor de madera" value="${esc(r?.texto || '')}"></div>
      <div><label>Fecha</label><input type="date" name="fecha" required value="${loc.slice(0, 10)}"></div>
      <div><label>Hora</label><input type="time" name="hora" required value="${r ? loc.slice(11, 16) : loc.slice(11, 13) + ':00'}"></div>
    </div>
    <div class="aviso" id="aviso"></div>
    <div class="pie-modal">${r ? '<button type="button" class="btn sec" id="borrar">Eliminar</button>' : ''}<button type="button" class="btn sec" id="cancelar">Cancelar</button><button class="btn" type="submit">Guardar</button></div></form>`;
  document.body.appendChild(fondo);
  $('#cancelar', fondo).onclick = () => fondo.remove();
  const b = $('#borrar', fondo); if (b) b.onclick = async () => { await D.borrarRecordatorio(r.id).catch(err => alert(msg(err))); fondo.remove(); ir(); };
  $('#frec', fondo).onsubmit = async ev => {
    ev.preventDefault();
    const f = new FormData(ev.target), texto = String(f.get('texto')).trim(), cuando = new Date(`${f.get('fecha')}T${f.get('hora')}`);
    if (!texto) return; if (isNaN(cuando)) { $('#aviso', fondo).textContent = 'Revisa la fecha y la hora.'; return; }
    if (cuando < new Date(Date.now() - 60000)) { $('#aviso', fondo).textContent = 'Esa hora ya pasó. Elige una hora futura.'; return; }
    try { if (r) await D.cambiarRecordatorio(r.id, { texto, cuando: cuando.toISOString(), enviado: false }); else await D.crearRecordatorio(texto, cuando.toISOString()); fondo.remove(); ir(); }
    catch (err) { $('#aviso', fondo).textContent = msg(err); }
  };
  setTimeout(() => $('input[name=texto]', fondo).focus(), 50);
}

// Ajustes → Notificaciones en este dispositivo: un solo botón que hace lo que toca según el dispositivo
async function panelAvisos(caja) {
  if (!caja) return;
  let estado, txt, boton = '', extra = '';
  if (D.MODO_DEMO) { estado = 'no'; txt = 'No disponible en modo demostración.'; }
  else if (esIOS && !comoApp) { estado = 'no'; txt = 'En iPhone y iPad las notificaciones solo llegan con el portal instalado como app.'; boton = '<button class="btn" data-av="instalar">Cómo instalarlo</button>'; }
  else if (!pushPosible) { estado = 'no'; txt = 'Este navegador no recibe notificaciones. Usa Chrome, Edge o Safari actualizados.'; }
  else if (Notification.permission === 'denied') { estado = 'no'; txt = 'Las notificaciones de regenerativo.co están bloqueadas en este dispositivo.'; boton = '<button class="btn sec" data-av="bloqueadas">Cómo permitirlas</button>'; }
  else if (await pushActivo()) { estado = 'ok'; txt = 'Activas. Te avisa cuando un cliente comenta o deja un pendiente y cuando entra un movimiento por confirmar.'; boton = '<button class="btn sec" data-av="probar">Enviar prueba</button><button class="btn sec" data-av="apagar">Desactivar</button>'; }
  else { estado = 'no'; txt = 'Apagadas en este dispositivo.'; boton = '<button class="btn" data-av="activar">Activar</button>'; }
  caja.innerHTML = `<div class="od-cab"><h3>Notificaciones en este dispositivo</h3><span class="sub">${esc(nomDispositivo())}</span></div>
    <div class="estado-od ${estado}"><span class="punto"></span><span>${esc(txt)}</span></div>${boton ? `<div class="av-botones">${boton}</div>` : ''}${extra}`;
  caja.querySelectorAll('[data-av]').forEach(b => b.onclick = async () => {
    const a = b.dataset.av; b.disabled = true;
    try {
      if (a === 'instalar') await dialogo('Instala el portal en tu ' + (/iPad/.test(nomDispositivo()) ? 'iPad' : 'iPhone') + '\n\nEn Safari toca Compartir (el cuadrado con la flecha) y luego «Agregar a inicio». Abre regenerativo desde el ícono nuevo, entra a Ajustes y toca «Activar».', { ok: 'Entendido' });
      else if (a === 'bloqueadas') await dialogo('Permitir notificaciones\n\n' + (esIOS ? 'En el iPhone ve a Configuración → Notificaciones → regenerativo y actívalas.' : 'Toca el candado junto a la dirección (regenerativo.co), busca Notificaciones y elige Permitir. Luego vuelve aquí.'), { ok: 'Entendido' });
      else if (a === 'activar') await activarAvisos();
      else if (a === 'probar') { await D.probarPush(); alert('Listo. Te llegará una notificación de prueba.'); }
      else if (a === 'apagar') { const r = swReg || await navigator.serviceWorker.getRegistration(); const sub = r && await r.pushManager.getSubscription(); if (sub) { await D.quitarPush(sub.endpoint).catch(() => {}); await sub.unsubscribe(); } alert('Notificaciones desactivadas en este dispositivo.'); }
    } catch (err) { alert(msg(err)); }
    panelAvisos(caja);
  });
}
const b64aBytes = s => { const p = '='.repeat((4 - s.length % 4) % 4); const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
async function activarAvisos(a) {
  if (esIOS && !comoApp) {
    return dialogo('Instala el portal en tu iPhone\n\nEn Safari toca Compartir (el cuadrado con la flecha) y luego «Agregar a inicio». Abre regenerativo desde el ícono nuevo y vuelve a tocar «Activar notificaciones».', { ok: 'Entendido' });
  }
  if (!pushPosible) return dialogo('Este navegador no recibe notificaciones\n\nÁbrelo en Chrome, Edge o Safari actualizados.', { ok: 'Entendido' });
  try {
    const permiso = await Notification.requestPermission();
    if (permiso !== 'granted') return dialogo('Notificaciones bloqueadas\n\nPermite las notificaciones de regenerativo.co en los ajustes del navegador o del celular.', { ok: 'Entendido' });
    const r = swReg || await navigator.serviceWorker.ready;
    const sub = await r.pushManager.getSubscription() || await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64aBytes(D.PUSH_PUBLICA) });
    const disp = esIOS ? 'iPhone o iPad' : /Android/.test(navigator.userAgent) ? 'Android' : /Mac/.test(navigator.platform) ? 'Mac' : /Win/.test(navigator.platform) ? 'Windows' : 'Otro';
    await D.guardarPush(sub, disp);
    alert('Listo. Te llegará una notificación de prueba.');
  } catch (err) { dialogo('No se pudieron activar las notificaciones\n\n' + msg(err), { ok: 'Entendido' }); }
}
document.addEventListener('click', ev => { const b = ev.target.closest('[data-buscar]'); if (!b) return; ev.preventDefault(); abrirBuscador(); });
document.addEventListener('keydown', ev => { if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'k' && document.querySelector('[data-buscar]')) { ev.preventDefault(); abrirBuscador(); } });
// El isotipo y «regenerativo» llevan al Inicio del portal en los tres dispositivos; si ya está en el Inicio, la página sube al principio
document.addEventListener('click', ev => { const a = ev.target.closest?.('a.lv-riel-iso, a.logo-reg'); if (!a || !a.closest('.lv')) return;
  if (location.hash === '#/' || location.hash === '' || location.hash === '#') { ev.preventDefault(); scrollTo({ top: 0, behavior: 'smooth' }); } });
// Cursor real (mouse o trackpad, también en el iPad): los íconos responden al pasar el cursor; con el dedo no (CSS html.con-cursor)
// Con teclado y trackpad puestos el iPad lo anuncia (any-pointer: fine): desde ese momento ya responde, sin esperar a mover el cursor
{ const fino = matchMedia('(any-hover: hover) and (any-pointer: fine)'); const marcar = () => document.documentElement.classList.toggle('con-cursor', fino.matches);
  marcar(); fino.addEventListener?.('change', marcar); }
addEventListener('pointermove', ev => { const si = ev.pointerType === 'mouse'; if (si !== document.documentElement.classList.contains('con-cursor')) document.documentElement.classList.toggle('con-cursor', si); }, { passive: true });
addEventListener('pointerdown', ev => { if (ev.pointerType !== 'mouse') document.documentElement.classList.remove('con-cursor'); }, { passive: true });
// Celular y tablet: al bajar, las barras se recogen para dar espacio; al subir (o al tocar la barra recogida) vuelven.
// Un solo movimiento continuo, como la barra de Instagram que mandó Andrés (28 dic 2026): la barra no se rehace, se recorta.
// Su borde corre hacia la forma recogida (abajo, de derecha a izquierda hasta la píldora de la sección; arriba, hacia el centro)
// y lo que va quedando por fuera se desvanece justo cuando el borde le pasa por encima; al abrir, el borde corre al revés y cada
// cosa aparece cuando el borde la alcanza. Nada se mueve de su sitio. 380 ms: el video de referencia lo hace en unos 200 y la curva lleva casi todo el recorrido al comienzo. Umbral con histéresis: 48 px hacia abajo o hacia arriba.
{ const html = document.documentElement, SUAVE = 'cubic-bezier(.32, .72, 0, 1)', DUR = 380;
  const quieta = matchMedia('(prefers-reduced-motion: reduce)');
  const formas = () => ['.lv-tabs-in', '.lv-top'].map(q => document.querySelector(q)).filter(el => el && el.offsetWidth);
  const visibles = el => [...el.children].filter(c => c.offsetWidth);
  const caja = el => el.getBoundingClientRect();
  const radio = el => parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
  // Recorte que deja ver, dentro de la caja grande g, solo la caja chica c (con su redondeo)
  const recorte = (g, c, r) => `inset(${Math.max(0, c.top - g.top)}px ${Math.max(0, g.right - c.right)}px ${Math.max(0, g.bottom - c.bottom)}px ${Math.max(0, c.left - g.left)}px round ${r}px)`;
  // Qué tan lejos (0 a 1) está una pieza del borde que corre: así se apaga o se prende cuando el borde la cruza
  const tramo = (g, c, p) => {
    let t = 0;
    if (p.right > c.right + 1 && g.right > c.right) t = Math.max(t, (g.right - p.right) / (g.right - c.right));
    if (p.left < c.left - 1 && c.left > g.left) t = Math.max(t, (p.left - g.left) / (c.left - g.left));
    return Math.min(1, Math.max(0, t));
  };
  // Arriba la barra se recoge al centro: sus íconos viajan hacia la píldora y salen de ella hacia los lados al abrir
  const hacia = (el, c, q) => el.matches('.lv-top') && Math.abs(q.left + q.width / 2 - (c.left + c.width / 2)) > c.width / 2 ? Math.round(((c.left + c.width / 2) - (q.left + q.width / 2)) * 0.7) : 0;
  let turno = 0, vivas = [];
  const parar = () => { vivas.forEach(a => a.cancel()); vivas = []; };
  const correr = (el, k, o) => { const a = el.animate(k, o); vivas.push(a); return a; };
  const cambiarBarras = async si => {
    if (cambiarBarras.yendo === si) return;
    if (cambiarBarras.yendo == null && html.classList.contains('bajando') === si) return;
    const mio = ++turno; parar();
    const els = formas();
    if (html.classList.contains('bajando') === si) { cambiarBarras.yendo = null; return; }   // cambió de idea a mitad: queda como estaba
    if (quieta.matches || !els.length || !Element.prototype.animate) { html.classList.toggle('bajando', si); cambiarBarras.yendo = null; return; }
    cambiarBarras.yendo = si;
    if (si) {
      // Se mide la forma recogida sin pintarla, y la barra abierta se recorta hasta ella
      const g = els.map(caja), rg = els.map(radio);
      html.classList.add('bajando'); const c = els.map(caja), rc = els.map(radio); html.classList.remove('bajando');
      const fin = els.map((el, i) => {
        const piezas = visibles(el);
        piezas.forEach(p => { const q = caja(p), t = tramo(g[i], c[i], q), dx = hacia(el, c[i], q);
          correr(p, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${dx}px)` }],
            dx ? { duration: DUR * 0.7, easing: SUAVE, fill: 'forwards' } : { duration: DUR * 0.3, delay: DUR * 0.55 * t, easing: 'ease-out', fill: 'forwards' }); });
        return correr(el, [{ clipPath: recorte(g[i], g[i], rg[i]) }, { clipPath: recorte(g[i], c[i], rc[i]) }], { duration: DUR, easing: SUAVE, fill: 'forwards' }).finished;
      });
      await Promise.all(fin).catch(() => {});
      if (mio !== turno) return;
      html.classList.add('bajando'); cambiarBarras.yendo = null; parar();
      els.forEach(el => visibles(el).forEach(p => correr(p, [{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' })));
    } else {
      // La barra se abre desde la píldora
      const c = els.map(caja), rc = els.map(radio);
      html.classList.remove('bajando'); cambiarBarras.yendo = null; parar();
      els.forEach((el, i) => {
        const g = caja(el), rg = radio(el);
        visibles(el).forEach(p => { const q = caja(p), t = tramo(g, c[i], q), dx = hacia(el, c[i], q);
          correr(p, [{ opacity: 0, transform: `translateX(${dx}px)` }, { opacity: 1, transform: 'none' }],
            dx ? { duration: DUR, easing: SUAVE, fill: 'backwards' } : { duration: DUR * 0.4, delay: DUR * 0.5 * t, easing: 'ease-out', fill: 'backwards' }); });
        correr(el, [{ clipPath: recorte(g, c[i], rc[i]) }, { clipPath: recorte(g, g, rg) }], { duration: DUR, easing: SUAVE });
      });
    }
  };
  window.regCambiarBarras = cambiarBarras;
  let yAntes = scrollY, giro = scrollY, bajaba = false;
  addEventListener('scroll', () => {
    const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
    if (y < 0 || y > max) return;   // el rebote de iOS no cuenta
    const baja = y > yAntes; if (y === yAntes) return;
    if (baja !== bajaba) { bajaba = baja; giro = yAntes; }   // cambió de dirección: desde aquí se mide el umbral
    yAntes = y;
    if (document.querySelector('.modal-fondo')) return;
    if (baja && y > 120 && y - giro >= 48) cambiarBarras(true);   // movimientos pequeños del dedo no la disparan
    else if ((!baja && giro - y >= 48) || y <= 80) cambiarBarras(false);
  }, { passive: true });
  // Tocar la burbuja de abajo o la de arriba (celular) las devuelve a su tamaño en un solo movimiento
  const celular = matchMedia('(max-width: 699px), (max-width: 1023px) and (max-height: 599px), (min-width: 700px) and (max-width: 1023px) and (min-height: 600px), (min-width: 1024px) and (max-width: 1400px) and (hover: none) and (pointer: coarse)');   // celular e iPad
  document.addEventListener('click', ev => { if (document.documentElement.classList.contains('bajando') && (ev.target.closest?.('.lv-tabs-in') || (celular.matches && ev.target.closest?.('.lv-top')))) { ev.preventDefault(); ev.stopPropagation(); cambiarBarras(false); } }, true);
}
// Fechas en día/mes/año en todo el portal: el campo de fecha del navegador sigue su idioma (en inglés sale 12/26/2026);
// encima se muestra la fecha como la escribe Andrés y el calendario sigue abriéndose igual
function fechasLatinas(raiz = document) {
  raiz.querySelectorAll('input[type="date"]:not([data-fl])').forEach(inp => {
    if (inp.hidden || inp.closest('label.fecha-envio, .lv-fecha')) { inp.dataset.fl = '0'; return; }   // los que ya muestran su propia fecha
    inp.dataset.fl = '1';
    const caja = document.createElement('span'); caja.className = 'fecha-l';
    const txt = document.createElement('span'); txt.className = 'fecha-txt'; txt.setAttribute('aria-hidden', 'true');
    inp.replaceWith(caja); caja.append(inp, txt);
    const pinta = () => { const v = inp.value; txt.textContent = /^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)}` : ''; };
    pinta(); inp.addEventListener('input', pinta); inp.addEventListener('change', pinta);
    const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');   // si el código cambia la fecha, el texto también
    Object.defineProperty(inp, 'value', { get() { return d.get.call(this); }, set(v) { d.set.call(this, v); pinta(); }, configurable: true });
  });
}
// Pestañas que no caben: se marca que siguen a la derecha y la abierta queda a la vista
function marcarPestanas() {
  document.querySelectorAll('.lv-seg').forEach(seg => {
    const mas = seg.scrollWidth > seg.clientWidth + 1; seg.classList.toggle('con-mas', mas);
    if (!mas || seg.dataset.oye) return; seg.dataset.oye = '1';
    const fin = () => seg.classList.toggle('al-final', seg.scrollLeft + seg.clientWidth >= seg.scrollWidth - 2); fin();
    seg.addEventListener('scroll', fin, { passive: true });
    const a = seg.querySelector('.activo'); if (a) seg.scrollLeft = Math.max(0, a.offsetLeft - (seg.clientWidth - a.offsetWidth) / 2);
  });
}
// Solo cuando llegan pestañas nuevas (no en cada cambio de la página: medir en cada cuadro de una animación la volvería lenta)
{ let pend = 0; const nuevas = cs => cs.some(c => [...c.addedNodes].some(n => n.nodeType === 1 && (n.matches('.lv-seg, input[type="date"]') || n.querySelector('.lv-seg, input[type="date"]'))));
  new MutationObserver(cs => { if (pend || !nuevas(cs)) return; pend = setTimeout(() => { pend = 0; marcarPestanas(); fechasLatinas(); }, 0); }).observe(document.body, { childList: true, subtree: true });
  addEventListener('resize', () => { clearTimeout(pend); pend = setTimeout(() => { pend = 0; marcarPestanas(); }, 200); }); }
// Cerrar la ventana que esté encima: usa su propio botón Cancelar/Cerrar, para que limpie lo suyo
function cerrarVentana(top) {
  const b = [...top.querySelectorAll('button, a')].find(x => /^(cancelar|cerrar|volver)$/i.test((x.getAttribute('aria-label') || x.title || x.textContent || '').trim()) || /(cerrar|cancelar)$/i.test(x.id || ''));
  if (b) b.click(); else top.remove();
}
document.addEventListener('keydown', ev => {
  if (ev.key !== 'Escape' || ev.defaultPrevented) return;
  const fondos = [...document.querySelectorAll('.modal-fondo')]; const top = fondos[fondos.length - 1]; if (!top) return;
  ev.preventDefault(); cerrarVentana(top);
});
// Toda ventana se cierra tocando afuera (y con Esc), igual en todo el portal; sin equis en la esquina (Andrés, 26 dic 2026).
// Solo cuenta un toque que empieza y termina en el fondo: arrastrar desde un campo hasta afuera no cierra la ventana.
new MutationObserver(cambios => {
  for (const c of cambios) for (const n of c.addedNodes) {
    if (!(n instanceof HTMLElement) || !n.classList.contains('modal-fondo') || n.dataset.tocaFuera) continue;
    n.dataset.tocaFuera = '1';
    let desdeFondo = false;
    n.addEventListener('pointerdown', ev => { desdeFondo = ev.target === n || ev.target.classList?.contains('bus-envoltura'); });
    n.addEventListener('click', ev => { if (desdeFondo && (ev.target === n || ev.target.classList?.contains('bus-envoltura'))) { ev.stopImmediatePropagation(); cerrarVentana(n); } desdeFondo = false; }, true);
  }
}).observe(document.body, { childList: true });
window.confirmar = (m, o) => dialogo(m, o);
// Borrados que no se pueden deshacer: piden la contraseña del administrador (Andrés, 26 dic 2026). La escribe él; nunca se guarda.
function pedirClaveAdmin(titulo, detalle, ok = 'Eliminar') {
  return new Promise(async listo => {
    const correoSesion = (await D.sesion().catch(() => null))?.email || '';
    const fondo = document.createElement('div'); fondo.className = 'modal-fondo dialogo-fondo';
    fondo.innerHTML = `<form class="modal dialogo" role="dialog" aria-modal="true" autocomplete="on"><h2>${esc(titulo)}</h2><p class="sutil">${esc(detalle)}</p>
      <input type="email" name="username" autocomplete="username" value="${esc(correoSesion)}" hidden>
      <label>Contraseña del administrador</label><input type="password" name="clave" autocomplete="current-password" required>
      <div class="aviso" id="aviso-clave"></div>
      <div class="pie-modal"><button type="button" class="btn sec" id="cancelar">Cancelar</button><button class="btn peligro" type="submit">${esc(ok)}</button></div></form>`;
    document.body.appendChild(fondo);
    const f = fondo.querySelector('form'), salir = v => { fondo.remove(); listo(v); };
    fondo.querySelector('#cancelar').onclick = () => salir(false);
    f.clave.focus();
    f.onsubmit = async ev => {
      ev.preventDefault(); const b = f.querySelector('[type=submit]'); b.disabled = true;
      const bien = await D.verificarClave(correoSesion, f.clave.value).catch(() => false);
      if (bien) return salir(true);
      b.disabled = false; f.clave.value = ''; fondo.querySelector('#aviso-clave').textContent = 'La contraseña no es correcta.'; f.clave.focus();
    };
  });
}
window.preguntar = (m, o = {}) => dialogo(m, { ...o, campo: true });

// Mensajes de Supabase en español
function msg(err) {
  const t = String(err && (err.message || err) || '');
  if (!navigator.onLine || /failed to fetch|networkerror|load failed|network request failed/i.test(t)) return 'Sin conexión. Para guardar cambios necesitas señal; vuelve a intentarlo cuando vuelva.';
  const seg = t.match(/after (\d+) seconds?/i);
  if (seg) return `Por seguridad, puedes pedirlo de nuevo en ${seg[1]} segundos.`;
  const M = [
    [/invalid login credentials/i, 'Correo o contraseña incorrectos.'],
    [/banned/i, 'Este acceso ya no está activo. Si crees que es un error, escríbenos a proyectos@regenerativo.co.'],
    [/email not confirmed/i, 'Este correo aún no está confirmado. Revisa tu bandeja de entrada.'],
    [/user not found/i, 'No encontramos ese usuario.'],
    [/password should be at least (\d+)/i, m => `La contraseña debe tener al menos ${m[1]} caracteres.`],
    [/new password should be different/i, 'La nueva contraseña debe ser distinta a la anterior.'],
    [/rate limit|too many requests/i, 'Demasiados intentos. Espera un momento y vuelve a intentarlo.'],
    [/failed to fetch|networkerror|load failed/i, 'No se pudo conectar con el servidor. Revisa tu conexión a internet.'],
    [/auth session missing|otp.?expired|email link is invalid|link.*expired/i, 'El enlace ya no es válido o venció. Pide uno nuevo en "Olvidé mi contraseña".'],
    [/jwt expired|session.*expired|refresh token/i, 'Tu sesión expiró. Vuelve a ingresar.'],
    [/unable to validate email|invalid email/i, 'El correo no es válido.'],
    [/signups not allowed|signup is disabled/i, 'El registro está cerrado. El acceso es solo por invitación.'],
    [/permission denied|row-level security/i, 'No tienes permiso para esta acción.'],
  ];
  for (const [re, es] of M) { const m = t.match(re); if (m) return typeof es === 'function' ? es(m) : es; }
  return t;
}
// Cuenta regresiva cuando Supabase pide esperar antes de reenviar
function esperaReenvio(err, btn, aviso) {
  const seg = String(err && (err.message || err) || '').match(/after (\d+) seconds?/i);
  if (!seg) return false;
  let n = Number(seg[1]); btn.disabled = true;
  const pinta = () => { aviso.textContent = `Por seguridad, puedes pedirlo de nuevo en ${n} segundo${n === 1 ? '' : 's'}.`; };
  pinta();
  const t = setInterval(() => { n--; if (n <= 0) { clearInterval(t); btn.disabled = false; aviso.textContent = 'Ya puedes pedir el enlace de nuevo.'; } else pinta(); }, 1000);
  return true;
}

const $ = (s, r = document) => r.querySelector(s);
const xxx = v => (v === null || v === undefined || v === '' || v === 'XXX') ? '<span class="xxx">XXX</span>' : esc(v);
const raiz = $('#raiz');
// Mensajes de validación del navegador en español (el navegador los muestra en su idioma por defecto)
document.addEventListener('invalid', ev => {
  const el = ev.target, v = el.validity; if (!v) return;
  el.setCustomValidity(v.valueMissing ? (el.type === 'file' ? 'Elige un archivo.' : el.tagName === 'SELECT' ? 'Elige una opción.' : 'Completa este campo.')
    : v.typeMismatch && el.type === 'email' ? 'Escribe un correo válido, por ejemplo nombre@dominio.com.'
    : v.rangeUnderflow || v.rangeOverflow ? 'El valor está fuera del rango permitido.' : v.tooShort ? `Escribe al menos ${el.minLength} caracteres.` : v.patternMismatch ? 'Revisa el formato de este campo.' : v.badInput ? 'Revisa este dato.' : '');
}, true);
document.addEventListener('input', ev => { if (ev.target.setCustomValidity) ev.target.setCustomValidity(''); }, true);
document.addEventListener('change', ev => { if (ev.target.setCustomValidity) ev.target.setCustomValidity(''); }, true);
// Red de seguridad: si algo falla al guardar y nadie lo atrapó, se avisa en pantalla (antes no pasaba nada y parecía que el botón no servía)
function errorVisible(err) {
  const m = String(err?.message || err || '');
  if (!m || /AbortError|ResizeObserver|Load failed.*\.(png|jpg|svg)/i.test(m)) return;
  const txt = /fetch|network|conexi|Load failed/i.test(m) ? 'Sin conexión. Revisa el internet e inténtalo de nuevo.'
    : /row-level security|permission|42501|403/i.test(m) ? 'No tienes permiso para hacer este cambio.'
    : /JWT|token|sesi/i.test(m) ? 'Tu sesión venció. Vuelve a entrar.'
    : /duplicate key|23505/i.test(m) ? 'Ese dato ya existe.'
    : /violates (not-null|check)|23502|23514/i.test(m) ? 'Falta un dato obligatorio o un valor no es válido.'
    : 'No se pudo completar: ' + m.slice(0, 140);
  document.querySelectorAll('.modal-fondo button[type=submit][disabled], .modal-fondo form button:not([type])[disabled]').forEach(b => b.disabled = false);
  let t = document.querySelector('.lv-error-toast');
  if (!t) { t = document.createElement('div'); t.className = 'lv-error-toast'; t.setAttribute('role', 'alert'); document.body.appendChild(t); }
  t.textContent = txt; t.hidden = false; clearTimeout(errorVisible.t); errorVisible.t = setTimeout(() => { t.hidden = true; }, 7000);
  t.onclick = () => { t.hidden = true; };
}
window.addEventListener('unhandledrejection', ev => errorVisible(ev.reason));
// Avisos del portal con el diseño del portal (antes salía la ventana del sistema «regenerativo.co dice…»)
window.alert = mensaje => {
  const t = String(mensaje ?? ''); if (!t) return;
  let a = document.querySelector('.lv-aviso-toast');
  if (!a) { a = document.createElement('div'); a.className = 'lv-aviso-toast'; a.setAttribute('role', 'status'); a.innerHTML = '<p></p><button type="button" aria-label="Cerrar aviso">×</button>'; document.body.appendChild(a); a.querySelector('button').onclick = () => { a.hidden = true; }; }
  a.querySelector('p').textContent = t; a.hidden = false;
  clearTimeout(window.alert.t); window.alert.t = setTimeout(() => { a.hidden = true; }, Math.min(15000, 4000 + t.length * 60));
};
let cargando = null;
let finAntes = '';

// ---------------- Router ----------------
window.addEventListener('hashchange', ir);
ir();

// ---------------- Sincronización en tiempo real ----------------
// Cualquier cambio en la base de datos (desde otro equipo, el cliente o Claude) vuelve a pintar la página sola.
// Si hay un formulario abierto, se está escribiendo o hay cambios sin guardar (presupuesto), espera para no borrar lo que se escribe.
let refrescoPendiente = false, tRefresco = null, ocultaDesde = 0;
const ocupado = () => !!document.querySelector('.modal-fondo, [data-sin-guardar]') || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) || document.body.classList.contains('ingreso') || document.hidden;
// Presupuesto, programación y cronograma de obra no se vuelven a pintar solos (la hoja saltaba mientras se trabajaba):
// cuando hay algo nuevo aparece abajo un aviso, y se actualiza al tocarlo.
const pantallaQuieta = () => /\/(presupuesto|gantt|cronograma|programacion)(\/|$)/.test(location.hash);
function avisoActualizar(texto, accion) {
  if (document.querySelector('.lv-toast[data-actualizar]')) return;
  const t = document.createElement('div'); t.className = 'lv-toast'; t.dataset.actualizar = ''; t.setAttribute('role', 'status');
  t.textContent = `${texto} · toca para actualizar`;
  t.onclick = () => { t.remove(); accion(); };
  document.body.appendChild(t);
}
const releer = async () => { const y = scrollY; await ir(); scrollTo(0, y); };
async function refrescar() {
  // En la pantalla de ingreso no se vuelve a pintar nada: borraría lo que la persona está escribiendo
  if (document.body.classList.contains('ingreso')) { refrescoPendiente = false; return; }
  if (ocupado()) { refrescoPendiente = true; return; }
  refrescoPendiente = false;
  if (pantallaQuieta()) return;   // aquí solo se avisa al volver a la pestaña (ver abajo)
  await releer();
}
const programarRefresco = () => { clearTimeout(tRefresco); tRefresco = setTimeout(refrescar, 700); };
// Tras crear un documento: se olvida lo recordado de las carpetas de ese encargo y se lee de nuevo; OneDrive tarda unos segundos en listar lo nuevo, así que se vuelve a leer a los 5 s
const docsCreados = e => { olvidarConteos(); try { Object.keys(localStorage).filter(k => k.startsWith(`reg-od-${e ? e.id : 'reg'}`)).forEach(k => localStorage.removeItem(k)); } catch (_) {}
  ir(); const h = location.hash; setTimeout(() => { if (location.hash === h && !document.querySelector('.modal-fondo')) ir(); }, 5000); };
const olvidarConteos = () => { try { Object.keys(sessionStorage).filter(k => k.startsWith('reg-conteo-')).forEach(k => sessionStorage.removeItem(k)); } catch (_) {} };
setInterval(() => { if (refrescoPendiente && !ocupado()) refrescar(); }, 1500);
// OneDrive no avisa sus cambios: se vuelve a leer al regresar a la pestaña y cada 3 minutos con la página abierta
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { ocultaDesde = Date.now(); return; }
  if (ocultaDesde && Date.now() - ocultaDesde > 20000 && !document.body.classList.contains('ingreso')) { olvidarConteos(); if (pantallaQuieta()) avisoActualizar('Puede haber cambios', releer); else programarRefresco(); }
});
setInterval(() => { if (!document.hidden && !document.body.classList.contains('ingreso')) { olvidarConteos(); if (!ocupado()) refrescar(); } }, 180000);
// Versión nueva publicada: la pestaña abierta se actualiza sola (sin esperar a que alguien recargue a mano).
// Compara el número de versión de esta página con el de la publicada; si cambió y no se está escribiendo, recarga.
const VERSION_ACTUAL = (import.meta.url.match(/[?&]v=(\d+)/) || [])[1];
let versionNueva = false;
async function revisarVersion() {
  try {
    const r = await fetch(location.pathname + '?nv=' + Date.now(), { cache: 'no-store' });
    const v = ((await r.text()).match(/app\.js\?v=(\d+)/) || [])[1];
    if (VERSION_ACTUAL && v && v !== VERSION_ACTUAL) versionNueva = true;
  } catch (_) { /* sin conexión: se intenta después */ }
  // En la pantalla de ingreso también se actualiza, siempre que no se haya escrito nada todavía
  const accesoVacio = document.body.classList.contains('ingreso') && !document.querySelector('.modal-fondo') && [...document.querySelectorAll('.lv-acc-card input')].every(i => !i.value);
  if (versionNueva && pantallaQuieta() && !accesoVacio) avisoActualizar('Hay una versión nueva del portal', () => location.reload());
  else if (versionNueva && (!ocupado() || accesoVacio)) location.reload();
}
setInterval(revisarVersion, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) revisarVersion(); });

var hashAntes = location.hash;   // var: ir() se llama antes de esta línea al abrir el portal
async function ir() {
  clearTimeout(cargando);
  cargando = setTimeout(() => document.body.classList.add('cargando'), 150);
  // Al cambiar de página se ve enseguida que está cargando (el contenido viejo se atenúa), aunque la nueva tarde en llegar
  const base = h => (h || '').replace(/^#\/?/, '').split('/')[0];
  if (base(location.hash) !== base(hashAntes)) document.body.classList.add('navegando');
  hashAntes = location.hash;
  try { await irSeguro(); }
  catch (err) {
    console.error(err);
    raiz.innerHTML = `<div class="acceso"><div class="acceso-caja"><img src="/assets/33b2a586a276.png" alt=""><h1>Sin conexión</h1><p>${esc(msg(err))}</p>
      <button class="btn full" onclick="location.reload()">Reintentar</button></div></div>`;
  } finally { clearTimeout(cargando); document.body.classList.remove('cargando', 'navegando'); if (!document.querySelector('#raiz .lv-acc-card')) document.body.classList.remove('ingreso'); }
}

async function irSeguro() {
  const enlace = await D.procesarEnlace();
  if (enlace && (enlace.error || enlace.tipo === 'invite' || enlace.tipo === 'recovery')) return vistaNuevaClave(enlace);
  if (enlace) { history.replaceState(null, '', location.pathname + '#/'); }
  let ruta = location.hash.replace(/^#/, '') || '/';
  encAbierto = null; soloPantalla = false; olvidarPantalla();   // cada página registra de nuevo lo que se puede buscar en ella
  const s = await D.sesion();
  // Con la sesión abierta nunca se muestra el ingreso (Safari o la app pueden reabrir la última dirección, #/acceso)
  if (s && ruta === '/acceso') { let v = '#/'; try { v = sessionStorage.getItem('reg-volver-a') || '#/'; sessionStorage.removeItem('reg-volver-a'); } catch (_) {} history.replaceState(null, '', location.pathname + v); ruta = v.replace(/^#/, '') || '/'; }
  if (s?.sinRed) {   // la sesión sigue guardada pero no se pudo confirmar: se reintenta solo, sin pedir la contraseña
    raiz.innerHTML = `<div class="acceso"><div class="acceso-caja"><img src="/assets/33b2a586a276.png" alt=""><h1>Conectando…</h1><p>Tu sesión sigue abierta. En cuanto haya conexión entras solo.</p><button class="btn full" id="reintentar">Reintentar</button></div></div>`;
    $('#reintentar').onclick = () => ir(); setTimeout(() => { if ($('#reintentar')) ir(); }, 4000); return;
  }
  // Pantallas de ingreso: estilo de ingreso. Al salir de ellas (recién ingresado) la tarjeta se queda con su estilo mientras carga
  // el portal; el estilo se quita cuando la nueva pantalla ya está pintada (en ir()). Antes se quitaba aquí y, mientras cargaba,
  // la tarjeta perdía su estilo y salían mezclados los campos de las dos pestañas.
  if (['/acceso', '/recuperar', '/nueva-clave'].includes(ruta)) document.body.classList.add('ingreso');
  if (s && s.mfaFalta && ruta !== '/recuperar') return vistaCodigo(s);   // verificación en dos pasos: falta el código
  if (s) { s.admin = await D.esAdmin(); s.facturacion = await D.esFacturacion(); s.soloFinanzas = s.facturacion && !s.admin; }  // se guarda en memoria por sesión (datos.js)
  if (D.REVISION && !s) return vistaRevision();
  if (D.REVISION && !document.querySelector('.lv-revision')) {   // franja de solo lectura en la pestaña de «Iniciar sesión como cliente»
    document.body.classList.add('revision');
    const f = document.createElement('div'); f.className = 'lv-revision'; f.setAttribute('role', 'status');
    f.innerHTML = '<span>Viendo como cliente · solo lectura</span><button type="button" id="rv-salir">Salir</button>';
    document.body.appendChild(f); f.querySelector('#rv-salir').onclick = cerrarSesion;
  }
  if (!s && ruta !== '/acceso' && ruta !== '/recuperar') { try { if (ruta !== '/') sessionStorage.setItem('reg-volver-a', '#' + ruta); } catch (_) {} location.hash = '#/acceso'; return; }
  if (ruta === '/acceso') return vistaAcceso();
  if (ruta === '/recuperar') return vistaRecuperar();
  if (ruta === '/nueva-clave') return vistaNuevaClave({ tipo: 'recovery' });
  const p = ruta.split('?')[0].split('/').filter(Boolean);
  const qs = new URLSearchParams(ruta.split('?')[1] || '');
  if (s.soloFinanzas && p[0] !== 'finanzas') { location.hash = '#/finanzas'; return; }   // facturacion@ solo ve Finanzas
  // Al salir del encargo se termina la vista del cliente
  try { const vs = sessionStorage.getItem('reg-ver-cliente-slug'); if (vs && decodeURIComponent(p[0] === 'encargos' ? p[1] || '' : p[0] || '') !== vs) { sessionStorage.removeItem('reg-ver-cliente'); sessionStorage.removeItem('reg-ver-cliente-slug'); } } catch (_) {}
  try { if (!sessionStorage.getItem('reg-ver-cliente')) document.body.classList.remove('vista-cliente'); } catch (_) { document.body.classList.remove('vista-cliente'); }
  try {
    let esCliente = s.email.endsWith('@clientes.portal.regenerativo.co');
    if (!esCliente && !s.admin && p.length === 0) { const l = await D.encargos(); const roles = await Promise.all(l.slice(0, 5).map(e => D.miRol(e.id))); esCliente = roles.length > 0 && roles.every(r => r === 'cliente'); }
    if (p.length === 0) return esCliente ? await vistaEncargos(s) : await vistaInicio(s);
    if (p[0] === 'encargos' && !p[1]) return await vistaEncargos(s);
    if (p[0] === 'encargos' && p[1]) return await vistaExpediente(s, decodeURIComponent(p[1]), p[2] || 'resumen', p[3]);
    const RESERVADAS = ['personal', 'recurso-humano', 'recursos', 'marketing', 'folders', 'finanzas', 'base-precios', 'ajustes', 'propuestas', 'acceso', 'recuperar', 'nueva-clave', 'encargos', 'avisos'];
    if (p[0] === 'avisos' && !esCliente) return await vistaAvisos(s);
    if (p[0] && !RESERVADAS.includes(p[0])) return await vistaExpediente(s, decodeURIComponent(p[0]), p[1] || 'resumen', p[2]);
    if (p[0] === 'finanzas' && s.facturacion) {
      const pedido = location.hash;
      const caja = $('.cont'); if (caja && location.hash !== finAntes) caja.classList.add('fin-cargando');   // al cambiar de mes se ve que está cargando, no los datos viejos
      finAntes = pedido;
      const v = await vistaFinanzas(p[1], p[2]);
      if (location.hash !== pedido) return;   // si ya se pidió otro mes, esta respuesta vieja no se pinta
      marco(s, { titulo: 'Finanzas', ruta: 'Portal · solo perfil de facturación', activo: 'finanzas', html: v.html, acciones: v.rend ? '' : `<span class="fin-vista ${v.vista.cls}" title="${esc(v.vista.titulo)}">${esc(v.vista.txt)}</span>` + btnIco('archivo', 'Informe del mes en PDF', 'id="fin-informe"') + btnIco('ajustes', 'Ajustes de finanzas', 'id="fin-ajustes"'), eyebrow: v.eyebrow });
      v.montar(ir);
      const bi = $('#fin-informe'); if (bi) bi.onclick = async () => { bi.disabled = true; bi.classList.add('ocupado'); try { await informeFinanzas(p[1]); } catch (err) { alert('No se pudo generar el informe: ' + msg(err)); } bi.disabled = false; bi.classList.remove('ocupado'); };
      return;
    }
    // Finanzas personales: solo la cuenta de Andrés (y la base solo le muestra sus propias filas)
    if (p[0] === 'personal' && esDueno(s)) {
      const pedido = location.hash;
      const v = await vistaPersonal(p[1]);
      if (location.hash !== pedido) return;
      marco(s, { titulo: 'Finanzas personales', ruta: 'Finanzas personales', activo: 'personal', html: v.html, eyebrow: v.eyebrow, acciones: btnIco('ajustes', 'Ajustes de finanzas personales', 'id="per-ajustes"') });
      v.montar(ir); return;
    }
    if (p[0] === 'base-precios' && s.admin) return await vistaBasePrecios(s, p[1]);
    if (p[0] === 'ajustes' && s.admin) return await vistaAjustes(s, qs);
    if (p[0] === 'propuestas' && s.admin) return await vistaPropuestas(s);
    if (p[0] === 'marketing' && s.admin) return await vistaMarketing(s, p[1]);
    if ((p[0] === 'recursos' || p[0] === 'recurso-humano') && s.admin) { _ajTab = p[1] === 'clientes' ? 'clientes' : 'equipo'; history.replaceState(null, '', '#/ajustes'); return await vistaAjustes(s, null); }
    if (p[0] === 'folders' && s.admin) {
      marco(s, { titulo: 'Folders', ruta: 'Folders', activo: 'folders', html: '<section class="panel od" id="od"></section>', eyebrow: 'OneDrive · REG', bajada: 'Toda la carpeta REG de OneDrive: encargos, gestión integral y librerías.' });
      return panelOneDrive($('#od'), null, [['']], { titulo: 'Todas las carpetas' });
    }
    return marco(s, { titulo: 'Página no encontrada', html: `<div class="vacio">Esta página no existe. <a href="#/">Volver a los encargos</a></div>` });
  } catch (err) {
    console.error(err);
    marco(s, { titulo: 'Algo salió mal', html: `<div class="vacio">${esc(msg(err))}<br><br><a href="#/">Volver a los encargos</a></div>` });
  }
}

// Finanzas personales: solo la cuenta de Andrés
const esDueno = s => (s?.email || '').toLowerCase() === 'apardo@regenerativo.co' || (D.MODO_DEMO && s?.email === 'equipo@demo');   // la demostración muestra finanzas personales con datos de ejemplo

// Cerrar sesión: responde al instante. El aviso de tiempo real al servidor no se espera (podía tardar
// hasta 30 s) y, fuera de la demostración, se recarga en el ingreso para que no quede nada de la sesión en memoria.
async function cerrarSesion(ev) {
  const b = ev?.currentTarget; if (b) { b.disabled = true; b.classList.add('ocupado'); }
  D.dejarDeEscuchar().catch(() => {});
  await D.salir();
  if (D.REVISION) { window.close(); location.replace(location.pathname + '#/'); return; }   // pestaña de revisión: se cierra
  // Se recarga la página en el ingreso, sin nada de la sesión anterior en memoria.
  // En la demostración se quita «?demo=equipo|cliente», que si no vuelve a entrar sola.
  const busca = D.MODO_DEMO ? '?demo' : location.search;
  const mismo = busca === location.search;
  location.replace(location.pathname + busca + '#/acceso');
  if (mismo) location.reload();
}

// ---------------- Marco general ----------------
let firmaMarco = '', hashMarco = '';
// Saludo según la hora de Bogotá (Andrés, 31 dic 2026): de 5:00 a. m. a 11:59 a. m. «Buenos días»,
// de 12:00 m. a 6:59 p. m. «Buenas tardes», y desde las 7:00 p. m. hasta las 4:59 a. m. «Buenas noches»
const horaBogota = () => Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Bogota' }).format(new Date())) % 24;
const saludoHora = (h = horaBogota()) => h >= 5 && h < 12 ? 'Buenos días' : h >= 12 && h < 19 ? 'Buenas tardes' : 'Buenas noches';
let relojSaludo = 0;
function marco(s, { titulo, ruta = '', acciones = '', html, menu = null, activo = '', enc = null, h1 = '', bajada = '', eyebrow = '' }) {
  D.escucharCambios(programarRefresco).catch(() => {});
  if (!s.email.endsWith('@clientes.portal.regenerativo.co')) refrescarAvisos();
  // Una sola escala en todo el portal (Andrés, 25 dic 2026): la capa de Encargos, la más proporcionada, rige todas las páginas
  document.body.classList.add('v-enc');
  document.body.classList.remove('ingreso');  // el pie del ingreso (Por regenerativo fijo abajo) no debe quedar encima del menú
  const esCli = s.email.endsWith('@clientes.portal.regenerativo.co');
  const enlacesGen = esCli || enc ? '' : `
    ${s.soloFinanzas ? '' : `<a href="#/" class="${activo === 'inicio' ? 'activo' : ''}">${icoNav('inicio')}<span>Inicio</span></a>`}
    ${s.admin ? `<a href="#/propuestas" class="${activo === 'propuestas' ? 'activo' : ''}">${icoNav('propuestas')}<span>Propuestas</span></a>` : ''}
    ${s.soloFinanzas ? '' : `<a href="#/encargos" class="${activo === 'encargos' ? 'activo' : ''}">${icoNav('encargos')}<span>Encargos</span></a>`}
    ${s.facturacion ? `<a href="#/finanzas" class="${activo === 'finanzas' ? 'activo' : ''}">${icoNav('finanzas')}<span>Finanzas</span></a>` : ''}
    ${esDueno(s) ? `<a href="#/personal" class="${activo === 'personal' ? 'activo' : ''}">${icoNav('personal')}<span>Finanzas personales</span></a>` : ''}
    ${s.admin ? `<a href="#/marketing" class="${activo === 'marketing' ? 'activo' : ''}">${icoNav('marketing')}<span>Marketing</span></a>` : ''}
    ${s.admin ? `<a href="#/folders" class="${activo === 'folders' ? 'activo' : ''}">${icoNav('folders')}<span>Folders</span></a>` : ''}
    ${activo === 'base' ? `<a href="#/base-precios" class="activo">${icoNav('base')}<span>Base de precios</span></a>` : ''}
    ${s.admin ? `<a href="#/ajustes" class="${activo === 'ajustes' ? 'activo' : ''}">${icoNav('ajustes')}<span>Ajustes</span></a>` : ''}`;
  const cabEnc = enc ? `${enc.volver && !esCli ? `<a class="volver" href="#/">${ico('atras')}Portal</a>` : ''}<a class="enc-nom" href="${enc.href}">${esc(enc.nombre)}</a>` : '';
  const tituloPag = h1 || (ruta.includes(' / ') ? ruta.split(' / ').pop() : titulo);
  const ceja = eyebrow || (enc ? 'Encargo' : '');
  const htmlMarco = `
  <div class="lv">
    <header class="lv-top">
      ${enc ? `<a href="#/" class="lv-volver-top" aria-label="Volver al portal" title="Volver al portal">${icoSol('volver', 20)}</a>` : ''}
      <a href="#/" class="logo-reg" aria-label="regenerativo, inicio del portal">regenerativo</a>
      <span class="lv-top-sub">${enc ? '' : 'Portal de encargos'}</span>
      <span class="lv-top-sec" aria-hidden="true">${esc(enc ? enc.nombre.replace(/^\s*\d{2}\s+I\s+/, '') : (titulo || h1 || ''))}</span>
      ${esCli || enc?.cliente ? '' : btnBuscarTop()}
      ${esCli || enc?.cliente ? '' : `<a class="lv-buscar-top lv-avisos-top" href="#/avisos" aria-label="Notificaciones" title="Notificaciones">${icoMenu('avisos')}<i class="lv-badge" ${avisosN ? '' : 'hidden'}>${avisosN > 99 ? '99+' : avisosN || ''}</i></a>`}
      ${enc?.cliente ? `<a class="lv-escribir-top" href="${enc.href}/comentarios" title="Escribir a regenerativo" aria-label="Escribir a regenerativo">${icoMenu('comentarios')}<span>Escribir a regenerativo</span></a>` : ''}
      ${s.admin ? btnClaudeTop() : ''}
    </header>
    <aside class="lado" id="lado"><div class="lv-lado">
      <div class="lv-marca"><div class="lv-marca-f"><a href="#/" class="logo-reg" aria-label="regenerativo, inicio del portal">regenerativo</a><button type="button" class="lv-cambia" data-menu="arriba" title="Llevar el menú arriba" aria-label="Llevar el menú arriba">${icoSol('menu-lado', 24)}</button></div><span>Portal de encargos</span></div>
      <nav class="lv-nav" aria-label="Principal"><span class="lv-ind" aria-hidden="true"></span>
        ${cabEnc}
        ${esCli || enc ? '' : `<a href="#/avisos" data-avisos class="${activo === 'avisos' ? 'activo' : ''}">${icoNav('avisos')}<span>Notificaciones</span><i class="lv-badge" ${avisosN ? '' : 'hidden'}>${avisosN > 99 ? '99+' : avisosN || ''}</i></a>`}
        ${menu || ''}
        ${enlacesGen}
      </nav>
      <a class="lv-web" href="https://regenerativo.co/"><span class="lv-ico-l">${icoSol('volver-web', 22)}</span>Volver a regenerativo.co</a>
      ${s.admin ? `<a class="lv-web lv-claude-hoja" href="https://claude.ai/project/01a07ee0-6e6e-76ae-8f6f-875a422348d9" target="_blank" rel="noopener"><span class="lv-ico-l">${icoMenu('comentarios')}</span>Abrir Claude</a>` : ''}
      <div class="pie lv-pie-lado"><span class="pie-correo" title="${esc(s.email)}">${esCli ? 'Acceso de cliente' : esc(s.email)}</span><button id="salir" class="lv-salir"><span class="lv-ico-l">${icoSol('salir', 22)}</span>Cerrar sesión</button></div>
    </div></aside>
    <header class="lv-arriba" id="lv-arriba">
      <a href="#/" class="logo-reg" aria-label="regenerativo, inicio del portal">regenerativo</a>
      <nav class="lv-isla" aria-label="Menú"><button type="button" class="lv-cambia" data-menu="lado" title="Llevar el menú al lado" aria-label="Llevar el menú al lado">${icoSol('menu-lado', 24)}</button><div class="lv-isla-in" id="lv-isla"><span class="lv-ind-h" aria-hidden="true"></span></div></nav>
      <div class="lv-arriba-der">${esCli || enc?.cliente ? '' : btnBuscarTop()}
      ${esCli || enc?.cliente ? '' : `<a class="lv-circulo lv-avisos-arriba" href="#/avisos" aria-label="Notificaciones" title="Notificaciones">${icoMenu('avisos')}<i class="lv-badge" ${avisosN ? '' : 'hidden'}>${avisosN > 99 ? '99+' : avisosN || ''}</i></a>`}${s.admin ? btnClaudeTop() : ''}
      <div class="lv-cuenta-c"><button type="button" class="lv-circulo" id="lv-cuenta" aria-label="Cuenta">${icoSol('mas', 24)}</button>
        <div class="lv-pop" id="lv-pop" hidden><span>${esCli ? 'Acceso de cliente' : esc(s.email)}</span><button type="button" id="salir2" class="lv-salir"><span class="lv-ico-l">${icoSol('salir', 22)}</span>Cerrar sesión</button></div></div></div>
    </header>
    ${esCli ? '' : btnOrbe()}
    <div class="main">
      ${D.MODO_DEMO ? '<div class="demo">Modo demostración: los datos son de ejemplo y se guardan solo en este navegador.</div>' : ''}
      <div class="titulo-pag">
        <div>${ceja ? `<span class="lv-ceja">${esc(ceja)}</span>` : ''}<h1>${tituloPag}</h1></div>
        <div class="acciones">${acciones}</div>
      </div>
      <main class="cont">${html}</main>
      <footer class="remate">
        <div class="remate-fin">
          <span class="porx"><span class="p1">Por</span><span class="ln"></span><span class="p2">regenerativo</span><span class="g" style="margin-left:.6em">© 2020</span></span>
        </div>
      </footer>
    </div>
    <nav class="lv-tabs" id="lv-tabs" aria-label="Menú"></nav>
    <nav class="lv-riel" id="lv-riel" aria-label="Menú"></nav>
    <div class="lv-velo" id="lv-velo"></div>
    ${s.admin ? `<a class="lv-claude" href="https://claude.ai/project/01a07ee0-6e6e-76ae-8f6f-875a422348d9" target="_blank" rel="noopener" title="Abrir el chat de regenerativo con Claude" aria-label="Abrir el chat de regenerativo con Claude">${icoMenu('comentarios')}<span>Claude</span></a>` : ''}
  </div>`;
  // Navegación fluida: si el menú es el mismo (misma sección del portal o del mismo encargo), solo cambia el contenido;
  // el menú, la barra de arriba y las pestañas se quedan quietos y el indicador se desliza a la opción nueva.
  const firma = [s.email, enc ? 'encargo:' + enc.href + (enc.cliente ? ':cliente' : '') : 'general:' + (enlacesGen.match(/href="[^"]*"/g) || []).join(',')].join('|');
  const lvViejo = raiz.querySelector(':scope > .lv');
  // Sección = la página sin el periodo ni el detalle (#/personal, #/finanzas, #/encargo/finanzas…)
  const seccion = h => { const q = (h || '').replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean); return q[0] && !/^(personal|finanzas|marketing|propuestas|encargos|ajustes|folders|base-precios)$/.test(q[0]) ? q.slice(0, 2).join('/') : (q[0] || ''); };
  const mismaSeccion = seccion(location.hash) === seccion(hashMarco);
  const otraPagina = location.hash !== hashMarco; hashMarco = location.hash;   // al entrar a otra página (o a un encargo) se empieza arriba
  // Misma sección (un refresco, otro mes, otra pestaña de la página): solo cambia el contenido, sin animación ni salto
  if (lvViejo && firmaMarco === firma && mismaSeccion && lvViejo.querySelector('.main .cont')) {
    const t = document.createElement('div'); t.innerHTML = htmlMarco;
    const mainN = t.querySelector('.lv .main'), mainV = lvViejo.querySelector('.main');
    const y = scrollY;
    ['.titulo-pag', '.cont'].forEach(sel => { const a = mainV.querySelector(sel), b = mainN.querySelector(sel); if (a && b && a.innerHTML !== b.innerHTML) { a.classList.add('sin-entrada'); a.innerHTML = b.innerHTML; } });   // al refrescar no se repite la entrada (si no, la página se ve en blanco un instante)
    const navV = lvViejo.querySelector('.lv-lado > .lv-nav'), navN = t.querySelector('.lv-lado > .lv-nav');
    if (navV && navN && navV.innerHTML !== navN.innerHTML) { navV.innerHTML = navN.innerHTML; pintarIsla(); moverIndicador(); }
    armarTabs();   // la barra de abajo se rehace siempre: la opción marcada es la página abierta, aunque el menú lateral no cambie
    if (!otraPagina || Math.abs(scrollY - y) > 2) scrollTo(0, y);
    return;
  }
  if (lvViejo && firmaMarco === firma && lvViejo.querySelector('.main')) {
    const t = document.createElement('div'); t.innerHTML = htmlMarco;
    const lvN = t.querySelector('.lv');
    const mainN = lvN.querySelector('.main'); mainN.querySelector('.cont')?.classList.add('lv-entra');
    lvViejo.querySelector('.main').replaceWith(mainN);
    const navV = lvViejo.querySelector('.lv-lado > .lv-nav'), navN = lvN.querySelector('.lv-lado > .lv-nav');
    if (navV && navN && navV.innerHTML !== navN.innerHTML) navV.innerHTML = navN.innerHTML;
    const subV = lvViejo.querySelector('.lv-top-sub'), subN = lvN.querySelector('.lv-top-sub'); if (subV && subN) subV.textContent = subN.textContent;
    const secV = lvViejo.querySelector('.lv-top-sec'), secN = lvN.querySelector('.lv-top-sec'); if (secV && secN) secV.textContent = secN.textContent;
    armarTabs(); pintarIsla();
    lvViejo.querySelector('#lado')?.classList.remove('abierto'); lvViejo.querySelector('#lv-velo')?.classList.remove('si');
    moverIndicador();
    if (otraPagina) scrollTo(0, 0);
    return;
  }
  firmaMarco = firma;
  raiz.innerHTML = htmlMarco;
  // Flecha de volver (celular y iPad): va siempre al inicio del portal, aunque el navegador no siga el enlace
  raiz.querySelectorAll('.lv-volver-top').forEach(a => a.addEventListener('click', ev => { ev.preventDefault(); if (location.hash === '#/' || location.hash === '') ir(); else location.hash = '#/'; }));
  if (otraPagina) scrollTo(0, 0);
  $('#salir').onclick = cerrarSesion;
  armarTabs();
  armarIsla();
  $('#salir2').onclick = cerrarSesion;
  moverIndicador();
}

// Enlaces de OneDrive: se abren con un enlace compartido para no pedir inicio de sesión en Microsoft (solo administración)
document.addEventListener('click', ev => {
  const a = ev.target.closest?.('a[href*=".sharepoint.com/"]');
  if (!a || ev.defaultPrevented || ev.metaKey || ev.ctrlKey || /\/:[a-z]:\/[a-z]\//i.test(a.href)) return;   // ya es un enlace compartido
  ev.preventDefault();
  const w = window.open('about:blank', '_blank'); try { if (w) w.opener = null; } catch (_) {}
  D.enlaceOneDrive(a.href).then(u => { if (w && !w.closed) w.location.href = u; else location.href = u; }).catch(() => { if (w && !w.closed) w.location.href = a.href; else location.href = a.href; });
}, true);

// Menú arriba (isla en píldora) o al lado; se recuerda en este navegador. En los dos, «regenerativo» queda arriba a la izquierda
// y se escribe al entrar (Andrés, 28 dic 2026). En la tableta táctil (iPad horizontal) el menú es el riel de íconos.
const tabletaTactil = matchMedia('(max-width: 1400px) and (hover: none) and (pointer: coarse)');
const menuArriba = () => { if (tabletaTactil.matches) return false; try { return localStorage.getItem('reg-menu') === 'arriba'; } catch (_) { return false; } };
document.documentElement.classList.toggle('menu-arriba', menuArriba());
// La isla se vuelve a pintar cada vez que cambia el menú (p. ej. cuando llegan los conteos de OneDrive y aparecen más módulos)
function pintarIsla() {
  const isla = $('#lv-isla'); if (!isla) return;
  const nav = document.querySelector('.lv-lado > .lv-nav') || document.querySelector('.lv-nav');
  const enl = [...(nav?.querySelectorAll('a:not(.volver):not(.enc-nom):not([data-buscar]):not([data-avisos])') || [])];
  const volver = nav?.querySelector('a.volver');
  isla.querySelectorAll('a').forEach(a => a.remove());
  isla.insertAdjacentHTML('beforeend', (volver ? `<a href="${volver.getAttribute('href')}" class="lv-isla-volver" title="Volver al portal">${ico('atras')}</a>` : '') +
    enl.map(a => `<a href="${a.getAttribute('href')}" class="${a.classList.contains('activo') ? 'activo' : ''}">${(a.querySelector('span')?.textContent || a.textContent).trim()}</a>`).join(''));
  ajustarIsla();
}
// Lo que no cabe en la isla pasa a «Más ▾» (menú desplegable); la opción activa siempre queda a la vista
function ajustarIsla() {
  const isla = $('#lv-isla'), nav = isla?.closest('.lv-isla'); if (!isla || !nav) return;
  nav.querySelector('.lv-isla-mas')?.remove(); nav.querySelector('.lv-isla-pop')?.remove();
  const items = [...isla.querySelectorAll('a:not(.lv-isla-volver)')]; items.forEach(a => a.hidden = false);
  if (!isla.clientWidth || isla.scrollWidth <= isla.clientWidth + 1) return;
  nav.insertAdjacentHTML('beforeend', `<button type="button" class="lv-isla-mas" aria-haspopup="true" aria-expanded="false" aria-label="Más opciones" title="Más opciones">${icoSol('menu', 22)}</button>`);
  const fuera = [];
  for (let i = items.length - 1; i >= 0 && isla.scrollWidth > isla.clientWidth + 1; i--) { if (items[i].classList.contains('activo')) continue; items[i].hidden = true; fuera.unshift(items[i]); }
  const mas = nav.querySelector('.lv-isla-mas');
  nav.insertAdjacentHTML('beforeend', `<div class="lv-isla-pop" hidden>${fuera.map(a => `<a href="${a.getAttribute('href')}">${esc(a.textContent)}</a>`).join('')}</div>`);
  const pop = nav.querySelector('.lv-isla-pop');
  const cerrar = () => { pop.hidden = true; mas.setAttribute('aria-expanded', 'false'); };
  mas.onclick = ev => { ev.stopPropagation(); pop.hidden = !pop.hidden; mas.setAttribute('aria-expanded', String(!pop.hidden)); };
  pop.querySelectorAll('a').forEach(a => a.addEventListener('click', cerrar));
  if (!ajustarIsla.oye) { ajustarIsla.oye = true;
    document.addEventListener('click', ev => { const p = document.querySelector('.lv-isla-pop'); if (p && !p.hidden && !p.contains(ev.target)) { p.hidden = true; document.querySelector('.lv-isla-mas')?.setAttribute('aria-expanded', 'false'); } });
    let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(ajustarIsla, 150); }, { passive: true }); }
}
// «regenerativo» se escribe letra por letra al entrar al portal (una vez por sesión) y cada vez que se cambia el menú de lado a arriba
// o de arriba a lado (Andrés, 28 dic 2026), como la entrada de la web
let marcaEspera = 0;
function escribirMarca(forzar = false, espera = 0) {
  if (!forzar) { try { if (sessionStorage.getItem('reg-marca')) return; sessionStorage.setItem('reg-marca', '1'); } catch (_) { return; } }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll('.lv .lv-marca .logo-reg, .lv .lv-top > .logo-reg, .lv .lv-arriba > .logo-reg').forEach(t => {
    if (!t.querySelector('.l')) {
      const txt = t.textContent; t.setAttribute('aria-label', t.getAttribute('aria-label') || txt);
      t.innerHTML = [...txt].map((c, i) => `<span class="l" aria-hidden="true" style="--ld:${300 + i * 70}ms">${c}</span>`).join('');
    }
    // Vuelve a empezar sin fundido de salida: las letras se apagan de una vez y se escriben de nuevo
    t.classList.add('v-tit', 'v-reset'); t.classList.remove('v-in'); void t.offsetWidth; t.classList.remove('v-reset');
  });
  // Con el menú volviendo al lado, se escribe cuando el riel ya llegó: así las letras nacen en su sitio y no viajan con él
  clearTimeout(marcaEspera);
  marcaEspera = setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(() =>
    document.querySelectorAll('.lv .logo-reg.v-tit').forEach(t => t.classList.add('v-in')))), espera);
}
function armarIsla() {
  const isla = $('#lv-isla');
  pintarIsla();
  escribirMarca();
  document.querySelectorAll('.lv-cambia').forEach(b => b.onclick = () => {
    const arriba = b.dataset.menu === 'arriba';
    try { localStorage.setItem('reg-menu', arriba ? 'arriba' : 'lado'); } catch (_) {}
    document.documentElement.classList.add('menu-cambiando');
    document.documentElement.classList.toggle('menu-arriba', arriba);
    indAntes = null; moverIndicador(); ajustarIsla(); escribirMarca(true, arriba ? 0 : 600);
    setTimeout(() => document.documentElement.classList.remove('menu-cambiando'), 700);
  });
  const pop = $('#lv-pop');
  $('#lv-cuenta').onclick = e => { e.stopPropagation(); pop.hidden = !pop.hidden; };
  if (!armarIsla.oye) { armarIsla.oye = true;   // un solo oyente aunque el marco se vuelva a pintar
    document.addEventListener('click', e => { const p = $('#lv-pop'); if (p && !p.hidden && !p.contains(e.target)) p.hidden = true; }); }
  const act = isla.querySelector('a.activo'); if (act) act.scrollIntoView({ block: 'nearest', inline: 'center' });
}

// Riel del iPad (vertical): isotipo arriba, «Portal» para volver si estamos en un encargo, las primeras opciones con ícono y nombre,
// «Más» (abre el menú completo como hoja) y, al pie, Ajustes (equipo) o Salir (cliente). Es otra construcción, no la barra del celular estirada.
function armarRiel() {
  const riel = $('#lv-riel'), lado = $('#lado'), velo = $('#lv-velo'); if (!riel) return;
  const nav = document.querySelector('.lv-lado > .lv-nav');
  const volver = nav?.querySelector('a.volver');
  const todos = [...(nav?.querySelectorAll('a:not(.volver):not(.enc-nom):not([data-buscar]):not([data-avisos])') || [])];
  const aj = todos.find(a => a.getAttribute('href') === '#/ajustes');
  const enl = todos.filter(a => a !== aj);
  const prim = enl, resto = [];   // todas las opciones a la vista, sin «Más» (Andrés, 28 dic 2026)
  const op = a => `<a href="${a.getAttribute('href')}" class="${a.classList.contains('activo') ? 'activo' : ''}">${[...a.querySelectorAll('svg.ico-menu')].map(x => x.outerHTML).join('')}<span>${esc((a.querySelector('span')?.textContent || a.textContent).trim().replace(/^Finanzas personales$/, 'Personal').replace(/^Coordinación$/, 'Coord.').replace(/^Presupuesto( y programación)?$/, 'Ppto.').replace(/^Propuestas$/, 'Propuest.').replace(/^Documentos$/, 'Docs.').replace(/^Comentarios$/, 'Coment.'))}</span></a>`;
  const esCli = !!document.querySelector('.lv-pie-lado .pie-correo')?.textContent.includes('Acceso de cliente');
  riel.innerHTML = `<a href="#/" class="lv-riel-iso" aria-label="regenerativo, inicio del portal"><img src="assets/isotipo.png" alt="" width="34" height="34"></a>
    ${volver ? `<a href="${volver.getAttribute('href')}" class="lv-riel-volver">${icoMenu('volver')}<span>Portal</span></a><span class="lv-riel-sep" aria-hidden="true"></span>` : ''}
    <div class="lv-riel-ops">${prim.map(op).join('')}${resto.length ? `<button type="button" class="lv-riel-mas${resto.some(a => a.classList.contains('activo')) ? ' activo' : ''}">${icoNav('mas')}<span>Más</span></button>` : ''}</div>
    <div class="lv-riel-pie">${aj ? op(aj) : ''}${esCli ? `<button type="button" class="lv-riel-salir">${icoMenu('salir')}<span>Salir</span></button>` : ''}</div>`;
  // Gesto al tocar (isotipo y opciones): se hunde y rebota, igual que la barra del celular
  riel.querySelectorAll('a, button').forEach(el => el.addEventListener('pointerdown', () => { el.classList.remove('toca'); void el.offsetWidth; el.classList.add('toca'); }));
  riel.querySelector('.lv-riel-mas')?.addEventListener('click', e => { e.stopPropagation(); lado.classList.add('abierto'); velo.classList.add('si'); });
  riel.querySelector('.lv-riel-salir')?.addEventListener('click', cerrarSesion);
}

// Menú inferior del celular: los 4 primeros del menú + "Más" (abre el menú completo como hoja)
function armarTabs() {
  armarRiel();
  const tabs = $('#lv-tabs'), lado = $('#lado'), velo = $('#lv-velo');
  // Menú lateral en pantallas bajas: si hay más opciones abajo, se insinúan con un desvanecido
  const navL = lado?.querySelector('.lv-nav');
  if (navL) { const marca = () => navL.classList.toggle('con-mas', navL.scrollHeight > navL.clientHeight + 4 && navL.scrollTop + navL.clientHeight < navL.scrollHeight - 4); marca(); setTimeout(marca, 400); setTimeout(marca, 1500); navL.onscroll = marca; window.onresize = marca; }
  let enl = [...document.querySelectorAll('.lv-nav a:not(.volver):not(.enc-nom):not([data-buscar]):not([data-avisos])')];
  const com = enl.find(a => /\/comentarios$/.test(a.getAttribute('href')));
  const prim = com ? [...enl.filter(a => a !== com).slice(0, 3), com] : enl.slice(0, 4);
  const resto = enl.filter(a => !prim.includes(a));
  const masActivo = resto.some(a => a.classList.contains('activo'));   // dentro de un encargo el regreso va arriba: «Más» solo se marca si la pestaña abierta está en él
  tabs.innerHTML = `<div class="lv-tabs-in"><span class="lv-tab-ind" aria-hidden="true"></span>${prim.map(a => `<a href="${a.getAttribute('href')}" class="${a.classList.contains('activo') ? 'activo' : ''}">${[...a.querySelectorAll('svg.ico-menu')].map(x => x.outerHTML).join('')}<span>${(a.querySelector('span')?.textContent || a.textContent).trim().replace(/^Base de precios$/, 'Precios').replace(/^Actas e informes$/, 'Actas').replace(/^Documentos enviados$/, 'Enviados').replace(/^Propuesta preliminar$/, 'Preliminar').replace(/^Programación$/, 'Gantt').replace(/^Coordinación administrativa$/, 'Admin.').replace(/^Coordinación técnica$/, 'Técnica').replace(/^Presupuesto y programación$/, 'Presupuesto')}</span></a>`).join('')}
    <button type="button" id="abrir-menu" class="${masActivo ? 'activo' : ''}">${icoNav('mas')}<span>Más</span></button></div>`;   // sin lupa abajo: el buscador está en la barra de arriba (Andrés, 28 dic 2026)
  const cerrar = () => { lado.classList.remove('abierto'); velo.classList.remove('si'); };
  $('#abrir-menu').onclick = e => { e.stopPropagation(); lado.classList.add('abierto'); velo.classList.add('si'); };
  velo.onclick = cerrar;
  lado.querySelectorAll('a').forEach(a => a.addEventListener('click', cerrar));
  // Burbuja de vidrio que se desliza a la pestaña tocada (como la barra de Apple) y gesto del ícono al tocar
  const caja = tabs.querySelector('.lv-tabs-in'), ind = caja.querySelector('.lv-tab-ind');
  // En el iPhone Duo la barra va vertical a la derecha: la burbuja se desliza de arriba a abajo
  // Goma: la burbuja se estira hacia la pestaña tocada cubriendo las dos y luego se recoge sobre la nueva, sin pasarse de ella
  const ir_ = (el, animar) => { if (!el) { ind.style.opacity = 0; return; }
    const v = document.documentElement.classList.contains('barra-lado');
    const d = v ? { x: el.offsetTop, w: el.offsetHeight, v } : { x: el.offsetLeft, w: el.offsetWidth, v };
    const forma = q => v ? { transform: `translateY(${q.x}px)`, height: q.w + 'px' } : { transform: `translateX(${q.x}px)`, width: q.w + 'px' };
    const antes = tabAntes && tabAntes.v === v ? tabAntes : d;
    ind.getAnimations().forEach(a => a.cancel());
    Object.assign(ind.style, forma(d)); ind.style[v ? 'width' : 'height'] = ''; ind.style.opacity = 1; tabAntes = d;
    if (!animar || antes.x === d.x || !ind.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ini = Math.min(antes.x, d.x), fin = Math.max(antes.x + antes.w, d.x + d.w);
    ind.animate([{ ...forma(antes), easing: 'cubic-bezier(.3, 0, .2, 1)' }, { ...forma({ x: ini, w: fin - ini }), offset: 0.42, easing: 'cubic-bezier(.32, .72, 0, 1)' }, forma(d)], { duration: 400 }); };
  window.__tabInd = () => ir_(caja.querySelector(':scope > .activo'), false);
  ir_(caja.querySelector(':scope > .activo'), false);
  caja.querySelectorAll(':scope > a, :scope > button').forEach(el => {
    el.addEventListener('pointerdown', () => { el.classList.remove('toca'); void el.offsetWidth; el.classList.add('toca');
      if (el.tagName === 'A') { caja.querySelectorAll(':scope > .activo').forEach(x => x !== el && x.classList.remove('activo')); el.classList.add('activo'); ir_(el, true); } });   // el azul pasa a la pestaña tocada en el mismo instante
  });
}
let tabAntes = null;

// Indicador del menú que se desliza de la opción anterior a la nueva
let indAntes = null;
function moverIndicador() {
  const nav = document.querySelector('.lv-nav'), ind = nav?.querySelector('.lv-ind'), a = nav?.querySelector('a.activo');
  if (!ind) return;
  if (!a) { ind.style.opacity = 0; indAntes = null; return; }
  const dest = { top: a.offsetTop, h: a.offsetHeight };
  ind.style.transition = 'none';
  const ini = indAntes || dest;
  ind.style.transform = `translateY(${ini.top}px)`; ind.style.height = ini.h + 'px'; ind.style.opacity = 1;
  void ind.offsetWidth;
  ind.style.transition = '';
  requestAnimationFrame(() => { ind.style.transform = `translateY(${dest.top}px)`; ind.style.height = dest.h + 'px'; });
  indAntes = dest;
  const isla = document.querySelector('.lv-isla-in'), h = isla?.querySelector('.lv-ind-h'), b = isla?.querySelector('a.activo');
  if (h && b) {
    const d = { x: b.offsetLeft, w: b.offsetWidth }, i0 = islaAntes || d;
    h.style.transition = 'none'; h.style.transform = `translateX(${i0.x}px)`; h.style.width = i0.w + 'px'; h.style.opacity = 1; void h.offsetWidth; h.style.transition = '';
    requestAnimationFrame(() => { h.style.transform = `translateX(${d.x}px)`; h.style.width = d.w + 'px'; });
    islaAntes = d;
  } else if (h) { h.style.opacity = 0; islaAntes = null; }
}
let islaAntes = null;
// Al girar el iPad o cambiar el tamaño de la ventana, el resaltado del menú se vuelve a medir (si no, queda estirado)
let tMedida; addEventListener('resize', () => { clearTimeout(tMedida); tMedida = setTimeout(() => { indAntes = null; islaAntes = null; moverIndicador(); }, 150); }, { passive: true });

// ---------------- Acceso ----------------
// Marco de las pantallas de ingreso: lema a la izquierda y tarjeta de vidrio a la derecha, sobre las burbujas de regenerativo
function marcoAcceso(form) {
  document.body.classList.add('ingreso');  // siempre con el estilo de ingreso (burbujas, vidrio, botones), venga de donde venga
  return `<div class="lv-acceso">
    <section class="lv-acc-hero">
      <a class="lv-acc-volver" href="https://regenerativo.co/"><span>${icoSol('volver-web', 26)}</span>Volver a regenerativo.co</a>
      <a href="#/" aria-label="Inicio del portal"><img class="lv-acc-simbolo" src="/assets/33b2a586a276.png" alt=""></a>
      <span class="lv-ceja">Portal de encargos</span>
      <div class="lv-acc-rota" aria-live="off">
        <div class="lv-acc-frase on"><h1>No intervenimos,<br>regeneramos.</h1><p class="lv-acc-cita">Génesis 1.27</p></div>
        <div class="lv-acc-frase" aria-hidden="true"><p class="lv-acc-h1">Together<br>is more.</p><p class="lv-acc-cita">Eclesiastés 4.9-12</p></div>
      </div>
      <ul class="lv-acc-puntos"><li><i></i>Propuestas, contratos y documentos</li><li><i></i>Avance y cronograma del encargo</li><li><i></i>Conversación directa con el equipo</li></ul>
    </section>
    ${form}
  </div>`;
}
// Ingreso SIN guardar ni autocompletar contraseñas (decisión de regenerativo: cada vez se escribe).
// El navegador solo ofrece guardar/llenar cuando ve un campo type="password": por eso la clave es un campo de texto
// enmascarado con puntos (-webkit-text-security) y sin nombres que el llavero reconozca. Así Safari, Chrome, iPhone,
// iPad y Mac no ofrecen guardarla ni la llenan solos. Donde el navegador no sabe enmascarar, se usa type="password"
// con autocompletado apagado.
const ENMASCARA = (() => { try { return CSS.supports('-webkit-text-security', 'disc') || CSS.supports('text-security', 'disc'); } catch (_) { return false; } })();
const campoClave = (id, extra = '') => ENMASCARA
  ? `<input id="${id}" name="${id}-${Math.random().toString(36).slice(2, 7)}" type="text" class="clave-oculta" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" data-1p-ignore data-lpignore="true" data-form-type="other" ${extra}>`
  : `<input id="${id}" name="${id}-${Math.random().toString(36).slice(2, 7)}" type="password" autocomplete="off" data-1p-ignore data-lpignore="true" data-form-type="other" ${extra}>`;
function vistaAcceso() {
  let modo = 'cliente';
  try { modo = localStorage.getItem('reg-modo-acceso') || sessionStorage.getItem('reg-modo-acceso') || 'cliente'; } catch (_) {}
  raiz.innerHTML = marcoAcceso(`<div class="lv-acc-card">
    <a href="#/" class="logo-reg" aria-label="regenerativo, inicio del portal">regenerativo</a>
    <h2 id="acc-tit"></h2>
    <div class="lv-seg ancho" role="tablist" id="acc-tabs">
      <button type="button" data-m="cliente">Clientes</button>
      <button type="button" data-m="equipo">Equipo regenerativo</button>
    </div>
    <form id="f" class="acc-form" autocomplete="off" novalidate>
      <p class="sub acc-enviado" id="acc-enviado" hidden></p>
      <label for="usuario" id="acc-lab-u"></label>
      <input id="usuario" name="reg-u-${Math.random().toString(36).slice(2, 7)}" type="text" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" data-1p-ignore data-lpignore="true" data-form-type="other">
      <label for="clave" id="acc-lab-c"></label>
      ${campoClave('clave')}
      <label for="codigo" id="acc-lab-cod" hidden>Código de 6 dígitos</label>
      <input id="codigo" class="acc-codigo" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*" hidden>
      <div class="acc-elegir" id="acc-elegir" hidden></div>
      <button class="btn full" type="submit" id="acc-btn"></button>
      <div class="aviso" id="aviso"></div>
    </form>
    <p class="lv-acc-pie" id="acc-pie"></p>
  </div>`);
  const u = $('#usuario'), c = $('#clave'), cod = $('#codigo'), btn = $('#acc-btn');
  // Clientes: primero su correo; luego el código de 6 dígitos que le llega a ese correo. Equipo: correo y contraseña.
  let paso = 'correo', correo = '', elegido = '';
  const ver = (el, si) => { el.hidden = !si; };
  const pintar = () => {
    const cli = modo === 'cliente', enCodigo = cli && paso === 'codigo';
    $('#acc-tit').textContent = cli ? 'Bienvenido a tu encargo' : 'Hola, equipo';
    $('#acc-lab-u').textContent = 'Correo';
    u.placeholder = cli ? 'nombre@correo.com' : 'nombre@regenerativo.co'; u.inputMode = 'email';
    $('#acc-lab-c').textContent = 'Contraseña';
    ver($('#acc-lab-u'), !enCodigo); ver(u, !enCodigo);
    ver($('#acc-lab-c'), !cli); ver(c, !cli);
    ver($('#acc-lab-cod'), enCodigo); ver(cod, enCodigo); ver($('#acc-enviado'), enCodigo);
    if (!enCodigo) { ver($('#acc-elegir'), false); $('#acc-elegir').innerHTML = ''; }
    btn.innerHTML = cli && !enCodigo ? 'Enviarme el código <span aria-hidden="true">→</span>' : 'Ingresar <span aria-hidden="true">→</span>';
    $('#acc-pie').innerHTML = !cli ? '<a href="#/recuperar">Olvidé mi contraseña</a>'
      : enCodigo ? '<button type="button" class="acc-enlace" id="otro-codigo">Enviarme otro código</button> · <button type="button" class="acc-enlace" id="otro-correo">Cambiar correo</button>'
      : 'Te llega un código de 6 dígitos a tu correo.';
    $('#otro-codigo')?.addEventListener('click', () => { paso = 'correo'; u.value = correo; $('#f').requestSubmit(); });
    $('#otro-correo')?.addEventListener('click', () => { paso = 'correo'; elegido = ''; cod.value = ''; $('#aviso').textContent = ''; pintar(); u.focus(); });
    document.querySelectorAll('#acc-tabs button').forEach(b => b.classList.toggle('activo', b.dataset.m === modo));
  };
  const poner = m => { modo = m; paso = 'correo'; elegido = ''; $('#aviso').textContent = ''; try { localStorage.setItem('reg-modo-acceso', m); } catch (_) {} pintar(); };
  poner(modo === 'equipo' ? 'equipo' : 'cliente');
  document.querySelectorAll('#acc-tabs button').forEach(b => b.onclick = () => poner(b.dataset.m));
  cod.addEventListener('input', () => { cod.value = cod.value.replace(/\D/g, '').slice(0, 6); if (cod.value.length === 6) $('#f').requestSubmit(); });
  const entrar = () => { u.value = ''; c.value = ''; cod.value = '';   // no queda nada escrito en la página
    // Mientras carga el portal la tarjeta queda quieta: sin pestañas ni campos, solo «Entrando…»
    ['#acc-tabs', '#acc-lab-u', '#usuario', '#acc-lab-c', '#clave', '#acc-lab-cod', '#codigo', '#acc-enviado', '#acc-elegir', '#acc-pie'].forEach(q => { const el = $(q); if (el) el.hidden = true; });
    btn.disabled = true; btn.classList.add('ocupado'); btn.innerHTML = 'Entrando…';
    let v = '#/'; try { v = sessionStorage.getItem('reg-volver-a') || '#/'; sessionStorage.removeItem('reg-volver-a'); } catch (_) {}
    location.hash = v; };   // vuelve a la página donde estaba
  $('#f').onsubmit = async e => {
    e.preventDefault();
    if (btn.disabled) return;
    const cli = modo === 'cliente';
    const txt = btn.innerHTML, ocupar = t => { btn.disabled = true; btn.classList.add('ocupado'); btn.innerHTML = t; $('#aviso').textContent = ''; };
    const soltar = () => { btn.disabled = false; btn.classList.remove('ocupado'); btn.innerHTML = txt; };
    try {
      if (cli && paso === 'correo') {
        const v = u.value.trim().toLowerCase();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { $('#aviso').textContent = 'Escribe tu correo.'; u.focus(); return; }
        ocupar('Enviando…');
        await D.pedirCodigo(v);
        correo = v; paso = 'codigo'; elegido = '';
        $('#acc-enviado').textContent = `Se ha enviado un correo a ${v}, por favor revisar bandeja principal o spam.`;
        soltar(); pintar(); cod.value = ''; cod.focus(); return;
      }
      if (cli) {
        if (cod.value.length !== 6) { $('#aviso').textContent = 'Escribe los 6 dígitos del código.'; cod.focus(); return; }
        ocupar('Ingresando…');
        const r = await D.entrarConCodigo(correo, cod.value, elegido);
        if (r.elegir) {   // el mismo correo tiene varios encargos: elige cuál abrir
          soltar(); const el = $('#acc-elegir'); ver(el, true);
          el.innerHTML = '<p class="sub">¿Qué encargo quieres abrir?</p>' + r.elegir.map(x => `<button type="button" class="btn sec full" data-enc="${esc(x.id)}">${esc(x.nombre)}</button>`).join('');
          el.querySelectorAll('[data-enc]').forEach(b => b.onclick = () => { elegido = b.dataset.enc; $('#f').requestSubmit(); });
          return;
        }
        return entrar();
      }
      const usuario = u.value.trim(), clave = c.value.trim();
      if (!usuario) { u.focus(); return; }
      if (!clave) { c.focus(); return; }
      ocupar('Ingresando…');
      await D.ingresar(usuario, clave); try { localStorage.setItem('reg-modo-acceso', 'equipo'); } catch (_) {}
      entrar();
    } catch (err) { $('#aviso').textContent = msg(err); soltar(); if (!cli) c.select(); }
  };
}

// «Iniciar sesión como cliente» (Ajustes del encargo): pestaña aparte, pide la contraseña del administrador y abre el encargo
// como lo ve el cliente, solo para mirar. La sesión de administrador de las otras pestañas no cambia.
function vistaRevision() {
  document.body.classList.add('ingreso');
  raiz.innerHTML = marcoAcceso(`<form class="lv-acc-card" id="f" autocomplete="off" novalidate>
    <a href="#/" class="logo-reg" aria-label="regenerativo, inicio del portal">regenerativo</a>
    <h2>Iniciar sesión como cliente</h2>
    <p class="sub">Ves el encargo como lo ve el cliente, solo para mirar: no se puede cambiar nada.</p>
    <label for="rv-correo">Correo</label>
    <input id="rv-correo" type="text" inputmode="email" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(D.correoGuardado())}" placeholder="nombre@regenerativo.co">
    <label for="clave">Contraseña</label>
    ${campoClave('clave')}
    <button class="btn full" type="submit" id="acc-btn">Entrar como cliente <span aria-hidden="true">→</span></button>
    <div class="aviso" id="aviso"></div>
  </form>`);
  const btn = $('#acc-btn'), c = $('#clave');
  ($('#rv-correo').value ? c : $('#rv-correo')).focus();
  $('#f').onsubmit = async e => {
    e.preventDefault(); if (btn.disabled) return;
    const correo = $('#rv-correo').value.trim(), clave = c.value;
    if (!correo) return $('#rv-correo').focus();
    if (!clave) return c.focus();
    const txt = btn.innerHTML; btn.disabled = true; btn.classList.add('ocupado'); btn.innerHTML = 'Entrando…'; $('#aviso').textContent = '';
    try { await D.entrarRevision(correo, clave, D.revisionEncargo()); c.value = ''; location.hash = '#/'; ir(); }
    catch (err) { $('#aviso').textContent = msg(err); btn.disabled = false; btn.classList.remove('ocupado'); btn.innerHTML = txt; c.select(); }
  };
}

function vistaNuevaClave(enlace) {
  document.body.classList.add('ingreso');
  if (enlace.error) {
    raiz.innerHTML = marcoAcceso(`<div class="lv-acc-card"><a href="#/" class="logo-reg" aria-label="regenerativo, inicio del portal">regenerativo</a><h2>El enlace ya no sirve</h2>
      <p class="lv-acc-txt">${esc(enlace.error)}. Pide una nueva invitación o usa "Olvidé mi contraseña".</p><a class="btn full" href="#/acceso">Ir al ingreso</a></div>`);
    return;
  }
  const bienvenida = enlace.tipo === 'invite';
  raiz.innerHTML = marcoAcceso(`<form class="lv-acc-card" id="f" autocomplete="off">
    <a href="#/" class="logo-reg" aria-label="regenerativo, inicio del portal">regenerativo</a>
    <h2>${bienvenida ? 'Bienvenido al portal' : 'Nueva contraseña'}</h2>
    <p class="lv-acc-txt">${bienvenida ? 'Crea tu contraseña para entrar a tus encargos.' : 'Escribe tu nueva contraseña.'}</p>
    <label for="c1">Contraseña (mínimo 8 caracteres)</label>${campoClave('c1', 'minlength="8" required')}
    <label for="c2">Repítela</label>${campoClave('c2', 'minlength="8" required')}
    <button class="btn full" type="submit">Guardar y entrar</button>
    <div class="aviso" id="aviso"></div>
  </form>`);
  $('#f').onsubmit = async e => {
    e.preventDefault();
    if ($('#c1').value !== $('#c2').value) { $('#aviso').textContent = 'Las contraseñas no coinciden.'; return; }
    try { await D.cambiarClave($('#c1').value); history.replaceState(null, '', location.pathname + '#/'); ir(); }
    catch (err) { $('#aviso').textContent = msg(err); }
  };
}

// Segundo paso del ingreso: código de 6 dígitos de la app autenticadora
function vistaCodigo(s) {
  raiz.innerHTML = marcoAcceso(`<form class="lv-acc-card" id="f" autocomplete="on">
    <a href="#/" class="logo-reg" aria-label="regenerativo, inicio del portal">regenerativo</a>
    <h2>Verificación en dos pasos</h2>
    <p class="lv-acc-txt">Escribe el código de 6 dígitos que aparece en tu app autenticadora.</p>
    <label for="codigo">Código</label><input id="codigo" name="one-time-code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,7}" maxlength="7" required autofocus>
    <button class="btn full" type="submit">Continuar <span aria-hidden="true">→</span></button>
    <div class="aviso" id="aviso"></div>
    <p class="lv-acc-pie"><a href="#" id="otra">Entrar con otra cuenta</a></p>
  </form>`);
  const inp = $('#codigo');
  inp.addEventListener('input', () => { if (inp.value.replace(/\D/g, '').length === 6) $('#f').requestSubmit(); });   // al pegar o escribir los 6 dígitos, entra solo
  $('#otra').onclick = async ev => { ev.preventDefault(); await D.salir(); location.hash = '#/acceso'; ir(); };
  $('#f').onsubmit = async e => {
    e.preventDefault();
    const btn = $('#f .btn.full'); if (btn.disabled) return; btn.disabled = true; $('#aviso').textContent = '';
    try { await D.mfaIngresar(inp.value); location.hash = location.hash.includes('/acceso') ? '#/' : location.hash; ir(); }
    catch (err) { $('#aviso').textContent = msg(err); btn.disabled = false; inp.select(); }
  };
}

function vistaRecuperar() {
  raiz.innerHTML = marcoAcceso(`<form class="lv-acc-card" id="f" autocomplete="off">
    <a href="#/" class="logo-reg" aria-label="regenerativo, inicio del portal">regenerativo</a>
    <h2>Recuperar contraseña</h2>
    <p class="lv-acc-txt">Te enviaremos un enlace para crear una nueva.</p>
    <label for="email">Correo</label><input id="email" type="email" required>
    <button class="btn full" type="submit">Enviar enlace</button>
    <div class="aviso" id="aviso"></div>
    <p class="lv-acc-pie"><a href="#/acceso">Volver al ingreso</a></p>
  </form>`);
  $('#f').onsubmit = async e => {
    e.preventDefault();
    try { await D.recuperarClave($('#email').value.trim()); $('#aviso').style.color = 'var(--petroleo)'; $('#aviso').textContent = 'Si el correo está registrado, te llegará el enlace.'; }
    catch (err) { const b = $('#f button[type=submit]'); if (!esperaReenvio(err, b, $('#aviso'))) $('#aviso').textContent = msg(err); }
  };
}

// ---------------- Lista de encargos ----------------
// ---------------- Inicio del equipo: bienvenida, versículo y resumen ----------------
// Bienvenida del Inicio: una frase de marca y un versículo que cambian cada día; ambos tal cual, sin atribuir frases a personas
const FRASES_MARCA = ['No intervenimos, regeneramos.', 'Juntos es más.', 'Una práctica creativa que piensa desde la naturaleza.', 'Lo que imaginamos, lo construimos.', 'Del territorio al objeto.'];
// Los versículos viven en una tabla privada del portal (los de Andrés, cargados de su archivo el 28 dic 2026): aquí solo la regla.
// Uno por día, el mismo para todo el equipo, en orden y sin fin: días desde 1970 (fecha de Bogotá) módulo la cantidad de versículos.
const versoDelDia = (versos, hoy) => versos.length ? versos[Math.floor(Date.parse(hoy + 'T00:00:00Z') / 864e5) % versos.length] : null;
async function vistaInicio(s) {
  const [festLista, lista, props, movs, honor, docs, coms, adicsMan, misRec] = await Promise.all([D.festivos(), D.encargos(), s.admin ? D.propuestas().catch(() => []) : [],
    s.facturacion ? D.finMovimientos().catch(() => []) : [], s.facturacion ? D.finPropuestasEncargos().catch(() => []) : [], s.facturacion ? D.finDocumentosCobro().catch(() => []) : [], s.admin ? D.comentariosAbiertos() : [],
    s.facturacion ? D.adicionalesTodos().catch(() => []) : [], s.soloFinanzas ? [] : D.recordatorios().catch(() => [])]);
  const versos = await D.versiculos().catch(() => []);
  const cuotasT = s.facturacion ? await D.cuotasTodas() : [];
  const fest = new Set(festLista.map(f => f.fecha));
  const hoy = iso(new Date()), mes = hoy.slice(0, 7);
  // Encargos vigentes: en curso y por iniciar (aprobados que aún no empiezan)
  const activos = lista.filter(e => e.estado === 'activo' || e.estado === 'por_iniciar').map(e => ({ ...e, tiempo: tiempoTranscurrido(e, fest) }));
  const espera = props.filter(p => p.estado === 'en_espera'), borrador = props.filter(p => p.estado === 'borrador');
  const saludo = saludoHora();
  // Cifras de la empresa
  const ok = movs.filter(x => (x.estado || 'confirmado') === 'confirmado');
  const pend = movs.filter(x => x.estado === 'por_confirmar');
  const suma = (l, t) => l.filter(x => x.tipo === t).reduce((a, x) => a + Number(x.valor), 0);
  const delMes = ok.filter(x => x.fecha.slice(0, 7) === mes);
  // Mismo cálculo que Finanzas (función común): así Inicio y Finanzas muestran el mismo por cobrar
  const porCobrar = lista.reduce((t, e) => t + cuentasEncargo(e, { props: honor, docs, adics: adicsMan, movs: ok }).porCobrar, 0);
  const enEspera = espera.reduce((a, p) => a + (Number(p.honorarios) || 0), 0);
  // Recordatorios: lo que pide una acción
  // Lo que pide una acción hoy va solo en «Qué necesita hoy» (ficha 02) y no se repite aquí: movimientos del correo, propuestas con días
  // para decidir, encargos sin fecha de entrega y encargos que pasaron su fecha de fin.
  const R = [], hoyNec = [];
  const rec = (nivel, txt, sub, href) => R.push({ nivel, txt, sub, href });
  const nec = (tono, icono, titulo, nota, ir) => hoyNec.push({ tono, icono, titulo, nota, ir });
  if (pend.length && !s.facturacion) rec('alto', `${pend.length} movimiento${pend.length > 1 ? 's' : ''} del correo por aprobar`, 'No cuentan en finanzas hasta que los apruebes', '#/finanzas#por-confirmar');
  coms.forEach(c => rec('alto', `${c.tipo === 'duda' ? 'Duda' : 'Comentario'} de ${c.autor_nombre || 'cliente'} en ${(c.encargo?.nombre || '').replace(/^\d{2}\s+I\s+/, '')}`, c.texto.length > 70 ? c.texto.slice(0, 70) + '…' : c.texto, c.encargo ? `#/${D.slugEncargo(c.encargo)}/comentarios` : '#/encargos'));
  const diasEnv = p => p.fecha_envio ? Math.round((new Date(hoy) - new Date(p.fecha_envio)) / 86400000) : null;
  const viejas = espera.filter(p => diasEnv(p) > 30);
  if (viejas.length) rec('medio', `${viejas.length} propuesta${viejas.length > 1 ? 's' : ''} en espera hace más de un mes`, 'Actualiza si despegaron o no', '#/propuestas');
  espera.filter(p => !(diasEnv(p) > 30)).forEach(p => { const d = p.fecha_envio ? 30 - diasEnv(p) : null;
    nec(d !== null && d <= 7 ? 'vino' : 'gris', 'propuestas', `Hacer seguimiento a ${esc(p.nombre)}`, d !== null ? `${p.cliente?.nombre || 'Cliente'} · ${d > 0 ? d + ' días para decidir' : 'vence hoy'}` : `${p.cliente?.nombre || 'Cliente'} · falta la fecha de envío`, '#/propuestas'); });
  borrador.forEach(p => rec('medio', `Enviar la propuesta ${p.nombre}`, p.archivo_nombre ? 'Está en borrador' : 'Falta cargar el Word', '#/propuestas'));
  props.filter(p => p.estado !== 'borrador' && !p.fecha_envio && p.estado !== 'en_espera' && !(p.estado === 'despego' && !Number(p.honorarios))).forEach(p => rec('bajo', `Poner la fecha de envío de ${p.nombre}`, 'Propuestas preliminares', '#/propuestas'));
  activos.filter(e => !e.inicio).forEach(e => rec('medio', `Definir el inicio de ${e.nombre.replace(/^\d{2}\s+I\s+/, '')}`, 'Propuesta aprobada; el encargo aún no ha iniciado', `#/${D.slugEncargo(e)}`));
  activos.filter(e => e.inicio && !e.fin).forEach(e => nec('gris', 'programacion', `Agregar la fecha de entrega de ${esc(e.nombre.replace(/^\d{2}\s+I\s+/, ''))}`, 'El encargo está en curso; con la fecha de entrega se mide el tiempo', `#/${D.slugEncargo(e)}`));
  activos.filter(e => e.fin && e.fin >= hoy && e.fin.slice(0, 7) === mes).forEach(e => rec('medio', `${e.nombre.replace(/^\d{2}\s+I\s+/, '')} termina el ${fecha(e.fin)}`, 'Fecha de fin este mes', `#/${D.slugEncargo(e)}`));
  activos.filter(e => e.fin && e.fin < hoy).forEach(e => nec('vino', 'programacion', `${esc(e.nombre.replace(/^\d{2}\s+I\s+/, ''))} pasó su fecha de fin`, `Terminaba el ${fecha(e.fin)}`, `#/${D.slugEncargo(e)}`));
  const prox = festLista.filter(f => f.fecha >= hoy).slice(0, 1)[0];
  // Recordatorio semanal fijo: comité regenerativo, todos los lunes a las 8:00 a. m. (hora local)
  const comite = (() => {
    const d = new Date(), h = d.getHours() * 60 + d.getMinutes();
    const dias = d.getDay() === 1 && h < 9 * 60 ? 0 : (8 - d.getDay()) % 7 || 7;
    d.setDate(d.getDate() + dias);
    const dia = iso(d);
    return { hoy: dias === 0, txt: dias === 0 ? 'hoy' : dias === 1 ? 'mañana' : `el lunes ${fecha(dia)}`, festivo: fest.has(dia) };
  })();
  const orden = { alto: 0, medio: 1, bajo: 2 };
  R.sort((a, b) => orden[a.nivel] - orden[b.nivel]);
  // Seis meses de ingresos y gastos confirmados
  const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const seis = Array.from({ length: 6 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 5 + i); const k = d.toISOString().slice(0, 7); const l = ok.filter(x => x.fecha.slice(0, 7) === k); return { mes: MESES[d.getMonth()], ing: suma(l, 'ingreso'), gas: suma(l, 'gasto') }; });
  const ingM = suma(delMes, 'ingreso'), gasM = suma(delMes, 'gasto'), totM = ingM + gasM || 1;
  const enCurso = activos.filter(e => e.estado === 'activo').length;
  const fechaLarga = new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
  // Lo del día: mismo índice para todo el equipo durante el día (día del año en Bogotá)
  const diaAnio = Math.floor((new Date(hoy) - new Date(hoy.slice(0, 4) + '-01-01')) / 864e5);
  const frase = FRASES_MARCA[diaAnio % FRASES_MARCA.length], verso = versoDelDia(versos, hoy);
  // Lo que el equipo ha logrado: solo lo que suma, dicho en positivo
  const anio = hoy.slice(0, 4);
  const despegaron = props.filter(p => p.estado === 'despego' && String(p.fecha_envio || p.creado || '').startsWith(anio)).length;
  const terminados = lista.filter(e => (e.estado === 'finalizado' || e.estado === 'cerrado') && String(e.fin || '').startsWith(anio)).length;
  const logros = [activos.length ? `<li><b>${activos.length}</b> ${activos.length === 1 ? 'encargo que acompañamos' : 'encargos que acompañamos'} hoy</li>` : '',
    despegaron ? `<li><b>${despegaron}</b> ${despegaron === 1 ? 'propuesta despegó' : 'propuestas despegaron'} en ${anio}</li>` : '',
    terminados ? `<li><b>${terminados}</b> ${terminados === 1 ? 'encargo entregado' : 'encargos entregados'} en ${anio}</li>` : ''].join('');
  // Qué necesita hoy (propuesta de Figma, 27 dic 2026): lo que pide una acción hoy, en filas; al resolverse, la fila desaparece.
  // Cobro listo por encargo (del plan de pagos), movimientos del correo por aprobar y el comité cuando es hoy.
  const necesita = [];
  if (s.facturacion) lista.filter(e => e.estado === 'activo' && !e.pagado_total).forEach(e => {
    const c = cuentasEncargo(e, { props: honor, docs, adics: adicsMan, movs: ok }); if (!c.porCobrar) return;
    const prop = honor.find(p => p.encargo_id === e.id), dE = docs.filter(d => d.encargo_id === e.id), aE = adicsMan.filter(a => a.encargo_id === e.id);
    const pl = planDeValor(valorEncargo(prop, dE, e, aE), cuotasT.filter(x => x.encargo_id === e.id), c.recibido);
    if (pl.sigue) necesita.push(filaAccion({ tono: 'azul', icono: 'cuenta-de-cobro', titulo: `Cobrar ${/^A/.test(pl.sigue.codigo) ? 'el adicional ' + pl.sigue.codigo : 'la cuota ' + pl.sigue.codigo} de ${esc(e.nombre.replace(/^\d{2}\s+I\s+/, ''))}`, nota: `${esc(pl.sigue.hito || '')} · ${pl.sigue.abonado ? 'faltan ' + cop(pl.sigue.falta) : cop(pl.sigue.valor)}`, boton: 'Ver', attrs: `data-ir="#/${D.slugEncargo(e)}/finanzas"` }));
  });
  hoyNec.forEach(x => necesita.push(filaAccion({ tono: x.tono, icono: x.icono, titulo: x.titulo, nota: esc(x.nota), boton: 'Ver', attrs: `data-ir="${x.ir}"` })));
  if (s.facturacion && pend.length) necesita.push(filaAccion({ tono: 'vino', icono: 'correo', titulo: `${pend.length} ${pend.length === 1 ? 'movimiento del correo' : 'movimientos del correo'} por confirmar`, nota: 'Llegaron por correo y esperan tu revisión', boton: 'Revisar', attrs: 'data-ir="#/finanzas"' }));
  if (comite.hoy && !comite.festivo) necesita.push(filaAccion({ icono: 'reloj', titulo: 'Comité regenerativo hoy a las 8:00 a. m.', nota: 'Reunión semanal del equipo' }));
  const MAX_CEL = 4;
  const htmlNecesita = necesita.length ? `<section class="lv-card necesita"><div class="lv-card-cab acc-cab"><h3>Qué necesita hoy</h3><span class="sub">${necesita.length} ${necesita.length === 1 ? 'cosa' : 'cosas'}</span></div>
      <ul class="acc-filas">${necesita.map((f, i) => i >= MAX_CEL ? f.replace('<li>', '<li class="acc-extra">') : f).join('')}</ul>
      ${necesita.length > MAX_CEL ? `<button type="button" class="btn sec mini acc-mas" id="necesita-mas">Ver ${necesita.length - MAX_CEL} más</button>` : ''}</section>` : '';
  const html = `
    <div class="bento-hero">
      <div class="ini-col">
      ${htmlNecesita}
      <div class="bento-kpis">
        <a class="lv-card lv-kpi" href="#/encargos"><span class="lv-ceja">Encargos vigentes</span><b class="lv-num">${activos.length}</b><span class="lv-kpi-su">${enCurso} en curso · ${activos.length - enCurso} por iniciar</span></a>
        ${s.admin ? `<a class="lv-card lv-kpi" href="#/propuestas"><span class="lv-ceja">Propuestas por decidir</span><b class="lv-num">${espera.length}</b><span class="lv-kpi-su">en espera${enEspera ? ' · ' + cop(enEspera) : ''}</span></a>` : ''}
        ${s.facturacion ? `<a class="lv-card lv-kpi" href="#/finanzas"><span class="lv-ceja"><i class="lv-punto ing"></i>Ingresos del mes</span><b class="lv-num med ing">${cop(ingM)}</b><span class="lv-pill"><i style="width:${Math.round(ingM / totM * 100)}%"></i></span></a>
        <a class="lv-card lv-kpi" href="#/finanzas"><span class="lv-ceja"><i class="lv-punto gas"></i>Gastos del mes</span><b class="lv-num med gas">${cop(gasM)}</b><span class="lv-pill vino"><i style="width:${Math.round(gasM / totM * 100)}%"></i></span></a>` : ''}
      </div>
      </div>
      <div class="ini-der">
      <section class="lv-card hero-about">
        ${anillos()}
        <div class="ini-in">
          <span class="lv-ceja">Para hoy, equipo</span>
          <div class="ini-frase">${esc(frase)}</div>
          ${verso ? `<blockquote class="ini-verso">${esc(verso.texto)}</blockquote>
          <div class="ini-cita">${esc(verso.cita)}</div>` : ''}
          ${logros ? `<ul class="ini-logros">${logros}</ul>` : ''}
        </div>
      </section>
      <section class="lv-card lv-recs">
        <div class="lv-card-cab"><h3>Recordatorios</h3><span class="lv-cuenta">${R.length + misRec.length} pendiente${R.length + misRec.length === 1 ? '' : 's'}</span><button type="button" class="rec-mas" id="rec-nuevo" aria-label="Nuevo recordatorio" title="Nuevo recordatorio">+</button></div>
        <ul>
          ${misRec.map(r => `<li class="lv-rec-propio"><button type="button" class="lv-rec ${new Date(r.cuando) < new Date() ? 'alto' : 'medio'}" data-rec="${r.id}"><span class="lv-circ"></span><span class="lv-rec-t">${esc(r.texto)}<small>${esc(new Date(r.cuando).toLocaleString('es-CO', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' }))}${r.enviado ? ' · avisado' : ''}</small></span></button><button type="button" class="lv-rec-hecho" data-rec-hecho="${r.id}" aria-label="Marcar como hecho" title="Marcar como hecho">✓</button></li>`).join('')}
          <li><span class="lv-rec festivo"><span class="lv-punto comite${comite.hoy ? ' hoy' : ''}"></span><span class="lv-rec-t">Comité regenerativo${comite.festivo ? ' (es festivo)' : ''}<small>Todos los lunes, 8:00 a. m.</small></span></span></li>
          ${R.map(r => `<li><a class="lv-rec ${r.nivel}" href="${r.href}"><span class="lv-circ"></span><span class="lv-rec-t">${esc(r.txt)}</span><span class="lv-flecha">${ico('ver')}</span></a></li>`).join('')}
          ${prox ? `<li><span class="lv-rec festivo"><span class="lv-punto lima"></span><span class="lv-rec-t">${prox.fecha === hoy ? `Hoy es festivo: ${esc(prox.nombre)}` : `Próximo festivo: ${fecha(prox.fecha)} — ${esc(prox.nombre)}`}</span></span></li>` : ''}
          </ul>
      </section>
      ${s.facturacion ? `<section class="lv-card lv-pulso">
        <div><span class="lv-ceja">Pulso del estudio · seis meses</span>
          <p class="lv-pulso-dato">Por cobrar <b>${cop(porCobrar)}</b></p>
          <a class="lv-link" href="#/finanzas">Ver finanzas ${ico('ver')}</a></div>
        ${columnas(seis, 110)}
      </section>` : ''}
      </div>
    </div>`;
  marco(s, { titulo: 'Inicio', ruta: 'Portal', activo: 'inicio', html, h1: `${saludo}, equipo.`, eyebrow: fechaLarga.charAt(0).toUpperCase() + fechaLarga.slice(1) });
  // Si el Inicio queda abierto, el saludo cambia solo con la hora
  clearInterval(relojSaludo);
  const h1Ini = document.querySelector('h1');
  relojSaludo = setInterval(() => { if (!h1Ini?.isConnected) { clearInterval(relojSaludo); return; } const t = `${saludoHora()}, equipo.`; if (h1Ini.textContent !== t) h1Ini.textContent = t; }, 60000);
  document.querySelectorAll('.necesita [data-ir]').forEach(b => b.onclick = () => { location.hash = b.dataset.ir; });
  const nm = $('#necesita-mas'); if (nm) nm.onclick = () => { nm.closest('.necesita').classList.add('todas'); nm.remove(); };
  const bn = $('#rec-nuevo'); if (bn) bn.onclick = () => modalRecordatorio();
  document.querySelectorAll('[data-rec]').forEach(b => b.onclick = () => modalRecordatorio(misRec.find(r => String(r.id) === b.dataset.rec)));
  document.querySelectorAll('[data-rec-hecho]').forEach(b => b.onclick = async () => { b.disabled = true; try { await D.cambiarRecordatorio(Number(b.dataset.recHecho), { hecho: true }); ir(); } catch (err) { b.disabled = false; alert(msg(err)); } });
}

// ---------- Comentarios y dudas del cliente ----------
const fechaHora = f => new Date(f).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' });   // siempre hora de Bogotá, esté donde esté el equipo
function formComentario(admin = false) {
  return `<form class="lv-com-f" id="f-com">
    ${admin ? '' : '<div class="lv-seg" id="tipo-com"><button type="button" data-t="duda" class="activo">Duda</button><button type="button" data-t="comentario">Comentario</button></div>'}
    <textarea name="texto" rows="3" required placeholder="${admin ? 'Escribe un mensaje para el cliente…' : 'Escribe aquí tu duda o comentario…'}"></textarea>
    <div class="lv-fila-fin"><span class="sub" id="com-estado"></span><button class="btn" type="submit">Enviar</button></div></form>`;
}
function itemComentario(c, admin) {
  const ini = (c.autor_nombre || 'C').split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase();
  return `<li class="lv-com ${c.estado}">
    <div class="lv-com-cab"><span class="lv-ava">${esc(ini)}</span><b>${esc(c.autor_nombre || 'Cliente')}</b>
      ${c.autor_nombre === 'regenerativo' ? `<span class="lv-tipo">${admin ? 'Mensaje al cliente' : 'Mensaje de regenerativo'}</span>` : `<span class="lv-chip ${c.estado === 'abierto' ? 'por-iniciar' : 'en-curso'}"><i></i>${c.estado === 'abierto' ? 'Sin resolver' : 'Resuelto'}</span>
      <span class="lv-tipo">${c.tipo === 'duda' ? 'Duda' : 'Comentario'}</span>`}<time>${fechaHora(c.creado)}</time></div>
    <p class="lv-com-t">${esc(c.texto).replace(/\n/g, '<br>')}${c.editado ? ' <span class="sub">(editado)</span>' : ''}</p>
    ${!admin && !c.respuesta && c.estado === 'abierto' && c.autor_nombre !== 'regenerativo' ? `<div class="lv-com-acc">${btnIco('editar', 'Editar comentario', `data-com-editar="${c.id}"`)}${btnIco('borrar', 'Eliminar comentario', `data-com-borrar="${c.id}"`)}</div>` : ''}
    ${c.respuesta ? `<div class="lv-resp"><b>regenerativo</b>${c.respondido ? ` <time>${fechaHora(c.respondido)}</time>` : ''}<p>${esc(c.respuesta).replace(/\n/g, '<br>')}</p></div>` : ''}
    ${admin && c.estado === 'resuelto' && c.autor_nombre !== 'regenerativo' ? `<button type="button" class="btn sec mini lv-reabrir" data-id="${c.id}">Reabrir</button>` : ''}
    ${admin && c.estado === 'abierto' ? `<form class="lv-resp-f" data-id="${c.id}"><textarea name="respuesta" rows="2" placeholder="Responder al cliente…">${esc(c.respuesta || '')}</textarea>
      <div class="lv-fila-fin"><label class="lv-check"><input type="checkbox" name="resolver" ${c.estado === 'resuelto' ? 'checked' : ''}><span>Resuelto</span></label><button class="btn sec" type="submit">Guardar</button></div></form>` : ''}
  </li>`;
}
function montarComentario(ctx) {
  const f = $('#f-com'); if (!f) return;
  let tipo = ctx.admin || ctx.esEquipo ? 'comentario' : 'duda';
  f.querySelectorAll('#tipo-com button').forEach(b => b.onclick = () => { tipo = b.dataset.t; f.querySelectorAll('#tipo-com button').forEach(x => x.classList.toggle('activo', x === b)); });
  f.onsubmit = async ev => {
    ev.preventDefault();
    const texto = f.texto.value.trim(); if (!texto) return;
    const est = $('#com-estado'), btn = f.querySelector('button[type=submit]');
    btn.disabled = true; est.textContent = 'Enviando…';
    try {
      const nombre = ctx.esCliente ? (ctx.e.cliente?.nombre || 'Cliente') : 'regenerativo';
      const r = await D.comentar(ctx.e.id, texto, tipo, nombre, !ctx.admin);
      if (ctx.admin) {
        est.textContent = 'Guardado. Enviando el correo al cliente…';
        const a = await D.avisarMensajeCliente(r.comentario.id).catch(err => ({ enviado: false, motivo: msg(err) }));
        est.textContent = a.enviado ? 'Enviado. Le llegó por correo a ' + (a.para || 'el cliente') + '.' : 'Guardado en el portal, pero el correo no salió: ' + (a.motivo || a.error || 'sin detalle') + '.';
        setTimeout(() => ctx.recargar(), a.enviado ? 1500 : 4000); return;
      }
      est.textContent = ctx.admin ? 'Nota guardada.' : r.aviso?.enviado ? 'Enviado. El equipo ya recibió tu mensaje.' : 'Enviado. El equipo lo verá en el portal.';
      setTimeout(() => ctx.recargar(), 900);
    } catch (err) { est.textContent = msg(err); btn.disabled = false; }
  };
}
// Historial de cambios: quién cambió qué y cuándo en el encargo (lo anota la base de datos sola)
const HIST_TABLA = { encargos: 'Encargo', propuestas: 'Propuesta', encargo_adicionales: 'Adicional', fin_movimientos: 'Movimiento de finanzas', documentos: 'Documento',
  gantt_tareas: 'Tarea de programación', cuentas_cobro: 'Cuenta de cobro', miembros_encargo: 'Acceso', encargo_responsables: 'Responsable', invitaciones: 'Invitación',
  presupuestos: 'Presupuesto', encargo_dias_no_laborables: 'Día no laborable' };
const HIST_CAMPO = { estado: 'Estado', nombre: 'Nombre', valor: 'Valor', valor_base: 'Valor base', honorarios: 'Honorarios', fecha: 'Fecha', inicio: 'Inicio', fin: 'Fin',
  ciudad: 'Ciudad', direccion: 'Dirección', descripcion: 'Descripción', avance: 'Avance', inicio_real: 'Inicio real', fin_real: 'Fin real', inicio_esperado: 'Inicio esperado',
  dias_esperados: 'Días esperados', pagado_total: 'Pagado total', tiene_obra: 'Tiene obra', tiene_diseno: 'Tiene diseño', servicios: 'Servicios', contenido: 'Contenido',
  version: 'Versión', titulo: 'Título', categoria_id: 'Categoría', subcategoria: 'Subcategoría', encargo_id: 'Encargo', medio: 'Medio', tipo: 'Tipo', rol: 'Rol', notas: 'Notas', motivo: 'Motivo',
  cliente_id: 'Cliente', cliente_usuario_id: 'Usuario del cliente', onedrive_carpeta: 'Carpeta de OneDrive', area_m2: 'Área m²', dias_trabajo: 'Días de trabajo', fecha_corte: 'Fecha de corte' };
const HIST_VALOR = { por_confirmar: 'Por confirmar', confirmado: 'Confirmado', descartado: 'Descartado', activo: 'En curso', por_iniciar: 'Por iniciar', pausado: 'Pausado', cerrado: 'Finalizado', cancelado: 'Cancelado',
  borrador: 'Borrador', enviado: 'Enviado', aprobado: 'Aprobado', firmado: 'Firmado', ingreso: 'Ingreso', gasto: 'Gasto', equipo: 'Asociado', cliente: 'Cliente', admin: 'Administración', true: 'Sí', false: 'No' };
function vistaHistorial(lista, cats = []) {
  const hora = f => new Date(f).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' });
  const mes = f => new Date(f).toLocaleDateString('es-CO', { month: 'long', year: 'numeric', timeZone: 'America/Bogota' });
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-/i;   // los identificadores internos no se muestran tal cual
  const nomCat = id => (cats.find(c => c.id === id) || {}).nombre;
  const val = v => { if (v == null || v === '') return '—'; v = String(v);
    if (HIST_VALOR[v]) return HIST_VALOR[v];
    if (/^\d{4}-\d{2}-\d{2}/.test(v)) return fecha(v.slice(0, 10));
    if (/^-?\d+(\.\d+)?$/.test(v) && Math.abs(+v) >= 1000) return `${(+v).toLocaleString('es-CO')} COP`;
    return v.length > 80 ? v.slice(0, 80) + '…' : v; };
  // Cada cambio en palabras: los campos que guardan un código se explican o se omiten
  const linea = (k, a, b) => {
    if (k === 'encargo_id') return a ? (b ? null : 'Se quitó de este encargo') : 'Se asignó a este encargo';
    if (k === 'categoria_id') { const x = nomCat(a), y = nomCat(b); return y || x ? `<span class="sub">Categoría:</span> ${esc(x || '—')} → <b>${esc(y || '—')}</b>` : null; }
    if (UUID.test(String(a ?? '')) || UUID.test(String(b ?? ''))) return null;
    return `<span class="sub">${esc(HIST_CAMPO[k] || (k.charAt(0).toUpperCase() + k.slice(1)).replace(/_/g, ' '))}:</span> ${esc(val(a))} → <b>${esc(val(b))}</b>`;
  };
  const verbo = { crear: 'agregó', editar: 'editó', borrar: 'eliminó', fase: 'pasó a obra' };
  let ult = '';
  const filas = lista.map(h => {
    const m = mes(h.fecha); const cab = m !== ult ? `<li class="cor-mes">${esc(m)}</li>` : ''; ult = m;
    const cambios = h.cambios ? Object.entries(h.cambios).map(([k, [a, b]]) => linea(k, a, b)).filter(Boolean).map(t => `<li>${t}</li>`).join('') : '';
    return `${cab}<li class="cor hist"><div class="cor-cuerpo"><div class="cor-cab"><b>${esc(h.usuario_nombre || 'Alguien del equipo')}</b> ${verbo[h.accion] || h.accion} ${esc((HIST_TABLA[h.tabla] || h.tabla).toLowerCase())}${h.registro && h.tabla !== 'encargos' ? ` · ${esc(h.registro)}` : ''}</div>
      <div class="sub">${esc(hora(h.fecha))}</div>${cambios ? `<ul class="hist-cambios">${cambios}</ul>` : ''}</div></li>`;
  }).join('');
  return `<section class="panel"><div class="od-cab cor-top"><h3>Historial de cambios</h3><span class="sub">Quién cambió qué y cuándo · no lo ve el cliente</span></div>
    ${lista.length ? `<ul class="cor-linea">${filas}</ul>` : '<p class="sub">Todavía no hay cambios registrados. Desde hoy queda anotado cada cambio del encargo.</p>'}</section>`;
}
// Trazabilidad de correos: línea de tiempo de lo enviado al cliente y lo recibido de él
function vistaCorreos(lista, admin, e) {
  const env = lista.filter(c => c.direccion === 'enviado').length, rec = lista.length - env;
  const hora = f => new Date(f).toLocaleString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' });
  const mes = f => new Date(f).toLocaleDateString('es-CO', { month: 'long', year: 'numeric', timeZone: 'America/Bogota' });
  let ult = '';
  const filas = lista.map(c => {
    const m = mes(c.fecha); const cab = m !== ult ? `<li class="cor-mes">${esc(m)}</li>` : ''; ult = m;
    const quien = c.direccion === 'enviado' ? 'Para ' + (c.para || '') : 'De ' + (c.de || '');
    return `${cab}<li class="cor ${c.direccion}">
      <span class="cor-dir" title="${c.direccion === 'enviado' ? 'Enviado al cliente' : 'Recibido del cliente'}">${c.direccion === 'enviado' ? '↗' : '↙'}</span>
      <div class="cor-cuerpo"><div class="cor-cab"><b>${esc(c.asunto || '(sin asunto)')}</b></div>
        <div class="sub">${c.direccion === 'enviado' ? 'Enviado' : 'Recibido'} · ${esc(hora(c.fecha))}${c.adjuntos ? ' · con adjuntos' : ''} · ${esc(quien.length > 80 ? quien.slice(0, 80) + '…' : quien)}</div>
        ${admin && c.resumen ? `<p class="cor-res">${esc(c.resumen)}</p>` : ''}
        ${admin && c.web ? `<a class="acc-folder" href="${esc(c.web)}" target="_blank" rel="noopener" title="Abrir en Outlook" aria-label="Abrir en Outlook">${ico('correo')}</a>` : ''}</div></li>`;
  }).join('');
  const sinCorreo = admin && !e.cliente?.email ? `<p class="aviso">Este cliente no tiene correo en su ficha: agrégalo en Recursos → Clientes para que sus correos aparezcan aquí.</p>` : '';
  return `<section class="panel"><div class="od-cab cor-top"><h3>Correos con el cliente</h3><span class="sub">${env} enviados · ${rec} recibidos · se actualiza cada hora</span></div>
    ${sinCorreo}${lista.length ? `<ul class="cor-linea">${filas}</ul>` : '<p class="sub">Todavía no hay correos con el cliente de este encargo.</p>'}</section>`;
}

// Pendientes: lista sencilla que el cliente y el equipo agregan y chulean (solo la fecha en que se finalizó)
function panelPendientes(pend, caja = 'panel', cab = true) {
  const fin = pend.filter(p => p.hecho).length;
  const fecha = f => new Date(f).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Bogota' });
  const item = p => `<li class="lpd ${p.hecho ? 'hecho' : ''}">
      <label class="lpd-ck"><input type="checkbox" data-pend="${p.id}" ${p.hecho ? 'checked' : ''}><span class="lpd-c"><span class="lpd-t">${esc(p.texto)}</span>${p.hecho && p.hecho_en ? `<time class="sub">Finalizado ${fecha(p.hecho_en)}</time>` : ''}</span></label>
      ${p.puedeBorrar ? `<button type="button" class="lpd-x" data-pend-borrar="${p.id}" aria-label="Eliminar pendiente">×</button>` : ''}</li>`;
  return `<section class="${caja}" id="pendientes"${cab ? '' : ' data-seg-p="pend"'}>${cab ? `<div class="lv-card-cab"><h3>Pendientes</h3><span class="lv-cuenta">${fin} de ${pend.length} hechos</span></div>` : ''}
    <form class="lpd-f" id="f-pend"><input name="t" type="text" maxlength="200" placeholder="Ej. Llamar a XX" autocomplete="off" required><button class="btn" type="submit">Agregar</button></form>
    ${pend.length ? `<ul class="lpd-lista">${pend.map(item).join('')}</ul>` : '<p class="sub">Todavía no hay pendientes.</p>'}</section>`;
}
function montarPendientes(ctx) {
  const f = $('#f-pend'); if (!f) return;
  f.onsubmit = async ev => {
    ev.preventDefault(); const t = f.t.value.trim(); if (!t) return;
    const b = f.querySelector('button'); b.disabled = true;
    try { await D.crearPendiente(ctx.e.id, t, ctx.esCliente ? (ctx.e.cliente?.nombre || 'Cliente') : 'regenerativo'); ctx.recargar(); }
    catch (err) { alert(msg(err)); b.disabled = false; }
  };
  document.querySelectorAll('[data-pend]').forEach(c => c.onchange = async () => {
    c.disabled = true; c.closest('li').classList.toggle('hecho', c.checked);
    try { await D.chulearPendiente(c.dataset.pend, c.checked); ctx.recargar(); }
    catch (err) { alert(msg(err)); c.checked = !c.checked; c.disabled = false; }
  });
  document.querySelectorAll('[data-pend-borrar]').forEach(b => b.onclick = async () => {
    if (!await confirmar('¿Eliminar este pendiente?', { ok: 'Eliminar', peligro: true })) return;
    b.disabled = true;
    try { await D.borrarPendiente(b.dataset.pendBorrar); ctx.recargar(); } catch (err) { alert(msg(err)); b.disabled = false; }
  });
}

// En el Inicio del equipo (pestañas): Pendientes, Mensaje al cliente y Conversación en un bloque con tres pestañas, como
// Presupuesto «Por espacios / Por capítulos»; se ve una a la vez y la pestaña elegida se recuerda mientras se trabaja.
const _segPestana = new Map();
function vistaComentarios(ctx, coms, pintar, pend = [], plegado = false) {
  const { admin } = ctx;
  const ab = coms.filter(c => c.estado === 'abierto').length;
  const uid = ctx.s?.id;
  pend.forEach(p => p.puedeBorrar = admin || (uid && p.autor === uid && !p.hecho));
  if (plegado) {
    const t = _segPestana.get(ctx.e.id) || 'pend';
    const TABS = [['pend', 'Pendientes'], ['msj', 'Mensaje'], ['conv', 'Conversación']];
    pintar(`<section class="panel enc-seg" id="seguimiento">
      <nav class="lv-seg seg-tabs" role="tablist" aria-label="Pendientes, mensaje y conversación">${TABS.map(([k, n]) => `<button type="button" role="tab" data-seg="${k}" class="${k === t ? 'activo' : ''}" aria-selected="${k === t}">${n}</button>`).join('')}</nav>
      ${panelPendientes(pend, 'seg-sec', false)}
      <section class="seg-sec lv-duda" data-seg-p="msj">${formComentario(true)}<p class="sub seg-ayuda">Queda en el historial del encargo y el cliente lo ve.</p></section>
      <section class="seg-sec" data-seg-p="conv">${coms.length ? `<ul class="lv-hilo">${coms.map(c => itemComentario(c, admin)).join('')}</ul>` : '<p class="sub">Todavía no hay conversación con el cliente en este encargo.</p>'}</section>
    </section>`);
    const muestra = k => { document.querySelectorAll('#seguimiento [data-seg-p]').forEach(x => { x.hidden = x.dataset.segP !== k; });
      document.querySelectorAll('#seguimiento [data-seg]').forEach(b => { const on = b.dataset.seg === k; b.classList.toggle('activo', on); b.setAttribute('aria-selected', String(on)); }); };
    muestra(t);
    document.querySelectorAll('#seguimiento [data-seg]').forEach(b => b.onclick = () => { _segPestana.set(ctx.e.id, b.dataset.seg); muestra(b.dataset.seg); });
  } else pintar(`
    ${panelPendientes(pend)}
    <section class="panel lv-duda"><h3>${admin || ctx.esEquipo ? 'Mensaje al cliente' : '¿Tienes una duda o un comentario?'}</h3>
      <p class="sub">${admin ? 'Queda en el historial del encargo y el cliente la ve.' : ctx.esEquipo ? 'El cliente lo ve y al equipo de regenerativo le llega el aviso.' : 'Le llega al equipo de regenerativo y te respondemos aquí mismo.'}</p>
      ${formComentario(admin || ctx.esEquipo)}</section>
    <section class="panel"><div class="lv-card-cab"><h3>Conversación</h3><span class="lv-cuenta">${ab} sin resolver</span></div>
      ${coms.length ? `<ul class="lv-hilo">${coms.map(c => itemComentario(c, admin)).join('')}</ul>` : '<p class="sub">Todavía no hay comentarios en este encargo.</p>'}</section>
    ${ctx.esCliente ? htmlResena(coms) : ''}`);
  montarComentario(ctx);
  if (ctx.esCliente) montarResena(ctx, ctx.recargar);
  montarPendientes(ctx);
  document.querySelectorAll('.lv-resp-f').forEach(f => f.onsubmit = async ev => {
    ev.preventDefault();
    const b = f.querySelector('button'); b.disabled = true;
    try { const r = await D.responderComentario(f.dataset.id, { respuesta: f.respuesta.value.trim() || null, estado: f.resolver.checked ? 'resuelto' : 'abierto' }); if (r && !r.enviado && r.motivo) alert('Respuesta guardada. No se envió el correo al cliente: ' + r.motivo); ctx.recargar(); }
    catch (err) { alert(msg(err)); b.disabled = false; }
  });
  // El cliente corrige o borra lo que escribió (solo mientras regenerativo no lo haya respondido)
  document.querySelectorAll('[data-com-editar]').forEach(b => b.onclick = () => {
    const c = coms.find(x => x.id === b.dataset.comEditar), li = b.closest('li');
    li.querySelector('.lv-com-acc').outerHTML = `<form class="lv-resp-f lv-edit-f"><textarea name="t" rows="3">${esc(c.texto)}</textarea>
      <div class="lv-fila-fin"><button type="button" class="btn sec" data-cancelar>Cancelar</button><button class="btn" type="submit">Guardar cambios</button></div></form>`;
    li.querySelector('.lv-com-t').hidden = true;
    const f = li.querySelector('.lv-edit-f'); f.t.focus();
    f.querySelector('[data-cancelar]').onclick = () => ctx.recargar();
    f.onsubmit = async ev => { ev.preventDefault(); const bt = f.querySelector('[type=submit]'); bt.disabled = true;
      try { await D.editarMiComentario(c.id, f.t.value); D.onedrive('aviso_comentario', { comentario_id: c.id }).catch(() => {}); ctx.recargar(); }
      catch (err) { alert(msg(err)); bt.disabled = false; } };
  });
  document.querySelectorAll('[data-com-borrar]').forEach(b => b.onclick = async () => {
    if (!await confirmar('¿Eliminar este comentario?\n\nNo se puede deshacer.', { ok: 'Eliminar', peligro: true })) return;
    b.disabled = true;
    try { await D.borrarMiComentario(b.dataset.comBorrar); ctx.recargar(); } catch (err) { alert(msg(err)); b.disabled = false; }
  });
  document.querySelectorAll('.lv-reabrir').forEach(b => b.onclick = async () => { b.disabled = true; try { await D.responderComentario(b.dataset.id, { estado: 'abierto' }); ctx.recargar(); } catch (err) { alert(msg(err)); b.disabled = false; } });
}
// Documentos del cliente: Enviados (DOC _ ENV) y Recibidos (DOC _ REC), cada uno con su explicación, agrupados por carpeta
// Toda carga de documentos del cliente termina: con la lista, vacía o con error y «Reintentar» (nunca queda cargando)
const conLimite = (p, ms = 25000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('OneDrive tardó demasiado en responder.')), ms))]);
const _docsCli = new Map();   // lo enviado al cliente se guarda 2 minutos: Propuesta y Documentos usan la misma lectura
function enviadosDe(encId, fresco = false) {
  const c = _docsCli.get(encId);
  if (!fresco && c && Date.now() - c.t < 120000) return c.p;
  const p = conLimite(D.onedrive('cli_enviados', { encargo_id: encId })).then(r => r.archivos || []);
  _docsCli.set(encId, { t: Date.now(), p }); p.catch(() => _docsCli.delete(encId));
  return p;
}
const cargandoCli = t => `<p class="sub cargando-cli" role="status"><span class="giro" aria-hidden="true"></span>${t}</p>`;
const errorCli = (t, id) => `<div class="error-cli" role="alert"><p class="sub">${t}</p><button type="button" class="btn sec mini" data-reintentar="${id}">Reintentar</button></div>`;
const listaDocsCli = (l, pref) => {
  if (!l.length) return '';
  l.sort(porLlegada);  // se ordena la misma lista que usan los botones de descarga (los índices coinciden)
  const sub = a => (a.carpeta || '').split('/').slice(1).join(' / ');
  // Cada carpeta (y cada documento) se ordena por su fecha de llegada: lo más reciente arriba
  const fechaG = g => { const f = g ? fechaNombre(g.split(' / ')[0]) : null; return f ? f.fecha : l.filter(a => sub(a) === g).map(fechaLlegada).sort().pop() || ''; };
  const grupos = [...new Set(l.map(sub))].sort((a, b) => fechaG(b).localeCompare(fechaG(a)) || a.localeCompare(b));
  if (grupos.length < 2) return listaPlanaCli(l, pref);
  return grupos.map(g => { const idx = l.map((a, i) => [a, i]).filter(([a]) => sub(a) === g).sort(([a], [b]) => porLlegada(a, b));
    return `<details class="cli-carpeta" ${g ? '' : 'open'}><summary>${icoSol('folders', 20)}<b>${esc(g || 'Documentos sueltos')}</b><span class="sub">${idx.length}</span></summary>${listaPlanaCli(idx.map(([a]) => a), pref).replace(new RegExp(`data-${pref}="(\\d+)"`, 'g'), (m, n) => `data-${pref}="${idx[+n][1]}"`)}</details>`; }).join('');
};
// Documentos que se cuentan: un Word y su PDF valen por uno
// Un Word y su PDF (mismo nombre, misma carpeta) se muestran como un solo documento con los dos formatos
// Acciones del folder del encargo (solo equipo): Mover, Renombrar y Eliminar (va a la carpeta de obsoletos, nunca se borra).
// «r» es la ruta dentro de la carpeta del encargo. Las carpetas principales del encargo no llevan acciones (el servidor tampoco las deja).
const esObsoletosOd = r => String(r).split('/').some(x => /OBSOLETO/i.test(x));
// «par» es el PDF del mismo Word (una sola fila): se mueve, renombra o elimina junto con él.
const accionesOd = (r, carpeta = false, par = '') => { if (!r || (carpeta && !r.includes('/'))) return ''; const p = par ? ` data-od-par="${esc(par)}"` : '';
  return btnIco('mover', 'Mover a otra carpeta', `data-od-mover="${esc(r)}"${p}`) + btnIco('renombrar', 'Renombrar', `data-od-renombrar="${esc(r)}"${p}`) +
    (esObsoletosOd(r) ? '' : btnIco('borrar', 'Eliminar (va a obsoletos)', `data-od-obsoleto="${esc(r)}"${p}`)); };
// Devuelve true si el clic era una de estas acciones; «listo» vuelve a leer la carpeta cuando OneDrive ya cambió
// Sin encargo (menú Folders): las mismas acciones sobre la carpeta REG; eliminar manda a REG  I  OBSOLETOS (raíz de REG).
async function accionOd(ev, e, listo) {
  const b = ev.target.closest('[data-od-mover], [data-od-renombrar], [data-od-obsoleto]'); if (!b) return false;
  ev.preventDefault(); ev.stopPropagation();
  const r = b.dataset.odMover || b.dataset.odRenombrar || b.dataset.odObsoleto, par = b.dataset.odPar || '', nombre = r.split('/').pop(), padre = r.split('/').slice(0, -1).join('/');
  const ac = a => e ? a : 'reg_' + a, base = e ? { encargo_id: e.id } : {};
  const ambos = (accion, extra = {}, extraPar = extra) => async () => { const x = await D.odAccion(ac(accion), { ...base, ruta: r, ...extra }); if (par) await D.odAccion(ac(accion), { ...base, ruta: par, ...extraPar }); return x; };
  const olvidar = () => { try { Object.keys(localStorage).filter(k => k.startsWith(`reg-od-${e ? e.id : 'reg'}`)).forEach(k => localStorage.removeItem(k)); } catch (_) {} olvidarConteos(); };
  const hacer = async (fn, txt) => { const t = b.innerHTML; b.disabled = true; b.textContent = '…';
    try { const x = await conLimite(fn(), 60000); olvidar(); await listo(); if (txt) alert(txt(x)); } catch (err) { alert(msg(err)); b.disabled = false; b.innerHTML = t; } };
  if (b.dataset.odMover) {
    let l; const t = b.innerHTML; b.disabled = true; b.textContent = '…';
    try { l = (await conLimite(D.odAccion(ac('carpetas'), { ...base, ruta: r }), 60000)).carpetas; } catch (err) { alert(msg(err)); return true; } finally { b.disabled = false; b.innerHTML = t; }
    const ops = l.filter(c => c !== padre && c !== r && !c.startsWith(r + '/')).map(c => [c, c.replaceAll('/', '  ›  ')]);
    if (!ops.length) { alert(e ? 'No hay otra carpeta en el encargo.' : 'No hay otra carpeta en esta carpeta de REG.'); return true; }
    const destino = await dialogo(`Mover «${nombre}»

${e ? 'Elige la carpeta del encargo a la que va.' : 'Elige la carpeta a la que va, dentro de la misma carpeta principal de REG.'}`, { ok: 'Mover', opciones: ops });
    if (destino) await hacer(ambos('mover', { destino }));
  } else if (b.dataset.odRenombrar) {
    const ext = /\.[A-Za-z0-9]{1,6}$/.exec(nombre)?.[0] || '';
    const nuevo = await dialogo(`Renombrar

${ext ? `La extensión ${ext} se conserva.` : 'Nombre nuevo de la carpeta.'}`, { ok: 'Renombrar', campo: true, valor: ext ? nombre.slice(0, -ext.length) : nombre });
    if (nuevo) await hacer(ambos('renombrar', { nombre: nuevo }, { nombre: nuevo.replace(/\.[A-Za-z0-9]{1,6}$/, '') + '.pdf' }));
  } else if (await dialogo(`¿Eliminar «${nombre}»?

${e ? 'No se borra: pasa a la carpeta de obsoletos del encargo en OneDrive, de donde se puede recuperar.' : 'No se borra: pasa a REG  I  OBSOLETOS, de donde se puede recuperar.'}`, { ok: 'Eliminar', peligro: true }))
    await hacer(ambos('obsoleto'), x => x.creada ? `Listo. El encargo no tenía carpeta de obsoletos: se creó «${x.obsoletos}» y ahí quedó.` : '');
  return true;
}
const listaPlanaCli = (l, pref, acciones = null) => {   // «acciones»: accionesOd en los folders del equipo
  if (!l.length) return '';
  const base = a => `${a.carpeta || ''}|${a.nombre.replace(/\.[^.]+$/, '').toLowerCase()}`;
  const pdfDe = new Map(l.map((a, i) => [a, i]).filter(([a]) => /\.pdf$/i.test(a.nombre)).map(([a, i]) => [base(a), i]));
  const pareja = new Map(), ocultos = new Set();
  l.forEach((a, i) => { if (!/\.docx?$/i.test(a.nombre)) return; const j = pdfDe.get(base(a)); if (j == null) return; pareja.set(i, j); ocultos.add(j); });
  return `<ul class="lv-docs">${l.map((a, i) => ocultos.has(i) ? '' : `<li><span class="lv-doc-ico">${pareja.has(i) ? 'DOC' : (a.nombre.split('.').pop() || '').toUpperCase().slice(0, 4)}</span>
      <span class="lv-doc-t"><b>${esc(a.nombre.replace(/\.[^.]+$/, ''))}</b><span class="sub">${[a.fecha ? fecha(a.fecha.slice(0, 10)) : '', pareja.has(i) ? 'Word y PDF' : ''].filter(Boolean).join(' · ')}</span></span>
      <span class="lv-doc-acc">${pareja.has(i) ? `<span class="od-fmt"><button type="button" class="od-fmt-b" data-${pref}="${i}" title="Descargar el Word">${ico('descargar')}Word</button><button type="button" class="od-fmt-b" data-${pref}="${pareja.get(i)}" title="Descargar el PDF">${ico('descargar')}PDF</button></span>`
        : `${/\.(docx?|xlsx?|pptx?)$/i.test(a.nombre) ? btnIco('archivo', 'Descargar en PDF', `data-${pref}="${i}" data-pdf="1"`) : ''}${btnIco('descargar', 'Descargar', `data-${pref}="${i}"`)}`}${acciones && a.ruta ? acciones(a.ruta, false, pareja.has(i) ? l[pareja.get(i)].ruta : '') : ''}</span></li>`).join('')}</ul>`;
};
async function enviadosCliente(ctx, pintar) {
  const acceso = (mod, titulo, txt) => `<section class="panel cli-docs" id="cli-${mod}"><div class="cli-docs-cab"><h3>${titulo}</h3><p class="sub">${txt}</p></div><div class="cli-docs-l">${cargandoCli('Cargando documentos…')}</div></section>`;
  pintar(`${htmlLegalesCli()}
    <section class="panel cli-docs" id="cli-env"><div class="cli-docs-cab"><h3>Enviados</h3><p class="sub">Documentos que regenerativo te ha enviado a ti o al personal requerido para el desarrollo del proyecto.</p></div><div class="cli-docs-l">${cargandoCli('Cargando documentos…')}</div></section>
    <section class="panel cli-docs" id="cli-rec"><div class="cli-docs-cab"><h3>Recibidos</h3><p class="sub">Documentos que tú o el personal requerido han compartido con nuestro equipo regenerativo.</p></div>
      <button type="button" class="btn mini cli-subir" id="cli-subir">${ico('subir')}<span>Compartir un documento</span></button><input type="file" id="cli-arch" multiple hidden aria-hidden="true" tabindex="-1"><p class="sub cli-subir-ayuda">PDF, imágenes, Word, Excel o planos, hasta 25 MB cada uno.</p><div class="aviso" id="cli-aviso" role="status" aria-live="polite"></div><div class="cli-docs-l">${cargandoCli('Cargando documentos…')}</div></section>
    ${acceso('presupuesto', 'Presupuesto', 'Cotizaciones, proveedores y documentos del presupuesto de obra.')}
    ${acceso('gantt', 'Programación', 'Cronogramas y documentos de la programación.')}`);
  const bajar = (l, pref, caja) => caja.querySelectorAll(`[data-${pref}]`).forEach(b => b.onclick = async () => {
    const a = l[+b.dataset[pref]]; const t = b.innerHTML; b.disabled = true; b.textContent = '…';
    try { const d = await conLimite(D.onedrive('cli_archivo', { encargo_id: ctx.e.id, ruta: a.ruta, pdf: !!b.dataset.pdf }), 60000); bajarBase64(d.base64, d.nombre); }
    catch (err) { alert('No se pudo descargar: ' + msg(err)); }
    b.disabled = false; b.innerHTML = t;
  });
  const cargar = async (accion, id, pref, vacio, fresco = false) => {
    const caja = $(`#${id} .cli-docs-l`); if (!caja) return;
    caja.innerHTML = cargandoCli('Cargando documentos…');
    try { const l = accion === 'cli_enviados' ? await enviadosDe(ctx.e.id, fresco) : ((await conLimite(D.onedrive(accion, { encargo_id: ctx.e.id }))).archivos || []);
      if (!document.body.contains(caja)) return;
      caja.innerHTML = listaDocsCli(l, pref) || `<p class="sub">${vacio}</p>`; bajar(l, pref, caja); }
    catch (err) { if (!document.body.contains(caja)) return; caja.innerHTML = errorCli('No se pudieron cargar los documentos en este momento.', id); caja.querySelector('[data-reintentar]').onclick = () => cargar(accion, id, pref, vacio, true); }
  };
  // Cada sección de Documentos se despliega o se recoge tocando su título; todas empiezan cerradas
  document.querySelectorAll('.cli-docs:not(.cli-acceso)').forEach(sec => {
    const cab = sec.querySelector('.cli-docs-cab'); const h = cab.querySelector('h3');
    h.insertAdjacentHTML('beforeend', icoSol('chev', 18, 'cli-chev'));
    cab.setAttribute('role', 'button'); cab.tabIndex = 0;
    const plegar = v => { sec.classList.toggle('plegado', v); cab.setAttribute('aria-expanded', String(!v)); };
    plegar(true);   // todo empieza cerrado: el cliente abre lo que necesita
    cab.onclick = () => plegar(!sec.classList.contains('plegado'));
    cab.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); cab.onclick(); } };
  });
  cargarLegalesCli(ctx);
  cargarCarpetaCli(ctx, 'presupuesto'); cargarCarpetaCli(ctx, 'gantt');
  const irA = (() => { try { const v = sessionStorage.getItem('reg-ir-a'); sessionStorage.removeItem('reg-ir-a'); return v; } catch (_) { return null; } })();
  if (irA && $('#' + irA)) { const sec = $('#' + irA); sec.classList.remove('plegado'); setTimeout(() => sec.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150); }
  cargar('cli_enviados', 'cli-env', 'ie', 'Aquí aparecerán los planos, informes y archivos a medida que te los enviemos.');
  cargar('cli_recibidos', 'cli-rec', 'ir', 'Todavía no has compartido documentos con nosotros.');
  $('#cli-subir').onclick = () => $('#cli-arch').click();
  $('#cli-arch').onchange = async ev => {
    const av = $('#cli-aviso'); const fs = [...ev.target.files]; if (!fs.length) return;   // si cancela, no pasa nada
    const btn = $('#cli-subir'); btn.disabled = true; let ok = 0; const malos = [];
    for (const [i, f] of fs.entries()) {
      if (f.size > 25e6) { malos.push(`${f.name} supera 25 MB (compártelo por correo)`); continue; }
      av.textContent = `Subiendo ${fs.length > 1 ? `${i + 1} de ${fs.length}: ` : ''}${f.name}…`;
      try { const b64 = await new Promise((ok2, no) => { const r = new FileReader(); r.onload = () => ok2(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(f); });
        await conLimite(D.subirCliente({ encargo_id: ctx.e.id, nombre: f.name, base64: b64 }), 120000); ok++; }
      catch (err) { malos.push(`${f.name}: ${msg(err)}`); }
    }
    btn.disabled = false; ev.target.value = '';
    av.textContent = [ok ? `Listo: ${ok === 1 ? 'recibimos tu documento' : `recibimos ${ok} documentos`}. Ya aparece${ok === 1 ? '' : 'n'} en Recibidos.` : '', malos.length ? `No se pudo subir ${malos.join(' · ')}.` : ''].filter(Boolean).join(' ');
    cargar('cli_recibidos', 'cli-rec', 'ir', 'Todavía no has compartido documentos con nosotros.');
  };
}

// Presupuesto y Programación dentro de Documentos: cada subcarpeta con sus archivos (sin carpetas ZL_), como Legales
// ---- Cliente: Presupuesto y programación en un solo lugar (solo lectura). Presupuesto por capítulo o por espacio (valores
//      presupuestados, sin APU ni precios unitarios ni ejecutado), la programación de obra y los documentos publicados para
//      descargar (los PDF que genera regenerativo). Imprimir saca esta misma vista en limpio.
async function vistaPPCliente(ctx, pintar, web, listaCarpeta, seccion) {
  const { e } = ctx;
  const pOn = seccion === 'presupuesto' && modOn(e, 'presupuesto'), gOn = modOn(e, 'gantt');
  // Diseño y obra (Andrés, 25 dic 2026): si regenerativo publicó algo de diseño (PPTO o cronograma), el cliente elige cuál ver
  const [vDis, pubGD] = await Promise.all([pOn ? D.presupuesto('pres_cliente', { encargo_id: e.id, tipo: 'diseno', solo_version: true }).catch(() => null) : null,
    gOn ? D.ganttPublicado(e.id, 'diseno').catch(() => null) : null]);
  const hayDis = !!(vDis?.publicado || pubGD?.tareas?.length);
  let tipoC = hayDis ? PPC_TIPO.get(e.id) || 'obra' : 'obra';
  let pubG = gOn ? (tipoC === 'diseno' ? pubGD : await D.ganttPublicado(e.id, 'obra').catch(() => null)) : null;
  const ctxG = { ...ctx, ganttTipo: tipoC };
  const vg = gOn && (pubG?.tareas?.length || D.MODO_DEMO) ? await M.VISTAS.gantt(ctxG).catch(() => null) : null;
  const deTipo = tipoC === 'diseno' ? 'de diseño' : 'de obra';
  const titulo = pOn && gOn ? 'Presupuesto y programación' : pOn ? 'Presupuesto' : `Programación ${deTipo}`;
  pintar(`<div class="pp-zona"><section class="panel pp-cli" id="pp-cli">
      <div class="pp-cab"><div><span class="ojo">${titulo}</span><h2>${esc(e.nombre)}</h2><p class="sub">Solo lectura · ${pOn ? 'valores presupuestados del encargo' : 'avance de la obra'}</p></div>
        <div class="pp-acc"><button type="button" class="btn sec mini" id="pp-imp">Imprimir</button><button type="button" class="btn mini" id="pp-pdf">Descargar resumen (PDF)</button></div></div>
      ${hayDis ? `<nav class="lv-seg pp-tipos" role="tablist" aria-label="Diseño u obra">${[['diseno', 'Diseño'], ['obra', 'Obra']].map(([k, t]) => `<button type="button" role="tab" class="${k === tipoC ? 'activo' : ''}" aria-selected="${k === tipoC}" data-ppc="${k}">${t}</button>`).join('')}</nav>` : ''}
      <div class="pp-vers" id="pp-vers"></div>
      ${pOn ? '<div id="pp-ppto">' + cargandoCli('Cargando el presupuesto…') + '</div>' : ''}
      ${gOn ? `<div class="pp-sec"><b>Programación ${deTipo}</b><span class="sub">avance de cada actividad al corte</span></div>${vg ? vg.html : `<p class="pp-vacio">La programación ${deTipo} aparece aquí cuando regenerativo la publique.</p>`}` : ''}
    </section>
    ${D.MODO_DEMO ? '' : `${pOn ? listaCarpeta('presupuesto') : ''}${gOn ? listaCarpeta('gantt') : ''}`}</div>`);
  if (vg?.montar) vg.montar();
  document.querySelectorAll('[data-ppc]').forEach(b => b.onclick = () => { PPC_TIPO.set(e.id, b.dataset.ppc); ir(); });
  if (!D.MODO_DEMO) { if (pOn) cargarCarpetaCli(ctx, 'presupuesto'); if (gOn) cargarCarpetaCli(ctx, 'gantt'); }
  $('#pp-imp').onclick = () => {
    const ds = [...document.querySelectorAll('.pp-zona details:not([open])')]; ds.forEach(d => d.open = true);
    document.documentElement.classList.add('imp-pp');
    const fin = () => { document.documentElement.classList.remove('imp-pp'); ds.forEach(d => d.open = false); removeEventListener('afterprint', fin); };
    addEventListener('afterprint', fin); setTimeout(() => window.print(), 60);
  };
  // Un solo PDF para el cliente: presupuesto por capítulos y programación de obra, con el membrete de regenerativo
  let Pdoc = null;
  $('#pp-pdf').onclick = async ev => {
    const b = ev.currentTarget; b.disabled = true; b.textContent = 'Preparando…';
    try {
      const { descargarPDF } = await import('./pdf.js?v=422');
      const g = gOn && pubG?.tareas?.length ? await M.datosGantt(ctxG).catch(() => null) : null;
      const caps = Pdoc?.publicado ? Pdoc.capitulos.filter(c => c.subtotal > 0) : [];
      const tot = Number(Pdoc?.resumen?.total) || 0, totCap = Number(Pdoc?.resumen?.capitulos) || 0;
      const vP = Pdoc?.publicado && Pdoc.version ? ` · ${esc(Pdoc.version.v || 'v01')}` : '', vG = pubG ? ` · v${String(pubG.version).padStart(2, '0')}` : '';
      let cuerpo = `<h1>${esc(titulo)}</h1><p>${esc(e.nombre)}</p>`;
      if (caps.length) cuerpo += `<h2>Presupuesto ${deTipo}${vP}</h2><table><thead><tr><th>CAPÍTULO</th><th>VALOR</th></tr></thead><tbody>${caps.map(c => `<tr><td>${esc(c.titulo)}</td><td>${cop(c.subtotal)}</td></tr>`).join('')}
        <tr><td>Total capítulos</td><td>${cop(totCap)}</td></tr><tr><td>Administración, utilidad e IVA</td><td>${cop(tot - totCap)}</td></tr><tr><td><b>Total del presupuesto ${deTipo}</b></td><td><b>${cop(tot)}</b></td></tr></tbody></table>`;
      if (g?.filas?.length) cuerpo += `<h2>Programación ${deTipo}${vG}</h2><p>Corte ${fecha(g.corte)} · esperado ${pct(g.esperadoTotal)} · real ${pct(g.realTotal)}</p>
        <table><thead><tr><th>N°</th><th>ACTIVIDAD</th><th>INICIO</th><th>FIN</th><th>AVANCE</th><th>ESTADO</th></tr></thead><tbody>${g.filas.map((f, i) => `<tr><td>${i + 1}</td><td>${esc(f.nombre)}</td><td>${fecha(f.inicio_esperado)}</td><td>${fecha(f.finEsp)}</td><td>${pct(f.avance)}</td><td>${esc(ESTADOS_TAREA_TXT[f.estado] || '')}</td></tr>`).join('')}</tbody></table>`;
      if (!caps.length && !g?.filas?.length) { alert('Todavía no hay presupuesto ni programación publicados para descargar.'); return; }
      const aammdd = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' }).slice(2).replaceAll('-', '');
      const nom = `${aammdd}_${e.codigo || 'REG'}_${String(e.nombre).replace(/^\d+\s+I\s+/, '')}_PRESUPUESTO Y PROGRAMACION`.toUpperCase();
      await descargarPDF({ servicio: e.servicio?.nombre, documento: titulo, codigo: e.codigo || '', nombre: `${nom}.pdf`, cuerpoHTML: cuerpo });
    } catch (err) { alert('No se pudo preparar el PDF: ' + msg(err)); }
    finally { b.disabled = false; b.textContent = 'Descargar resumen (PDF)'; }
  };
  // Lo detallado es el documento (Andrés, 30 dic 2026): aquí va el resumen; el presupuesto detallado se descarga con su versión y fecha
  const verLinea = (t, x, ruta = '') => x ? `<div class="pp-det">${ruta ? `<button type="button" class="btn sec mini" data-det="${esc(ruta)}" data-nom="${esc(x.nombre || '')}">${ico('descargar')} Descargar ${t.toLowerCase()} (PDF)</button>` : `<b>${t}</b>`}<span class="sub">${esc(x.v || 'v01')} · ${fecha(String(x.fecha).slice(0, 10))}</span></div>` : '';
  const pintarVers = P0 => {
    const c = $('#pp-vers'); if (!c) return;
    c.innerHTML = (pOn && P0?.publicado ? verLinea('Presupuesto detallado', P0.version, P0.version?.ruta) : '')
      + (gOn && pubG ? verLinea('Programación publicada', { v: `v${String(pubG.version).padStart(2, '0')}`, fecha: pubG.publicado_en || pubG.corte }) : '');
    c.querySelectorAll('[data-det]').forEach(b => b.onclick = async () => {
      b.disabled = true;
      try { const u = await conLimite(D.carpetaDescarga(e.id, b.dataset.det), 30000); const l = document.createElement('a'); l.href = u; l.rel = 'noopener'; l.download = `${b.dataset.nom}.pdf`; document.body.appendChild(l); l.click(); l.remove(); }
      catch (err) { alert('No se pudo descargar: ' + msg(err)); }
      b.disabled = false;
    });
  };
  if (!pOn) { D.presupuesto('pres_cliente', { encargo_id: e.id, tipo: tipoC, solo_version: true }).then(pintarVers).catch(() => {}); return; }
  const caja = $('#pp-ppto');
  let P;
  try {
    P = await D.presupuesto('pres_cliente', { encargo_id: e.id, tipo: tipoC });
    Pdoc = P; pintarVers(P);
  }
  catch (err) { if (caja.isConnected) caja.innerHTML = '<p class="pp-vacio">No se pudo cargar el presupuesto en este momento. Intenta de nuevo en un rato.</p>'; return; }
  if (!caja.isConnected) return;
  if (!P?.publicado) { caja.innerHTML = '<p class="pp-vacio">El presupuesto aparece aquí cuando regenerativo lo publique.</p>'; return; }
  const totTxt = tipoC === 'diseno' ? 'Total del presupuesto de diseño' : 'Total del presupuesto de obra';
  const total = Number(P.resumen?.total) || 0, totCap = Number(P.resumen?.capitulos) || 0, area = Number(P.area) || 0;
  let por = 'capitulos';
  const grupos = () => (por === 'capitulos' ? P.capitulos.map(c => ({ nm: c.titulo, sub: c.subtotal, its: P.items.filter(i => i.capitulo === c.titulo), ver: i => i.espacio }))
    : P.espacios.map(x => ({ nm: x.nombre, sub: x.subtotal, its: P.items.filter(i => (i.espacio || 'General') === x.nombre), ver: i => i.capitulo })))
    .filter(g => g.sub > 0).sort((a, b) => b.sub - a.sub);
  const numC = v => (Math.round(Number(v) * 100) / 100).toLocaleString('es-CO', { maximumFractionDigits: 2 });
  const pinta = () => {
    const gs = grupos(), max = Math.max(1, ...gs.map(g => g.sub)), base = totCap || gs.reduce((t, g) => t + g.sub, 0) || 1;
    caja.innerHTML = `<div class="kpis">
        <div class="kpi"><div class="et">${totTxt}</div><div class="va">${cop(total)}</div><div class="su">con administración, utilidad e IVA</div></div>
        <div class="kpi"><div class="et">${por === 'capitulos' ? 'Capítulos' : 'Espacios'}</div><div class="va">${gs.length}</div><div class="su">${P.items.length} ítem${P.items.length === 1 ? '' : 's'} presupuestado${P.items.length === 1 ? '' : 's'}</div></div>
        <div class="kpi"><div class="et">Valor por m²</div><div class="va">${area ? cop(total / area) : '—'}</div><div class="su">${area ? numC(area) + ' m² intervenidos' : 'sin área registrada'}</div></div></div>
      <div class="pp-seg" role="tablist"><button type="button" data-por="capitulos" class="${por === 'capitulos' ? 'activo' : ''}">Por capítulos</button><button type="button" data-por="espacios" class="${por === 'espacios' ? 'activo' : ''}">Por espacios</button></div>
      <div class="pp-grid"><div class="pp-filas">${gs.map(g => `<details class="pp-fila"><summary><span class="nm">${esc(g.nm)}<small>${g.its.length} ítem${g.its.length === 1 ? '' : 's'} · ${Math.round(g.sub / base * 1000) / 10} %</small></span>
          <span class="vl">${cop(g.sub)}</span><span class="br"><i style="width:${(g.sub / max * 100).toFixed(1)}%"></i></span></summary>
          <div class="pp-its">${g.its.map(i => `<div><span>${esc(i.descripcion)}<small>${esc(g.ver(i) || '')}</small></span><span class="num">${numC(i.cant)} ${esc(i.unidad || '')}</span><span class="num">${cop(i.total)}</span></div>`).join('') || '<p class="sub">Sin ítems.</p>'}</div></details>`).join('')}</div>
        <div class="pp-resumen"><h4>Resumen</h4>
          <div class="pg-rt"><span>Total ${por === 'capitulos' ? 'capítulos' : 'espacios'}</span><span class="num">${cop(totCap)}</span></div>
          <div class="pg-rt"><span>Administración, utilidad e IVA</span><span class="num">${cop(total - totCap)}</span></div>
          <div class="pg-rt tot"><span>${totTxt}</span><span class="num">${cop(total)}</span></div>
          ${area ? `<div class="pg-rt"><span>Valor por m²</span><span class="num">${cop(total / area)}</span></div>` : ''}</div></div>`;
    caja.querySelectorAll('[data-por]').forEach(b => b.onclick = () => { por = b.dataset.por; pinta(); });
  };
  pinta();
}

async function cargarCarpetaCli(ctx, mod) {
  const caja = $(`#cli-${mod} .cli-docs-l`); if (!caja) return;
  caja.innerHTML = cargandoCli('Cargando documentos…');
  let secs;
  try { secs = await conLimite(D.carpetaArchivos(ctx.e.id, mod), 40000); }
  catch (err) { if (!document.body.contains(caja)) return; caja.innerHTML = errorCli('No se pudieron cargar los documentos en este momento.', mod); caja.querySelector('[data-reintentar]').onclick = () => cargarCarpetaCli(ctx, mod); return; }
  if (!document.body.contains(caja)) return;
  const icoC = icoSol('folders', 20);
  secs.forEach(x => x.archivos.sort(porLlegada));
  const pref = mod === 'gantt' ? 'pg' : 'pp', equipo = !ctx.esCliente;   // el equipo mueve, renombra y elimina (a obsoletos); el cliente solo ve y descarga
  caja.innerHTML = secs.length ? secs.map((x, j) => `<details class="cli-carpeta"><summary>${icoC}<b>${esc(x.titulo)}</b></summary>
      ${x.archivos.length ? listaPlanaCli(x.archivos, pref + j, equipo ? accionesOd : null) : '<p class="sub cli-vacio">Todavía no hay documentos aquí.</p>'}</details>`).join('')
    : `<p class="sub">Todavía no hay documentos de ${mod === 'gantt' ? 'programación' : 'presupuesto'}.</p>`;
  caja.querySelectorAll('[data-pdf]').forEach(b => b.remove());   // aquí se baja el archivo tal cual
  if (equipo) caja.onclick = ev => accionOd(ev, ctx.e, () => cargarCarpetaCli(ctx, mod));
  secs.forEach((x, j) => caja.querySelectorAll(`[data-${pref}${j}]`).forEach(b => b.onclick = async () => {
    const a = x.archivos[+b.dataset[pref + j]]; const t = b.innerHTML; b.disabled = true; b.textContent = '…';
    // El enlace de OneDrive baja el archivo en la misma página: sin pestaña en blanco
    try { const u = await conLimite(D.carpetaDescarga(ctx.e.id, a.ruta), 30000); const l = document.createElement('a'); l.href = u; l.rel = 'noopener'; l.download = a.nombre || ''; document.body.appendChild(l); l.click(); l.remove(); }
    catch (err) { alert('No se pudo descargar: ' + msg(err)); }
    b.disabled = false; b.innerHTML = t;
  }));
}

// Reseña del proyecto (el cliente la ve al final de Comentarios)
const htmlResena = (coms) => { const mias = coms.filter(c => c.tipo === 'resena'); return `<section class="panel resena"><h3>¿Cómo fue trabajar con regenerativo?</h3>
      <p class="sub">Cuéntanos qué te gustó, qué podemos mejorar y cómo te sentiste en el proceso. Nos ayuda a crecer y a cuidar mejor cada encargo.</p>
      <form id="f-resena"><div class="estrellas" role="radiogroup" aria-label="Calificación">${[1, 2, 3, 4, 5].map(n => `<button type="button" class="estrella" data-n="${n}" aria-label="${n} de 5">${icoMenu('resena')}</button>`).join('')}</div>
        <textarea id="t-resena" rows="5" placeholder="Tu reseña del proyecto, comentarios y mejoras para regenerativo…" required></textarea>
        <button class="btn" type="submit">Enviar reseña</button><div class="aviso" id="a-resena"></div></form></section>
      ${mias.length ? `<section class="panel"><h3>Tus reseñas</h3>${mias.map(c => `<div class="resena-item"><span class="estrellas mini">${'★'.repeat(c.calificacion || 0)}<i>${'★'.repeat(5 - (c.calificacion || 0))}</i></span><p>${esc(c.texto)}</p><span class="sub">${fecha(c.creado.slice(0, 10))}</span></div>`).join('')}</section>` : ''}`; };
function montarResena(ctx, ir) {
  const e = ctx.e; if (!$('#f-resena')) return;
    let cal = 0;
    document.querySelectorAll('.estrella').forEach(b => b.onclick = () => { cal = +b.dataset.n; document.querySelectorAll('.estrella').forEach(x => x.classList.toggle('on', +x.dataset.n <= cal)); });
    $('#f-resena').onsubmit = async ev => {
      ev.preventDefault(); const t = $('#t-resena').value.trim(); if (!t) return;
      const b = ev.target.querySelector('button[type=submit]'); b.disabled = true;
      try { await D.comentar(e.id, t, 'resena', e.cliente?.nombre || '', true, cal || null); $('#a-resena').textContent = '¡Gracias! Tu reseña nos llegó.'; setTimeout(ir, 1200); }
      catch (err) { $('#a-resena').textContent = msg(err); b.disabled = false; }
    };
}

// Legales para el cliente: las mismas carpetas de LEGALES del equipo (nombre tal cual en OneDrive), solo los PDF
// (dentro de Documentos, como primera sección)
const htmlLegalesCli = () => `<section class="panel cli-docs" id="cli-leg"><div class="cli-docs-cab"><h3>Legales</h3><p class="sub">Propuesta, contratos, adendas, actas de entrega, cuentas de cobro y facturación del proyecto, en PDF.</p></div><div class="cli-docs-l">${cargandoCli('Cargando documentos…')}</div></section>`;
async function cargarLegalesCli(ctx, fresco = false) {
  const c0 = $('#cli-leg .cli-docs-l'); if (c0) c0.innerHTML = cargandoCli('Cargando documentos…');
  let secs;
  try { secs = (await conLimite(D.onedrive('cli_legales', { encargo_id: ctx.e.id }), 40000)).secciones || []; }
  catch (err) { const c = $('#cli-leg .cli-docs-l'); if (!c) return; c.innerHTML = errorCli('No se pudieron cargar los documentos en este momento.', 'leg'); c.querySelector('[data-reintentar]').onclick = () => cargarLegalesCli(ctx, true); return; }
  const caja = $('#cli-leg .cli-docs-l'); if (!caja) return;
  const ico = icoSol('folders', 20);
  secs.forEach(x => x.archivos.sort(porLlegada));
  caja.innerHTML = secs.length ? secs.map((x, j) => `<details class="cli-carpeta"><summary>${ico}<b>${esc(x.titulo)}</b><span class="sub">${x.archivos.length}</span></summary>
      ${x.archivos.length ? listaPlanaCli(x.archivos, 'lg' + j) : '<p class="sub cli-vacio">Todavía no hay documentos aquí.</p>'}</details>`).join('')
    : '<p class="sub">Todavía no hay documentos legales para mostrar.</p>';
  secs.forEach((x, j) => caja.querySelectorAll(`[data-lg${j}]`).forEach(b => b.onclick = async () => {
    const a = x.archivos[+b.dataset['lg' + j]]; const t = b.textContent; b.disabled = true; b.textContent = '…';
    try { const d = await conLimite(D.onedrive('cli_archivo', { encargo_id: ctx.e.id, ruta: a.ruta }), 60000); bajarBase64(d.base64, d.nombre); }
    catch (err) { alert('No se pudo descargar: ' + msg(err)); }
    b.disabled = false; b.textContent = t;
  }));
}

// Propuesta para el cliente: el PDF que se le envió (carpeta Enviados); si no hay, el documento del portal
async function propuestaCliente(ctx, pintar, html, fresco = false) {
  pintar(`<section class="panel" id="cli-prop">${cargandoCli('Cargando la propuesta…')}</section>`);
  let l;
  try { l = (await enviadosDe(ctx.e.id, fresco)).filter(a => /\.pdf$/i.test(a.nombre) && (/propuesta/i.test(a.nombre) || /REGPE_|SCREG_/i.test(a.nombre))).sort((x, y) => (y.fecha || '').localeCompare(x.fecha || '')).slice(0, 1); }
  catch (err) {
    const c = $('#cli-prop'); if (!c) return;
    c.innerHTML = `<div class="cli-docs-cab"><h3>Propuesta preliminar</h3></div>${errorCli('No pudimos traer la propuesta en este momento. Puedes reintentar o buscarla en Documentos.', 'prop')}<p><a class="btn sec mini" href="${ctx.base}/enviados">Ir a Documentos</a></p>`;
    c.querySelector('[data-reintentar]').onclick = () => propuestaCliente(ctx, pintar, html, true);
    return;
  }
  // Si mientras cargaba se cambió de sección, no hay caja: no se pinta nada
  const caja = $('#cli-prop');
  if (!caja) return;
  if (!l.length) { if (html) { pintar(html.html); html.montar?.(); return; } caja.innerHTML = '<div class="cli-docs-cab"><h3>Propuesta preliminar</h3></div><p class="sub">Todavía no hay una propuesta para mostrar. Cuando te la enviemos aparecerá aquí y en Documentos.</p>'; return; }
  caja.innerHTML = `<div class="cli-docs-cab"><h3>Propuesta preliminar</h3><p class="sub">El documento que te enviamos.</p></div>${listaDocsCli(l, 'ip')}`;
  caja.querySelectorAll('[data-ip]').forEach(b => b.onclick = async () => {
    const a = l[+b.dataset.ip]; const t = b.textContent; b.disabled = true; b.textContent = 'Descargando…';
    try { const d = await conLimite(D.onedrive('cli_archivo', { encargo_id: ctx.e.id, ruta: a.ruta }), 60000); bajarBase64(d.base64, d.nombre); } catch (err) { alert('No se pudo descargar: ' + msg(err)); }
    b.disabled = false; b.textContent = t;
  });
}

// Presupuesto y Programación: el documento de la carpeta del encargo, solo para ver (se edita en OneDrive)
// ---------------- Programación: el cronograma se edita en Excel (carpeta PROGRAMACIÓN) y aquí se ve como Gantt ----------------
const fechaExcel = v => {
  if (v == null || v === '') return null;
  if (typeof v === 'number' || /^\d+(\.\d+)?$/.test(v)) { const d = new Date(Date.UTC(1899, 11, 30) + Math.round(Number(v)) * 864e5); return d.toISOString().slice(0, 10); }
  const m = String(v).trim().match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/); if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  const m2 = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/); return m2 ? m2[0] : null;
};
async function leerCronograma(base64) {
  await cargarJSZip();
  const zip = await JSZip.loadAsync(base64, { base64: true });
  const xml = async n => new DOMParser().parseFromString(await zip.file(n).async('string'), 'application/xml');
  const ss = []; if (zip.file('xl/sharedStrings.xml')) [...(await xml('xl/sharedStrings.xml')).getElementsByTagName('si')].forEach(si => ss.push([...si.getElementsByTagName('t')].map(t => t.textContent).join('')));
  const wb = await xml('xl/workbook.xml'), rels = await xml('xl/_rels/workbook.xml.rels');
  const hojas = [...wb.getElementsByTagName('sheet')].filter(h => h.getAttribute('state') !== 'hidden')
    .sort((a, b) => /gantt|cronograma|programaci/i.test(b.getAttribute('name')) - /gantt|cronograma|programaci/i.test(a.getAttribute('name')));
  const col = r => { let n = 0; for (const ch of r.replace(/\d+/g, '')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
  for (const h of hojas) {
    const rid = [...h.attributes].find(x => /(^|:)id$/.test(x.name) && x.name !== 'sheetId')?.value;
    const t = [...rels.getElementsByTagName('Relationship')].find(r => r.getAttribute('Id') === rid)?.getAttribute('Target'); if (!t) continue;
    const hoja = await xml('xl/' + t.replace(/^\/?xl\//, ''));
    const grid = [...hoja.getElementsByTagName('row')].map(r => { const fila = []; [...r.getElementsByTagName('c')].forEach(c => { const v = c.getElementsByTagName('v')[0]?.textContent ?? c.getElementsByTagName('t')[0]?.textContent ?? ''; fila[col(c.getAttribute('r'))] = c.getAttribute('t') === 's' ? ss[Number(v)] : (c.getAttribute('t') === 'str' || c.getAttribute('t') === 'inlineStr' ? v : (v === '' ? '' : Number(v))); }); return fila; });
    // Encabezado de una fila, o de dos (p. ej. ESPERADO / REAL arriba e INICIO / FIN abajo, como en la plantilla de regenerativo)
    const txt = x => String(x ?? '').trim();
    const esIni = f => (f || []).some(x => /^(fecha )?(de )?(inicio|comienzo)/i.test(txt(x)));
    const iCab = grid.findIndex((f, i) => f.some(x => txt(x).length < 30 && /^(actividad|tarea|descripci|[ií]tem)/i.test(txt(x))) && (esIni(f) || esIni(grid[i + 1])));
    if (iCab < 0) continue;
    let cab, desde = iCab + 1;
    if (esIni(grid[iCab])) cab = grid[iCab].map(x => txt(x).toLowerCase());
    else {
      const arriba = grid[iCab], abajo = grid[iCab + 1], n = Math.max(arriba.length, abajo.length); let grupo = '';
      cab = Array.from({ length: n }, (_, i) => { if (txt(arriba[i])) grupo = txt(arriba[i]); else if (!txt(abajo[i])) grupo = ''; return `${grupo} ${txt(abajo[i])}`.trim().toLowerCase(); });
      desde = iCab + 2;
    }
    const busca = (re, no) => cab.findIndex(x => re.test(x) && !(no && no.test(x)));
    const cN = busca(/actividad|tarea|descripci/), cI = busca(/inicio|comienzo/, /real/), cF = busca(/fin|final|termina|entrega/, /real|inicio/), cD = busca(/d[ií]as|duraci/, /real/),
      cIR = busca(/inicio.*real|real.*inicio/), cFR = busca(/fin.*real|real.*fin/), cA = busca(/avance|progreso|%/), cP = busca(/^peso/), cR = busca(/responsable.*n°|responsable.*n[uú]m|^resp/, /nombre/);
    const tareas = [];
    for (const f of grid.slice(desde)) {
      if (/^total/i.test(txt(f[1] ?? f[0]))) break;
      const nombre = txt(f[cN]), ini = fechaExcel(f[cI]);
      if (!nombre || !ini) continue;
      const fin = cF >= 0 ? fechaExcel(f[cF]) : null;
      const dias = cD >= 0 ? Math.round(Number(f[cD]) || 0) : 0;
      let av = cA >= 0 ? Number(f[cA]) || 0 : null; if (av != null && av > 1) av = av / 100;
      let peso = cP >= 0 && txt(f[cP]) !== '' ? Number(f[cP]) : null; if (peso != null && peso > 1) peso = peso / 100;
      tareas.push({ nombre, inicio_esperado: ini, fin, dias_esperados: dias, inicio_real: cIR >= 0 ? fechaExcel(f[cIR]) : undefined, fin_real: cFR >= 0 ? fechaExcel(f[cFR]) : undefined, avance: av ?? undefined,
        peso_manual: cP >= 0 ? (isNaN(peso) ? null : peso) : undefined, resp_num: cR >= 0 && txt(f[cR]) !== '' ? Number(f[cR]) : (cR >= 0 ? null : undefined) });
    }
    // Responsables (tabla con RESPONSABLE y ROL) y datos generales (INICIO DE OBRA, FIN DE OBRA, DÍAS DE TRABAJO)
    let responsables;
    const iR = grid.findIndex((f, i) => i > iCab && f.some(x => /^responsable$/i.test(txt(x))) && f.some(x => /^rol/i.test(txt(x))));
    if (iR >= 0) {
      const cRn = grid[iR].findIndex(x => /^responsable$/i.test(txt(x))), cRr = grid[iR].findIndex(x => /^rol/i.test(txt(x)));
      responsables = [];
      for (const f of grid.slice(iR + 1)) { if (!f.length || txt(f[cRn - 1]) === '' && txt(f[cRn]) === '') break; if (txt(f[cRn])) responsables.push({ nombre: txt(f[cRn]), cargo: txt(f[cRr]) || null }); }
    }
    const junto = re => { for (const f of grid.slice(0, iCab)) { const i = f.findIndex(x => re.test(txt(x))); if (i >= 0) { const v = f.slice(i + 1, i + 3).find(x => txt(x) !== ''); return v ?? null; } } return undefined; };
    const general = { inicio: junto(/^inicio de obra/i), fin: junto(/^fin de obra/i), dias: junto(/^d[ií]as de trabajo/i) };
    return { tareas, responsables, general, encontrado: true };
  }
  return { tareas: [], encontrado: false };
}
// ¿Módulo activo en el encargo? Vacío (encargos de antes) = activo si se venía usando
// Módulos que se activan en las tarjetas del Inicio (sin activar = apagado; pedido de Andrés, 25 dic 2026):
// 'presupuesto' es el Excel de presupuesto de obra (REGPE, estimado y ejecutado); 'gantt' es Programación.
// La carpeta Presupuesto (cotizaciones y documentos) está siempre en todos los encargos, activo o no el Excel.
const PPC_TIPO = new Map();   // cliente: qué presupuesto publicado está viendo
const PPTO_SEL = new Map();   // por encargo: qué presupuesto se ve debajo de las barras (diseño u obra)
const CRONO_SEL = new Map();  // por encargo: qué cronograma se ve debajo de las barras (diseño u obra)
const modOn = (e, m) => (m === 'presupuesto' ? e.modulo_presupuesto : e.modulo_programacion) === true;
// Al guardar el cronograma, lo cambiado a mano en el Excel no se pisa: si el mismo dato cambió en los dos lados, queda el del Excel y se avisa
function avisoCrono(r) {
  const c = r?.conflictos || [];
  if (c.length) alert(`Guardado. En el Excel alguien había cambiado lo mismo que tú, y se dejó lo del Excel:\n\n${c.slice(0, 6).map(x => `• ${x.actividad} · ${x.campo}: Excel ${x.excel || 'vacío'} · portal ${x.portal || 'vacío'}`).join('\n')}${c.length > 6 ? `\n… y ${c.length - 6} más` : ''}`);
  return r;
}
// Nombre comparable entre el Excel y Recursos: sin tildes, sin título («Arq.») y sin espacios de más
const claveNombre = n => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^\s*arq\.?\s+/i, '').replace(/\s+/g, ' ').trim().toLowerCase();
const CRONO_CAMBIO = { fn: null };   // la barra del cronograma vuelve a mirar si hay actividades cuando el cronograma cambia
async function programacionExcel(ctx, pintar, alArchivo = () => {}) {
  const tipo = ctx.ganttTipo === 'diseno' ? 'diseno' : 'obra';   // CRONOGRAMA DE DISEÑO o CRONOGRAMA DE OBRA
  // Equipo: ve y edita el Gantt del portal (cada cambio se pasa al Excel). La lectura del Excel la hace administración.
  if (!ctx.admin) { const v = await M.VISTAS.gantt({ ...ctx, editarTodo: !!ctx.esEquipo, alGuardar: () => D.onedrive('gantt_excel', { encargo_id: ctx.e.id, tipo }).then(avisoCrono) }); pintar(v.html); if (v.montar) v.montar(); alArchivo({ nombre: '', ruta: '' }); return; }
  pintar('<section class="panel visor" id="visor"><p class="sub">Leyendo el cronograma de la carpeta PROGRAMACIÓN…</p></section><div id="g-web"></div>');
  const el = $('#visor');
  // Cada cambio en el portal se escribe en el Excel antes de volver a pintar (así el Excel y el portal quedan iguales)
  const alGuardar = async () => { const r = await D.onedrive('gantt_excel', { encargo_id: ctx.e.id, crear: true, tipo }); if (!r?.archivo) throw new Error('No se pudo escribir en el Excel.'); avisoCrono(r); CRONO_CAMBIO.fn?.(); };
  const pintarGantt = async (cab, nota = '') => {
    const v = await M.VISTAS.gantt({ ...ctx, editarTodo: true, alGuardar });
    const g = $('#g-web'); if (!el.isConnected || !g) return;   // ya se pasó a otra página mientras cargaba
    el.innerHTML = cab + nota; g.innerHTML = v.html; if (v.montar) v.montar();
  };
  let r; try { r = await D.onedrive('visor', { encargo_id: ctx.e.id, modulo: 'gantt', tipo }); } catch (err) { if (el.isConnected) el.innerHTML = `<p class="sub">No se pudo abrir la carpeta: ${esc(msg(err))}</p>`; return; }
  if (!el.isConnected) return;
  const a = r.archivo && /\.xlsx$/i.test(r.archivo.nombre) ? r.archivo : null;
  // Sin Excel todavía: solo la barra (su interruptor lo crea) y el folder; el cronograma aparece cuando el Excel existe
  if (!a) { el.remove(); $('#g-web')?.remove(); alArchivo(null); return; }
  alArchivo({ nombre: a.nombre, ruta: `${r.carpeta}/${a.ruta}` });
  const vProg = (String(a.nombre).replace(/\.[^.]+$/, '').match(/(?:^|[_\s-])v(\d{1,3})$/i) || [, '1'])[1];
  const vDrive = (await D.presupuesto('version_actual', { encargo_id: ctx.e.id, modulo: 'gantt', tipo }).catch(() => null))?.version?.v;   // el último guardado en el Drive
  const cab = `<div class="visor-cab"><div class="pp-ver sin-borde"><span class="pp-v">${vDrive || 'v' + String(vProg).padStart(2, '0')}</span><span class="pp-vn"><b>${esc(a.nombre.replace(/\.[^.]+$/, ''))}</b> Actualizado ${a.fecha ? fecha(a.fecha.slice(0, 10)) : ''} · lo que cambies aquí o en el Excel queda en los dos</span></div><button type="button" class="btn sec mini" data-guardar-ver title="Guardar el Excel en la misma versión o como nueva versión" aria-label="Guardar el Excel en la misma versión o como nueva versión">Guardar</button>${a.web ? `<a class="acc-folder" href="${esc(a.web)}" target="_blank" rel="noopener" title="Abrir en Excel" aria-label="Abrir en Excel">${ico('excel')}</a>` : ''}</div>`;
  // Guardar (misma o nueva versión) en la tarjeta del cronograma, delegado porque la cabecera se vuelve a pintar
  el.onclick = async ev => {
    if (!ev.target.closest('[data-guardar-ver]')) return;
    const g = await guardarVersion({ e: ctx.e, mod: 'gantt', tipo, v: el.querySelector('.pp-v')?.textContent });
    if (g) { const b = el.querySelector('.pp-v'); if (b) b.textContent = g.v; const n = el.querySelector('.pp-vn b'); if (n) n.textContent = g.nombre.replace(/\.[^.]+$/, ''); }
  };
  let x = { tareas: [] };
  try { const f = await D.onedrive('archivo_encargo', { encargo_id: ctx.e.id, carpeta: r.carpeta, ruta: a.ruta }); x = await leerCronograma(f.base64); } catch (_) { x = null; }
  if (!x) return pintarGantt(cab, '<p class="sub">No se pudo leer el Excel; se muestra lo que hay en el portal.</p>');
  if (!x.encontrado) return pintarGantt(cab, '<p class="sub">No encontré en el Excel una tabla con columnas de actividad e inicio; se muestra lo que hay en el portal.</p>');
  const tareas = x.tareas;
  tareas.forEach(t => { if (!t.dias_esperados) t.dias_esperados = Math.max(1, t.fin ? diasDeTrabajo(t.inicio_esperado, t.fin, ctx.e.dias_trabajo, ctx.fest) : 1); delete t.fin; });
  // Datos generales del Excel → encargo (inicio, fin y días de trabajo)
  const g = x.general || {}, cambiosE = {};
  const dias = { 'lunes a viernes': 'lv', 'lunes a sábado': 'ls', 'lunes a sabado': 'ls', 'todos los días': 'todos', 'todos los dias': 'todos' }[String(g.dias ?? '').trim().toLowerCase()];
  for (const k of ['inicio', 'fin']) { const v = g[k] == null ? null : fechaExcel(g[k]); if (g[k] !== undefined && v && v !== ctx.e[k]) cambiosE[k] = v; }
  if (dias && dias !== ctx.e.dias_trabajo) cambiosE.dias_trabajo = dias;
  let cambio = false;
  if (tipo !== 'obra') Object.keys(cambiosE).forEach(k => delete cambiosE[k]);   // las fechas del encargo las da el cronograma de obra
  if (Object.keys(cambiosE).length) { try { await D.actualizarEncargo(ctx.e.id, cambiosE); Object.assign(ctx.e, cambiosE); cambio = true; } catch (_) { /* sigue */ } }
  // Responsables del Excel → encargo
  let resp = ctx.e.responsables || [];
  if (x.responsables) {
    // Solo personas de Recursos: un nombre del Excel que no esté en Recursos no se toma
    const personas = await D.rhPersonas().catch(() => []);
    const deRecursos = x.responsables.map(q => { const p = personas.find(y => claveNombre(y.nombre) === claveNombre(q.nombre)); return p && { ...q, nombre: p.nombre, persona_id: p.id }; }).filter(Boolean);
    const firmaR = l => l.map(q => `${q.persona_id || q.nombre}|${q.cargo || ''}`).join('¦');
    if (deRecursos.length && firmaR(deRecursos) !== firmaR(resp)) {
      try { await D.guardarResponsables(ctx.e.id, deRecursos.map(q => { const v = resp.find(r => r.persona_id === q.persona_id); return v ? { ...q, id: v.id, email: v.email || null } : q; })); resp = await D.responsablesEncargo(ctx.e.id); ctx.e.responsables = resp; cambio = true; } catch (_) { /* sigue */ }
    }
  }
  // Actividades del Excel → portal (si cambiaron). Lo que el Excel no trae (fechas reales, avance) se conserva del portal.
  const antes = await D.ganttTareas(ctx.e.id, tipo).catch(() => []);
  const idResp = n => n == null ? null : (resp.find(q => q.numero === n)?.id || null);
  const filas = tareas.map((t, i) => { const v = antes.find(q => q.nombre === t.nombre) || {}; return { encargo_id: ctx.e.id, tipo, orden: i + 1, nombre: t.nombre, inicio_esperado: t.inicio_esperado, dias_esperados: t.dias_esperados,
    inicio_real: t.inicio_real !== undefined ? t.inicio_real : (v.inicio_real || null), fin_real: t.fin_real !== undefined ? t.fin_real : (v.fin_real || null), avance: t.avance !== undefined ? t.avance : (v.avance || 0),
    peso_manual: t.peso_manual !== undefined ? t.peso_manual : (v.peso_manual ?? null), responsable_id: t.resp_num !== undefined ? idResp(t.resp_num) : (v.responsable_id || null),
    presupuesto_actividad_id: v.presupuesto_actividad_id || null, notas: v.notas || null }; });
  const firma = l => l.map(t => [t.nombre, t.inicio_esperado, t.dias_esperados, t.inicio_real || '', t.fin_real || '', Math.round(Number(t.avance || 0) * 1000), t.peso_manual == null ? '' : Math.round(Number(t.peso_manual) * 1000), t.responsable_id || ''].join('|')).join('¦');
  if (firma(antes) !== firma(filas)) {
    try { await D.reemplazarTareas(ctx.e.id, filas, tipo); cambio = true; } catch (err) { el.innerHTML = cab + `<p class="sub">No se pudo actualizar el Gantt: ${esc(msg(err))}</p>`; return; }
  }
  await pintarGantt(cab, cambio ? '<p class="sub">Se trajeron al portal los cambios hechos en el Excel.</p>' : '');
}

// Pestaña nueva mientras llega el enlace de OneDrive: en vez de una página en blanco (about:blank), un aviso de regenerativo
function ventanaEspera(destino = 'OneDrive', texto = '') {
  const w = window.open('', '_blank'); if (!w) return w;
  try {
    w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>regenerativo · abriendo ${destino}</title>
      <style>@font-face{font-family:'Metronic Pro';src:url(${location.origin}/portal/assets/fonts/metronic-regular.woff) format('woff')}@font-face{font-family:Stolzl;font-weight:500;src:url(${location.origin}/portal/assets/fonts/stolzl-medium.ttf)}html,body{height:100%;margin:0;background:#fff;color:#1D1D1B;font-family:'Metronic Pro',Avenir Next,Helvetica,Arial,sans-serif}
      main{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;padding:0 24px}
      b{font-family:Stolzl,Avenir Next,Helvetica,Arial,sans-serif;font-weight:500;font-size:20px;letter-spacing:-.01em}p{margin:0;color:#7A7A7A;font-size:15px}
      i{width:22px;height:22px;border:2px solid #E6E6E6;border-top-color:#1D1D1B;border-radius:50%;animation:g 1s linear infinite;margin-bottom:8px}@keyframes g{to{transform:rotate(360deg)}}</style></head>
      <body><main><i></i><b>regenerativo</b><p>${texto || `Te estamos llevando a ${destino}…`}</p></main></body></html>`);
    w.document.close();
  } catch (_) { /* si el navegador no deja escribir, igual se redirige */ }
  return w;
}

// Fecha del encargo que se cambia en el sitio: clic → calendario → se guarda en el encargo (no en la propuesta)
function fechaEnc(e, campo, vacio, editable) {
  const v = e[campo];
  if (!editable) return v ? fecha(v) : vacio;
  return `<label class="lv-fecha ${v ? '' : 'falta'}" title="${campo === 'inicio' ? 'Fecha de inicio del encargo' : 'Fecha de entrega del encargo'} · clic para cambiarla" onclick="event.stopPropagation()">${v ? fecha(v) : vacio}${ico('editar')}<input type="date" data-efecha="${e.id}" data-campo="${campo}" data-otra="${(campo === 'inicio' ? e.fin : e.inicio) || ''}" value="${v || ''}" aria-label="${campo === 'inicio' ? 'Fecha de inicio' : 'Fecha de entrega'}"></label>`;
}
// Al tocar una fecha (o su lápiz) se abre una ventanita con el calendario visible: funciona igual en iPad, iPhone y computador
document.addEventListener('click', ev => {
  const l = ev.target.closest?.('.lv-fecha'); if (!l) return;
  ev.preventDefault(); ev.stopPropagation();
  const i = l.querySelector('input'); if (!i) return;
  const titulo = i.dataset.fprop ? 'Fecha de envío de la propuesta' : i.dataset.campo === 'inicio' ? 'Fecha de inicio' : 'Fecha de entrega';
  const fondo = document.createElement('div'); fondo.className = 'modal-fondo';
  fondo.innerHTML = `<form class="modal" id="ffecha" style="max-width:460px"><h2>${titulo}</h2>
    <input type="date" name="f" lang="es-CO" value="${esc(i.value || '')}" style="width:100%;font-size:17px;min-height:48px">
    <div class="aviso" id="aviso"></div>
    <div class="pie-modal pie-fecha"><button class="btn" type="submit">Guardar</button><button type="button" class="btn sec" id="cancelar">Cancelar</button>${i.value ? '<button type="button" class="btn sec" id="quitar">Quitar fecha</button>' : ''}</div></form>`;
  document.body.appendChild(fondo);
  const f = $('#ffecha', fondo), campo = $('input[name=f]', fondo);
  setTimeout(() => campo.focus(), 50);
  $('#cancelar', fondo).onclick = () => fondo.remove();
  fondo.addEventListener('click', e2 => { if (e2.target === fondo) fondo.remove(); });
  const guardar = v => { i.value = v; fondo.remove(); i.dispatchEvent(new Event('change', { bubbles: true })); };
  if ($('#quitar', fondo)) $('#quitar', fondo).onclick = () => guardar('');
  f.onsubmit = e2 => { e2.preventDefault(); if (!campo.value) { $('#aviso', fondo).textContent = 'Elige una fecha.'; return; } guardar(campo.value); };
}, true);
document.addEventListener('change', async ev => {
  const i = ev.target; if (!i.matches?.('[data-efecha]')) return;
  const campo = i.dataset.campo, v = i.value || null, otra = i.dataset.otra;
  if (v && otra && (campo === 'inicio' ? v > otra : v < otra)) { alert('La fecha de entrega no puede ser anterior al inicio.'); i.value = ''; return; }
  try { await D.actualizarEncargo(i.dataset.efecha, { [campo]: v }); ir(); } catch (err) { alert(msg(err)); }
});

// Fecha de envío de la propuesta preliminar, editable en el sitio (se guarda en la propuesta, la ven igual equipo y cliente)
const fechaProp = p => { const v = p.fecha_envio || p.fecha; return `<label class="lv-fecha ${v ? '' : 'falta'}" title="Fecha de envío de la propuesta preliminar · clic para cambiarla" onclick="event.stopPropagation()">${v ? fecha(v) : 'Sin fecha'}${ico('editar')}<input type="date" data-fprop="${p.id}" value="${v || ''}" aria-label="Fecha de la propuesta preliminar"></label>`; };
document.addEventListener('change', async ev => {
  const i = ev.target; if (!i.matches?.('[data-fprop]')) return;
  try { await D.actualizarPropuesta(i.dataset.fprop, { fecha_envio: i.value || null }); ir(); } catch (err) { alert(msg(err)); }
});

// Servicios del encargo o la propuesta (puede tener varios)
// siempre con el nombre actual de la lista oficial (D.nombreServicio traduce los nombres anteriores)
const servs = x => (x?.servicios?.length ? x.servicios : [x?.servicio?.nombre].filter(Boolean)).map(D.nombreServicio);
const checksServicios = (svc, x) => `<div class="ancho"><label>Servicios</label><div class="lv-checks">${svc.map(s => `<label class="lv-check"><input type="checkbox" name="servicios" value="${esc(s.nombre)}" data-sid="${s.id}" ${servs(x).includes(s.nombre) || (!servs(x).length && x?.servicio_id === s.id) ? 'checked' : ''}><span>${esc(s.nombre)}</span></label>`).join('')}</div></div>`;
function leerServicios(f, v) {
  const ch = [...f.querySelectorAll('input[name=servicios]:checked')];
  v.servicios = ch.map(c => c.value);
  v.servicio_id = ch[0]?.dataset.sid || null;
}

// Anillos que se dibujan (detalle gráfico del bloque About)
function anillos() {
  return `<svg class="anillos" viewBox="0 0 320 320" aria-hidden="true">${[44, 70, 96, 122, 148].map((r, i) => `<circle cx="160" cy="160" r="${r}" pathLength="1" class="an an${i}" style="--i:${i};transform:rotate(${-90 + i * 12}deg)"/>`).join('')}<circle cx="160" cy="160" r="5" class="an-centro"/></svg>`;
}
// Columnas pareadas de ingresos (azul) y gastos (vino) que crecen desde la base
function columnas(datos, alto = 150) {
  const max = Math.max(1, ...datos.flatMap(d => [d.ing, d.gas]));
  const ult = datos.length - 1;
  return `<div class="lv-cols-c"><div class="lv-cols-ley"><span class="lv-cols-info" data-info>${datos[ult].mes} · <b class="ing">+ ${cop(datos[ult].ing)}</b> <b class="gas">− ${cop(datos[ult].gas)}</b></span><span class="lv-ley"><i class="ing"></i>Ingresos</span><span class="lv-ley"><i class="gas"></i>Gastos</span></div>
    <div class="lv-cols" style="height:${alto}px">${datos.map((d, i) => `<button type="button" class="lv-col ${i === ult ? 'sel' : ''}" data-mes="${d.mes}" data-ing="${d.ing}" data-gas="${d.gas}" aria-label="${d.mes}: ingresos ${cop(d.ing)}, gastos ${cop(d.gas)}"><span class="lv-col-b"><i class="ing" style="height:${d.ing / max * 100}%;--i:${i}"></i><i class="gas" style="height:${d.gas / max * 100}%;--i:${i}"></i></span><span class="lv-col-m">${d.mes}</span></button>`).join('')}</div></div>`;
}
document.addEventListener('pointerover', ev => {
  const c = ev.target.closest?.('.lv-col'); if (!c) return;
  const caja = c.closest('.lv-cols-c'); caja.querySelectorAll('.lv-col').forEach(x => x.classList.toggle('sel', x === c));
  caja.querySelector('[data-info]').innerHTML = `${c.dataset.mes} · <b class="ing">+ ${cop(+c.dataset.ing)}</b> <b class="gas">− ${cop(+c.dataset.gas)}</b>`;
});

async function vistaEncargos(s) {
  const [lista] = await Promise.all([D.encargos(), D.servicios()]);
  const admin = s.admin;
  if (!admin && lista.length === 1) { location.replace(`#/${D.slugEncargo(lista[0])}`); return; }
  const fest = new Set((await D.festivos()).map(f => f.fecha));
  const abiertos = admin ? await D.comentariosAbiertos() : [];
  // Cobro de cada encargo (propuesta de Figma, 27 dic 2026): lo que falta por cobrar y la cuota que sigue del plan de pagos (solo facturación)
  const [honor, docsC, adicsC, movsC, cuotasC] = s.facturacion ? await Promise.all([D.finPropuestasEncargos().catch(() => []), D.finDocumentosCobro().catch(() => []), D.adicionalesTodos().catch(() => []), D.finMovimientos().catch(() => []), D.cuotasTodas()]) : [[], [], [], [], []];
  const okC = movsC.filter(x => (x.estado || 'confirmado') === 'confirmado');
  const cobroDe = e => {
    if (!s.facturacion) return null;
    const c = cuentasEncargo(e, { props: honor, docs: docsC, adics: adicsC, movs: okC }); if (!c.porCobrar) return null;
    const pl = planDeValor(valorEncargo(honor.find(p => p.encargo_id === e.id), docsC.filter(d => d.encargo_id === e.id), e, adicsC.filter(a => a.encargo_id === e.id)), cuotasC.filter(x => x.encargo_id === e.id), c.recibido);
    return { porCobrar: c.porCobrar, sigue: pl.sigue };
  };
  const conTiempo = lista.map(e => ({ ...e, tiempo: tiempoTranscurrido(e, fest), dudas: abiertos.filter(c => c.encargo?.id === e.id).length, cobro: cobroDe(e) }));
  const fase = faseEncargo;
  const F = [['todos', 'Todos'], ['por-iniciar', 'Por iniciar'], ['en-curso', 'En curso'], ['pausado', 'Pausados'], ['finalizado', 'Finalizados'], ['cerrado', 'Cancelados'], ['cobro', 'Con cobro pendiente']]
    .map(([k, l]) => [k, l, k === 'todos' ? lista.length : k === 'cobro' ? conTiempo.filter(e => e.cobro).length : conTiempo.filter(e => fase(e) === k).length]).filter(([k, , n]) => k === 'todos' || n);
  let filtro = 'todos';
  const html = `
    <div class="lv-filtros"><div class="lv-seg" id="seg">${F.map(([k, l, n]) => `<button type="button" data-f="${k}" class="${k === filtro ? 'activo' : ''}">${l}</button>`).join('')}</div></div>
    <div id="tabla"></div>`;
  marco(s, { titulo: 'Encargos', ruta: 'Portal', activo: 'encargos', html, eyebrow: `${lista.length} encargo${lista.length === 1 ? '' : 's'}`,
    acciones: admin ? '<button class="btn" id="nuevo"><span class="mas">+</span> Nuevo encargo</button>' : '' });
  const ini = n => (n || '').split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();
  const chip = e => { const f = fase(e); return `<span class="lv-chip ${f}"><i></i>${ESTADOS_ENCARGO[e.estado] || 'Por iniciar'}</span>`; };
  const pintar = () => {
    const f = conTiempo.filter(e => filtro === 'todos' || (filtro === 'cobro' ? !!e.cobro : fase(e) === filtro));
    // Encargos agrupados por año, del más reciente al más viejo (año del nombre «26  I …», o del código REGPE_26…)
    const anioDe = e => { const m = (e.nombre || '').match(/^\s*(\d{2})\s+I\s/) || (e.codigo || '').match(/^[A-Z]+_(\d{2})/); return m ? 2000 + Number(m[1]) : Number((e.inicio || '').slice(0, 4)) || 0; };
    const anios = [...new Set(f.map(anioDe))].sort((a, b) => b - a);
    // Nombres de servicio siempre como la lista oficial (servs ya los pasa por D.nombreServicio)
    const servTxt = e => servs(e).join(' · ');
    // Barra del tiempo con una sola regla (la misma paleta de Programación): azul a tiempo, lima cerca de la entrega,
    // vino entrega vencida, negro finalizado, gris cancelado o pausado. La etiqueta dice en palabras qué significa el color.
    const estadoT = e => {
      const f = fase(e), t = Math.round((e.tiempo || 0) * 100);
      if (f === 'finalizado') return ['fin', 'Finalizado', '100%', 100];
      if (f === 'cerrado') return ['off', 'Cancelado', '—', 0];
      if (f === 'pausado') return ['off', 'Pausado', e.tiempo == null ? '—' : t + '%', e.tiempo == null ? 0 : t];
      if (f === 'por-iniciar') return ['ok', 'Por iniciar', '—', 0];
      if (!e.fin || e.tiempo == null) return ['nada', 'Sin fecha de entrega', '—', 0];
      if (e.fin < iso(new Date())) return ['ven', 'Entrega vencida', t + '%', 100];
      if (t >= 85) return ['cerca', 'Cerca de la entrega', t + '%', t];
      return ['ok', 'Tiempo transcurrido', t + '%', t];
    };
    const tarjeta = (e, i) => {
      const lugar = e.cliente?.ciudad || e.ciudad || '', sv = servTxt(e), [tc, tl, tp, tw] = estadoT(e);
      return `<a class="lv-card lv-enc t-${tc}" href="#/${D.slugEncargo(e)}" style="--i:${i}">
        <div class="lv-enc-cab"><span class="lv-enc-chips">${chip(e)}${['en-curso', 'por-iniciar'].includes(fase(e)) && !e.fin ? '<span class="lv-chip falta"><i></i>Falta fecha</span>' : ''}${e.dudas ? `<span class="lv-chip duda" title="Comentarios del cliente sin resolver"><i></i>${e.dudas} sin resolver</span>` : ''}</span>${admin && webCarpeta(e) ? `<span class="acc-folder" role="button" tabindex="0" data-od="${esc(webCarpeta(e))}" title="Abrir en OneDrive" aria-label="Abrir en OneDrive">${ico('carpeta')}</span>` : ''}</div>
        <h2 title="${esc(e.nombre)}">${esc(e.nombre)}</h2>
        <p class="lv-enc-sub" title="${esc(lugar)}">${esc(lugar) || 'Sin ubicación'}</p>
        <p class="lv-enc-serv" title="${esc(sv)}">${esc(sv) || 'Sin servicio'}</p>
        <div class="lv-enc-tiempo"><div class="lv-enc-av"><span>${tl}</span><b>${tp}</b></div><span class="lv-pill grande"><i style="width:${tw}%"></i></span>
          <p class="lv-enc-fechas" title="Inicio → entrega">${e.inicio ? fecha(e.inicio) : 'Sin inicio'} → <span class="lv-fecha${tc === 'ven' ? ' falta' : ''}">${e.fin ? fecha(e.fin) : 'sin entrega'}</span></p></div>
        <div class="lv-enc-pie">${e.cliente?.nombre ? `<span class="lv-ava" title="${esc(e.cliente.nombre)}">${ini(e.cliente.nombre)}</span><span class="lv-enc-cli" title="${esc(e.cliente.nombre)}">${esc(e.cliente.nombre)}</span>` : '<span class="lv-enc-cli sub">Sin cliente</span>'}</div>
      </a>`; };
    let n = 0;
    $('#tabla').innerHTML = f.length ? anios.map(y => { const l = f.filter(e => anioDe(e) === y);
      return `<section class="enc-anio"><div class="enc-anio-cab"><h2>${y || 'Sin año'}</h2><span>${l.length} encargo${l.length === 1 ? '' : 's'}</span></div>
        <div class="lv-enc-grid">${l.map(e => tarjeta(e, n++)).join('')}</div></section>`; }).join('')
      : `<div class="vacio">${lista.length ? 'Ningún encargo coincide.' : 'Todavía no hay encargos.'}</div>`;
    document.querySelectorAll('[data-od]').forEach(x => { x.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); window.open(x.dataset.od, '_blank', 'noopener'); }; x.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') x.onclick(ev); }; });
  };
  document.querySelectorAll('#seg button').forEach(b => b.onclick = () => { filtro = b.dataset.f; document.querySelectorAll('#seg button').forEach(x => x.classList.toggle('activo', x === b)); pintar(); });
  pintar();
  if (admin) $('#nuevo').onclick = () => modalDesdeCotizacion();
}

// Semáforo del tiempo: rojo si ya pasó la fecha de fin y sigue activo, amarillo al pasar el 85 %
function kpi(et, va, su, barra, accion) {
  return `<div class="kpi"><div class="et">${et}</div><div class="va">${va}</div><div class="su">${su || ''}</div>${barra !== undefined ? `<div class="barra"><i style="width:${Math.round(barra * 100)}%"></i></div>` : ''}${accion ? `<div class="kpi-acc">${accion}</div>` : ''}</div>`;
}
// Botón dentro de una tarjeta del resumen que lleva a completar lo que falta
const kpiBoton = (clave, txt) => `<button type="button" class="btn mini sec" data-kpi="${clave}">${txt}</button>`;

function tiempoTranscurrido(e, fest) {
  if (!e.inicio || !e.fin) return null;
  const total = diasDeTrabajo(e.inicio, e.fin, e.dias_trabajo, fest);
  if (!total) return null;
  const corte = fechaCorte(e.fecha_corte);
  const fin = new Date(Math.min(corte, new Date(e.fin + 'T00:00:00')));
  return Math.min(1, Math.max(0, diasDeTrabajo(e.inicio, fin, e.dias_trabajo, fest) / total));
}

// ---------------- Nuevo encargo: siempre nace de una cotización existente ----------------
async function despegarYAbrir(p, alRegistrar) {
  const codigo = await D.despegarPropuesta(p.id);
  if (alRegistrar) try { alRegistrar(); } catch (_) {}   // la lista muestra «Despegó» mientras se arma la carpeta en OneDrive
  const e = await D.encargo(codigo);
  if (!D.MODO_DEMO) {
    let txt; try { const r2 = await D.onedrive('despegar', { encargo_id: e.id }); txt = (`Encargo creado.\nCarpeta en OneDrive: ${r2.carpeta} (estructura REG_TEM DOCUMENTAL)${r2.legales?.length ? '\nCopia en LEGALES/00 PROPUESTA: ' + r2.legales.join(', ') : ''}${r2.enviados?.carpeta ? '\nCopia para el cliente en ' + r2.enviados.carpeta + (r2.enviados.archivo ? ': ' + r2.enviados.archivo : '') : ''}`); }
    catch (e2) { txt = 'El encargo se creó, pero no se pudo crear la carpeta en OneDrive: ' + msg(e2); }
    // Al cliente no le llega nada todavía: la bienvenida sale cuando se activa el encargo para él (Configuración del encargo)
    alert(txt + '\nAl cliente no le llega correo hasta que actives el encargo para él en Configuración.');
  }
  location.hash = `#/${e ? D.slugEncargo(e) : codigo}`;
  return e;
}

async function modalDesdeCotizacion() {
  const lista = (await D.propuestas()).filter(p => !p.encargo_id && p.estado !== 'no_despego');
  const fondo = document.createElement('div');
  fondo.className = 'modal-fondo';
  fondo.innerHTML = `<form class="modal" id="fc">
    <h2>Nuevo encargo</h2>
    <div class="lv-seg ancho" role="tablist" style="margin:4px 0 14px"><button type="button" class="activo">Desde una propuesta</button><button type="button" id="sin-prop">Sin propuesta</button></div>
    <p class="sub">Elige la propuesta que el cliente aceptó. El encargo se crea con su código de proyecto, toda su información y su carpeta en OneDrive.</p>
    ${lista.length ? `
    <label for="cot">Propuesta</label>
    <select id="cot" required><option value="">— Elegir propuesta —</option>
      ${lista.map(p => `<option value="${p.id}">${esc(p.codigo)} · ${esc(p.nombre)}${p.cliente ? ' · ' + esc(p.cliente.nombre) : ''}</option>`).join('')}
    </select>
    <dl class="datos" id="vista" style="margin-top:18px"></dl>` :
    `<div class="vacio">No hay propuestas pendientes. Crea el encargo en <b>Sin propuesta</b>, o primero la propuesta en <a href="#/propuestas">Propuestas</a>.</div>`}
    <div class="aviso" id="aviso"></div>
    <div class="pie-modal"><button type="button" class="btn sec" id="cancelar">Cancelar</button>${lista.length ? '<button class="btn" type="submit">Crear encargo</button>' : ''}</div>
  </form>`;
  document.body.appendChild(fondo);
  $('#cancelar', fondo).onclick = () => fondo.remove();
  $('#sin-prop', fondo).onclick = () => { fondo.remove(); modalEncargo(null); };   // encargo directo, sin propuesta
  fondo.querySelectorAll('a').forEach(a => a.addEventListener('click', () => fondo.remove()));
  if (!lista.length) return;
  const sel = $('#cot', fondo);
  sel.onchange = () => {
    const p = lista.find(x => x.id === sel.value);
    $('#vista', fondo).innerHTML = p ? `
      <dt>Código de proyecto</dt><dd>${esc(p.codigo.slice(6, 8))}  I  ${esc(p.nombre.toUpperCase())}</dd><dt>Código</dt><dd>${esc(p.codigo)}</dd>
      <dt>Cliente</dt><dd>${xxx(p.cliente?.nombre)}</dd>
      <dt>Servicios</dt><dd>${servs(p).map(esc).join(' · ') || '—'}</dd>
      <dt>Honorarios</dt><dd>${p.honorarios ? cop(p.honorarios) : '—'}</dd>` : '';
  };
  $('#fc', fondo).onsubmit = async ev => {
    ev.preventDefault();
    const p = lista.find(x => x.id === sel.value);
    if (!p) return;
    try { const btn = $('button[type=submit]', fondo); btn.disabled = true; await despegarYAbrir(p); fondo.remove(); ir(); }
    catch (err) { $('#aviso', fondo).textContent = msg(err); $('button[type=submit]', fondo).disabled = false; }
  };
}

// ---------------- Formulario de encargo ----------------
async function modalEncargo(e = null) {
  const [svc, cli] = await Promise.all([D.servicios(), D.clientes()]);
  const codigo = e?.codigo || await D.siguienteCodigo();
  const op = (lista, sel) => lista.map(x => `<option value="${x.id}" ${x.id === sel ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('');
  const opMap = (m, sel) => Object.entries(m).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${v}</option>`).join('');
  const fondo = document.createElement('div');
  fondo.className = 'modal-fondo';
  fondo.innerHTML = `<form class="modal" id="fe">
    <h2>${e ? 'Datos generales del encargo' : 'Nuevo encargo sin propuesta'}</h2>
    <p class="sub">${e ? 'Se escriben una sola vez y se usan en todos los documentos del encargo.' : 'Para proyectos que no salen de una propuesta (con un asociado, propios o acordados directamente). Se crea con su código, su carpeta en OneDrive y sus finanzas, igual que los demás.'}</p>
    <div class="grilla-form">
      <div><label>Código</label><input name="codigo" value="${esc(codigo)}" required ${e ? 'readonly' : ''}></div>
      <div><label>${e ? 'Nombre del encargo' : 'Nombre del proyecto'}</label><input name="nombre" value="${esc(e?.nombre || '')}" placeholder="${e ? '20  I  PROYECTO' : 'Ej.: Casa Montaña'}" required></div>
      ${e ? '' : '<div><label>Valor acordado (COP)</label><input name="valor_base" inputmode="numeric" placeholder="Opcional, p. ej. 8.200.000"></div>'}
      <div><label>Cliente</label><select name="cliente_id"><option value="">— Elegir —</option>${op(cli, e?.cliente_id)}<option value="__nuevo">+ Nuevo cliente…</option></select><p class="sub ficha-cli" style="margin:6px 0 0"></p></div>
      ${checksServicios(svc, e)}
      <input type="hidden" name="tipo" value="${e?.tipo || 'ambos'}">
      <div><label>Etapa</label><select name="estado">${Object.entries(ESTADOS_ENCARGO).map(([k, l]) => `<option value="${k}" ${k === (e?.estado || 'por_iniciar') ? 'selected' : ''}>${l} · ${AYUDA_ESTADOS[k]}</option>`).join('')}</select></div>
      <div><label>Alcance</label><span class="alcance alcance-modal"><label class="lv-check"><input type="checkbox" name="tiene_diseno" ${e?.tiene_diseno !== false ? 'checked' : ''}> Diseño</label><label class="lv-check"><input type="checkbox" name="tiene_obra" ${e?.tiene_obra ? 'checked' : ''}> Obra</label></span></div>
      <div class="ancho"><label>Dirección</label><input name="direccion" value="${esc(e?.direccion || '')}"></div>
      <div><label>Ciudad</label><input name="ciudad" value="${esc(e?.ciudad || 'Bogotá')}"></div>
      <div><label>Área m²</label><input name="area_m2" type="number" step="0.01" value="${e?.area_m2 ?? ''}"></div>
      <div><label>Inicio</label><input name="inicio" type="date" value="${e?.inicio || ''}"></div>
      <div><label>Fin</label><input name="fin" type="date" value="${e?.fin || ''}"></div>
      <div><label>Días de trabajo</label><select name="dias_trabajo">${opMap(DIAS_TRABAJO, e?.dias_trabajo || 'lv')}</select></div>
      <div><label>Fecha de corte (vacía = hoy)</label><input name="fecha_corte" type="date" value="${e?.fecha_corte || ''}"></div>
    </div>
    <div class="aviso" id="aviso"></div>
    <div class="pie-modal"><button type="button" class="btn sec" id="cancelar">Cancelar</button><button class="btn" type="submit">Guardar</button></div>
  </form>`;
  document.body.appendChild(fondo);
  const f = $('#fe', fondo);
  $('#cancelar', fondo).onclick = () => fondo.remove();
  selectorCliente(f, cli, fondo);
  if (f.valor_base) f.valor_base.addEventListener('input', () => { const d = f.valor_base.value.replace(/\D/g, ''); f.valor_base.value = d ? d.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : ''; });
  f.onsubmit = async ev => {
    ev.preventDefault();
    const v = Object.fromEntries(new FormData(f)); leerServicios(f, v);
    v.tiene_diseno = f.tiene_diseno.checked; v.tiene_obra = f.tiene_obra.checked;
    for (const k of ['area_m2', 'inicio', 'fin', 'fecha_corte', 'cliente_id']) if (v[k] === '') v[k] = null;
    if (v.estado === 'activo' && !v.inicio) v.inicio = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });  // En curso sin fecha: empieza hoy
    if (v.area_m2 !== null) v.area_m2 = Number(v.area_m2);
    if (v.inicio && v.fin && v.fin < v.inicio) { $('#aviso', fondo).textContent = 'La fecha de fin no puede ser anterior al inicio.'; return; }
    if (!e) {
      // Nombre con el formato de regenerativo: «26  I  NOMBRE» (año del código, dos espacios a cada lado, mayúsculas)
      const aa = (v.codigo.match(/^(?:REGPE|SCREG)_(\d{2})/) || [])[1] || String(new Date().getFullYear()).slice(2);
      v.nombre = /^\d{2}\s+I\s+/.test(v.nombre.trim()) ? v.nombre.trim().toUpperCase() : `${aa}  I  ${v.nombre.trim().toUpperCase()}`;
      const n = Number(String(v.valor_base || '').replace(/\D/g, ''));
      v.valor_base = String(v.valor_base || '').trim() === '' ? null : n;
    }
    const btnG = $('button[type=submit]', fondo); btnG.disabled = true;
    try {
      let nuevo = null;
      if (e) { delete v.codigo; await D.actualizarEncargo(e.id, v); }
      else {
        nuevo = await D.crearEncargo(v);
        // Su carpeta en OneDrive, con la estructura de la plantilla (igual que cuando sale de una propuesta)
        if (!D.MODO_DEMO) {
          try { const r2 = await D.onedrive('despegar', { encargo_id: nuevo.id }); alert(`Encargo creado.\nCarpeta en OneDrive: ${r2.carpeta}`); }
          catch (e2) { alert('El encargo se creó, pero no se pudo crear la carpeta en OneDrive: ' + msg(e2)); }
        }
      }
      fondo.remove();
      location.hash = `#/${D.slugEncargo(e || nuevo || v)}`;
      ir();
    } catch (err) { $('#aviso', fondo).textContent = msg(err); btnG.disabled = false; }
  };
}

// ---------------- Expediente del encargo ----------------
// Módulos del encargo. Cada módulo junta lo del portal (web) y su carpeta de OneDrive.
// Menú del encargo según la gestión documental (REG_TEM DOCUMENTAL): Legales reúne propuesta, contratos, adendas, actas, cobros y facturación
const MODULOS = [
  // Orden como las carpetas del encargo en OneDrive: COOR _ … · DOC _ ENV / DOC _ REC · LEGALES (y cobros) · PRESUPUESTO · PROGRAMACIÓN
  ['resumen', 'Inicio'], ['carpetas', 'Folder'],
  ['coordinacion', 'Coordinación'], ['enviados', 'Documentos'], ['recibidos', 'Recibidos'],   // Documentos = legales, enviados y recibidos juntos, como lo ve el cliente
  ['legales', 'Legales'], ['propuesta', 'Propuesta preliminar'], ['contrato', 'Contrato'], ['adendas', 'Adendas'],
  ['finanzas', 'Finanzas'], ['presupuesto', 'Presupuesto'], ['gantt', 'Programación'],
  ['correos', 'Correos'], ['comentarios', 'Comentarios'], ['historial', 'Historial'], ['resena', 'Reseña del proyecto'],
];
// Carpetas de OneDrive de cada módulo (plantilla REG_TEM DOCUMENTAL y, como respaldo, los nombres viejos).
// Cada grupo usa la primera carpeta que exista. "RUTA#0" = solo los archivos sueltos de esa carpeta.
const FUENTES = {
  legales: [['LEGALES/00 PROPUESTA', 'LEGALES/PROP _ ECONOMICAS'], ['LEGALES/01 CONTRATOS', 'LEGALES/OPS CONTRATOS'], ['LEGALES/02 ADENDAS', 'LEGALES#0'],
    ['LEGALES/03 ACTAS DE ENTREGA', 'LEGALES/04 ACTAS DE ENTREGA'], ['LEGALES/04 CUENTAS DE COBRO', 'LEGALES/05 CUENTAS DE COBRO', 'LEGALES/CUENTAS DE COBRO'], ['LEGALES/05 FACTURACION']],
  propuesta: [['LEGALES/00 PROPUESTA', 'LEGALES/PROP _ ECONOMICAS']],
  contrato: [['LEGALES/01 CONTRATOS', 'LEGALES/OPS CONTRATOS'], ['LEGALES/03 OTRO SI']],
  adendas: [['LEGALES/02 ADENDAS', 'LEGALES#0']],
  finanzas: [['LEGALES/04 CUENTAS DE COBRO', 'LEGALES/05 CUENTAS DE COBRO', 'LEGALES/CUENTAS DE COBRO']],
  presupuesto: [['PRESUPUESTO']],
  gantt: [['PROGRAMACIÓN', 'PROGRAMACION']],
  informes: [['COOR _ ADMIN', 'COORDINACION _ ADMINISTRATIVA']],
  tecnica: [['COOR _ TÉCNICA', 'COORDINACION _ TECNICA']],
  obra: [['COOR _ OBRA', 'COORDINACION _ OBRA']],
  enviados: [['DOC _ ENV', 'DOC _ ENVIADOS']],
  recibidos: [['DOC _ REC', 'DOC _ RECIBIDOS']],
};
const COORD = [['informes', 'Administrativa'], ['obra', 'Obra'], ['tecnica', 'Técnica']];   // orden de OneDrive: COOR _ ADMIN, COOR _ OBRA, COOR _ TÉCNICA
const SIN_CONTEO = ['resumen', 'ajustes', 'resena', 'historial'];
const CONTEO_TTL = 10 * 60 * 1000;
const conteoGuardado = id => { try { const c = JSON.parse(sessionStorage.getItem('reg-conteo-' + id)); if (c && Date.now() - c.t < CONTEO_TTL) return c.c; } catch (_) {} return null; };
const guardarConteo = (id, c) => { try { sessionStorage.setItem('reg-conteo-' + id, JSON.stringify({ t: Date.now(), c })); } catch (_) {} };
const ODWEB = 'https://netorgft18456367-my.sharepoint.com/personal/apardo_regenerativo_co/Documents/';
const webCarpeta = e => e.onedrive_carpeta ? ODWEB + e.onedrive_carpeta.split('/').map(encodeURIComponent).join('/') : '';

/** Valor del encargo: valor base (editable en el portal; si no, honorarios de la propuesta) + adicionales (adendas aprobadas y adicionales registrados a mano). */
function valorEncargo(prop, docs, e = {}, adics = []) {
  const aprob = d => ['aprobado', 'firmado'].includes(d.estado);
  const pw = docs.filter(d => d.tipo === 'propuesta' && aprob(d)).at(-1);
  const base = e.valor_base != null ? Number(e.valor_base) : Number(prop?.honorarios) || Number(pw?.contenido?.honorarios) || 0;
  const doc = docs.filter(d => d.tipo === 'adenda' && aprob(d)).sort((a, b) => a.numero - b.numero)
    .map(d => ({ valor: Number(d.contenido?.valor) || 0, nombre: d.contenido?.tipo || d.contenido?.descripcion || '', fecha: d.fecha || '' }));
  const man = adics.map(a => ({ id: a.id, valor: Number(a.valor) || 0, nombre: a.descripcion || '', fecha: a.fecha || '' }));
  const adic = [...doc, ...man].map((a, i) => ({ ...a, numero: i + 1 }));
  const sumaAdic = adic.reduce((s, a) => s + a.valor, 0);
  return { base, adic, sumaAdic, total: base + sumaAdic };
}

// Plan de pagos del encargo: cuotas base del valor acordado + cada adicional (manual o de adenda) como A1, A2…
const planDeValor = (valor, cuotas, recibido = 0, ccs = []) => armarPlan(cuotas, valor, valor.adic.map(a => ({ id: a.id || null, descripcion: a.nombre || `Adicional ${a.numero}`, valor: a.valor })), recibido, ccs);
// Fila de acción («Lo que sigue», «Qué necesita hoy», «Lo próximo»): una sola zona tocable; en celular la píldora pasa a flecha
const filaAccion = ({ tono = 'gris', icono, titulo, nota = '', boton = '', attrs = '' }) => {
  const tag = boton || attrs ? 'button type="button"' : 'div';
  return `<li><${tag} class="acc-fila ${tono}" ${attrs}><span class="acc-ico">${icoMenu(icono)}</span><span><b>${titulo}</b>${nota ? `<span class="sub">${nota}</span>` : ''}</span>${boton ? `<span class="btn mini sec acc-btn">${boton}</span>` : ''}${boton || attrs ? `<span class="acc-ir">${icoMenu('siguiente')}</span>` : ''}</${tag.split(' ')[0]}></li>`;
};
// Para el formulario de ingresos (también desde Finanzas general): el plan del encargo elegido
window.regPlanEncargo = async encargoId => {
  const e = (await D.encargos()).find(x => x.id === encargoId); if (!e) return null;
  const [docs, prop, adics, cuotas, ccs] = await Promise.all([D.docsEncargo(e.id).catch(() => []), D.propuestaDeEncargo(e.id).catch(() => null), D.adicionalesEncargo(e.id).catch(() => []), D.cuotasEncargo(e.id), D.cuentasCobroEncargo(e.id)]);
  return planDeValor(valorEncargo(prop, docs, e, adics), cuotas, 0, ccs);
};
const numCOP = v => Number(String(v || '').replace(/\D/g, '')) || 0;
const fmtCOP = n => n ? Number(n).toLocaleString('es-CO').replace(/,/g, '.') : '';
const hoyLocal = () => iso(new Date());   // hoy en la hora del equipo, no en hora universal

/** Valor, adicionales e ingresos del encargo, editables a mano en el portal (sin depender de documentos). */
window.regModalValores = (...a) => modalValores(...a);
async function modalValores(e, prop, onListo) {
  const [docs, cats, encs] = await Promise.all([D.docsEncargo(e.id).catch(() => []), D.finCategorias().catch(() => []), D.encargos().catch(() => [e])]);
  let adics = await D.adicionalesEncargo(e.id).catch(() => []);
  let movs = await D.finMovimientosEncargo(e.id).catch(() => []);
  const fondo = document.createElement('div'); fondo.className = 'modal-fondo';
  const pintarM = () => {
    const v = valorEncargo(prop, docs, e, adics);
    const ingresos = movs.filter(m => m.tipo === 'ingreso' && (m.estado || 'confirmado') === 'confirmado');
    const rec = ingresos.reduce((a, m) => a + Number(m.valor), 0);
    const docAd = v.adic.filter(a => !a.id);
    fondo.innerHTML = `<div class="modal ancho modal-valores">
      <h2>Valor del encargo</h2><p class="sub">${esc(e.nombre)} · todo se edita aquí, sin cargar documentos.</p>
      <h3>Valor base</h3>
      <form class="mv-fila" id="f-base"><input name="base" inputmode="numeric" placeholder="Valor del encargo en COP" value="${v.base ? fmtCOP(v.base) : (e.valor_base != null && Number(e.valor_base) === 0) || (prop?.honorarios != null && Number(prop.honorarios) === 0) ? '0' : ''}"><span class="sub">COP</span><button class="btn sec">Guardar</button></form>
      <p class="sub mv-nota">${prop?.id ? 'Se guarda también como honorarios de la propuesta preliminar.' : 'Este encargo no tiene propuesta: el valor queda guardado en el encargo.'}</p>
      <h3>Adicionales</h3>
      <div class="mv-lista">
        ${docAd.map(a => `<div class="mv-item"><span><b>${esc(a.nombre || 'Adenda')}</b><small>Adenda aprobada (documento)</small></span><b class="num">+ ${cop(a.valor)}</b><span></span></div>`).join('')}
        ${adics.map(a => `<form class="mv-ad" data-ad="${a.id}" novalidate>
          <label class="mv-c mv-desc"><span>Descripción</span><input name="descripcion" value="${esc(a.descripcion)}" autocomplete="off"></label>
          <label class="mv-c"><span>Fecha</span><input name="fecha" type="date" value="${a.fecha || ''}"></label>
          <label class="mv-c"><span>Valor COP</span><input name="valor" type="text" inputmode="numeric" value="${fmtCOP(a.valor)}" class="num" autocomplete="off"></label>
          <span class="mv-acc"><small class="mv-estado" aria-live="polite"></small>${btnIco('borrar', 'Borrar este adicional', `data-borrar-ad="${a.id}"`)}</span></form>`).join('')}
        <form class="mv-ad nuevo" id="f-ad" novalidate>
          <label class="mv-c mv-desc"><span>Nuevo adicional</span><input name="descripcion" placeholder="Ej.: Ajuste de área" autocomplete="off"></label>
          <label class="mv-c"><span>Fecha</span><input name="fecha" type="date" value="${hoyLocal()}"></label>
          <label class="mv-c"><span>Valor COP</span><input name="valor" type="text" inputmode="numeric" placeholder="0" class="num" autocomplete="off"></label>
          <span class="mv-acc"><span class="aviso mv-aviso-ad" id="ad-aviso"></span><button class="btn mini" type="submit"><span class="mas">+</span> Agregar</button></span></form>
      </div>
      <h3>Ingresos recibidos</h3>
      <div class="mv-lista">
        ${ingresos.map(m => `<button type="button" class="mv-item clic" data-mov="${m.id}"><span><b>${esc(m.descripcion || m.categoria?.nombre || 'Ingreso')}</b><small>${fecha(m.fecha)}${m.medio ? ' · ' + esc(m.medio) : ''}</small></span><b class="num">${cop(m.valor)}</b><span class="mv-ed">${ico('editar')}</span></button>`).join('') || '<p class="sub">Todavía no hay ingresos registrados para este encargo.</p>'}
        <div class="mv-pie"><button type="button" class="btn mini" id="nuevo-ing"><span class="mas">+</span> Ingreso</button></div>
      </div>
      <ul class="leyenda-valor mv-resumen"><li>Valor total<b>${cop(v.total)}</b></li><li>Recibido<b>${cop(rec)}</b></li><li class="total">Por cobrar<b>${rec >= v.total && v.total > 0 ? cop(0) : e.pagado_total ? 'Saldado a mano' : cop(Math.max(0, v.total - rec))}</b></li></ul>
      <div class="aviso" id="mv-aviso"></div>
      <div class="pie-modal"><button type="button" class="btn" id="mv-cerrar">Listo</button></div>
    </div>`;
    const avisar = t => { $('#mv-aviso', fondo).textContent = t; };
    $('#f-base', fondo).onsubmit = async ev => {
      ev.preventDefault(); const crudo = ev.target.base.value.trim(); const n = crudo === '' ? null : numCOP(crudo);  // «0» es proyecto sin costo; vacío borra el valor
      try {
        if (prop?.id) { await D.actualizarPropuesta(prop.id, { honorarios: n }); prop.honorarios = n; if (e.valor_base != null) { await D.actualizarEncargo(e.id, { valor_base: null }); e.valor_base = null; } }
        else { await D.actualizarEncargo(e.id, { valor_base: n }); e.valor_base = n; }
        pintarM();
      } catch (err) { avisar(msg(err)); }
    };
    const leerAd = f => ({ encargo_id: e.id, descripcion: f.descripcion.value.trim(), fecha: f.fecha.value || hoyLocal(), valor: numCOP(f.valor.value) });
    // El valor se escribe con puntos de miles mientras se teclea (2.400.000), sin que el cursor salte al final
    fondo.querySelectorAll('.mv-ad input[name=valor]').forEach(i => i.addEventListener('input', () => {
      const dig = i.value.slice(0, i.selectionStart ?? i.value.length).replace(/\D/g, '').length;
      i.value = fmtCOP(numCOP(i.value)) || '';
      let pos = 0, n = 0; while (pos < i.value.length && n < dig) { if (/\d/.test(i.value[pos])) n++; pos++; }
      try { i.setSelectionRange(pos, pos); } catch (_) {}
    }));
    const avAd = t => { $('#ad-aviso', fondo).textContent = t; };   // el aviso sale junto al botón, no abajo de la ventana
    $('#f-ad', fondo).onsubmit = async ev => {
      ev.preventDefault(); const f = ev.target, a = leerAd(f);
      if (!a.descripcion) { avAd('Escribe la descripción.'); return f.descripcion.focus(); }
      if (!a.valor) { avAd('Escribe el valor.'); return f.valor.focus(); }
      const b = f.querySelector('[type=submit]'); b.disabled = true; avAd('');
      try { await D.guardarAdicional(a); adics = await D.adicionalesEncargo(e.id); pintarM(); } catch (err) { b.disabled = false; avAd(msg(err)); }
    };
    // Los adicionales ya creados se guardan solos al cambiar un dato (sin botón Guardar)
    fondo.querySelectorAll('[data-ad]').forEach(f => {
      const est = f.querySelector('.mv-estado');
      const guardar = async (escribiendo) => {
        const a = leerAd(f), previo = adics.find(x => x.id === f.dataset.ad);
        if (!a.descripcion || !a.valor) { est.textContent = escribiendo === true ? '' : 'Falta descripción o valor'; return; }   // mientras se escribe no se regaña
        if (previo && previo.descripcion === a.descripcion && String(previo.fecha || '') === a.fecha && Number(previo.valor) === a.valor) return;
        est.textContent = 'Guardando…';
        try {
          await D.guardarAdicional({ ...a, id: f.dataset.ad }); if (previo) Object.assign(previo, a);
          est.textContent = 'Guardado ✓'; setTimeout(() => { if (est.textContent === 'Guardado ✓') est.textContent = ''; }, 2000);
          const vv = valorEncargo(prop, docs, e, adics); const tot = $('.mv-resumen b', fondo); if (tot) tot.textContent = cop(vv.total);
        } catch (err) { est.textContent = ''; avisar(msg(err)); }
      };
      f.addEventListener('change', () => guardar());
      let t; f.addEventListener('input', () => { clearTimeout(t); est.textContent = ''; t = setTimeout(() => guardar(true), 900); });   // guarda mientras se escribe, sin esperar a salir del campo
      f.onsubmit = ev => { ev.preventDefault(); guardar(); };
    });
    fondo.querySelectorAll('[data-borrar-ad]').forEach(b => b.onclick = async () => { if (!await confirmar('¿Borrar este adicional?', { ok: 'Borrar', peligro: true })) return;
      try { await D.borrarAdicional(b.dataset.borrarAd); adics = await D.adicionalesEncargo(e.id); pintarM(); } catch (err) { avisar(msg(err)); } });
    const recargarMovs = async () => { movs = await D.finMovimientosEncargo(e.id).catch(() => movs); document.body.appendChild(fondo); pintarM(); };
    fondo.querySelectorAll('[data-mov]').forEach(b => b.onclick = () => { fondo.remove(); modalMov(movs.find(m => m.id === b.dataset.mov), cats, encs, recargarMovs, () => document.body.appendChild(fondo)); });
    $('#nuevo-ing', fondo).onclick = () => { fondo.remove(); modalMov({ tipo: 'ingreso', fecha: iso(new Date()), encargo_id: e.id }, cats, encs, recargarMovs, () => document.body.appendChild(fondo)); };
    $('#mv-cerrar', fondo).onclick = () => cerrarM();
  };
  // Al cerrar se guarda todo lo escrito (antes se perdía si no se tocaba «Agregar» o «Guardar»)
  const cerrarM = async () => {
    const btn = $('#mv-cerrar', fondo); if (btn) { btn.disabled = true; btn.textContent = 'Guardando…'; }
    const listo = () => { if (btn) { btn.disabled = false; btn.textContent = 'Listo'; } };
    try { document.activeElement?.blur?.(); } catch (_) {}
    // adicionales ya creados con cambios sin guardar
    for (const f of fondo.querySelectorAll('[data-ad]')) {
      const a = leerAdF(f), previo = adics.find(x => x.id === f.dataset.ad);
      if (previo && (previo.descripcion !== a.descripcion || String(previo.fecha || '') !== a.fecha || Number(previo.valor) !== a.valor)) {
        if (!a.descripcion || !a.valor) { $('#mv-aviso', fondo).textContent = 'Un adicional quedó sin descripción o sin valor: complétalo o bórralo.'; listo(); return; }
        try { await D.guardarAdicional({ ...a, id: f.dataset.ad }); Object.assign(previo, a); } catch (err) { $('#mv-aviso', fondo).textContent = msg(err); listo(); return; }
      }
    }
    // adicional nuevo escrito sin tocar «Agregar»
    const fa = $('#f-ad', fondo);
    if (fa && (fa.descripcion.value.trim() || fa.valor.value.trim())) {
      const a = leerAdF(fa);
      if (!a.descripcion || !a.valor) { $('#ad-aviso', fondo).textContent = !a.descripcion ? 'Escribe la descripción o borra el valor.' : 'Escribe el valor o borra la descripción.'; (!a.descripcion ? fa.descripcion : fa.valor).focus(); listo(); return; }
      try { await D.guardarAdicional(a); } catch (err) { $('#ad-aviso', fondo).textContent = msg(err); listo(); return; }
    }
    // valor base cambiado sin tocar «Guardar»
    const fb = $('#f-base', fondo);
    if (fb && fb.base.value.trim() !== fb.base.defaultValue.trim()) {
      const crudo = fb.base.value.trim(), n = crudo === '' ? null : numCOP(crudo);
      try {
        if (prop?.id) { await D.actualizarPropuesta(prop.id, { honorarios: n }); prop.honorarios = n; if (e.valor_base != null) { await D.actualizarEncargo(e.id, { valor_base: null }); e.valor_base = null; } }
        else { await D.actualizarEncargo(e.id, { valor_base: n }); e.valor_base = n; }
      } catch (err) { $('#mv-aviso', fondo).textContent = msg(err); listo(); return; }
    }
    fondo.remove(); onListo?.();
  };
  const leerAdF = f => ({ encargo_id: e.id, descripcion: f.descripcion.value.trim(), fecha: f.fecha.value || hoyLocal(), valor: numCOP(f.valor.value) });
  fondo.onclick = ev => { if (ev.target === fondo) cerrarM(); };
  pintarM(); document.body.appendChild(fondo);
}

async function vistaExpediente(s, codigo, seccion, sub) {
  const e = await D.encargo(codigo);
  if (!e) return marco(s, { titulo: 'Encargo no encontrado', html: `<div class="vacio">No existe el encargo ${esc(codigo)} o no tienes acceso. <a href="#/">Volver</a></div>` });
  // «Ver como el cliente»: el administrador recorre el encargo tal cual lo ve el cliente (solo para mirar)
  const verCli = s.admin && (() => { try { return sessionStorage.getItem('reg-ver-cliente') === e.id; } catch (_) { return false; } })();
  if (verCli) s = { ...s, admin: false, facturacion: false, soloFinanzas: false, vistaCliente: true };
  const admin = s.admin;
  const base = `#/${D.slugEncargo(e)}`;
  const rol = verCli ? 'cliente' : admin ? 'admin' : await D.miRol(e.id);
  const esCliente = rol === 'cliente';
  encAbierto = { id: e.id, nombre: e.nombre }; soloPantalla = esCliente;   // el buscador abre filtrado por este encargo
  const esEquipo = rol === 'equipo';   // asociado: ve el encargo tal cual el administrador (sin Ajustes ni edición de finanzas)
  const interno = admin || esEquipo;
  const fest = new Set((await D.festivos()).map(f => f.fecha));
  const [docs, tareas, pres, movs, prop, coms] = await Promise.all([
    D.docsEncargo(e.id).catch(() => []), (esCliente ? D.ganttPublicado(e.id).then(r => r?.tareas || []) : D.ganttTareas(e.id)).catch(() => []), D.hayPresupuesto(e.id).catch(() => 0),
    s.facturacion || esEquipo ? D.finMovimientosEncargo(e.id).catch(() => []) : [], D.propuestaDeEncargo(e.id), D.comentarios(e.id).catch(() => [])]);
  const pend = await D.pendientes(e.id).catch(() => []);
  const correos = await D.correosEncargo(e.id).catch(() => []);
  const adics = await D.adicionalesEncargo(e.id).catch(() => []);
  const [cuotas, ccsEnc] = await Promise.all([D.cuotasEncargo(e.id), esCliente ? [] : D.cuentasCobroEncargo(e.id)]);
  const pagos = esCliente ? (await D.pagosEncargo(e.id).catch(() => [])) || [] : [];
  const movsOk = movs.filter(x => (x.estado || 'confirmado') === 'confirmado');
  const nTipo = t => docs.filter(d => d.tipo === t && (!esCliente || d.estado !== 'borrador')).length;
  const web = { propuesta: nTipo('propuesta'), contrato: nTipo('contrato'), adendas: nTipo('adenda'), informes: nTipo('informe'), presupuesto: pres, gantt: tareas.length, finanzas: movsOk.length, comentarios: coms.filter(c => c.estado === 'abierto').length + pend.filter(p => !p.hecho).length, correos: correos.length };
  let od = interno ? (conteoGuardado(e.id) || {}) : {};
  const n1 = k => (web[k] || 0) + (od[k] || 0);
  // Coordinación: administrativa, técnica y de obra en un solo módulo, con pestañas
  const n = k => k === 'coordinacion' ? COORD.filter(([c]) => visible(c)).reduce((a, [c]) => a + n1(c), 0) : k === 'enviados' || k === 'carpetas' ? n1('enviados') + n1('recibidos') + n1('legales') : n1(k);
  const visible = k => {
    if (k === 'coordinacion') return COORD.some(([c]) => visible(c));
    if (k === 'resumen') return true;
    if (k === 'comentarios') return !interno;   // para el equipo, Comentarios e Historial están dentro del Resumen
    if (k === 'historial') return false;
    // Presupuesto y Programación aparecen solo si se activaron en el encargo (modOn), para el equipo y para el cliente.
    // Cliente: los dos van en un solo lugar (pedido de Andrés, 24 dic 2026). La pestaña es Presupuesto; si el encargo no tiene
    // presupuesto activo pero sí programación, queda Programación sola.
    // Presupuesto y Programación: cada componente aparece solo si se activó en el Inicio del encargo.
    // El cliente los ve juntos en «Presupuesto y programación» (o solo Programación si Presupuesto está apagado).
    if (esCliente && (k === 'presupuesto' || k === 'gantt')) { const pOn = modOn(e, 'presupuesto'), gOn = modOn(e, 'gantt'); return k === 'presupuesto' ? pOn : (!pOn && gOn); }
    if (k === 'presupuesto' || k === 'gantt') return modOn(e, k);
    // Coordinación: administrativa, obra y técnica se ven siempre para el equipo, sin importar el alcance (pedido de Andrés, 23 dic 2026)
    if (k === 'historial') return interno;   // historial de cambios: administrador y asociados
    if (k === 'resena') return false;   // el cliente la ve al final de Comentarios
    if (k === 'correos') return false;   // los correos van dentro de Inicio (equipo y cliente)
    if (k === 'enviados' && esCliente) return true;
    if (k === 'enviados') return false;   // equipo: Documentos va dentro de Folder (pedido de Andrés, 25 dic 2026)
    if (k === 'recibidos') return false;   // va dentro de Documentos
    if (k === 'legales') return false;   // Legales va dentro de Documentos (equipo y cliente, igual)
    if (k === 'ajustes') return admin;
    if (k === 'carpetas') return interno;
    if (k === 'obra' || k === 'tecnica') return interno;
    if (k === 'finanzas') return !esCliente && (s.facturacion || esEquipo);
    if (['contrato', 'adendas'].includes(k)) return false;
    if (k === 'propuesta') return false;   // el cliente ve la propuesta en Legales
    return interno || web[k] > 0;
  };
  // Enlaces viejos (informes / tecnica / obra) → Coordinación con su pestaña
  let coordSub = null;
  if (COORD.some(([c]) => c === seccion)) { coordSub = seccion; seccion = 'coordinacion'; history.replaceState(null, '', `${base}/coordinacion/${coordSub}`); }
  else if (seccion === 'coordinacion') {
    const vis = COORD.filter(([c]) => visible(c)).map(([c]) => c);
    coordSub = vis.includes(sub) ? sub : (vis.find(c => n1(c) > 0) || vis[0] || null);
    if (!coordSub) { location.hash = base; return; }
  }
  const menuSec = interno && ['enviados', 'recibidos', 'legales'].includes(seccion) ? 'carpetas' : seccion === 'recibidos' || seccion === 'legales' ? 'enviados' : seccion;
  const pintaMenu = () => MODULOS.filter(([k]) => visible(k)).map(([k, nom]) => {
    if (esCliente && k === 'enviados') nom = 'Documentos';
    if (esCliente && k === 'presupuesto' && modOn(e, 'gantt')) nom = 'Presupuesto y programación';
    const c = SIN_CONTEO.includes(k) || (esCliente && (k === 'enviados' || k === 'legales')) ? null : n(k);
    const vacio = c === 0 && k !== 'finanzas' && !(esCliente && (k === 'presupuesto' || k === 'gantt'));
    return `<a href="${k === 'resumen' ? base : base + '/' + k}" class="${k === menuSec ? 'activo' : ''} ${vacio ? 'mod-vacio' : ''}"${vacio ? ' title="Todavía sin documentos"' : ''}>${icoNav(k)}<span>${nom}</span></a>`;   // solo el nombre: sin contadores (Andrés, 25 dic 2026)
  }).join('');
  const coordTabs = () => {
    const vis = COORD.filter(([c]) => visible(c));
    return vis.length > 1 ? `<div class="lv-seg coord-tabs" role="tablist" aria-label="Coordinación">${vis.map(([c, nom]) => `<button type="button" role="tab" data-coord="${c}" class="${c === coordSub ? 'activo' : ''}" aria-selected="${c === coordSub}">${nom}</button>`).join('')}</div>` : '';
  };
  const tiles = () => {
    const l = MODULOS.filter(([k]) => visible(k) && !SIN_CONTEO.includes(k) && k !== 'comentarios' && n(k) > 0);
    return l.length ? l.map(([k, nom]) => `<a class="tile" href="${base}/${k}"><b>${n(k)}</b><span>${nom}</span></a>`).join('') : '<p class="sub">Todavía no hay documentos en los módulos.</p>';
  };
  const nombreSec = seccion === 'legales' || seccion === 'enviados' || seccion === 'recibidos' ? 'Documentos' : (MODULOS.find(m => m[0] === seccion) || [, 'Inicio'])[1];
  const nombreSecCli = esCliente && seccion === 'presupuesto' && modOn(e, 'gantt') ? 'Presupuesto y programación' : null;
  const encMarco = { nombre: e.nombre, href: base, volver: !esCliente, cliente: esCliente };
  const pintar = (html, acciones = engranaje) => {
    if (coordSub) html = coordTabs() + (admin && !verCli ? `<div class="coord-acc"><button type="button" class="btn" id="coord-informe"><span class="mas">+</span> ${INFORME_DE[coordSub][1]}</button><span class="sub">Word con la plantilla de regenerativo, en ${INFORME_DE[coordSub][2]}</span></div>` : '') + html;
    if (verCli) html = `<div class="vista-cli-franja" role="status"><span>${ico('ojo')} Así ve el portal el cliente · solo para mirar</span><button type="button" class="btn mini" id="salir-vista-cli">Volver al proyecto</button></div>` + html;
    marco(s, { titulo: esc(e.nombre), h1: seccion === 'resumen' ? esc(e.nombre) : (nombreSecCli || nombreSec), menu: `<div id="menu-enc">${pintaMenu()}</div>`, enc: encMarco, html, acciones, eyebrow: seccion === 'resumen' ? ([e.cliente?.nombre, ...servs(e)].filter(Boolean).join(' · ') || 'Encargo') : e.nombre, bajada: seccion === 'resumen' ? [e.cliente?.nombre, e.servicio?.nombre].filter(Boolean).map(esc).join(' · ') : esc(e.nombre) });
    const bg = $('#ajustes-enc'); if (bg) bg.onclick = () => modalAjustesEncargo(e, prop);
    const bi = $('#coord-informe'); if (bi) bi.onclick = () => modalInforme(e, coordSub, () => docsCreados(e));
    const vc = $('#ver-cliente'); if (vc) vc.onclick = () => { try { sessionStorage.setItem('reg-ver-cliente', e.id); sessionStorage.setItem('reg-ver-cliente-slug', D.slugEncargo(e)); } catch (_) {} location.hash = base; ir(); };
    const salirVista = ev => { ev?.preventDefault(); try { sessionStorage.removeItem('reg-ver-cliente'); } catch (_) {} if (location.hash === base) ir(); else location.hash = base; };
    const sv = $('#salir-vista-cli'); if (sv) sv.onclick = salirVista;
    if (verCli) document.querySelectorAll('.lv-volver-top').forEach(a => a.onclick = salirVista);   // la flecha de arriba vuelve al proyecto, no al portal
    document.body.classList.toggle('vista-cliente', !!verCli);
    document.querySelectorAll('[data-coord]').forEach(b => b.onclick = () => { location.hash = `${base}/coordinacion/${b.dataset.coord}`; });
    if (interno && !D.MODO_DEMO && !conteoGuardado(e.id)) {
      D.onedrive('conteos_encargo', { encargo_id: e.id, modulos: FUENTES }).then(c => {
        guardarConteo(e.id, c);
        if (JSON.stringify(c) === JSON.stringify(od)) return;
        od = c; const m = $('#menu-enc'); if (m) { m.innerHTML = pintaMenu(); armarTabs(); pintarIsla(); moverIndicador(); } const t = $('#tiles'); if (t) t.innerHTML = tiles();
        const ct = $('.coord-tabs'); if (ct && coordSub) { ct.outerHTML = coordTabs(); document.querySelectorAll('[data-coord]').forEach(b => b.onclick = () => { location.hash = `${base}/coordinacion/${b.dataset.coord}`; }); }
      }).catch(() => {});
    }
  };
  const abrirAjustes = seccion === 'ajustes' && admin;
  if (seccion === 'ajustes') { seccion = 'resumen'; history.replaceState(null, '', base); }
  if (coordSub) { seccion = coordSub; sub = undefined; }   // desde aquí se pinta la pestaña elegida
  const ctx = { e, s, admin, rol, esCliente, esEquipo, fest, base, sub, recargar: ir };
  const engranaje = admin && seccion === 'resumen' ? `<button type="button" class="btn sec mini ver-cli-btn" id="ver-cliente" title="Ver el encargo como lo ve el cliente">${ico('ojo')}<span>Ver como cliente</span></button>` + btnIco('ajustes', 'Ajustes del encargo', 'id="ajustes-enc"') : '';   // solo en el Resumen
  const valor = valorEncargo(prop, docs, e, adics);
  // Lo recibido: el equipo lo lee de sus ingresos confirmados; el cliente, de sus abonos (misma cifra, otra fuente permitida)
  const recibidoEnc = esCliente ? pagos.reduce((a, x) => a + Number(x.valor), 0) : movsOk.filter(x => x.tipo === 'ingreso').reduce((a, x) => a + Number(x.valor), 0);
  const plan = planDeValor(valor, cuotas, recibidoEnc, ccsEnc);

  if (seccion === 'resumen') {
    const t = tiempoTranscurrido(e, fest);
    const total = e.inicio && e.fin ? diasDeTrabajo(e.inicio, e.fin, e.dias_trabajo, fest) : null;
    const hechos = e.inicio ? diasDeTrabajo(e.inicio, fechaCorte(e.fecha_corte), e.dias_trabajo, fest) : 0;
    const g = tareas.length ? await M.datosGantt(ctx).catch(() => null) : null;
    const rec = movsOk.filter(x => x.tipo === 'ingreso').reduce((a, x) => a + Number(x.valor), 0);
    const V = valor.total;
    // Proyecto propio: valor 0 escrito en el encargo o en la propuesta (0 no es «sin valor»)
    const sinCosto = !V && ((e.valor_base != null && e.valor_base !== '' && Number(e.valor_base) === 0) || (prop?.honorarios != null && prop.honorarios !== '' && Number(prop.honorarios) === 0));
    const seg = (v, c, tip) => v > 0 && V > 0 ? `<i style="width:${v / V * 100}%;background:${c}" title="${esc(tip)}"></i>` : '';
    const COL_AD = ['#7FC4D6', '#B9DDE7', '#5AA9BE', '#D4ECF2'];
    const xx = admin ? xxx : (v => v ? esc(v) : '—');  // el cliente no ve los XXX de datos pendientes
    const detallesEnc = `<section class="panel">
        <h3>Detalles del encargo</h3>
        <dl class="datos datos-2c">
          <dt>Cliente</dt><dd>${xx(e.cliente?.nombre)}</dd>
          <dt>Servicios</dt><dd>${servs(e).length ? servs(e).map(esc).join(' · ') : admin ? '<span class="xxx">falta el servicio</span>' : '—'}</dd>
          <dt class="dt-fechas">Etapa</dt><dd class="dd-ancho">${admin ? `<span class="etapas" role="radiogroup" aria-label="Etapa del encargo">${Object.entries(ESTADOS_ENCARGO).map(([k, l]) => `<button type="button" role="radio" aria-checked="${k === e.estado}" class="etapa ${faseEncargo({ estado: k })}${k === e.estado ? ' activa' : ''}" data-etapa="${k}" title="${AYUDA_ESTADOS[k]}">${l}</button>`).join('')}</span>` : `<span class="lv-chip ${faseEncargo(e)}"><i></i>${ESTADOS_ENCARGO[e.estado] || 'Por iniciar'}</span>`}</dd>
          <dt>Alcance</dt><dd>${admin ? `<span class="alcance"><label class="lv-check"><input type="checkbox" data-alcance="tiene_diseno" ${e.tiene_diseno !== false ? 'checked' : ''}> Diseño</label><label class="lv-check"><input type="checkbox" data-alcance="tiene_obra" ${e.tiene_obra ? 'checked' : ''}> Obra</label></span>` : [e.tiene_diseno !== false ? 'Diseño' : '', e.tiene_obra ? 'Obra' : ''].filter(Boolean).join(' · ') || '—'}</dd>
          ${DETALLES_PROPUESTA.map(([k, tt]) => { let v = String(prop?.[k] ?? '').trim(); if (/^x+$/i.test(v)) v = '';
            if (!v && k === 'documento_cliente' && e.cliente?.documento) v = (e.cliente.tipo_documento ? e.cliente.tipo_documento + ' ' : '') + e.cliente.documento;   // dato pendiente: se toma del cliente
            return v ? `<dt>${tt.replace(' del encargo', '')}</dt><dd>${esc(v)}</dd>` : ''; }).join('')}
          ${prop?.ubicacion ? '' : `<dt>Ubicación</dt><dd>${e.direccion && e.direccion !== 'XXX' ? esc(e.direccion) + (e.ciudad ? ', ' + esc(e.ciudad) : '') : (e.ciudad ? esc(e.ciudad) : '—') + (admin ? ' <span class="xxx">falta la dirección</span>' : '')}</dd>`}
          ${prop?.codigo ? `<dt>Código</dt><dd>${esc(prop.codigo)}</dd>` : ''}
          <dt class="dt-fechas">Fechas</dt><dd class="dd-fechas">${esCliente && !(prop?.fecha_envio || prop?.fecha) ? '' : `<span><small>Propuesta preliminar</small>${admin && prop?.id ? fechaProp(prop) : prop?.fecha_envio || prop?.fecha ? fecha(prop.fecha_envio || prop.fecha) : 'Sin fecha'}</span>`}<span><small>Inicio</small>${fechaEnc(e, 'inicio', 'Sin fecha', admin)}</span><span><small>Entrega</small>${fechaEnc(e, 'fin', 'Sin fecha', admin)}</span></dd>
          ${e.responsables.length ? `<dt>Responsables</dt><dd>${e.responsables.map(r => esc(r.nombre)).join(', ')}</dd>` : esCliente ? '<dt>Responsables</dt><dd>regenerativo</dd>' : ''}
        </dl>
      </section>`;
    if (esCliente) {
      const conAvance = !!(e.tiene_obra && g?.filas.length);
      const pagado = pagos.reduce((a, x) => a + Number(x.valor), 0);
      // Todo lo de dinero en un solo lugar: valor del encargo, abonos, pagado y pendiente
      const pendiente = !V ? 0 : pagado >= V || e.pagado_total ? 0 : V - pagado;
      const panelPagos = V || pagos.length || sinCosto ? `<section class="panel pagos-cli"><div class="lv-card-cab"><h3>Pagos</h3><span class="lv-cuenta">${sinCosto ? 'Proyecto propio, sin costo' : !V ? `${pagos.length} abono${pagos.length === 1 ? '' : 's'}` : pendiente ? `${pct(pagado / V)} pagado` : 'Encargo pagado'}</span></div>
          ${V ? `<div class="barra-apilada"><i style="width:${Math.min(100, pagado / V * 100)}%;background:#0090B0"></i></div>` : ''}
          <ul class="leyenda-valor">
            ${V || sinCosto ? `<li class="total">Valor del encargo${valor.adic.length ? ` <span class="sub">· propuesta + ${valor.adic.length} adicional${valor.adic.length > 1 ? 'es' : ''}</span>` : ''}<b>${cop(V)}</b></li>` : ''}
            ${pagos.map(x => `<li><i style="background:#0090B0"></i>Abono del ${fecha(x.fecha)}<b>${cop(x.valor)}</b></li>`).join('')}
            <li class="total">Pagado<b>${cop(pagado)}</b></li>
            ${V ? `<li class="total">Pendiente<b>${cop(pendiente)}</b></li>` : ''}
          </ul></section>` : '';
      // Vista del cliente (propuesta de Figma, ficha 04): así va su encargo, lo próximo, pagos, documentos recientes y, al final, los detalles
      const hoyC = iso(new Date());
      const empezo = !!e.inicio && e.inicio <= hoyC && ['activo', 'finalizado'].includes(e.estado);
      const acabo = e.estado === 'finalizado';
      const paso = (nombre, estado, nota) => `<li class="ae-paso ${estado}"><span class="ae-marca" aria-hidden="true">${estado === 'hecho' ? ico('check') : ''}</span><span class="ae-t"><b>${nombre}</b><span class="sub">${nota}</span></span><span class="vh">${estado === 'hecho' ? 'Hecho' : estado === 'curso' ? 'En curso' : 'Previsto'}</span></li>`;
      const fProp = prop?.fecha_decision || prop?.fecha_envio || prop?.fecha;
      const asiVa = `<section class="panel asi-va"><div class="lv-card-cab"><h3>Así va su encargo</h3>${['pausado', 'cerrado'].includes(e.estado) ? `<span class="chip-est ${e.estado === 'cerrado' ? 'vino' : 'gris'}"><i></i>${esc(ESTADOS_ENCARGO[e.estado] || e.estado)}</span>` : ''}</div>
        <ol class="ae-pasos">
          ${paso('Propuesta aprobada', 'hecho', fProp ? fecha(fProp) : 'Aprobada')}
          ${paso('Inicio', empezo || acabo ? 'hecho' : 'previsto', e.inicio ? fecha(e.inicio) : 'Fecha por definir')}
          ${paso('Desarrollo', acabo ? 'hecho' : empezo ? 'curso' : 'previsto', acabo ? 'Terminado' : empezo ? (conAvance ? `Obra al ${pct(g.realTotal)} · tiempo ${t == null ? 'en curso' : pct(t)}` : t == null ? 'En curso' : `${pct(t)} del tiempo${total ? ` · ${Math.max(0, total - hechos)} días de trabajo restantes` : ''}`) : 'Por iniciar')}
          ${paso('Entrega', acabo ? 'hecho' : 'previsto', acabo && e.fin ? `Entregado el ${fecha(e.fin)}` : e.fin ? `Prevista el ${fecha(e.fin)}` : 'Fecha por definir')}
        </ol></section>`;
      // Próximo pago: la cuota que sigue (si las cuotas aún no están ligadas a sus pagos, se cuenta lo abonado en orden)
      // Próximo pago: la primera cuota que aún no tiene su ingreso asociado
      const sigueCli = !V || pendiente <= 0 ? null : plan.sigue;
      const loProximo = !acabo || sigueCli ? `<section class="panel lo-proximo"><div class="lv-card-cab"><h3>Lo próximo</h3></div><ul class="acc-filas">
          ${!acabo ? filaAccion({ tono: 'azul', icono: 'programacion', titulo: e.fin ? `Entrega prevista el ${fecha(e.fin)}` : 'Fecha de entrega por definir', nota: 'Próxima entrega' }) : ''}
          ${sigueCli ? filaAccion({ icono: 'cuenta-de-cobro', titulo: `${nombreCuota(sigueCli)} · ${sigueCli.abonado ? 'faltan ' + cop(sigueCli.falta) : cop(sigueCli.valor)}`, nota: `Próximo pago${sigueCli.hito ? ' · ' + esc(sigueCli.hito) : ''}` }) : ''}
        </ul></section>` : '';
      // Pagos por cuota (ficha 04): cada cuota con Pagada o Pendiente; debajo, los abonos recibidos
      // Pagada solo cuando los ingresos asociados a mano completan la cuota; una parte la deja abonada. Lo recibido sin cuota suma en «Pagado» pero no marca cuotas
      const chipCli = c => c.pagada ? '<span class="chip-est verde"><i></i>Pagada</span>' : c.abonado ? `<span class="chip-est azul"><i></i>Abonada · faltan ${cop(c.falta)}</span>` : '<span class="chip-est gris"><i></i>Pendiente</span>';
      const panelPagosCuotas = V && plan.cuotas.some(c => c.valor) ? `<section class="panel pagos-cli"><div class="lv-card-cab"><h3>Pagos</h3><span class="lv-cuenta">${pendiente ? `${pct(Math.min(1, pagado / V))} pagado` : 'Al día'}</span></div>
          <div class="barra-apilada"><i style="width:${Math.min(100, pagado / V * 100)}%;background:#0090B0"></i></div>
          <ul class="leyenda-valor cuotas-cli">${plan.cuotas.filter(c => c.valor).map(c => `<li>${esc(nombreCuota(c))}${c.hito ? ` <span class="sub">· ${esc(c.hito)}</span>` : ''}<span class="cc-der">${chipCli(c)}<b>${cop(c.valor)}</b></span></li>`).join('')}
            <li class="total">Valor del encargo<b>${cop(V)}</b></li></ul>
          ${pagos.length ? `<h4 class="cc-abonos-t">Abonos recibidos</h4><ul class="leyenda-valor cc-abonos">${pagos.map(x => `<li><i style="background:#0090B0"></i>Abono del ${fecha(x.fecha)}<b>${cop(x.valor)}</b></li>`).join('')}</ul>` : ''}
          <ul class="leyenda-valor"><li class="total">Pagado<b>${cop(pagado)}</b></li><li class="total">Pendiente<b>${cop(pendiente)}</b></li></ul></section>` : '';
      const docsRecientes = `<section class="panel docs-recientes" id="docs-recientes" hidden><div class="lv-card-cab"><h3>Documentos recientes</h3><a class="lv-link" href="${base}/enviados">Ver todos ${ico('ver')}</a></div><div class="dr-l"></div></section>`;
      const htmlCli = `
        ${asiVa}
        ${loProximo}
        ${panelPagosCuotas || panelPagos}
        ${docsRecientes}
        <section class="panel lv-duda">
          <div class="lv-card-cab"><h3>¿Tienes una duda?</h3><a class="lv-link" href="${base}/comentarios">Ver conversación ${ico('ver')}</a></div>
          <p class="sub">Escríbenos aquí: le llega al equipo de regenerativo y te respondemos en el portal.</p>
          ${formComentario()}
          ${coms.length ? `<ul class="lv-hilo corto">${coms.slice(0, 2).map(c => itemComentario(c, false)).join('')}</ul>` : ''}
        </section>
        ${correos.length ? vistaCorreos(correos.slice(0, 10), false, e) + (correos.length > 10 ? `<p class="sub res-hist-mas"><a class="lv-link" href="${base}/correos">Ver todos los correos (${correos.length})</a></p>` : '') : ''}
        <details class="enc-pliegue det-cli"><summary>Detalles del encargo<span class="sub">cliente, servicios, fechas</span></summary>${detallesEnc}</details>`;
      // Documentos recientes: los PDF de LEGALES y lo enviado, los 4 más nuevos (si no se pueden leer, la sección no aparece)
      setTimeout(async () => {
        const caja = $('#docs-recientes'); if (!caja) return;
        try {
          const [lg, en] = await Promise.all([D.onedrive('cli_legales', { encargo_id: e.id }).catch(() => null), D.onedrive('cli_enviados', { encargo_id: e.id }).catch(() => null)]);
          const l = [...(lg?.secciones || []).flatMap(x => x.archivos || []), ...(en?.archivos || []).filter(a => !a.carpeta || a.nombre)].filter(a => a.ruta && a.nombre)
            .sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || ''))).slice(0, 4);
          if (!l.length || !caja.isConnected) return;
          caja.querySelector('.dr-l').innerHTML = listaPlanaCli(l, 'dr'); caja.hidden = false;
          caja.querySelectorAll('[data-dr]').forEach(b => b.onclick = async () => { const a = l[+b.dataset.dr]; const t0 = b.innerHTML; b.disabled = true; b.textContent = '…';
            try { const d = await conLimite(D.onedrive('cli_archivo', { encargo_id: e.id, ruta: a.ruta, pdf: !!b.dataset.pdf }), 60000); bajarBase64(d.base64, d.nombre); } catch (err) { alert('No se pudo descargar: ' + msg(err)); }
            b.disabled = false; b.innerHTML = t0; });
        } catch (_) { /* sin documentos recientes */ }
      }, 0);
      pintar(htmlCli);
      return montarComentario(ctx);
    }
    // Una sola línea debajo de los indicadores (pedido de Andrés, 25 dic 2026): informe, pendiente, interruptores de Presupuesto
    // y Programación (activar solo crea la carpeta; el Excel se crea dentro del componente) y, a la derecha, el folder del proyecto.
    // En pantallas angostas los botones quedan solo con ícono y los nombres se acortan, sin partir la línea.
    const togMod = (m, k, nom, corto) => { const on = modOn(e, m), acc = `${on ? 'Desactivar' : 'Activar'} ${nom.toLowerCase()}`;
      return `<span class="enc-tog"><b><span class="largo">${nom}</span><span class="corto" aria-hidden="true">${corto}</span></b><button type="button" class="enc-switch" role="switch" aria-checked="${on}" aria-label="${acc}" title="${acc}" data-modulo="${k}" data-on="${on ? 1 : 0}"><i></i></button></span>`; };
    const filaAcc = interno ? `<section class="enc-acciones" aria-label="Acciones del encargo"><div class="enc-acciones-fila">
      ${admin ? `<button type="button" class="btn" data-rapido="informe" aria-label="Nuevo informe" title="Nuevo informe: obra, técnico o administrativo">${ico('mas')}<span class="txt">Informe</span></button>` : ''}
      ${admin ? `<button type="button" class="btn" data-rapido="otros" aria-label="Otros documentos: acta, adenda o carta" title="Otros documentos: acta, adenda o carta">${ico('mas')}<span class="txt">Otros documentos</span></button>` : ''}
      <button type="button" class="btn sec" data-rapido="pendiente" aria-label="Agregar pendiente" title="Agregar pendiente">${ico('pendiente')}<span class="txt">Pendiente</span></button>
      ${admin ? togMod('presupuesto', 'modulo_presupuesto', 'Presupuesto', 'Ppto') + togMod('gantt', 'modulo_programacion', 'Programación', 'Prog') : ''}
      ${webCarpeta(e) ? enlaceFolder(esc(webCarpeta(e)), 'Abrir el folder del proyecto en OneDrive') : ''}</div></section>` : '';
    // Lo que sigue (propuesta de Figma, 27 dic 2026): la cuota lista para cobrar, los datos que saldrían como XXX en los documentos
    // y los pendientes abiertos. Solo lo arma el portal con lo que ya sabe; al resolverse, la fila desaparece.
    const faltan = admin ? [!e.cliente?.nombre && 'nombre del cliente', !e.cliente?.documento && !String(prop?.documento_cliente || '').replace(/x/gi, '').trim() && 'documento del cliente',
      (!e.direccion || /^x+$/i.test(e.direccion)) && !prop?.ubicacion && 'dirección', !e.inicio && 'fecha de inicio', !e.fin && 'fecha de entrega'].filter(Boolean) : [];
    const filasSigue = [
      admin && s.facturacion && plan.sigue && plan.sigue.estado !== 'enviada' && V && rec < V && !e.pagado_total ? filaAccion({ tono: 'azul', icono: 'cuenta-de-cobro', titulo: `${nombreCuota(plan.sigue)} lista para cobrar`, nota: `${esc(plan.sigue.hito || '')} · ${plan.sigue.abonado ? 'faltan ' + cop(plan.sigue.falta) : cop(plan.sigue.valor)}`, boton: 'Cuenta de cobro', attrs: `data-cobrar="${esc(plan.sigue.codigo)}"` }) : '',
      faltan.length ? filaAccion({ tono: 'vino', icono: 'alerta', titulo: 'Faltan datos que salen como XXX en los documentos', nota: 'Falta: ' + faltan.join(', '), boton: 'Completar', attrs: 'data-completar' }) : '',
      ...pend.filter(p => !p.hecho).slice(0, 2).map(p => filaAccion({ icono: 'pendiente', titulo: esc(p.texto), nota: 'Pendiente del encargo', attrs: 'data-ir-pend' })),
    ].filter(Boolean);
    const loQueSigue = interno && filasSigue.length ? `<section class="panel lo-sigue"><div class="lv-card-cab acc-cab"><h3>Lo que sigue</h3><span class="sub">${filasSigue.length} ${filasSigue.length === 1 ? 'cosa' : 'cosas'}</span></div><ul class="acc-filas">${filasSigue.join('')}</ul></section>` : '';
    // KPI del inicio en filas parejas: 6 → 3 y 3, 5 → 3 y 2, 4 o menos en una fila (nunca uno solo abajo)
    const nKpi = 1 + (s.facturacion ? 2 : 0) + 1;
    const html = `
      <div class="kpis kpis-enc" style="--kpi-col:${nKpi <= 4 ? nKpi : 3}">
        ${kpi('Valor del encargo', V || (sinCosto) ? cop(V) : '—', sinCosto ? 'Proyecto propio, sin costo' : V ? (valor.adic.length ? `${prop ? 'Propuesta' : 'Valor acordado'} + ${valor.adic.length} adicional${valor.adic.length > 1 ? 'es' : ''}` : prop ? 'Propuesta aprobada' : 'Valor acordado') : 'Falta el valor del encargo', undefined, admin && !V && !sinCosto ? kpiBoton('valor', 'Agregar valor') : '')}
        ${s.facturacion ? kpi('Recibido', cop(rec), V ? `${pct(rec / V)} del valor` : 'Ingresos registrados', V ? Math.min(1, rec / V) : undefined) : ''}
        ${s.facturacion ? kpi('Por cobrar', !V ? '—' : rec >= V ? cop(0) : e.pagado_total ? 'Saldado' : cop(V - rec), !V ? (sinCosto ? 'Sin costo' : 'Se calcula cuando tenga valor') : rec < V && e.pagado_total ? 'Dado por saldado a mano, sin abono registrado' : plan.sigue ? `${nombreCuota(plan.sigue)} · ${plan.sigue.hito || ''}` : 'Valor menos lo recibido') : ''}
        ${kpi('Tiempo transcurrido', e.estado !== 'activo' ? (ESTADOS_ENCARGO[e.estado] || 'Por iniciar') : t == null ? 'En curso' : pct(t), e.estado === 'finalizado' && e.fin ? `Entregado el ${fecha(e.fin)}` : total ? `${Math.max(0, total - hechos)} días de trabajo restantes${e.tiene_obra && g?.filas.length ? ' · avance real ' + pct(g.realTotal) : ''}` : (e.inicio ? `Desde el ${fecha(e.inicio)} · falta la fecha de entrega` : 'Faltan las fechas de inicio y entrega'), t || 0,
          admin && e.estado === 'activo' && !total ? (!e.inicio ? kpiBoton('inicio', 'Inicio') : '') + (!e.fin ? kpiBoton('fin', 'Entrega') : '') : '')}
      </div>
      ${filaAcc}
      ${loQueSigue}
      ${V || sinCosto || valor.adic.length || !interno ? `<div${interno ? '' : ' class="dos"'}>
        <section class="panel">
          <div class="panel-cab"><h3>Valor del encargo</h3>${admin ? btnIco('editar', 'Editar valor, adicionales e ingresos', 'id="editar-valor"') : ''}</div>
          ${V ? `<div class="barra-apilada">${seg(valor.base, '#00758F', (prop ? 'Propuesta ' : 'Valor acordado ') + cop(valor.base))}${valor.adic.map((a, i) => seg(a.valor, COL_AD[i % 4], `Adicional ${a.numero} ${cop(a.valor)}`)).join('')}</div>
            <ul class="leyenda-valor">
              <li><i style="background:#00758F"></i>${prop ? 'Propuesta inicial' : 'Valor acordado'}<b>${cop(valor.base)}</b></li>
              ${valor.adic.map((a, i) => `<li><i style="background:${COL_AD[i % 4]}"></i>Adicional ${a.numero}${a.nombre ? ' · ' + esc(a.nombre) : ''}<b>+ ${cop(a.valor)}</b></li>`).join('')}
              <li class="total">Total<b>${cop(V)}</b></li>
            </ul>
`
          : sinCosto ? '<p class="sub">Proyecto propio, sin costo (valor 0 COP).</p>' : `<p class="sub">No hay valor registrado.${admin ? ' Usa «Editar valor, adicionales e ingresos» para escribirlo.' : ''}</p>`}
        </section>
        ${interno ? '' : `<section class="panel"><h3>Documentos</h3><div class="tiles" id="tiles">${tiles()}</div></section>`}
      </div>` : ''}`;
    if (interno) {
      // Comentarios e historial quedan dentro del Resumen (pedido de Andrés): abajo, después de los datos del encargo
      const [hist, catsH] = await Promise.all([D.historialEncargo(e.id).catch(() => []), D.finCategorias().catch(() => [])]);
      const histHtml = vistaHistorial(hist.slice(0, 15), catsH) + (hist.length > 15 ? `<p class="sub res-hist-mas"><a class="lv-link" href="${base}/historial">Ver todo el historial (${hist.length} cambios)</a></p>` : '');
      // Correos con el cliente también en Inicio (los 10 más recientes; el resto en «Ver todos»)
      const corHtml = vistaCorreos(correos.slice(0, 10), interno, e) + (correos.length > 10 ? `<p class="sub res-hist-mas"><a class="lv-link" href="${base}/correos">Ver todos los correos (${correos.length})</a></p>` : '');
      const pliegue = (tit, n, cont, id = '') => `<details class="enc-pliegue"${id ? ` id="${id}"` : ''}><summary>${tit}<span class="sub">${n}</span></summary>${cont}</details>`;
      vistaComentarios(ctx, coms, h => pintar(`${html}<div class="res-coment" id="comentarios">${h}</div>${detallesEnc}`
        + pliegue('Correos con el cliente', `${correos.length} correo${correos.length === 1 ? '' : 's'}`, corHtml, 'correos') + pliegue('Historial de cambios', `${hist.length} cambio${hist.length === 1 ? '' : 's'} · no lo ve el cliente`, histHtml)), pend, true);
    } else pintar(html + detallesEnc);
    if (abrirAjustes) modalAjustesEncargo(e, prop);
    const bv = $('#editar-valor'); if (bv) bv.onclick = () => modalValores(e, prop, ir);
    document.querySelectorAll('.lo-sigue [data-cobrar]').forEach(b => b.onclick = () => { const c = plan.cuotas.find(x => x.codigo === b.dataset.cobrar); if (c) modalCuentaCobro(e, c, plan); });
    document.querySelectorAll('.lo-sigue [data-completar]').forEach(b => b.onclick = () => modalAjustesEncargo(e, prop));
    document.querySelectorAll('.lo-sigue [data-ir-pend]').forEach(b => b.onclick = () => { const p = $('#pendientes') || $('#comentarios'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    document.querySelectorAll('[data-rapido]').forEach(b => b.onclick = () => {
      if (b.dataset.rapido === 'informe') return modalInforme(e, null, () => { olvidarConteos(); });
      if (b.dataset.rapido === 'otros') return modalOtrosDocs(e, () => { olvidarConteos(); });
      $('#seguimiento [data-seg="pend"]')?.click();   // «Pendiente» abre la pestaña Pendientes y lleva al campo
      const i = $('#f-pend input'); if (i) { i.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => i.focus(), 350); }
    });
    // Botones de las tarjetas: completar lo que falta sin buscarlo
    document.querySelectorAll('[data-kpi]').forEach(b => b.onclick = () => {
      if (b.dataset.kpi === 'valor') return modalValores(e, prop, ir);
      const inp = document.querySelector(`input[data-efecha][data-campo="${b.dataset.kpi}"]`); if (!inp) return;
      inp.closest('label').scrollIntoView({ behavior: 'smooth', block: 'center' });
      try { inp.showPicker(); } catch (_) { inp.focus(); inp.click(); }
    });
    document.querySelectorAll('[data-etapa]').forEach(b => b.onclick = async () => {
      if (b.dataset.etapa === e.estado) return;
      const cambio = { estado: b.dataset.etapa };
      if (cambio.estado === 'activo' && !e.inicio) cambio.inicio = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
      document.querySelectorAll('[data-etapa]').forEach(x => x.disabled = true);
      try { await D.actualizarEncargo(e.id, cambio); ir(); } catch (err) { alert(msg(err)); document.querySelectorAll('[data-etapa]').forEach(x => x.disabled = false); }
    });
    document.querySelectorAll('[data-modulo]').forEach(b => b.onclick = async () => {
      const k = b.dataset.modulo, nom = k === 'modulo_presupuesto' ? 'Presupuesto' : 'Programación', activar = b.dataset.on !== '1';
      if (!activar && !confirm(`${nom} deja de verse en este encargo. Su carpeta en el Drive se queda como está. ¿Desactivarlo?`)) return;
      b.disabled = true; b.setAttribute('aria-checked', String(activar)); 
      try {
        await D.actualizarEncargo(e.id, { [k]: activar });
        // Activar solo crea la carpeta del componente; el Excel (presupuesto de obra o cronograma) se crea desde adentro del componente
        if (activar && !D.MODO_DEMO) await D.odAccion('carpeta_modulo', { encargo_id: e.id, modulo: k === 'modulo_presupuesto' ? 'presupuesto' : 'gantt' });
        ir();
      } catch (err) { alert(`${nom} quedó ${activar ? 'activo, pero no se pudo crear su carpeta en el Drive' : 'igual'}: ${msg(err)}`); ir(); }
    });
    document.querySelectorAll('[data-alcance]').forEach(c => c.onchange = async () => {
      c.disabled = true;
      try { await D.actualizarEncargo(e.id, { [c.dataset.alcance]: c.checked }); ir(); } catch (err) { alert(msg(err)); c.checked = !c.checked; c.disabled = false; }
    });
    return;
  }

  // Folder del equipo: primero los documentos (Legales · Enviados · Recibidos) y debajo el folder general con todo
  if (interno && ['carpetas', 'enviados', 'recibidos', 'legales'].includes(seccion)) {
    const DOCS_T = [['legales', 'Legales'], ['enviados', 'Enviados'], ['recibidos', 'Recibidos']];
    const dsub = seccion === 'carpetas' || seccion === 'enviados' ? (DOCS_T.some(([k]) => k === sub) ? sub : (seccion === 'enviados' ? 'enviados' : 'legales')) : seccion;
    if (seccion !== 'carpetas') history.replaceState(null, '', `${base}/carpetas/${dsub}`);
    pintar(`<div class="lv-seg coord-tabs" role="tablist" aria-label="Documentos">${DOCS_T.map(([k, n]) => `<button type="button" role="tab" data-dtab="${k}" class="${k === dsub ? 'activo' : ''}" aria-selected="${k === dsub}">${n}</button>`).join('')}</div>`
      + (dsub === 'legales' ? panelTrazabilidad(e) : '') + '<section class="panel od" id="od-doc"></section><section class="panel od" id="od"></section>');
    document.querySelectorAll('[data-dtab]').forEach(b => b.onclick = () => { location.hash = `${base}/carpetas/${b.dataset.dtab}`; });
    const general = panelOneDrive($('#od'), e, [['']], { titulo: 'Folder general del encargo' });
    if (dsub === 'legales') { armarTrazabilidad(e); await panelOneDrive($('#od-doc'), e, FUENTES.legales, { titulo: 'Legales', legales: admin, nuevo: admin }); }
    else if (dsub === 'recibidos') await panelOneDrive($('#od-doc'), e, FUENTES.recibidos, { titulo: 'Recibidos del cliente', envios: true });
    else await panelOneDrive($('#od-doc'), e, FUENTES.enviados, { titulo: 'Enviados al cliente', envios: true, subir: true });
    return general;
  }
  if (seccion === 'comentarios') return vistaComentarios(ctx, coms, pintar, pend);
  if (seccion === 'correos') return pintar(vistaCorreos(correos, interno, e));
  if (seccion === 'historial' && interno) return pintar(vistaHistorial(await D.historialEncargo(e.id).catch(() => []), await D.finCategorias().catch(() => [])));
  if (seccion === 'enviados' && !interno) return enviadosCliente(ctx, pintar);
  if (seccion === 'recibidos' && !interno) { location.hash = base + '/enviados'; return; }   // el cliente ve lo recibido dentro de Documentos
  if (seccion === 'finanzas' && (s.facturacion || esEquipo)) return finanzasEncargo(ctx, movsOk, valor, pintar, plan, prop);
  if ((seccion === 'obra' || seccion === 'tecnica') && interno) {
    pintar('<section class="panel od" id="od"></section>');
    const od = $('#od');
    // Subir foto (propuesta de Figma, 27 dic 2026): desde el celular, la cámara sube directo a COOR _ OBRA, en la carpeta del día
    const foto = seccion === 'obra' && admin ? `<button type="button" class="btn mini" data-foto>${ico('subir')}<span>Subir foto</span></button><input type="file" accept="image/*" capture="environment" multiple hidden aria-hidden="true" tabindex="-1" data-foto-arch>` : '';
    if (foto) {
      od.addEventListener('click', ev => { if (ev.target.closest('[data-foto]')) od.querySelector('[data-foto-arch]')?.click(); });
      od.addEventListener('change', async ev => {
        const ia = ev.target.closest?.('[data-foto-arch]'); if (!ia) return;
        const arch = [...ia.files]; ia.value = ''; if (!arch.length) return;
        const b = od.querySelector('[data-foto]'); const t0 = b?.innerHTML; if (b) { b.disabled = true; b.textContent = 'Subiendo…'; }
        const hoyB = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' }), dia = hoyB.replaceAll('-', ' '), aa = hoyB.slice(2).replaceAll('-', '');
        const hora = new Date().toLocaleTimeString('en-GB', { timeZone: 'America/Bogota', hour12: false }).replaceAll(':', '');
        let ok = 0; const malos = [];
        for (const [i, f] of arch.entries()) {
          if (f.size > MAX_DESCARGA) { malos.push(`${f.name} (supera 25 MB)`); continue; }
          const ext = (f.name.match(/\.[A-Za-z0-9]{2,5}$/) || ['.jpg'])[0].toLowerCase();
          try { await conLimite(D.onedrive('subir', { encargo_id: e.id, carpeta: `COOR _ OBRA/${dia} _ FOTOS DE OBRA`, nombre: `${aa}_FOTO OBRA_${hora}${arch.length > 1 ? '_' + String(i + 1).padStart(2, '0') : ''}${ext}`, base64: await aBase64(f) }), 120000); ok++; }
          catch (err) { malos.push(`${f.name}: ${msg(err)}`); }
        }
        olvidarConteos();
        await panelOneDrive(od, e, FUENTES[seccion], { titulo: 'Informes y documentos de obra', accion: foto });
        alert([ok ? `Listo: ${ok === 1 ? 'se subió 1 foto' : `se subieron ${ok} fotos`} a COOR _ OBRA / ${dia} _ FOTOS DE OBRA.` : '', malos.length ? `No se pudo subir ${malos.join(' · ')}` : ''].filter(Boolean).join(' '));
        if (b && b.isConnected) { b.disabled = false; b.innerHTML = t0; }
      });
    }
    return panelOneDrive(od, e, FUENTES[seccion], { titulo: seccion === 'obra' ? 'Informes y documentos de obra' : 'Informes y documentos técnicos', accion: foto });
  }
  if (seccion === 'resena') {
    pintar(htmlResena(coms));
    montarResena(ctx, ir);
    return;
  }
  if (seccion === 'legales' && esCliente) return enviadosCliente(ctx, pintar);   // enlaces viejos a Legales → Documentos
  if (seccion === 'propuesta' && esCliente) {
    const v = web.propuesta > 0 && M.VISTAS.propuesta ? await M.VISTAS.propuesta(ctx) : null;
    return propuestaCliente(ctx, pintar, v);
  }
  // Equipo: arriba la misma lista por carpetas que ve el cliente en Documentos (descargas directas), y debajo el visor
  // Folder del componente: las filas de su carpeta (cada subcarpeta se abre con su flecha). El cliente ve además el título.
  const listaCarpeta = mod => `<section class="panel cli-docs" id="cli-${mod}">${interno ? '' : `<div class="cli-docs-cab"><h3>${mod === 'gantt' ? 'Programación' : 'Presupuesto'}</h3><p class="sub">Documentos para ver y descargar.</p></div>`}<div class="cli-docs-l">${cargandoCli('Cargando documentos…')}</div></section>`;
  // Barra del componente (equipo): un interruptor que crea el Excel (o lo pasa a obsoletos) y, cuando existe, «Carpeta →» arriba a la derecha
  // El folder del componente, al final de la página y desplegable: cerrado es una línea; abierto, la figura general de Folders
  const folderComp = mod => `<details class="panel comp-folder" id="cli-${mod}"><summary>${ico('carpeta')}<b>Folder</b><span class="sub">${mod === 'gantt' ? 'PROGRAMACIÓN' : 'PRESUPUESTO'}</span><span class="fin-pleg-ico" aria-hidden="true"></span></summary><section class="od" id="od-${mod}"></section></details>`;
  const montarFolderComp = mod => { const d = $(`#cli-${mod}`); if (!d) return; let listo = false;
    d.addEventListener('toggle', () => { if (!d.open) $(`#od-${mod}`)?.limpiarSel?.(); if (d.open && !listo) { listo = true; panelOneDrive($(`#od-${mod}`), e, FUENTES[mod], { titulo: '' }); } }); };
  // Nombre de cada componente: PPTO DISEÑO / PPTO OBRA y CRONOGRAMA DE DISEÑO / CRONOGRAMA DE OBRA
  const nomComp = (mod, tipo) => mod === 'gantt' ? (tipo === 'diseno' ? 'CRO DISEÑO' : 'CRO OBRA') : (tipo === 'diseno' ? 'PPTO DISEÑO' : 'PPTO OBRA');   // nombres cortos (Andrés, 26 dic 2026)
  // Una sola barra por componente (Andrés, 28 dic 2026): PPTO o CRO con la opción Diseño / Obra y un interruptor.
  // Al pasar a Obra, el de obra nace como copia del de diseño; el de diseño se queda y se puede volver a él.
  const barraComp = mod => `<section class="enc-mod comp-barra" id="comp-${mod}"><div class="comp-tit"><b>${nomComp(mod, 'diseno')}</b><span class="sub">Leyendo…</span></div><span class="lv-seg comp-fase" role="tablist" aria-label="Fase">${[['diseno', 'Diseño'], ['obra', 'Obra']].map(([t, n]) => `<button type="button" role="tab" data-fase="${t}" aria-selected="false">${n}</button>`).join('')}</span>${interno ? `<span class="comp-pub" hidden><button type="button" class="btn mini" data-publicar>Publicar</button></span>` : ''}${btnFolder('data-comp-carpeta hidden aria-expanded="false"', 'Ver el folder del componente')}${admin ? `<button type="button" class="enc-switch" role="switch" aria-checked="false" aria-label="Crear o quitar el Excel" data-comp="${mod}" disabled><i></i></button>` : ''}</section>`;
  const archComp = {};   // por componente: { diseno, obra } con el Excel de cada fase (o null)
  const estadoComp = (mod, a, tipo = 'obra') => {   // a: el Excel de la fase que se ve ({ nombre, ruta }) o null si no existe
    const bar = $(`#comp-${mod}`), fol = $(`#cli-${mod}`); if (!bar) return;
    const arch = archComp[mod] || {}, SEL = mod === 'gantt' ? CRONO_SEL : PPTO_SEL;
    const deDiseno = tipo === 'obra' && !!arch.diseno;   // obra sin crear y con diseño: nace copiando el de diseño
    bar.classList.toggle('on', !!a);
    bar.querySelector('.comp-tit b').textContent = nomComp(mod, tipo);
    bar.querySelector('.sub').textContent = a ? (a.nombre ? a.nombre.replace(/\.[^.]+$/, '') : 'Activo') : deDiseno ? 'Sin crear · actívalo para pasar el diseño a obra' : 'Sin crear · actívalo para crear el Excel';
    const crear = async t => {
      const desde = t === 'obra' && arch.diseno ? 'diseno' : undefined;
      bar.querySelector('.sub').textContent = desde ? 'Pasando el diseño a obra…' : 'Creando el Excel desde la plantilla…';
      if (mod === 'gantt') await D.onedrive('gantt_excel', { encargo_id: e.id, crear: true, tipo: t, desde });
      else await D.presupuesto('pres_crear', { encargo_id: e.id, tipo: t, solo_archivo: true, desde });
      SEL.set(e.id, t); olvidarConteos(); ir();
    };
    // Diseño / Obra: muestra esa fase; Obra sin crear (con diseño) la crea copiando el de diseño, con un aviso antes.
    // Una vez en obra no se vuelve a diseño (Andrés, 30 dic 2026): Diseño queda desactivado.
    bar.querySelectorAll('[data-fase]').forEach(bt => {
      const t = bt.dataset.fase, on = t === tipo;
      bt.classList.toggle('activo', on); bt.setAttribute('aria-selected', String(on));
      const cerrado = t === 'diseno' && !!arch.obra;
      bt.disabled = cerrado; bt.title = cerrado ? 'El encargo ya está en obra: no se vuelve a diseño' : '';
      bt.onclick = async () => {
        if (on) return;
        if (t === 'obra' && !arch.obra && arch.diseno && admin) {
          if (!await dialogo(`¿Pasar ${mod === 'gantt' ? 'la programación' : 'el presupuesto'} a obra?\n\nEl ${nomComp(mod, 'obra')} nace como copia del ${nomComp(mod, 'diseno')}. Este paso no se puede deshacer: después ya no se vuelve a diseño. A los asociados del encargo les llega el aviso; al cliente, nada.`, { ok: 'Pasar a obra', peligro: true })) return;
          bar.querySelectorAll('[data-fase]').forEach(x => { x.disabled = true; });
          try { await crear('obra'); } catch (err) { alert(msg(err)); estadoComp(mod, a, tipo); bar.querySelectorAll('[data-fase]').forEach(x => { x.disabled = false; }); }
          return;
        }
        SEL.set(e.id, t); ir();
      };
    });
    // El folder del componente se ve siempre debajo (como en Programación); el ícono de la barra lleva a él
    const bc = bar.querySelector('[data-comp-carpeta]'); bc.hidden = !a;
    // Un solo «Publicar» (Andrés, 31 dic 2026): en la ventana se elige cliente o interno. La versión ya se ve en la tarjeta del
    // documento de abajo, así que la barra no la repite.
    const pub = bar.querySelector('.comp-pub');
    if (pub) {
      pub.hidden = !a;
      const botones = [...pub.querySelectorAll('button')];
      // Un documento vacío no se publica: cronograma sin actividades o presupuesto sin ítems con cantidad
      const vacioTxt = mod === 'gantt' ? 'Sin actividades para publicar' : 'Sin ítems con cantidad para publicar';
      const revisarVacio = async () => {
        const v = mod === 'gantt' ? !(await D.ganttTareas(e.id, tipo).catch(() => [1])).length : !!a?.vacio;
        botones.forEach(b => { b.disabled = v; b.title = v ? vacioTxt : ''; });
      };
      if (a) revisarVacio();
      if (mod === 'gantt') CRONO_CAMBIO.fn = () => { if (bar.isConnected) revisarVacio(); };
      pub.querySelector('[data-publicar]').onclick = () => modalPublicar({ e, mod, tipo, ctx, nombre: nomComp(mod, tipo), alCargar: () => { if (mod === 'presupuesto') ir(); } });
    }
    bc.onclick = () => { if (fol) { fol.hidden = false; if ('open' in fol) fol.open = true; fol.scrollIntoView({ behavior: 'smooth', block: 'start' }); } };
    const sw = bar.querySelector('[data-comp]'); if (!sw) return;
    sw.disabled = false; sw.setAttribute('aria-checked', String(!!a));
    sw.onclick = async () => {
      const nom = nomComp(mod, tipo);
      if (a && !confirm(`El Excel del ${nom} pasa a la carpeta de obsoletos del encargo (no se borra). ¿Quitarlo?`)) return;
      sw.disabled = true; sw.setAttribute('aria-checked', String(!a)); if (a) bar.querySelector('.sub').textContent = 'Pasando a obsoletos…';
      try {
        if (a) { await D.odAccion('obsoleto', { encargo_id: e.id, ruta: a.ruta }); olvidarConteos(); ir(); }
        else await crear(tipo);
      } catch (err) { alert(msg(err)); estadoComp(mod, a, tipo); }
    };
  };
  // Componente apagado en este encargo: no existe (un enlace viejo lleva al Inicio)
  if ((seccion === 'presupuesto' || seccion === 'gantt') && !modOn(e, seccion)) { location.replace(base); return; }
  if (esCliente && (seccion === 'presupuesto' || seccion === 'gantt')) return vistaPPCliente(ctx, pintar, web, listaCarpeta, seccion);
  if (seccion === 'gantt' && !modOn(e, 'gantt')) { location.replace(base); return; }   // componente apagado: no existe en este encargo
  if (seccion === 'gantt' && !D.MODO_DEMO) {
    // Equipo: la barra del componente (interruptor del Excel REGCRO), el cronograma si el Excel existe y el folder PROGRAMACIÓN
    // Arriba lo operativo (barra, documento y cronograma); abajo el folder PROGRAMACIÓN con la figura general de Folders
    // Una barra CRO con la opción Diseño / Obra; debajo, el cronograma de la fase elegida
    const arch = {};
    await Promise.all(['diseno', 'obra'].map(async t => { const r = await D.onedrive('visor', { encargo_id: e.id, modulo: 'gantt', tipo: t }).catch(() => null);
      const a = r?.archivo && /\.xlsx$/i.test(r.archivo.nombre) ? r.archivo : null; arch[t] = a ? { nombre: a.nombre, ruta: `${r.carpeta}/${a.ruta}` } : null; }));
    archComp.gantt = arch;
    const sel = arch.obra ? 'obra' : (CRONO_SEL.get(e.id) || 'diseno');   // en obra ya no se vuelve a diseño (Andrés, 30 dic 2026)
    await programacionExcel({ ...ctx, ganttTipo: sel }, h => { pintar(barraComp('gantt') + h + folderComp('gantt')); montarFolderComp('gantt'); }, a => estadoComp('gantt', a, sel));
    return;
  }
  // Presupuesto (equipo): el Excel interno del encargo se lee y se edita aquí; debajo, lo que ve el cliente en Documentos
  if (seccion === 'presupuesto' && interno) {
    // La barra del componente (interruptor del Excel REGPE), el presupuesto si el Excel existe y el folder PRESUPUESTO
    // Una barra PPTO con la opción Diseño / Obra; debajo, la tarjeta del documento de esa fase,
    // su presupuesto y el folder PRESUPUESTO con su contenido (igual que Programación)
    pintar(`${barraComp('presupuesto')}<div id="ppto-doc"></div><section class="panel ppto" id="ppto"></section>${folderComp('presupuesto')}`);
    montarFolderComp('presupuesto');
    const arch = {};
    await Promise.all(['diseno', 'obra'].map(async t => { arch[t] = (await D.presupuesto('pres_archivo', { encargo_id: e.id, tipo: t }).catch(() => null))?.archivo || null; }));
    archComp.presupuesto = arch;
    const sel = arch.obra ? 'obra' : (PPTO_SEL.get(e.id) || 'diseno');   // en obra ya no se vuelve a diseño (Andrés, 30 dic 2026)
    const aRuta = a => a && { nombre: a.nombre, ruta: a.ruta || `PRESUPUESTO/${a.nombre}`, vacio: !!a.vacio };   // cada fase en su carpeta
    const docCard = a => { const c = $('#ppto-doc'); if (!c) return; if (!a) { c.innerHTML = ''; return; }
      const v = (String(a.nombre).replace(/\.[^.]+$/, '').match(/(?:^|[_\s-])v(\d{1,3})$/i) || [, '1'])[1];
      c.innerHTML = `<section class="panel visor-cab pp-doc"><div class="pp-ver sin-borde"><span class="pp-v">v${String(v).padStart(2, '0')}</span><span class="pp-vn"><b>${esc(a.nombre.replace(/\.[^.]+$/, ''))}</b> Actualizado ${a.fecha ? fecha(String(a.fecha).slice(0, 10)) : ''} · lo que cambies aquí queda en el Excel</span></div>${a.web ? `<a class="acc-folder" href="${esc(a.web)}" target="_blank" rel="noopener" title="Abrir en Excel" aria-label="Abrir en Excel">${ico('excel')}</a>` : ''}</section>`;
      // La versión es la del último guardado en el Drive (Publicar cliente / interno); sin guardados, la del nombre del Excel
      D.presupuesto('version_actual', { encargo_id: e.id, modulo: 'presupuesto', tipo: sel }).then(r => { const b = c.querySelector('.pp-v'); if (b && r?.version?.v) b.textContent = r.version.v; }).catch(() => {});
      const bg = document.createElement('button'); bg.type = 'button'; bg.className = 'btn sec mini'; bg.textContent = 'Guardar';
      bg.title = bg.ariaLabel = 'Guardar el Excel en la misma versión o como nueva versión';
      bg.onclick = async () => { const g = await guardarVersion({ e, mod: 'presupuesto', tipo: sel, v: c.querySelector('.pp-v')?.textContent }); if (g) { const b = c.querySelector('.pp-v'); if (b) b.textContent = g.v; const n = c.querySelector('.pp-vn b'); if (n) n.textContent = g.nombre.replace(/\.[^.]+$/, ''); } };
      c.querySelector('.visor-cab')?.insertBefore(bg, c.querySelector('.visor-cab > a.acc-folder'));
    };
    montarPresupuesto(ctx, $('#ppto'), { bajarBase64, tipo: sel, alArchivo: a => { estadoComp('presupuesto', aRuta(a), sel); docCard(a); } });
    return;
  }

  if (M.VISTAS[seccion]) {
    const conWeb = web[seccion] > 0;
    const v = conWeb ? await M.VISTAS[seccion](ctx) : null;
    const conOd = interno && FUENTES[seccion];
    pintar((conOd ? '<section class="panel od" id="od"></section>' : '') + (v ? v.html : conOd ? '' : `<div class="vacio">Todavía no hay documentos en este módulo.</div>`));
    if (v?.montar) v.montar();
    if (conOd) panelOneDrive($('#od'), e, FUENTES[seccion], { titulo: 'Documentos en OneDrive' });
    return;
  }
  location.hash = base;
}

// ---------------- Finanzas del encargo ----------------
async function finanzasEncargo(ctx, movs, valor, pintar, plan, prop) {
  const { e, admin } = ctx;
  const edita = admin || ctx.s.facturacion || ctx.esEquipo;   // el asociado administra las finanzas de ESTE encargo (nada general ni de otros)
  const opMov = ctx.esEquipo && !admin && !ctx.s.facturacion ? { encargoFijo: e } : undefined;
  const [cats, encs] = await Promise.all([D.finCategorias(), D.encargos()]);
  const de = t => movs.filter(x => x.tipo === t);
  const suma = l => l.reduce((a, x) => a + Number(x.valor), 0);
  const ings = de('ingreso'), gass = de('gasto');
  const rec = suma(ings), gas = suma(gass), V = valor.total;
  // Gastos por categoría y subcategoría (las de MONAI)
  const grupos = {};
  gass.forEach(x => { const c = x.categoria?.nombre || 'Sin categoría'; const sc = x.subcategoria || 'Sin subcategoría'; (grupos[c] ||= { total: 0, subs: {} }).total += Number(x.valor); grupos[c].subs[sc] = (grupos[c].subs[sc] || 0) + Number(x.valor); });
  const ordenG = Object.entries(grupos).sort((a, b) => b[1].total - a[1].total);
  const tabla = (l, tipo) => l.length ? `<div class="tabla-cont"><table class="t-compacta t-fin-enc"><thead><tr><th>Fecha</th><th>Concepto</th><th class="num">Valor</th></tr></thead><tbody>
      ${l.map(x => `<tr class="${edita ? 'clic' : ''}" data-mov="${x.id}"><td>${fecha(x.fecha)}</td><td>${esc(x.descripcion || '')}<span class="sub fin-fecha">${fecha(x.fecha)}</span><span class="sub fin-det">${tipo === 'gasto' ? esc([x.categoria?.nombre, x.subcategoria].filter(Boolean).join(' · ')) : esc(x.medio || '')}</span></td>
        <td class="num ${x.tipo}">${x.tipo === 'ingreso' ? '+' : '−'}&nbsp;${cop(x.valor)}</td></tr>`).join('')}
      <tr class="total"><td></td><td>Total</td><td class="num">${cop(suma(l))}</td></tr></tbody></table></div>`
    : `<p class="sub">${tipo === 'gasto' ? 'Sin gastos asignados a este encargo.' + (edita ? (opMov ? ' Agrégalo con «+ Gasto».' : ' En Finanzas, al registrar o editar un gasto, elige «Pertenece a» este encargo; o agrégalo aquí.') : '') :'Sin ingresos registrados para este encargo.'}</p>`;
  // Ingresos y Gastos se despliegan: cerrados muestran el total y cuántos movimientos hay (pedido de Andrés, 25 dic 2026)
  const plegable = (tipo, l, boton) => `<details class="panel fin-pleg"><summary class="od-cab"><h3 class="${tipo === 'ingreso' ? 'tit-ing' : 'tit-gas'}">${tipo === 'ingreso' ? 'Ingresos' : 'Gastos'}</h3>
      <span class="fin-pleg-res"><b>${cop(suma(l))}</b><span class="sub">${l.length} movimiento${l.length === 1 ? '' : 's'}</span></span>${boton}<span class="fin-pleg-ico" aria-hidden="true"></span></summary>${tabla(l, tipo)}</details>`;
  const html = `
    <div class="kpis">
      ${kpi('Recibido', cop(rec), V ? `${pct(rec / V)} de ${cop(V)}` : 'Ingresos del encargo', V ? Math.min(1, rec / V) : undefined)}
      ${kpi('Por cobrar', !V ? '—' : rec >= V ? cop(0) : e.pagado_total ? 'Saldado' : cop(V - rec), !V ? '' : rec < V && e.pagado_total ? 'Dado por saldado a mano, sin abono registrado' : plan?.sigue ? `${nombreCuota(plan.sigue)} · ${plan.sigue.hito || ''}` : 'Valor menos lo recibido')}
      ${kpi('Gastos del encargo', cop(gas), rec ? `${pct(gas / rec)} de lo recibido` : `${gass.length} gasto${gass.length === 1 ? '' : 's'}`, rec ? Math.min(1, gas / rec) : undefined)}
      ${kpi('Utilidad actual', cop(rec - gas), 'Lo recibido menos los gastos')}
      ${kpi('Utilidad estimada', V ? cop(V - gas) : '—', V ? 'Al final: valor del encargo menos los gastos de hoy' : 'Falta el valor del encargo')}
    </div>
    ${plan && V ? panelPlan(plan, { admin: admin || ctx.esEquipo, codigoProp: prop?.codigo, folder: admin || ctx.esEquipo ? '<div class="od pp-od" id="od"></div>' : '' }) : ''}
    ${ordenG.length ? `<section class="panel"><h3>Gastos por categoría</h3>
      <div class="gastos-cat">${ordenG.map(([c, g]) => `<div class="gc-fila"><div class="gc-cab"><span class="mov-ico gasto">${icoCatF(c)}</span><b>${esc(c)}</b><span class="num">${cop(g.total)}</span></div>
        <div class="gc-barra"><i style="width:${gas ? g.total / gas * 100 : 0}%"></i></div>
        ${(subs => subs.length ? `<div class="gc-subs">${subs.map(([n, v]) => `<span>${esc(n)} <b>${cop(v)}</b></span>`).join('')}</div>` : '')(Object.entries(g.subs).filter(([n]) => n !== c).sort((a, b) => b[1] - a[1]))}</div>`).join('')}</div></section>` : ''}
    <div class="dos">
      ${plegable('ingreso', ings, edita ? `<button class="btn sec mini" data-nuevo="ingreso">${ico('mas')}Ingreso</button>` : '')}
      ${plegable('gasto', gass, edita ? `<button class="btn sec mini" data-nuevo="gasto">${ico('mas')}Gasto</button>` : '')}
    </div>
    ${(admin || ctx.esEquipo) && !(plan && V) ? '<section class="panel od" id="od"></section>' : ''}
    ${admin || ctx.esEquipo ? panelTrazabilidad(e) : ''}`;
  pintar(html);
  armarTrazabilidad(e);
  document.querySelectorAll('[data-nuevo]').forEach(b => b.onclick = ev => { ev.preventDefault(); modalMov({ tipo: b.dataset.nuevo, fecha: iso(new Date()), encargo_id: e.id }, cats, encs, ir, undefined, opMov); });
  if (edita) document.querySelectorAll('[data-mov]').forEach(tr => tr.onclick = () => modalMov(movs.find(x => x.id === tr.dataset.mov), cats, encs, ir, undefined, opMov));
  // Plan de pagos: «Cuenta de cobro» abre el flujo de siempre con el valor y el hito de la cuota; editar cambia % e hitos
  document.querySelectorAll('[data-cobrar]').forEach(b => b.onclick = () => { const c = plan.cuotas.find(x => x.codigo === b.dataset.cobrar); if (c) modalCuentaCobro(e, c, plan); });
  const ppE = $('#pp-editar'); if (ppE) ppE.onclick = () => modalEditarPlan(e, plan, ir);
  // Cuenta de cobro de cada cuota: elegir la cuota que cobra (o «Sin cuota») la asocia y el plan se rehace
  document.querySelectorAll('[data-cc-cuota]').forEach(sel => sel.onchange = async () => {
    const cc = plan.ccs.find(x => String(x.numero) === sel.dataset.ccCuota); if (!cc) return;
    sel.disabled = true;
    try { await asociarCuentaCobro(e.id, plan, sel.value, cc); ir(); } catch (err) { alert(msg(err)); sel.disabled = false; }
  });
  // Cuentas de cobro en una sola sección: título · «+ Nueva cuenta de cobro» · folder, y la lista debajo (Andrés, 25 dic 2026)
  if (admin || ctx.esEquipo) {
    const od = $('#od');
    const accion = !admin ? '' : e.pagado_total ? '<span class="sub">Encargo pagado</span>'
      : `<button class="btn sec mini" id="cc-nueva">${ico('mas')}Nueva cuenta de cobro</button>`;
    od.addEventListener('click', ev => { if (ev.target.closest('#cc-nueva')) modalCuentaCobro(e); });
    panelOneDrive(od, e, FUENTES.finanzas, { titulo: 'Cuentas de cobro', legales: admin, accion });
  }
}

// ---------------- Trazabilidad del cliente: PDF armado con lo registrado en el portal (siempre al día) ----------------
// Ingresos y costos de inversión (honorarios de las propuestas + adicionales) de TODOS los encargos del mismo cliente.
const panelTrazabilidad = e => `<section class="panel traz"><div class="od-cab"><h3>Trazabilidad</h3><span class="sub">Informe con los ingresos y adicionales de todos los encargos de ${esc(e.cliente?.nombre || 'este cliente')}</span><button type="button" class="btn sec mini" data-traz>Informe de trazabilidad</button></div></section>`;
function armarTrazabilidad(e) {
  document.querySelectorAll('[data-traz]').forEach(b => b.onclick = () => modalTrazabilidad(e));
}
// Informe de trazabilidad (Andrés, 31 dic 2026): solo cuando se pide, nunca solo. La misma ventana de Publicar del presupuesto
// y la programación: «Generar PDF» lo arma y lo deja en LEGALES / 02 ADENDAS (sin descargarlo), y el ícono de envío lo manda
// al cliente después de mostrar el correo.
async function modalTrazabilidad(e) {
  const admin = await D.esAdmin().catch(() => false);   // solo administración envía al cliente
  const fondo = document.createElement('div'); fondo.className = 'modal-fondo';
  const $f = s => fondo.querySelector(s);
  const cerrar = () => { fondo.remove(); removeEventListener('hashchange', cerrar); };
  addEventListener('hashchange', cerrar);
  const fila = (k, txt, btn) => `<div class="pub-fila" data-fila="${k}"><p>${txt}</p>${btn}</div>`;
  fondo.innerHTML = `<div class="modal modal-ajustes modal-publicar" role="dialog" aria-label="Informe de trazabilidad">
    <div class="aj-cab"><div><h2>Informe de trazabilidad</h2><p class="sub">${esc(e.cliente?.nombre || 'Cliente')} · ${esc(e.nombre)}</p></div>${btnIco('x', 'Cerrar', 'id="traz-cerrar"')}</div>
    <div class="pub-filas">
      ${fila('pdf', `Arma el PDF con los ingresos y adicionales de todos los encargos del cliente y lo guarda en LEGALES / 02 ADENDAS.<span class="sub" data-traz-pdf></span>`, `<button type="button" class="btn sec" data-paso="pdf">Generar PDF</button>`)}
      ${admin ? fila('enviar', 'Abre el correo para revisarlo y enviarlo desde proyectos@regenerativo.co.', btnIco('enviar', 'Enviar el informe al cliente', 'data-paso="enviar"')) : ''}
    </div></div>`;
  document.body.appendChild(fondo);
  fondo.onclick = ev => { if (ev.target === fondo) cerrar(); };
  $f('#traz-cerrar').onclick = cerrar;
  let hecho = null;   // { nombre, web, base64 } del PDF generado en esta ventana
  const generar = async () => {
    if (hecho) return hecho;
    hecho = await conLimite(D.trazabilidadPDF(e.id), 120000);
    $f('[data-traz-pdf]').innerHTML = ` Guardado: ${esc(hecho.nombre)}${hecho.web ? ` · <a class="lv-link" href="${esc(hecho.web)}" target="_blank" rel="noopener">Abrir en el Drive</a>` : ''}`;
    return hecho;
  };
  const pasos = {
    pdf: async () => { await generar(); },
    enviar: async () => { const r = await generar(); const m = await ventanaEnvio({ encargo_id: e.id, documento: 'Informe de trazabilidad', nombre: r.nombre }, r.base64); if (m) cerrar(); return m; },
  };
  fondo.querySelectorAll('[data-paso]').forEach(b => b.onclick = async () => {
    const t = b.innerHTML; b.disabled = true; if (!b.classList.contains('ico')) b.textContent = 'Armando PDF…';
    try { const m = await pasos[b.dataset.paso](); if (m) alert(m); } catch (err) { alert('No se pudo: ' + msg(err)); }
    b.disabled = false; b.innerHTML = t;
  });
}

// ---------------- Cuenta de cobro: formulario corto; el documento se arma en el servidor ----------------
async function modalCuentaCobro(e, cuota = null, plan = null) {
  const fondo = document.createElement('div'); fondo.className = 'modal-fondo';
  fondo.innerHTML = `<form class="modal" id="fcc" style="max-width:560px"><h2>Nueva cuenta de cobro</h2><p class="sub" id="cc-sub">Cargando los datos del encargo…</p>
    <div class="campos-cc" hidden>
      <label>Concepto<textarea name="concepto" rows="3" required></textarea></label>
      <label>Valor (COP)<input name="valor" inputmode="numeric" required placeholder="Ej.: 2.200.000"></label>
      <label>Fecha<input type="date" name="fecha" lang="es-CO" value="${iso(new Date())}"></label>
      <p class="sub" style="margin:14px 0 4px">Datos del cliente (lo que cambies queda guardado en su ficha; ninguno es obligatorio: lo vacío sale con «—»)</p>
      <label>Documento (NIT o C.C.)<input name="documento"></label>
      <label>Correo<input name="email" type="email"></label>
      <label>Teléfono<input name="telefono"></label>
      <label>Dirección<input name="direccion"></label>
    </div>
    <div class="aviso" id="cc-aviso"></div>
    <div class="pie-modal"><button class="btn" type="submit" disabled>Generar Word y PDF</button><button type="button" class="btn sec" id="cc-manual" disabled>Solo el Word, lo termino a mano</button><button type="button" class="btn sec" id="cc-cancelar">Cancelar</button></div>
    <p class="sub cc-nota">A mano: se crea el Word con el membrete y lo que alcances a llenar aquí; lo terminas en Word y el PDF y el valor se actualizan solos en el portal (cada hora).</p></form>`;
  document.body.appendChild(fondo);
  const f = $('#fcc', fondo), av = t => { $('#cc-aviso', fondo).textContent = t; };
  $('#cc-cancelar', fondo).onclick = () => fondo.remove();
  const sep = v => String(v).replace(/\D/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  // Concepto sugerido: «60 % del encargo …: para iniciar el proyecto, según la propuesta …»; el % y el momento salen del valor
  const MOMENTOS = { 60: 'para iniciar el proyecto', 30: 'entrega de la Etapa 2 – Anteproyecto', 10: 'entrega final del proyecto – Documentación técnica' };
  let hon = 0;
  f.valor.addEventListener('input', () => {
    f.valor.value = sep(f.valor.value);
    const v = Number(f.valor.value.replace(/\D/g, '')); const pct = hon && v ? Math.round(v / hon * 100) : 0;
    const m = f.concepto.value.match(/^(\[PORCENTAJE\]|\d{1,3}) % del encargo (.+?): (.+?), según la propuesta/);
    if (m && MOMENTOS[pct]) f.concepto.value = f.concepto.value.replace(m[0], `${pct} % del encargo ${m[2]}: ${MOMENTOS[pct]}, según la propuesta`);
  });
  try {
    const d = await D.cuentaCobro({ accion: 'datos', encargo_id: e.id });
    hon = Number(d.honorarios) || 0; f.concepto.value = d.concepto || '';
    if (d.pagado) { $('#cc-sub', fondo).textContent = 'Este encargo ya está pagado: no lleva más cuentas de cobro.'; return; }
    $('#cc-sub', fondo).textContent = `Será la cuenta de cobro No. ${d.numero} de ${e.nombre}.`;
    ['documento', 'email', 'telefono', 'direccion'].forEach(k => { f[k].value = d.cliente?.[k] || ''; });
    $('.campos-cc', fondo).hidden = false; f.querySelector('[type=submit]').disabled = false; $('#cc-manual', fondo).disabled = false; f.concepto.focus();
    // Desde el plan de pagos: el valor de la cuota (el concepto se ajusta solo con el %) y, si no hay concepto, el hito
    if (cuota?.valor) { f.valor.value = String(cuota.falta || cuota.valor); f.valor.dispatchEvent(new Event('input')); if (!f.concepto.value.trim()) f.concepto.value = `${nombreCuota(cuota)}${cuota.pct != null ? ` (${Number(cuota.pct)} %)` : ''} del encargo ${e.nombre}: ${cuota.hito || ''}`; }
  } catch (err) { $('#cc-sub', fondo).textContent = msg(err); return; }
  const generar = async manual => {
    const valor = Number(f.valor.value.replace(/\D/g, ''));
    if (!manual && !f.concepto.value.trim()) return av('Escribe el concepto.');
    if (!manual && /\[[^\]]*[A-ZÁÉÍÓÚ]{2}[^\]]*\]/.test(f.concepto.value)) return av('Completa en el concepto lo que sigue entre corchetes (o bórralo).');
    if (!manual && !valor) return av('Escribe el valor a cobrar.');
    const b = manual ? $('#cc-manual', fondo) : f.querySelector('[type=submit]'); const t0 = b.textContent;
    f.querySelectorAll('.pie-modal button').forEach(x => { x.disabled = true; }); b.textContent = 'Generando…'; av('');
    try {
      const r = await D.cuentaCobro({ accion: 'crear', manual, encargo_id: e.id, concepto: f.concepto.value.trim(), valor, fecha: f.fecha.value,
        cliente: { documento: f.documento.value.trim(), email: f.email.value.trim(), telefono: f.telefono.value.trim(), direccion: f.direccion.value.trim() } });
      // Creada desde una cuota: queda asociada a esa cuota en el plan de pagos («Cuenta de cobro enviada»)
      if (cuota && plan) await asociarCuentaCobro(e.id, plan, cuota.codigo, { numero: r.numero, nombre: r.nombre, valor, fecha: f.fecha.value }).catch(() => {});
      const faltan = (r.faltan || []).length ? ` Llena en el Word ${(r.faltan || []).map(x => x.slice(1, -1).toLowerCase()).join(', ')}: el portal no guarda esos datos.` : '';
      f.innerHTML = r.manual
        ? `<h2>Cuenta de cobro No. ${esc(r.numero)} en Word</h2><p class="sub">Quedó en LEGALES / 04 CUENTAS DE COBRO como «${esc(r.nombre)}».${esc(faltan)} Termínala en Word: cuando la guardes completa, el portal arma el PDF con la letra de regenerativo y registra el valor (en máximo una hora, o ya con «Actualizar PDF»).</p>
        <div class="pie-modal"><a class="btn" href="${esc(r.word)}" target="_blank" rel="noopener">Abrir Word</a><button type="button" class="btn sec" id="cc-ok">Cerrar</button></div>`
        : `<h2>Cuenta de cobro No. ${esc(r.numero)} lista</h2><p class="sub">Quedó en LEGALES / 04 CUENTAS DE COBRO como «${esc(r.nombre)}». Si la ajustas en Word, el PDF se actualiza solo.</p>
        <div class="pie-modal"><a class="btn" href="${esc(r.pdf)}" target="_blank" rel="noopener">Ver PDF</a><a class="btn sec" href="${esc(r.word)}" target="_blank" rel="noopener">Abrir Word</a><button type="button" class="btn sec" id="cc-ok">Cerrar</button></div>`;
      $('#cc-ok', fondo).onclick = () => { fondo.remove(); docsCreados(e); };
    } catch (err) { f.querySelectorAll('.pie-modal button').forEach(x => { x.disabled = false; }); b.textContent = t0; av(msg(err)); }
  };
  f.onsubmit = ev => { ev.preventDefault(); generar(false); };
  $('#cc-manual', fondo).onclick = () => generar(true);
}

// ---------------- Informe desde Coordinación: un toque, en la carpeta de esa coordinación ----------------
const INFORME_DE = { informes: ['admin', 'Informe administrativo', 'COOR _ ADMIN / 00 INFORMES ADMIN'], obra: ['obra', 'Informe de obra', 'COOR _ OBRA / 00 INFORMES OBRA'], tecnica: ['tecnica', 'Informe técnico', 'COOR _ TÉCNICA / 00 INFORMES TÉCNICOS'] };
// Sin «sub» (botón «Informe» del Inicio) lo primero es elegir el tipo: Obra, Técnico o Administrativo; cada uno va a su carpeta de Coordinación
function modalInforme(e, sub, alCrear) {
  const elegir = !sub; let k = sub || (e.tiene_obra ? 'obra' : 'tecnica');
  const TIPOS_INF = [['obra', 'Obra'], ['tecnica', 'Técnico'], ['informes', 'Administrativo'], ['trazabilidad', 'Trazabilidad']];
  const fondo = document.createElement('div'); fondo.className = 'modal-fondo';
  fondo.innerHTML = `<form class="modal" style="max-width:520px"><h2>${elegir ? 'Nuevo informe' : INFORME_DE[k][1]}</h2>
    ${elegir ? `<label>Tipo de informe<select name="tipo">${TIPOS_INF.map(([v, t]) => `<option value="${v}" ${v === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>` : ''}
    <p class="sub">Se crea el Word REGIN con los datos del encargo y el número siguiente, en <span data-carpeta-inf>${esc(INFORME_DE[k][2])}</span>. Lo terminas en Word y el PDF se arma solo.</p>
    <label>Tema (opcional)<input name="asunto" maxlength="80" placeholder="Ej.: Avance semana 3" autocomplete="off"></label>
    <div class="aviso" data-av></div>
    <div class="pie-modal"><button class="btn" type="submit">Crear informe</button><button type="button" class="btn sec" data-cerrar>Cancelar</button></div></form>`;
  document.body.appendChild(fondo);
  const f = fondo.querySelector('form'), av = t => { fondo.querySelector('[data-av]').textContent = t; };
  // Trazabilidad no es un Word: abre su propia ventana (Generar PDF / enviar al cliente)
  if (f.tipo) f.tipo.onchange = () => { if (f.tipo.value === 'trazabilidad') { fondo.remove(); return modalTrazabilidad(e); } k = f.tipo.value; fondo.querySelector('[data-carpeta-inf]').textContent = INFORME_DE[k][2]; };
  fondo.querySelector('[data-cerrar]').onclick = () => fondo.remove();
  setTimeout(() => f.asunto.focus(), 50);
  f.onsubmit = async ev => {
    ev.preventDefault();
    const b = f.querySelector('[type=submit]'); b.disabled = true; b.textContent = 'Creando…'; av('');
    try {
      const area = INFORME_DE[k][0];
      const r = await D.docsWord('crear', { encargo_id: e.id, tipo: 'informe', area, asunto: f.asunto.value.trim() });
      const falta = (r.faltan || []).length ? ` Quedan ${r.faltan.length} campos entre corchetes por llenar.` : '';
      f.innerHTML = `<h2>Informe listo</h2><p class="sub">«${esc(r.nombre)}» quedó en ${esc(r.carpeta.replace(/\//g, ' / '))}.${esc(falta)}</p>
        <div class="pie-modal"><a class="btn" href="${esc(r.web)}" target="_blank" rel="noopener">Abrir en Word</a><button type="button" class="btn sec" data-ok>Cerrar</button></div>`;
      f.querySelector('[data-ok]').onclick = () => { fondo.remove(); if (alCrear) alCrear(); };
    } catch (err) { b.disabled = false; b.textContent = 'Crear informe'; av(msg(err)); }
  };
}

// ---------------- Otros documentos (Andrés, 1 ene 2027): Acta, Adenda y Carta desde su plantilla, y Enviar con la ventana editable ----------------
// Acta (REGAC) y Carta (REGCT) quedan en COOR _ ADMIN; la Adenda (REGAD) en LEGALES / 02 ADENDAS. Nada sale al cliente hasta tocar Enviar.
const OTROS_DOCS = [['acta', 'Acta', 'REGAC', 'COOR _ ADMIN'], ['adenda', 'Adenda', 'REGAD', 'LEGALES / 02 ADENDAS'], ['carta', 'Carta', 'REGCT', 'COOR _ ADMIN']];
const OTROS_CARPETAS = ['COOR _ ADMIN', 'LEGALES/02 ADENDAS', 'LEGALES/03 ACTAS DE ENTREGA'];
const otroDe = n => ({ AC: 'Acta', AD: 'Adenda', CT: 'Carta' })[(String(n).match(/^(?:\d{6}_)?REG(AC|AD|CT)_/i) || [])[1]?.toUpperCase()] || '';
function modalOtrosDocs(e, alCrear) {
  const fondo = document.createElement('div'); fondo.className = 'modal-fondo';
  fondo.innerHTML = `<div class="modal modal-otros" role="dialog" aria-label="Otros documentos">
    <form id="fod"><h2>Otros documentos</h2>
      <p class="sub">Se crea el Word desde su plantilla de regenerativo con los datos del encargo; lo que falte queda entre corchetes para terminarlo en Word. Cuando lo guardes completo, el PDF se arma solo.</p>
      <label>Documento<select name="tipo">${OTROS_DOCS.map(([k, n, c, d]) => `<option value="${k}">${n} · ${c}</option>`).join('')}</select></label>
      <label data-od-sub>Acta de<select name="subtipo"><option value="ENTREGA">Entrega</option><option value="INICIO">Inicio</option><option value="REUNIÓN">Reunión</option></select></label>
      <label data-od-asunto><span></span><input name="asunto" maxlength="80" autocomplete="off"></label>
      <p class="sub" data-od-dest></p>
      <div class="aviso" data-av></div>
      <div class="pie-modal"><button class="btn" type="submit">Crear Word</button><button type="button" class="btn sec" data-cerrar>Cerrar</button></div>
    </form>
    <section class="otros-env"><h3>Enviar al cliente</h3><p class="sub">Actas, adendas y cartas del encargo. Salen en PDF por la ventana de envío; nada sale hasta que tocas Enviar.</p><div data-od-lista><p class="sub">Buscando documentos…</p></div><div class="aviso" data-av2></div></section></div>`;
  document.body.appendChild(fondo);
  const f = fondo.querySelector('#fod'), av = t => { const x = f.querySelector('[data-av]'); if (x) x.textContent = t; }, av2 = t => { fondo.querySelector('[data-av2]').textContent = t; };
  const cerrar = () => fondo.remove();
  f.querySelector('[data-cerrar]').onclick = cerrar;
  fondo.onclick = ev => { if (ev.target === fondo) cerrar(); };
  const ver = (sel, si) => { const x = fondo.querySelector(sel); x.hidden = !si; x.style.display = si ? '' : 'none'; };
  const elegir = () => {
    const t = OTROS_DOCS.find(x => x[0] === f.tipo.value); av('');
    ver('[data-od-sub]', t[0] === 'acta'); ver('[data-od-asunto]', t[0] !== 'acta');
    fondo.querySelector('[data-od-asunto] span').textContent = t[0] === 'carta' ? 'Asunto de la carta' : 'Asunto de la adenda (opcional)';
    fondo.querySelector('[data-od-dest]').textContent = `Queda en ${t[3]} como AAMMDD_${t[2]}_…_v01.`;
  };
  f.tipo.onchange = elegir; elegir();
  f.onsubmit = async ev => {
    ev.preventDefault();
    if (f.tipo.value === 'carta' && !f.asunto.value.trim()) return av('Escribe el asunto de la carta.');
    const b = f.querySelector('[type=submit]'); b.disabled = true; b.textContent = 'Creando…'; av('');
    try {
      const acta = f.tipo.value === 'acta';
      const r = await D.docsWord('crear', { encargo_id: e.id, tipo: f.tipo.value, asunto: acta ? '' : f.asunto.value.trim(), subtipo: acta ? f.subtipo.value : '' });
      const falta = (r.faltan || []).length ? ` Quedan ${r.faltan.length} campos entre corchetes por llenar.` : '';
      f.innerHTML = `<h2>Word listo</h2><p class="sub">«${esc(r.nombre)}» quedó en ${esc(String(r.carpeta).replace(/\//g, ' / '))}.${esc(falta)} Termínalo en Word: el PDF se arma solo cuando lo guardes completo, y desde aquí lo envías.</p>
        <div class="pie-modal"><a class="btn" href="${esc(r.web)}" target="_blank" rel="noopener">Abrir en Word</a><button type="button" class="btn sec" data-ok>Cerrar</button></div>`;
      f.querySelector('[data-ok]').onclick = cerrar;
      if (alCrear) alCrear();
      listar();
    } catch (err) { b.disabled = false; b.textContent = 'Crear Word'; av(msg(err)); }
  };
  // Lista para enviar: el PDF si ya está armado; si no, el Word (se convierte a PDF al enviarlo)
  const caja = fondo.querySelector('[data-od-lista]');
  async function listar() {
    if (D.MODO_DEMO) { caja.innerHTML = '<p class="sub">Disponible con la cuenta real.</p>'; return; }
    const res = await Promise.all(OTROS_CARPETAS.map(c => D.onedrive('explorar', { encargo_id: e.id, ruta: c })
      .then(r => (r.items || []).filter(a => !a.carpeta && otroDe(a.nombre) && /\.(docx|pdf)$/i.test(a.nombre) && !/TRAZABILIDAD/i.test(a.nombre)).map(a => ({ ...a, ruta: `${c}/${a.nombre}` }))).catch(() => [])));
    const porBase = new Map();
    for (const a of res.flat()) { const k = a.nombre.replace(/\.[^.]+$/, '').toUpperCase(); if (!porBase.has(k) || /\.pdf$/i.test(a.nombre)) porBase.set(k, a); }
    const l = [...porBase.values()].sort((a, b) => b.nombre.localeCompare(a.nombre)).slice(0, 15);
    if (!fondo.isConnected) return;
    caja.innerHTML = l.length ? `<div class="od-lista prop-docs">${l.map((a, i) => `<div class="od-fila"><div class="od-nom"><b>${esc(a.nombre.replace(/\.[^.]+$/, ''))}</b><span class="sub">${otroDe(a.nombre)} · ${/\.pdf$/i.test(a.nombre) ? 'PDF' : 'Word, sale en PDF'}</span></div>
      <div class="od-acc">${a.web ? enlaceFolder(esc(a.web), 'Abrir en OneDrive') : ''}<button type="button" class="btn sec mini" data-od-env="${i}">Enviar</button></div></div>`).join('')}</div>`
      : '<p class="sub">Todavía no hay actas, adendas ni cartas en este encargo.</p>';
    caja.querySelectorAll('[data-od-env]').forEach(b => b.onclick = async () => {
      const a = l[+b.dataset.odEnv], pdf = !/\.pdf$/i.test(a.nombre); b.disabled = true; b.textContent = 'Preparando…'; av2('');
      try {
        const r = await D.onedrive('archivo_encargo', { encargo_id: e.id, carpeta: '', ruta: a.ruta, pdf });
        await ventanaEnvio({ encargo_id: e.id, documento: otroDe(a.nombre), version: (a.nombre.match(/_(v\d{2})\./i) || [])[1] || '', nombre: r.nombre }, r.base64);
      } catch (err) { av2(msg(err)); } finally { b.disabled = false; b.textContent = 'Enviar'; }
    });
  }
  listar();
}

// ---------------- Documento legal nuevo: se arma el Word desde la plantilla y se termina a mano ----------------
// Cada tipo sale de su propia plantilla REG (tabla de códigos de regenerativo):
// [clave, nombre en la lista, tipo para el servidor, código REG, campo de asunto]
// Contratos, otrosí y confidencialidad: su plantilla de REG  I  GESTION DOCUMENTAL/CONTRATOS (por el código). Los demás: su plantilla propia.
const TIPOS_DOC = [
  ['adenda', 'Adenda', 'adenda', 'REGAD', 'Asunto de la adenda'], ['acta', 'Acta', 'acta', 'REGAC', ''], ['informe', 'Informe', 'informe', 'REGIN', 'Tema del informe'],
  ['carta', 'Carta', 'carta', 'REGCT', 'Asunto de la carta'], ['cuenta', 'Cuenta de cobro', 'cuenta', 'REGCC', ''],
  ['cd', 'Contrato de diseño', 'contrato', 'REGCD', ''], ['co', 'Contrato de obra', 'contrato', 'REGCO', ''], ['sb', 'Contrato con contratista', 'contrato', 'REGSB', ''],
  ['ps', 'Contrato de prestación de servicios', 'contrato', 'REGPS', ''], ['jv', 'Contrato joint venture', 'contrato', 'REGJV', ''],
  ['ot', 'Otrosí', 'contrato', 'REGOT', ''], ['nd', 'Acuerdo de confidencialidad', 'contrato', 'REGND', '']];
const PLANTILLA_PROPIA = { REGAD: 'REGAD_2XXXX_PLANTILLA ADENDA', REGAC: 'REGAC_2XXXX_PLANTILLA ACTA', REGIN: 'REGIN_2XXXX_PLANTILLA INFORME', REGCT: 'REGCT_2XXXX_PLANTILLA CARTA', REGCC: 'REGCC_2XXXX_PLANTILLA CUENTA DE COBRO' };
const DOCS_NUEVOS = ['adenda', 'acta', 'informe', 'carta'];
async function modalNuevoDoc(e, alCrear) {
  const fondo = document.createElement('div'); fondo.className = 'modal-fondo';
  fondo.innerHTML = `<form class="modal" id="fnd" style="max-width:560px"><h2>Nuevo documento</h2>
    <p class="sub">Se crea el Word en su carpeta desde la plantilla de regenerativo, con los datos del encargo ya puestos; lo que falte queda entre corchetes para terminarlo en Word. Cuando lo guardes completo, el portal arma el PDF con la letra de regenerativo (en máximo una hora); el cliente ve solo el PDF de LEGALES. Los contratos internos (contratista, prestación de servicios, joint venture) van a ADMIN _ ASOCIADOS, que el cliente no ve.</p>
    <label>Tipo<select name="tipo">${TIPOS_DOC.map(([k, n, , c]) => `<option value="${k}">${n} · ${c}</option>`).join('')}</select></label>
    <label class="nd-sub" hidden>Acta de<select name="subtipo"><option value="ENTREGA">Entrega</option><option value="INICIO">Inicio</option><option value="REUNIÓN">Reunión</option></select></label>
    <label class="nd-asunto" hidden><span></span><input name="asunto" maxlength="80"></label>
    <p class="nd-pl"><span class="nd-pl-k">Plantilla</span><span class="nd-pl-v">Buscando la plantilla…</span></p>
    <div class="aviso" id="nd-aviso"></div>
    <div class="pie-modal"><button class="btn" type="submit" disabled>Crear Word</button><button type="button" class="btn sec" id="nd-cancelar">Cancelar</button></div></form>`;
  document.body.appendChild(fondo);
  const f = $('#fnd', fondo), av = t => { $('#nd-aviso', fondo).textContent = t; };
  $('#nd-cancelar', fondo).onclick = () => fondo.remove();
  let pls = null;
  const tipo = () => TIPOS_DOC.find(x => x[0] === f.tipo.value);
  const plantillaDe = t => t[2] === 'contrato' ? (pls || []).find(n => n.toUpperCase().startsWith(t[3] + '_')) || null : PLANTILLA_PROPIA[t[3]] + '.docx';
  const elegir = () => {
    const t = tipo(); av('');
    // style.display y no solo hidden: el estilo de los label del portal le gana al atributo hidden
    const ver = (sel, si) => { const x = $(sel, fondo); x.hidden = !si; x.style.display = si ? '' : 'none'; };
    ver('.nd-sub', t[0] === 'acta');
    ver('.nd-asunto', !!t[4]); $('.nd-asunto span', fondo).textContent = t[4] ? t[4] + (t[0] === 'carta' ? '' : ' (opcional)') : '';
    f.querySelector('[type=submit]').textContent = t[0] === 'cuenta' ? 'Seguir' : 'Crear Word';
    if (t[2] === 'contrato' && pls === null) return;   // todavía cargando la lista de CONTRATOS
    const pl = plantillaDe(t);
    $('.nd-pl-v', fondo).textContent = pl ? pl.replace(/\.docx$/i, '') : `No está la plantilla ${t[3]} en GESTION DOCUMENTAL / CONTRATOS`;
    f.querySelector('[type=submit]').disabled = !pl;
  };
  f.tipo.onchange = elegir;
  elegir();
  try { pls = (await D.docsWord('plantillas')).plantillas || []; elegir(); }
  catch (err) { pls = []; elegir(); if (tipo()[2] === 'contrato') av(msg(err)); }
  f.onsubmit = async ev => {
    ev.preventDefault();
    if (f.tipo.value === 'cuenta') { fondo.remove(); return modalCuentaCobro(e); }
    const t = tipo(), nuevo = DOCS_NUEVOS.includes(t[2]), pl = plantillaDe(t);
    if (!nuevo && !pl) return av(`No está la plantilla ${t[3]} en GESTION DOCUMENTAL / CONTRATOS.`);
    if (f.tipo.value === 'carta' && !f.asunto.value.trim()) return av('Escribe el asunto de la carta.');
    const b = f.querySelector('[type=submit]'); b.disabled = true; b.textContent = 'Creando…'; av('');
    try {
      const r = await D.docsWord('crear', nuevo ? { encargo_id: e.id, tipo: f.tipo.value, asunto: f.asunto.value.trim(), subtipo: f.tipo.value === 'acta' ? f.subtipo.value : '' }
        : { encargo_id: e.id, tipo: t[2], plantilla: pl });
      const falta = (r.faltan || []).length ? ` Quedan ${r.faltan.length} campos entre corchetes por llenar.` : '';
      f.innerHTML = `<h2>Word listo</h2><p class="sub">Quedó en ${esc(r.carpeta.replace(/\//g, ' / '))} como «${esc(r.nombre)}».${esc(falta)} Termínalo en Word: el PDF se arma solo cuando lo guardes completo.</p>
        <div class="pie-modal"><a class="btn" href="${esc(r.web)}" target="_blank" rel="noopener">Abrir Word</a><button type="button" class="btn sec" id="nd-ok">Cerrar</button></div>`;
      $('#nd-ok', fondo).onclick = () => { fondo.remove(); olvidarConteos(); if (alCrear) alCrear(); };
    } catch (err) { b.disabled = false; b.textContent = 'Crear Word'; av(msg(err)); }
  };
}

// ---------------- Documentos de OneDrive: lista compacta, las carpetas se despliegan en el sitio ----------------
const tipoDoc = n => /\.pdf$/i.test(n) ? 'PDF' : /\.xlsx?$/i.test(n) ? 'Excel' : /\.docx?$/i.test(n) ? 'Word' : /\.(png|jpe?g|webp)$/i.test(n) ? 'Imagen' : (n.includes('.') ? n.split('.').pop().toUpperCase() : '');
const tamano = b => b == null ? '' : b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : b >= 1e6 ? Math.round(b / 1e6) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB';
const fechaNombre = n => { const m = n.match(/^(\d{4})[\s_](\d{2})[\s_](\d{2})\s*[-_]?\s*(.*)$/); return m ? { fecha: `${m[1]}-${m[2]}-${m[3]}`, resto: m[4] || n } : null; };
// Fecha de llegada de un documento o carpeta: la fecha del nombre (AAAA MM DD _ …) o, si no tiene, la de OneDrive
const fechaLlegada = x => /^X{4}/i.test(x.nombre || '') ? '' : fechaNombre(x.nombre || '')?.fecha || (x.fecha || '').slice(0, 10) || '';
const porLlegada = (a, b) => fechaLlegada(b).localeCompare(fechaLlegada(a)) || (b.fecha || '').localeCompare(a.fecha || '') || a.nombre.localeCompare(b.nombre);
const MAX_DESCARGA = 25e6;

document.addEventListener('click', ev => { if (!ev.target.closest?.('.prop-menu')) document.querySelectorAll('.prop-menu[open]').forEach(d => d.removeAttribute('open')); });
// Un clic fuera de un folder suelta lo seleccionado en él (como en un explorador de archivos); los diálogos no cuentan
document.addEventListener('click', ev => { if (ev.target.closest?.('.modal-fondo, .modal')) return; document.querySelectorAll('.od').forEach(x => { if (x.limpiarSel && !x.contains(ev.target)) x.limpiarSel(); }); });
async function panelOneDrive(el, e, grupos, { titulo = 'OneDrive', envios = false, legales = false, nuevo = false, subir = false, accion = '' } = {}) {
  const op = { titulo, envios, legales, nuevo, subir, accion };
  // Barra de lo seleccionado (Andrés, 25 dic 2026): un clic selecciona la fila; arriba quedan Abrir en OneDrive, Descargar, Mover, Renombrar y Eliminar
  // Sin selección, el ícono de folder abre en OneDrive la carpeta que se está viendo
  const barra = raiz => `<span class="od-barra" role="toolbar" aria-label="Acciones de lo seleccionado"><span class="od-sel" aria-live="polite"></span>${btnIco('carpeta', 'Abrir en OneDrive', raiz ? `data-b="web" data-raiz="${esc(raiz)}" data-web="${esc(raiz)}"` : 'data-b="web" disabled')}<span class="od-div" aria-hidden="true"></span>${btnIco('descargar', 'Descargar', 'data-b="bajar" disabled')}${btnIco('mover', 'Mover a otra carpeta', 'data-b="mover" disabled')}${btnIco('editar', 'Renombrar', 'data-b="renombrar" disabled')}${btnIco('borrar', 'Eliminar (va a obsoletos)', 'data-b="obsoleto" disabled')}</span>`;
  // Con la carpeta vacía (o mientras lee) no hay nada que seleccionar: solo el folder para abrirla en OneDrive
  const cab = (extra = '', abrir = '', conBarra = false) => `<div class="od-cab"><h3>${titulo}</h3><span class="sub">${extra}</span>${accion}${conBarra ? barra(abrir) : abrir ? enlaceFolder(esc(abrir)) : ''}${nuevo ? '<button class="btn mini" id="doc-nuevo" title="Nuevo documento"><span class="mas">+</span> Documento</button>' : ''}${subir ? `<button type="button" class="btn mini" data-od-subir title="Subir archivos a Enviados">${ico('subir')} Subir</button><input type="file" multiple hidden data-od-arch aria-hidden="true" tabindex="-1">` : ''}</div>`;
  const conNuevo = () => {
    const b = el.querySelector('#doc-nuevo'); if (b) b.onclick = () => modalNuevoDoc(e, () => { try { Object.keys(localStorage).filter(k => k.startsWith(`reg-od-${e ? e.id : 'reg'}`)).forEach(k => localStorage.removeItem(k)); } catch (_) {} panelOneDrive(el, e, grupos, op); setTimeout(() => { if (el.isConnected && !document.querySelector('.modal-fondo')) panelOneDrive(el, e, grupos, op); }, 5000); });
    // Subir a Enviados (administración y asociado): el cliente lo ve en Documentos y le llega el aviso por correo en la siguiente hora
    const bs = el.querySelector('[data-od-subir]'), ia = el.querySelector('[data-od-arch]'); if (!bs || !ia) return;
    bs.onclick = ev => { ev.stopPropagation(); ia.click(); };
    ia.onchange = async () => {
      const arch = [...ia.files]; ia.value = ''; if (!arch.length) return;
      // Cada envío va en su subcarpeta «AAAA MM DD _ NOMBRE»; los archivos quedan «AAMMDD_NOMBRE», en mayúscula
      const envio = await dialogo(`Nombre del envío\n\nVa en DOC _ ENV, en la carpeta «${new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' }).replaceAll('-', ' ')} _ NOMBRE». Déjalo vacío para subir sin subcarpeta.`, { ok: 'Subir', campo: true, opcional: true, valor: arch.length === 1 ? arch[0].name.replace(/\.[^.]+$/, '').toUpperCase() : '' });
      if (envio === null) return;
      let av = el.querySelector('.od-subir-aviso'); if (!av) { av = document.createElement('p'); av.className = 'sub od-subir-aviso'; av.setAttribute('role', 'status'); el.querySelector('.od-cab').after(av); }
      bs.disabled = true; let ok = 0; const malos = [];
      for (const [i, f] of arch.entries()) {
        av.textContent = `Subiendo ${arch.length > 1 ? `${i + 1} de ${arch.length}: ` : ''}${f.name}…`;
        if (f.size > MAX_DESCARGA) { malos.push(`${f.name} (supera 25 MB)`); continue; }
        try { await conLimite(D.subirEnviado(e.id, f.name, await aBase64(f), envio), 120000); ok++; } catch (err) { malos.push(`${f.name}: ${msg(err)}`); }
      }
      bs.disabled = false; olvidarConteos();
      const txt = [ok ? `Listo: ${ok === 1 ? 'se subió 1 archivo' : `se subieron ${ok} archivos`} a Enviados. El cliente lo ve en Documentos y recibe el aviso por correo en la próxima hora.` : '', malos.length ? `No se pudo subir ${malos.join(' · ')}` : ''].filter(Boolean).join(' ');
      if (ok) { await panelOneDrive(el, e, grupos, op); av = document.createElement('p'); av.className = 'sub od-subir-aviso'; av.setAttribute('role', 'status'); el.querySelector('.od-cab')?.after(av); }
      av.textContent = txt;
      alert(txt);   // también abajo, por si la lista se volvió a pintar mientras subía
    };
  };

  if (D.MODO_DEMO) { el.innerHTML = cab() + '<p class="sub">En el portal real aquí aparecen los archivos de esta carpeta de OneDrive.</p>'; return; }
  el.innerHTML = cab('Leyendo OneDrive…');
  const explorarOd = ruta => e ? D.onedrive('explorar', { encargo_id: e.id, ruta }) : D.onedrive('explorar_reg', { ruta });
  const bajarOd = ruta => e ? D.onedrive('archivo_encargo', { encargo_id: e.id, carpeta: '', ruta }) : D.onedrive('archivo_reg', { ruta });
  const NO_EXISTE = /not.?found|could not be found|itemNotFound|no existe/i;
  let errOd = null;
  const leer = async g => { for (const cand of g) { const [ruta, p] = cand.split('#'); try { return { ruta, soloArchivos: p === '0', ...(await explorarOd(ruta)) }; } catch (err) { if (!NO_EXISTE.test(msg(err))) errOd = err; } } return null; };
  // Lo último leído de cada carpeta se recuerda en este equipo: se muestra al instante y se actualiza apenas responde OneDrive
  const clave = `reg-od-${e ? e.id : 'reg'}-${grupos.map(g => g.join('|')).join('||')}`;
  const recordado = (() => { try { const c = JSON.parse(localStorage.getItem(clave) || 'null'); return c && Date.now() - c.t < 14 * 864e5 ? c.b : null; } catch (_) { return null; } })();
  const nuevoLeido = Promise.all(grupos.map(leer)).then(l => l.filter(Boolean));
  let bloques;
  if (recordado) bloques = recordado;
  else {
    try { bloques = await nuevoLeido; }
    catch (err) { el.innerHTML = cab() + `<p class="sub">No se pudo leer OneDrive: ${esc(msg(err))}</p>`; return; }
  }
  // Folders (REG), en cualquier nivel: primero las carpetas que empiezan por REG, luego las ZL, luego los proyectos del año más
  // reciente al más viejo; obsoletos y archivos al final
  const grupoReg = x => { const n = (x.nombre || '').toUpperCase();
    if (!x.carpeta) return 6; if (/OBSOLETO/.test(n)) return 5; if (n.startsWith('REG')) return 0; if (n.startsWith('ZL')) return 1;
    if (/^\d{2}[\s_]/.test(n)) return 2; return 3; };
  const anioReg = x => Number((x.nombre || '').match(/^(\d{2})[\s_]/)?.[1] || 0);
  const porReg = (a, b) => grupoReg(a) - grupoReg(b) || anioReg(b) - anioReg(a) || a.nombre.localeCompare(b.nombre, 'es', { numeric: true });
  // En el folder del encargo, las carpetas cuyo nombre empieza por REG van primero (los documentos importantes del proyecto)
  const porEncargo = (a, b) => Number(b.carpeta) - Number(a.carpeta) || Number(b.carpeta && /^REG/i.test(b.nombre)) - Number(a.carpeta && /^REG/i.test(a.nombre)) || a.nombre.localeCompare(b.nombre, 'es', { numeric: true });
  const ordenar = l => envios ? [...l].sort(porLlegada) : [...l].sort(e ? porEncargo : porReg);  // Enviados y Recibidos: lo más reciente arriba, por fecha de llegada
  // Legales y los REG de Coordinación: cada Word dice si su PDF está al día (el PDF se rehace solo cada hora, o ya con «Actualizar PDF»)
  const estadoPdf = (x, r, items) => {
    if (x.carpeta || !/\.docx$/i.test(x.nombre) || /XXXX/.test(x.nombre)) return '';
    const enCoor = /^COOR _ (ADMIN|OBRA|TÉCNICA)\//.test(r) && /^(\d{6}_)?REG[A-Z]{2}_/i.test(x.nombre);   // cartas e informes REG de Coordinación también
    if (!(legales && /^LEGALES\//.test(r)) && !enCoor) return '';
    const pdf = items.find(y => !y.carpeta && y.nombre.toLowerCase() === x.nombre.replace(/\.docx$/i, '.pdf').toLowerCase());
    const alDia = pdf && new Date(pdf.fecha) - new Date(x.fecha) > -120000;
    return `<span class="pdf-estado ${alDia ? 'si' : 'no'}" title="${alDia ? 'El PDF tiene lo último del Word' : pdf ? 'El Word cambió después del PDF: se actualiza solo en la próxima hora' : 'Este Word todavía no tiene PDF: sale solo cuando el Word esté completo, o ya con «Actualizar PDF»'}">${alDia ? 'PDF al día' : pdf ? 'PDF por actualizar' : 'Sin PDF'}</span>${alDia ? '' : `<button class="btn sec mini" data-pdf="${esc(r)}">Actualizar PDF</button>`}`;
  };
  const fila = (x, ruta, nivel, items = []) => {
    const r = ruta ? `${ruta}/${x.nombre}` : x.nombre;
    const f = fechaNombre(x.nombre);
    const nom0 = f && (envios || x.carpeta) ? f.resto : x.nombre;
    const nom = x.pdf ? nom0.replace(/\.docx?$/i, '') : nom0;
    const meta = x.carpeta ? (f ? fecha(f.fecha) : '') : [x.pdf ? 'Word y PDF' : tipoDoc(x.nombre), x.fecha ? fecha(x.fecha.slice(0, 10)) : '', x.pdf ? '' : tamano(x.tamano)].filter(Boolean).join(' · ');
    const rPdf = x.pdf ? (ruta ? `${ruta}/${x.pdf.nombre}` : x.pdf.nombre) : '';
    const bajarF = x.pdf ? `<span class="od-fmt">${(x.tamano || 0) < MAX_DESCARGA ? `<button type="button" class="od-fmt-b" data-bajar="${esc(r)}" title="Descargar el Word">${ico('descargar')}Word</button>` : ''}${(x.pdf.tamano || 0) < MAX_DESCARGA ? `<button type="button" class="od-fmt-b" data-bajar="${esc(rPdf)}" title="Descargar el PDF">${ico('descargar')}PDF</button>` : ''}</span>` : '';
    return `<div class="od-fila${x.carpeta ? ' es-carpeta' : ''}" style="--n:${nivel}" tabindex="0" aria-selected="false" data-ruta="${esc(r)}" data-par="${esc(rPdf)}" data-web="${esc(x.web || '')}"${!x.carpeta && (x.tamano || 0) < MAX_DESCARGA ? ' data-bajable="1"' : ''} ${x.carpeta ? `data-abre="${esc(r)}" data-nivel="${nivel}"` : ''}>
      <span class="od-ico">${ico(x.carpeta ? 'carpeta' : 'archivo')}</span>
      <span class="od-nom" title="${esc(x.nombre)}">${esc(nom)}</span>
      <span class="od-meta">${meta}${estadoPdf(x, r, items)}</span>
      <span class="od-acc">${x.pdf ? bajarF : ''}${x.carpeta ? '<button type="button" class="od-abrir" data-abrir title="Abrir la carpeta" aria-label="Abrir la carpeta"><span class="fin-pleg-ico"></span></button>' : ''}</span>
    </div>${x.carpeta ? '<div class="od-hijos" hidden></div>' : ''}`;
  };
  // Word y su PDF (mismo nombre) son el mismo documento: una sola fila con los dos formatos para descargar
  const juntar = items => { const pdfs = new Map(items.filter(y => !y.carpeta && /\.pdf$/i.test(y.nombre)).map(y => [y.nombre.replace(/\.pdf$/i, '').toLowerCase(), y]));
    const usados = new Set(); const out = items.map(x => { if (x.carpeta || !/\.docx?$/i.test(x.nombre)) return x; const p = pdfs.get(x.nombre.replace(/\.docx?$/i, '').toLowerCase()); if (!p) return x; usados.add(p); return { ...x, pdf: p }; });
    return out.filter(x => !usados.has(x)); };
  const filas = (items, ruta, nivel) => ordenar(juntar(items)).map(x => fila(x, ruta, nivel, items)).join('');
  const pintar = bloques => {
  if (!bloques.length) { el.innerHTML = cab() + `<p class="sub">${errOd ? (/desconocida/i.test(msg(errOd)) ? 'La conexión con OneDrive se está actualizando: en unos minutos aparecen aquí los documentos.' : 'No se pudo leer OneDrive: ' + esc(msg(errOd))) : 'Esta carpeta todavía no existe en OneDrive.'}</p>`; conNuevo(); return; }
  const items = b => { const l = Array.isArray(b.items) ? b.items : []; return b.soloArchivos ? l.filter(x => !x.carpeta) : l; };
  const uno = bloques.length === 1;
  el.innerHTML = cab('', uno ? bloques[0].web : '', bloques.some(b => items(b).length)) +
    bloques.map(b => (uno ? '' : `<div class="od-grupo">${esc(b.ruta.split('/').pop())}${enlaceFolder(esc(b.web), 'Abrir en OneDrive', 'plano')}</div>`) +
      (items(b).length ? `<div class="od-lista">${filas(items(b), b.ruta, 0)}</div>` : '<p class="sub od-vacia">Carpeta vacía.</p>')).join('');
  conNuevo();
  };
  pintar(bloques);
  const guardarLeido = b => { try { localStorage.setItem(clave, JSON.stringify({ t: Date.now(), b })); } catch (_) { /* sin espacio: se lee siempre de OneDrive */ } };
  if (recordado) {
    nuevoLeido.then(b => { if (!el.isConnected) return; if (JSON.stringify(b) !== JSON.stringify(recordado) && !el.querySelector('.od-fila.abierta')) pintar(b); guardarLeido(b); }).catch(() => {});
  } else if (bloques.length) guardarLeido(bloques);
  el.onclick = async ev => {
    if (ev.target.closest('a')) return;
    if (await accionOd(ev, e, () => panelOneDrive(el, e, grupos, op))) return;   // en Folders (sin encargo) las acciones van sobre REG   // Mover, Renombrar, Eliminar (solo equipo: el cliente no ve este panel)
    const bp = ev.target.closest('[data-pdf]');
    if (bp) {
      bp.disabled = true; bp.textContent = 'Armando PDF…';
      try { await D.docsWord('pdf', { encargo_id: e.id, ruta: bp.dataset.pdf }); try { localStorage.removeItem(clave); } catch (_) {} panelOneDrive(el, e, grupos, op); }
      catch (err) { alert(msg(err)); bp.disabled = false; bp.textContent = 'Actualizar PDF'; }
      return;
    }
    const bj = ev.target.closest('[data-bajar]');
    if (bj) {
      const t = bj.innerHTML; bj.disabled = true; bj.textContent = '…';
      try { const x = await bajarOd(bj.dataset.bajar); bajarBase64(x.base64, x.nombre); }
      catch (err) { alert(msg(err)); } finally { bj.disabled = false; bj.innerHTML = t; }
      return;
    }
    const bw = ev.target.closest('[data-b="web"]'); if (bw) { if (bw.dataset.web) window.open(bw.dataset.web, '_blank', 'noopener'); return; }
    if (ev.target.closest('[data-b="limpiar"]')) return limpiarSel();
    const fila = ev.target.closest('.od-fila');
    if (!fila) { if (!ev.target.closest('.od-barra, button, a, input')) limpiarSel(); return; }   // clic en el espacio vacío: quita la selección
    if (ev.target.closest('[data-abrir]')) return abrir(fila);
    if (fila.classList.contains('sel')) return limpiarSel();   // otro clic en la misma fila la deselecciona
    seleccionar(fila);
  };
  el.ondblclick = ev => { const f = ev.target.closest('.od-fila[data-abre]'); if (f && !ev.target.closest('button')) abrir(f); };
  el.onkeydown = ev => { if (ev.key === 'Escape' && el.querySelector('.od-fila.sel')) { ev.preventDefault(); limpiarSel(); return; }
    const f = ev.target.closest?.('.od-fila'); if (!f || ev.target !== f) return;
    if (ev.key === 'Enter') { ev.preventDefault(); f.dataset.abre ? abrir(f) : seleccionar(f); } else if (ev.key === ' ') { ev.preventDefault(); seleccionar(f); } };
  // Selección: la barra de arriba actúa sobre esta fila. Las carpetas principales (encargos, GESTION INTEGRAL, LEGALES…) sostienen el portal: no se tocan.
  // Sin selección la barra vuelve a su estado inicial: el folder abre la carpeta que se ve y lo demás queda apagado
  function limpiarSel() {
    el.querySelectorAll('.od-fila.sel').forEach(x => { x.classList.remove('sel'); x.setAttribute('aria-selected', 'false'); });
    const b = el.querySelector('.od-barra'); if (!b) return;
    b.querySelectorAll('[data-b]').forEach(x => { ['data-od-mover', 'data-od-renombrar', 'data-od-obsoleto', 'data-od-par', 'data-bajar'].forEach(a => x.removeAttribute(a));
      if (x.dataset.b === 'web') { if (x.dataset.raiz) { x.dataset.web = x.dataset.raiz; x.disabled = false; } else { x.removeAttribute('data-web'); x.disabled = true; } }
      else if (x.dataset.b === 'limpiar') x.remove(); else x.disabled = true; });
    b.querySelector('.od-sel').textContent = '';
  }
  el.limpiarSel = limpiarSel;
  function seleccionar(f) {
    el.querySelectorAll('.od-fila.sel').forEach(x => { x.classList.remove('sel'); x.setAttribute('aria-selected', 'false'); });
    f.classList.add('sel'); f.setAttribute('aria-selected', 'true');
    const b = el.querySelector('.od-barra'); if (!b) return;
    const r = f.dataset.ruta, par = f.dataset.par || '', carpeta = f.classList.contains('es-carpeta'), principal = carpeta && !r.includes('/');
    const pon = (k, on, attr = '') => { const x = b.querySelector(`[data-b="${k}"]`); x.disabled = !on;
      ['data-od-mover', 'data-od-renombrar', 'data-od-obsoleto', 'data-od-par', 'data-bajar', 'data-web'].forEach(a => x.removeAttribute(a));
      if (on && attr) { x.setAttribute(attr, attr === 'data-web' ? f.dataset.web : r); if (par && attr.startsWith('data-od-')) x.setAttribute('data-od-par', par); } };
    pon('web', !!f.dataset.web, 'data-web');
    pon('bajar', !!f.dataset.bajable, 'data-bajar');
    pon('mover', !principal, 'data-od-mover'); pon('renombrar', !principal, 'data-od-renombrar'); pon('obsoleto', !principal && !esObsoletosOd(r), 'data-od-obsoleto');
    if (!b.querySelector('[data-b="limpiar"]')) b.insertAdjacentHTML('beforeend', btnIco('x', 'Quitar la selección', 'data-b="limpiar"'));
    const sel = b.querySelector('.od-sel');
    sel.textContent = principal ? 'Carpeta principal protegida' : r.split('/').pop();
    sel.title = principal ? 'Las carpetas principales no se mueven, renombran ni eliminan desde el portal' : r.split('/').pop();
  }
  async function abrir(f) {
    if (!f.dataset.abre) return;
    const h = f.nextElementSibling;
    f.classList.toggle('abierta');
    if (!h.hidden) { h.hidden = true; if (h.querySelector('.od-fila.sel')) limpiarSel(); return; }   // al cerrar la carpeta se suelta lo seleccionado dentro
    h.hidden = false;
    if (h.dataset.cargado) return;
    const nv = Number(f.dataset.nivel) + 1, kc = `${clave}::${f.dataset.abre}`;
    const pintarHijos = l => { h.innerHTML = l.length ? filas(l, f.dataset.abre, nv) : `<p class="sub od-vacia" style="--n:${nv}">Carpeta vacía.</p>`; };
    let antes = null; try { const c = JSON.parse(localStorage.getItem(kc) || 'null'); if (c && Date.now() - c.t < 14 * 864e5) antes = c.l; } catch (_) {}
    if (antes) pintarHijos(antes); else h.innerHTML = '<p class="sub od-cargando">Cargando…</p>';
    try { const r = await explorarOd(f.dataset.abre); h.dataset.cargado = '1';
      if (!antes || JSON.stringify(r.items) !== JSON.stringify(antes)) pintarHijos(r.items);
      try { localStorage.setItem(kc, JSON.stringify({ t: Date.now(), l: r.items })); } catch (_) {} }
    catch (err) { if (!antes) h.innerHTML = `<p class="sub">${esc(msg(err))}</p>`; }
  };
}

// ---------------- Ajustes del encargo ----------------
function modalAjustesEncargo(e, prop) {
    document.querySelector('.modal-ajustes')?.closest('.modal-fondo')?.remove();
    const fondo = document.createElement('div'); fondo.className = 'modal-fondo';
    const $f = sel => fondo.querySelector(sel);
    const cerrar = () => { fondo.remove(); removeEventListener('hashchange', cerrar); };
    addEventListener('hashchange', cerrar);   // al cambiar de página se cierra
    const recargar = () => { cerrar(); ir(); };
    const html = `<div class="modal ancho modal-ajustes" role="dialog" aria-label="Ajustes del encargo">
      <div class="aj-cab"><div><h2>Ajustes del encargo</h2><p class="sub">${esc(e.nombre)}</p></div></div>
      <div class="aj-rapidos">
        <button type="button" class="aj-rap" id="editar"><span>${ico('editar')}</span><b>Datos generales</b><small>Nombre, cliente, servicios, etapa, alcance, fechas y días de trabajo</small></button>
        <button type="button" class="aj-rap" id="aj-valor"><span>${ico('tabla')}</span><b>Valor del encargo</b><small>Valor, adicionales e ingresos</small></button>
      </div>
      <div class="dos">
        <section class="panel aj-sec" style="grid-column:1 / -1">
          <div class="aj-sec-cab"><h3>Recursos del encargo</h3><span class="sub">Salen en los documentos y en el Gantt por su número; con correo, entran al portal como equipo.</span></div>
          <div class="tabla-cont"><table class="t-compacta aj-recursos"><thead><tr><th class="aj-n">N°</th><th>Nombre</th><th>Cargo</th><th>Correo (opcional)</th><th>Portal</th><th class="aj-x"></th></tr></thead>
          <tbody id="resp"></tbody></table></div>
          <p class="sub" id="otros-acceso"></p>
          <div class="aj-campo"><select id="de-recursos" aria-label="Agregar desde Recursos"><option value="">Agregar desde Recursos…</option></select><button type="button" class="btn" id="guardar-resp">Guardar</button></div>
          <p class="sub">Los responsables salen de Recursos. Para sumar a alguien nuevo, agrégalo primero en Recursos.</p>
          <div class="aviso" id="aviso-resp"></div>
        </section>
        ${htmlAccesoCliente(e)}
      </div>
      <section class="panel aj-sec aj-peligro"><div class="aj-sec-cab"><h3>Eliminar encargo</h3><span class="sub">Se borra del portal con sus cuentas de cobro, cronogramas, presupuestos y comentarios. Antes se guarda una copia de todos sus datos en REG  I  COPIAS DE SEGURIDAD. Los movimientos de finanzas pasan a regenerativo (general) y los archivos de OneDrive no se tocan. Pide tu contraseña.</span></div>
        <button type="button" class="btn sec peligro" id="aj-eliminar">${ico('borrar')}Eliminar encargo</button></section>
      </div>`;
    fondo.innerHTML = html; document.body.appendChild(fondo);
    fondo.onclick = ev => { if (ev.target === fondo) cerrar(); };
    $f('#editar').onclick = () => { cerrar(); modalEncargo(e); };
    $f('#aj-valor').onclick = () => { cerrar(); modalValores(e, prop, ir); };
    $f('#aj-eliminar').onclick = async () => {
      if (!await pedirClaveAdmin(`¿Eliminar ${e.nombre}?`, 'No se puede deshacer. Escribe tu contraseña para confirmar.')) return;
      try { const r = await D.eliminarEncargo(e.id); cerrar(); location.hash = '#/encargos'; if (r?.copia) dialogo(`${e.nombre} quedó eliminado.\n\nSu copia de seguridad está en REG  I  COPIAS DE SEGURIDAD:\n${r.copia}`, { ok: 'Entendido' }); } catch (err) { dialogo('No se pudo eliminar el encargo\n\n' + msg(err), { ok: 'Entendido' }); }
    };
    const copiarTxt = async (t, b) => { try { await navigator.clipboard.writeText(t); } catch (err) { const r = document.createRange(); const sp = document.createElement('span'); sp.textContent = t; document.body.append(sp); r.selectNodeContents(sp); getSelection().removeAllRanges(); getSelection().addRange(r); document.execCommand('copy'); sp.remove(); } if (b.classList.contains('ico')) { const o = b.title; b.title = 'Copiado'; b.classList.add('hecho'); setTimeout(() => { b.title = o; b.classList.remove('hecho'); }, 1600); } else { const sp = b.querySelector('span') || b, o = sp.textContent; sp.textContent = 'Copiado ✓'; setTimeout(() => sp.textContent = o, 1600); } };
    fondo.querySelectorAll('[data-copiar]').forEach(b => b.onclick = () => copiarTxt($f('#' + b.dataset.copiar).textContent, b));
    let resp = e.responsables.map(r => ({ ...r }));
    let miembros = [];
    const conAcceso = r => r.email && miembros.some(m => m.email === r.email.trim().toLowerCase());
    const pintar = () => {
      $f('#resp').innerHTML = resp.length ? resp.map((r, i) => `<tr>
        <td>${i + 1}</td>
        <td>${r.persona_id ? `<span class="aj-val">${esc(r.nombre || '')}</span>` : `<span class="aj-val">${esc(r.nombre || '')}</span> <span class="etiqueta">No está en Recursos</span>`}</td>
        <td><input data-i="${i}" data-k="cargo" value="${esc(r.cargo || '')}" placeholder="Cargo"></td>
        <td><input data-i="${i}" data-k="email" type="email" value="${esc(r.email || '')}" placeholder="correo@…"></td>
        <td>${conAcceso(r) ? '<span class="etiqueta despego">Con acceso</span>' : r.email ? `<button type="button" class="btn mini sec" data-inv="${i}">Invitar</button>` : '<span class="sub">—</span>'}</td>
        <td class="aj-x">${btnIco('x', 'Quitar de la lista', `data-quitar="${i}"`)}</td></tr>`).join('')
        : `<tr><td colspan="6" class="sub">Sin recursos todavía.</td></tr>`;
      fondo.querySelectorAll('#resp input').forEach(inp => inp.oninput = () => resp[inp.dataset.i][inp.dataset.k] = inp.value);
      fondo.querySelectorAll('[data-quitar]').forEach(b => b.onclick = () => { resp.splice(+b.dataset.quitar, 1); pintar(); });
      fondo.querySelectorAll('[data-inv]').forEach(b => b.onclick = async () => {
        const r = resp[+b.dataset.inv], av = $f('#aviso-resp');
        const email = (r.email || '').trim().toLowerCase();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { av.style.color = ''; av.textContent = 'Revisa el correo de ' + (r.nombre || 'este recurso') + '.'; return; }
        b.disabled = true;
        try {
          await guardar();   // primero queda el correo en la lista
          const r = await D.invitar(email, e.id, 'equipo');
          if (r?.aviso) { av.style.color = ''; av.textContent = r.aviso; b.disabled = false; }
          else { av.style.color = 'var(--petroleo)'; av.textContent = r?.existente ? `Bienvenida enviada a ${email}: ya tiene acceso a este encargo.` : `Bienvenida enviada a ${email}. Cuando cree su contraseña, aparece con acceso.`; }
        } catch (err) { av.style.color = ''; av.textContent = msg(err); b.disabled = false; }
      });
      // Quien tiene acceso pero no está en la lista (por ejemplo, invitado antes)
      const fuera = miembros.filter(m => m.rol === 'equipo' && !resp.some(r => (r.email || '').trim().toLowerCase() === m.email));
      $f('#otros-acceso').innerHTML = fuera.length ? 'También tienen acceso: ' + fuera.map(m => esc(m.nombre || m.email)).join(', ') + '.' : '';
    };
    const guardar = async () => {
      const fuera = resp.filter(r => !r.persona_id);
      if (fuera.length) throw new Error(`${fuera.map(r => r.nombre || 'Un responsable').join(', ')} no está en Recursos: quítalo de la lista y agrégalo desde Recursos.`);
      await D.guardarResponsables(e.id, resp.map(r => ({ ...r, email: (r.email || '').trim().toLowerCase() || null })));
      if (!D.MODO_DEMO) resp = (await D.responsablesEncargo(e.id)).map(r => ({ ...r }));
    };
    pintar();
    D.miembrosEncargo(e.id).then(m => { miembros = m; pintar(); }).catch(() => {});
    // Agregar desde la lista de Recursos (equipo, contratistas, proveedores, asociados): nombre, tipo como cargo y correo
    const TIPO_RH = { empleado: 'Equipo', contratista: 'Contratista', proveedor: 'Proveedor', asociado: 'Asociado' };
    D.rhPersonas().then(l => { const sel = $f('#de-recursos'); if (!sel) return; const act = l.filter(x => x.activa !== false);
      sel.innerHTML = `<option value="">Agregar desde Recursos…</option>${act.map(x => `<option value="${x.id}">${esc(x.nombre)}${x.tipo ? ' · ' + (TIPO_RH[x.tipo] || x.tipo) : ''}</option>`).join('')}`;
      sel.onchange = () => { const x = act.find(y => y.id === sel.value); sel.value = ''; if (!x) return;
        if (resp.some(r => r.persona_id === x.id)) { $f('#aviso-resp').textContent = `${x.nombre} ya está en la lista.`; return; }
        resp.push({ persona_id: x.id, nombre: x.nombre, cargo: TIPO_RH[x.tipo] || '', email: x.correo || '' }); pintar(); };
    }).catch(() => {});

    $f('#guardar-resp').onclick = async () => {
      try { await guardar(); pintar(); $f('#aviso-resp').style.color = 'var(--petroleo)'; $f('#aviso-resp').textContent = 'Recursos guardados.'; }
      catch (err) { $f('#aviso-resp').textContent = msg(err); }
    };
    montarAccesoCliente(e, $f, recargar);
}

// Acceso del cliente de un encargo: la misma sección en los Ajustes del encargo y en «Gestionar» de Accesos de clientes (Ajustes generales)
function htmlAccesoCliente(e) {
  return `<section class="panel aj-sec" style="grid-column:1 / -1">
          <div class="aj-sec-cab"><h3>Acceso del cliente</h3>${e.cliente_usuario_id && e.acceso_correo ? '<span class="etiqueta despego">Activo</span>' : '<span class="etiqueta">Sin acceso</span>'}</div>
          <p class="sub">Entra en la pestaña «Clientes» con su correo para avisos y un código de 6 dígitos que le llega a ese correo. Solo ve este encargo.</p>
          <div class="aj-2c"><div>
          <div class="aj-filas">
            <div class="aj-fila" title="Activar encargo para el cliente: al activarlo le llega la bienvenida y desde ahí los correos del portal; al desactivarlo le llega «Avisos en pausa»"><span class="aj-et">Para el cliente</span><span class="aj-val">${e.activo_cliente ? 'Activo' : 'Apagado'}</span><button type="button" class="enc-switch" role="switch" id="act-cliente" aria-checked="${!!e.activo_cliente}" aria-label="${e.activo_cliente ? 'Desactivar' : 'Activar'} el encargo para el cliente" title="${e.activo_cliente ? 'Activo: toca para desactivar' : 'Apagado: toca para activar'}"><i></i></button></div>
            <div class="aj-fila"><span class="aj-et">Ingreso con correo</span><span class="aj-val">${e.acceso_correo ? 'Activo' : 'Apagado'}</span><button type="button" class="enc-switch" role="switch" id="acc-correo" aria-checked="${!!e.acceso_correo}" aria-label="${e.acceso_correo ? 'Apagar' : 'Activar'} el ingreso con correo" title="${e.acceso_correo ? 'Activo: toca para apagar' : 'Apagado: toca para activar'}"><i></i></button></div>
          </div>
          <div class="aj-acc"><button type="button" class="btn mini sec" id="como-cliente" title="Solo para mirar: pide tu contraseña y abre el encargo como lo ve el cliente" ${e.cliente_usuario_id && e.acceso_correo ? '' : 'disabled'}>Iniciar sesión como cliente</button></div>
          <div class="aviso" id="aviso-cli"></div>
          </div><div>
          <div class="aj-et-campo">Correo para avisos <span class="sub">Documentos nuevos y respuestas. Varios, separados por coma.</span></div>
          <div class="aj-campo"><input id="correo-aviso" type="text" inputmode="email" autocomplete="off" value="${esc(e.cliente?.email || '')}" placeholder="correo@cliente.com" aria-label="Correo para avisos"><button class="btn sec" id="guardar-correo" ${e.cliente?.id || e.cliente_id ? '' : 'disabled title="El encargo no tiene cliente"'}>Guardar</button></div>
          <div class="aviso" id="aviso-correo"></div>
          <div class="aj-et-campo">Invitar con su propio correo <span class="sub">Opcional: entra con su correo en vez del nombre del encargo.</span></div>
          <div class="aj-campo"><input id="inv-email" type="email" placeholder="correo@cliente.com" aria-label="Correo para invitar"><button class="btn sec" id="invitar">Invitar</button></div>
          <div class="aviso" id="aviso-inv"></div>
          </div></div>
        </section>`;
}
function montarAccesoCliente(e, $f, recargar) {
    $f('#guardar-correo').onclick = async () => {
      const v = $f('#correo-aviso').value.split(/[,;\s]+/).map(x => x.trim().toLowerCase()).filter(Boolean);
      const mal = v.filter(x => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));
      if (mal.length) { $f('#aviso-correo').textContent = 'Revisa este correo: ' + mal.join(', '); return; }
      try { await D.actualizarCliente(e.cliente?.id || e.cliente_id, { email: v.join(', ') || null }); $f('#aviso-correo').textContent = v.length ? 'Guardado. Los avisos le llegarán a ' + v.join(', ') + '.' : 'Guardado. El cliente no recibirá avisos por correo.'; }
      catch (err) { $f('#aviso-correo').textContent = msg(err); }
    };
    // Chulito «Ingreso con correo»: al activarlo, si el encargo no tiene usuario de cliente, se crea; apagado, el cliente no entra
    // Activar o desactivar el encargo para el cliente: al activar le llega la bienvenida; al desactivar, «Avisos en pausa» (no es borrar)
    $f('#act-cliente').onclick = async ev => {
      const b = ev.currentTarget, on = b.getAttribute('aria-checked') !== 'true';
      const para = e.cliente?.email || '';
      if (!para) { $f('#aviso-cli').textContent = 'Primero guarda el correo del cliente en «Correo para avisos».'; return; }
      if (!confirm(on ? `Activar el encargo para el cliente.\nLe llega la bienvenida a ${para} y desde ahí los avisos del portal.` : `Desactivar el encargo para el cliente.\nLe llega un correo a ${para} diciendo que los avisos quedan en pausa. El encargo no se borra.`)) return;
      b.disabled = true; $f('#aviso-cli').textContent = '';
      try {
        if (on) { await D.actualizarEncargo(e.id, { activo_cliente: true, activo_cliente_desde: new Date().toISOString() }); const r = await D.correoCliente('bienvenida', { encargo_id: e.id }); alert(r.enviado ? 'Encargo activo para el cliente. Bienvenida enviada a ' + r.para + '.' : 'Encargo activo, pero la bienvenida no salió: ' + (r.motivo || '')); }
        else { await D.actualizarEncargo(e.id, { activo_cliente: false }); const r = await D.correoCliente('pausa', { encargo_id: e.id }); alert(r.enviado ? 'Encargo desactivado para el cliente. Aviso de pausa enviado a ' + r.para + '.' : 'Encargo desactivado, pero el aviso de pausa no salió: ' + (r.motivo || '')); }
        recargar();
      } catch (err) { b.disabled = false; $f('#aviso-cli').textContent = msg(err); }
    };
    $f('#acc-correo').onclick = async ev => {
      const b = ev.currentTarget, on = b.getAttribute('aria-checked') !== 'true';
      b.disabled = true; $f('#aviso-cli').textContent = '';
      try { await D.activarIngresoCorreo(e.id, on); recargar(); }
      catch (err) { b.disabled = false; $f('#aviso-cli').textContent = msg(err); }
    };
    // «Iniciar sesión como cliente»: pestaña aparte que pide tu contraseña; tu sesión de aquí no cambia
    $f('#como-cliente').onclick = () => { window.open(`${location.pathname}?revision=${encodeURIComponent(e.id)}#/`, '_blank', 'noopener'); };
    $f('#invitar').onclick = async () => {
      try { await D.invitar($f('#inv-email').value.trim(), e.id, 'cliente'); $f('#aviso-inv').style.color = 'var(--petroleo)'; $f('#aviso-inv').textContent = 'Invitación enviada.'; }
      catch (err) { $f('#aviso-inv').style.color = ''; $f('#aviso-inv').textContent = msg(err); }
    };
}
// «Gestionar» en Accesos de clientes: el acceso del cliente se maneja ahí mismo, en una ventana, sin ir al encargo
async function modalAccesoCliente(slug, cambio = false) {
  const e = await D.encargo(slug); if (!e) return;
  document.querySelector('.modal-acceso-cli')?.closest('.modal-fondo')?.remove();
  const fondo = document.createElement('div'); fondo.className = 'modal-fondo';
  const $f = sel => fondo.querySelector(sel);
  const quitar = () => { fondo.remove(); removeEventListener('hashchange', cerrar); };
  // Al cerrar, la tabla de Accesos de clientes se vuelve a leer si algo cambió
  function cerrar() { quitar(); if (cambio) ir(); }
  addEventListener('hashchange', cerrar);
  fondo.innerHTML = `<div class="modal ancho modal-ajustes modal-acceso-cli" role="dialog" aria-label="Acceso del cliente">
    <div class="aj-cab"><div><h2>Acceso del cliente</h2><p class="sub">${esc(e.nombre)}${e.cliente?.nombre ? ' · ' + esc(e.cliente.nombre) : ''}</p></div>${btnIco('x', 'Cerrar', 'id="acc-cerrar"')}</div>
    <div class="dos">${htmlAccesoCliente(e)}</div></div>`;
  document.body.appendChild(fondo);
  fondo.onclick = ev => { if (ev.target === fondo) cerrar(); };
  $f('#acc-cerrar').onclick = cerrar;
  // Cada cambio vuelve a abrir la ventana con el estado nuevo
  montarAccesoCliente(e, $f, () => { quitar(); modalAccesoCliente(slug, true); });
}

// Guardar versión (Andrés, 1 ene 2027): «cuando le dé guardar debería decirme, guardar como una siguiente versión o en la misma».
// La misma sobrescribe la copia de la versión vigente; la nueva crea la siguiente y la anterior pasa a ZL_OBSOLETOS.
function guardarVersion({ e, mod, tipo, v }) {
  return new Promise(resolve => {
    const n = Number(String(v || 'v01').replace(/\D/g, '')) || 1, sig = `v${String(n + 1).padStart(2, '0')}`, act = `v${String(n).padStart(2, '0')}`;
    const fondo = document.createElement('div'); fondo.className = 'modal-fondo';
    fondo.innerHTML = `<div class="modal modal-ajustes modal-guardar-ver" role="dialog" aria-label="Guardar">
      <div class="aj-cab"><div><h2>Guardar</h2><p class="sub">${esc(e.nombre)} · hoy va en ${act}</p></div>${btnIco('x', 'Cerrar sin guardar', 'data-g="cerrar"')}</div>
      <div class="pub-filas">
        <div class="pub-fila"><p>Sobrescribe la copia de ${act} en el Drive con lo que tiene hoy el Excel.</p><button type="button" class="btn sec" data-g="misma">Guardar en la misma versión (${act})</button></div>
        <div class="pub-fila"><p>Crea ${sig} con lo que tiene hoy el Excel; la copia de ${act} pasa a ZL_OBSOLETOS.</p><button type="button" class="btn" data-g="nueva">Guardar como nueva versión (${sig})</button></div>
      </div></div>`;
    document.body.appendChild(fondo);
    const fin = r => { fondo.remove(); resolve(r); };
    fondo.onclick = ev => { if (ev.target === fondo) fin(null); };
    fondo.querySelector('[data-g="cerrar"]').onclick = () => fin(null);
    fondo.querySelectorAll('[data-g="misma"], [data-g="nueva"]').forEach(b => b.onclick = async () => {
      fondo.querySelectorAll('button').forEach(x => { x.disabled = true; }); b.textContent = 'Guardando…';
      try { fin(await D.presupuesto('version_guardar', { encargo_id: e.id, modulo: mod, tipo, modo: b.dataset.g })); }
      catch (err) { alert(msg(err)); fin(null); }
    });
  });
}

// Publicar (Andrés, 30 y 31 dic 2026): ventana central, solo para el cliente. Publica la versión vigente del Excel (desde el 1 ene 2027
// abrirla no crea versiones; «Guardar» pregunta misma o nueva). Luego: cargarlo a su portal o enviárselo por correo; el PDF enviado queda en DOC _ ENV del
// encargo. Nada le llega al cliente por su cuenta. El PDF cliente o interno para descargar está en la hoja (Por espacios / capítulos).
async function modalPublicar({ e, mod, tipo, ctx, nombre, alCargar }) {
  const fondo = document.createElement('div'); fondo.className = 'modal-fondo';
  const $f = s => fondo.querySelector(s);
  const cerrar = () => { fondo.remove(); removeEventListener('hashchange', cerrar); };
  addEventListener('hashchange', cerrar);
  const ppto = mod === 'presupuesto';
  const cliente = true;   // «Publicar» es solo para el cliente (Andrés, 31 dic 2026): el PDF cliente o interno se descarga en la hoja
  const fila = (k, txt, btn) => `<div class="pub-fila" data-fila="${k}"><p>${txt}</p>${btn}</div>`;
  fondo.innerHTML = `<div class="modal modal-ajustes modal-publicar" role="dialog" aria-label="Publicar">
    <div class="aj-cab"><div><h2>Publicar</h2><p class="sub">${esc(nombre)} · ${esc(e.nombre)}</p></div>${btnIco('x', 'Cerrar', 'id="pub-cerrar"')}</div>
    <div class="pub-filas">
      ${fila('drive', '<b>Versión que se publica</b><span class="sub" data-drive>Leyendo la versión del Excel…</span>', '<button type="button" class="btn sec" data-guardar-ver disabled>Guardar</button>')}
      ${ppto ? `<label class="pub-vista"><span class="sub">Cómo se organiza el PDF</span><select data-vista aria-label="Cómo se organiza el PDF"><option value="capitulos">Por capítulos</option><option value="espacios">Por espacios</option></select></label>` : ''}
      <div data-pasos></div>
    </div></div>`;
  document.body.appendChild(fondo);
  fondo.onclick = ev => { if (ev.target === fondo) cerrar(); };
  $f('#pub-cerrar').onclick = cerrar;
  const vista = () => $f('[data-vista]')?.value || 'capitulos';
  const docNombre = () => ppto ? `Presupuesto de obra por ${vista() === 'espacios' ? 'espacios' : 'capítulos'}, fase ${tipo === 'diseno' ? 'diseño' : 'obra'}` : nombre;
  let ver = null;
  // Pasos según la publicación elegida: interno solo genera el PDF; cliente además lo carga al portal o lo envía
  const pintarPasos = () => {
    $f('[data-pasos]').innerHTML = (cliente ? fila('portal', `Lo deja en el portal del cliente y le llega un aviso corto para revisarlo y descargarlo allí, sin el documento adjunto.<span class="sub" data-portal></span>`, `<button type="button" class="btn" data-paso="portal"${ver ? '' : ' disabled'}>Cargar al portal del cliente</button>`) : '')
      + (cliente ? fila('enviar', 'Abre el correo para revisar el asunto, el mensaje, los links y los archivos antes de enviarlo desde proyectos@regenerativo.co. Lo enviado queda en DOC _ ENV.', btnIco('enviar', 'Enviar documento al cliente', `data-paso="enviar"${ver ? '' : ' disabled'}`)) : '');
    fondo.querySelectorAll('[data-paso]').forEach(b => b.onclick = async () => {
      const t = b.innerHTML; b.disabled = true; if (!b.classList.contains('ico')) b.textContent = 'Un momento…';
      try { const m = await pasos[b.dataset.paso](); if (m) alert(m); } catch (err) { alert(msg(err)); }
      if (b.isConnected) { b.disabled = false; b.innerHTML = t; }
    });
    enPortal();
  };
  // En el portal: la versión que ve hoy el cliente
  const enPortal = async () => {
    const el = $f('[data-portal]'); if (!el) return;
    try {
      if (!ppto) { const r = await D.ganttPublicado(e.id, tipo); el.textContent = r ? ` En el portal: v${String(r.version).padStart(2, '0')} · ${fecha(String(r.publicado_en || r.corte).slice(0, 10))}.` : ' Todavía no está en el portal.'; }
      else { const V = D.MODO_DEMO ? null : await estadoPublicacion(e, tipo); el.textContent = V?.publicado ? ` En el portal: ${V.version.v} · ${fecha(String(V.version.fecha).slice(0, 10))}.` : ' Todavía no está en el portal.'; }
    } catch (_) { el.textContent = ''; }
  };
  const pasos = {
    portal: async () => {
      const r = mod === 'gantt' ? await M.publicarGanttCliente({ ...ctx, ganttTipo: tipo }) : await publicarPresupuesto(e, vista(), tipo, ver.v);
      // Programación: además, el PDF queda en PROGRAMACIÓN/DOC _ CLIENTE, lo único de esa carpeta que el cliente ve
      if (mod === 'gantt') { const p = await M.pdfCrono({ ...ctx, ganttTipo: tipo }, ver.v, 'cliente'); await D.presupuesto('crono_pdf_guardar', { encargo_id: e.id, tipo, publicacion: 'cliente', base64: p.base64, version: ver.v }).catch(() => null); }
      await enPortal(); alCargar?.();
      // Aviso al cliente de que hay un ajuste para revisar en su portal (sin adjunto), si el encargo está activo para él
      const av = await D.correoCliente('aviso_ajuste', { encargo_id: e.id, modulo: mod, documento: ppto ? docNombre() : (tipo === 'diseno' ? 'Cronograma de diseño' : 'Cronograma de obra'), version: ver.v }).catch(err => ({ enviado: false, motivo: msg(err) }));
      return (mod === 'gantt' ? `Cargado al portal como v${String(r.version).padStart(2, '0')}.` : `Cargado al portal: ${r.nombre}.`) + (av?.enviado ? ` Aviso enviado a ${av.para}.` : ` No salió el aviso: ${av?.motivo || 'sin respuesta'}.`);
    },
    // Se envía y, si salió, queda guardado en DOC _ ENV con su fecha (Andrés, 31 dic 2026)
    enviar: async () => {
      const r = ppto ? await pdfParaEnviar(e, vista(), tipo, ver.v) : await M.pdfCrono({ ...ctx, ganttTipo: tipo }, ver.v, 'enviado');
      const m = await ventanaEnvio({ encargo_id: e.id, documento: docNombre(), version: ver.v, nombre: r.nombre }, r.base64);
      if (!m) return;   // se cerró la ventana de envío sin enviar
      const g = await D.presupuesto(ppto ? 'pres_pdf_guardar' : 'crono_pdf_guardar', { encargo_id: e.id, tipo, vista: vista(), publicacion: 'enviado', base64: r.base64, version: ver.v }).catch(err => ({ error: msg(err) }));
      cerrar();
      return m + (g?.nombre ? ` Guardado en DOC _ ENV: ${g.nombre}.` : ` No quedó en DOC _ ENV: ${g?.error || 'sin respuesta'}.`);
    },
  };
  pintarPasos();
  // 1. La versión vigente del Excel (abrir Publicar no crea versiones; Guardar pregunta misma o nueva, Andrés 1 ene 2027)
  const pintarVer = (r, txt) => { ver = r; $f('[data-drive]').textContent = `${r.v}${txt ? ' · ' + txt : ''}`; fondo.querySelectorAll('[data-paso], [data-guardar-ver]').forEach(b => { b.disabled = false; }); };
  try {
    const r = (await D.presupuesto('version_actual', { encargo_id: e.id, modulo: mod, tipo }))?.version;
    if (!r) throw new Error('Este encargo todavía no tiene el Excel de esa fase.');
    pintarVer(r, r.fecha ? `guardada el ${fecha(String(r.fecha).slice(0, 10))}` : '');
  } catch (err) { $f('[data-drive]').textContent = 'No se pudo leer la versión: ' + msg(err); }
  $f('[data-guardar-ver]').onclick = async () => {
    const g = await guardarVersion({ e, mod, tipo, v: ver?.v });
    if (g) { pintarVer(g, g.nueva ? 'versión nueva, guardada hoy' : 'guardada hoy en la misma versión'); alCargar?.(); }
  };
}

// Ventana de envío al cliente (Andrés, 31 dic 2026: «si necesito el cuerpo del correo y el asunto poder editarlos… anexar o
// agregar links y agregar archivos»): asunto y mensaje con la sugerencia ya escrita, links y archivos anexos. Si no se toca nada,
// solo Enviar. Nada sale hasta tocar Enviar. Devuelve el texto de confirmación, o null si se cerró sin enviar.
const MB = n => n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toLocaleString('es-CO', { maximumFractionDigits: 1 })} MB`;
function ventanaEnvio(cuerpo, base64) {
  return new Promise(resolve => {
    const fondo = document.createElement('div'); fondo.className = 'modal-fondo';
    const $f = s => fondo.querySelector(s);
    let fin = false;
    const cerrar = (m = null) => { if (fin) return; fin = true; fondo.remove(); removeEventListener('hashchange', alNav); resolve(m); };
    const alNav = () => cerrar(null);
    addEventListener('hashchange', alNav);
    const anexos = [], bytes = b => Math.floor(String(b).length * 3 / 4);
    fondo.innerHTML = `<div class="modal modal-ajustes modal-envio" role="dialog" aria-label="Enviar al cliente">
      <div class="aj-cab"><div><h2>Enviar al cliente</h2><p class="sub">${esc(cuerpo.documento || 'Documento')}${cuerpo.version ? ' · ' + esc(cuerpo.version) : ''}</p></div>${btnIco('x', 'Cerrar sin enviar', 'id="env-x"')}</div>
      <div class="env-form">
        <p class="sub" data-env-para>Preparando el correo…</p>
        <label class="env-campo"><span class="env-et">Asunto</span><input type="text" id="env-asunto" disabled></label>
        <label class="env-campo"><span class="env-et">Mensaje</span><textarea id="env-msj" rows="6" disabled></textarea></label>
        <div class="env-campo"><span class="env-et">Links</span><div data-env-links></div><button type="button" class="btn sec mini" id="env-link">Agregar link</button></div>
        <div class="env-campo"><span class="env-et">Archivos</span><div data-env-arch></div><p class="sub" data-env-peso></p>
          <button type="button" class="btn sec mini" id="env-add">Agregar archivo</button><input type="file" id="env-file" multiple hidden></div>
        <div class="env-pie"><button type="button" class="btn sec" id="env-cancelar">Cancelar</button><button type="button" class="btn" id="env-ok" disabled>Enviar</button></div>
      </div></div>`;
    document.body.appendChild(fondo);
    fondo.onclick = ev => { if (ev.target === fondo) cerrar(null); };
    $f('#env-x').onclick = () => cerrar(null); $f('#env-cancelar').onclick = () => cerrar(null);
    const filaLink = () => { const d = document.createElement('div'); d.className = 'env-fila';
      d.innerHTML = `<input type="text" placeholder="Texto del link" aria-label="Texto del link" data-lt><input type="url" placeholder="https://…" aria-label="Dirección del link" data-lu>${btnIco('x', 'Quitar link')}`;
      d.querySelector('button').onclick = () => d.remove(); $f('[data-env-links]').appendChild(d); d.querySelector('[data-lt]').focus(); };
    $f('#env-link').onclick = filaLink;
    const pintarArch = () => {
      const total = bytes(base64) + anexos.reduce((t, a) => t + bytes(a.base64), 0);
      $f('[data-env-arch]').innerHTML = `<div class="env-arch"><span>${esc(cuerpo.nombre || 'documento.pdf')}</span><span class="sub">${MB(bytes(base64))}</span></div>`
        + anexos.map((a, i) => `<div class="env-arch"><span>${esc(a.nombre)}</span><span class="sub">${MB(bytes(a.base64))}</span>${btnIco('x', 'Quitar archivo', `data-quitar="${i}"`)}</div>`).join('');
      fondo.querySelectorAll('[data-quitar]').forEach(b => b.onclick = () => { anexos.splice(+b.dataset.quitar, 1); pintarArch(); });
      const pasa = total > 3 * 1048576;
      $f('[data-env-peso]').textContent = `Total adjunto: ${MB(total)}${pasa ? ' · pasa de 3 MB y el correo no saldría: quita archivos o compártelos como link' : ''}`;
      $f('[data-env-peso]').classList.toggle('env-aviso', pasa);
      return !pasa;
    };
    $f('#env-add').onclick = () => $f('#env-file').click();
    $f('#env-file').onchange = async ev => {
      for (const f of ev.target.files) {
        const b64 = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).replace(/^data:[^,]*,/, '')); r.onerror = no; r.readAsDataURL(f); });
        anexos.push({ nombre: f.name, base64: b64, tipo: f.type || 'application/octet-stream' });
      }
      ev.target.value = ''; pintarArch();
    };
    pintarArch();
    // La sugerencia la arma el servidor (asunto REG  I  PROYECTO  I …, saludo y texto); aquí solo se edita
    D.correoCliente('enviar_documento', { ...cuerpo, previa: true }).then(pv => {
      if (fin) return;
      if (pv?.enviado === false) { $f('[data-env-para]').textContent = pv.motivo || 'No se puede enviar.'; return; }
      $f('[data-env-para]').innerHTML = `Para <b>${esc(pv.para)}</b> · copia ${esc(pv.copia || '')} · desde ${esc(pv.desde || '')}`;
      $f('#env-asunto').value = pv.asunto || ''; $f('#env-msj').value = pv.mensaje || '';
      ['#env-asunto', '#env-msj', '#env-ok'].forEach(k => { $f(k).disabled = false; });
    }).catch(err => { if (!fin) $f('[data-env-para]').textContent = 'No se pudo preparar el correo: ' + msg(err); });
    $f('#env-ok').onclick = async () => {
      if (!pintarArch()) return;
      const links = [...fondo.querySelectorAll('.env-fila')].map(d => ({ texto: d.querySelector('[data-lt]').value.trim(), url: d.querySelector('[data-lu]').value.trim() })).filter(l => l.url);
      const malo = links.find(l => !/^https:\/\/\S+$/i.test(l.url));
      if (malo) { alert(`El link «${malo.url}» debe empezar por https://`); return; }
      const b = $f('#env-ok'); b.disabled = true; b.textContent = 'Enviando…';
      try {
        const s = await D.correoCliente('enviar_documento', { ...cuerpo, base64, asunto: $f('#env-asunto').value, mensaje: $f('#env-msj').value, links, anexos });
        if (!s?.enviado) throw new Error(s?.motivo || 'No se envió.');
        cerrar(`Enviado a ${s.para}.`);
      } catch (err) { alert('No se envió: ' + msg(err)); b.disabled = false; b.textContent = 'Enviar'; }
    };
  });
}

// ---------------- Ajustes generales ----------------
// Ajustes (Andrés, 25 dic 2026, maqueta aprobada): primero Gestionar (usuarios, clientes, equipo, proveedores y asociados,
// cada uno con su interruptor), luego cómo está cada área, la actividad y los accesos de clientes, y al final la configuración.
// Recursos dejó de estar en el menú: vive aquí. Las notificaciones pasan a la campana del título.
// Versión del portal que ve el usuario (Andrés, 25 dic 2026): v01 hasta el 1 de enero; los ajustes después son v02
const VERSION_PORTAL = 'v01';
let _ajTab = 'usuarios';
const AJ_TABS = [['usuarios', 'Usuarios'], ['clientes', 'Clientes'], ['equipo', 'Equipo'], ['proveedor', 'Proveedores'], ['asociado', 'Asociados']];
// «Hoy 10:32», «Ayer», «Hace 5 d», o la fecha; sin dato, «Nunca»
function hace(t) {
  if (!t) return 'Nunca';
  const d = new Date(t), h = new Date(); const dia = x => new Date(x.getFullYear(), x.getMonth(), x.getDate());
  const n = Math.round((dia(h) - dia(d)) / 864e5);
  if (n <= 0) return 'Hoy ' + d.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
  if (n === 1) return 'Ayer';
  if (n < 7) return `Hace ${n} d`;
  return fecha(iso(d));
}
const AJ_QUE = { encargos: 'el encargo', propuestas: 'una propuesta', encargo_adicionales: 'un adicional', fin_movimientos: 'un movimiento de finanzas',
  encargo_responsables: 'los recursos del encargo', documentos: 'un documento', cuentas_cobro: 'una cuenta de cobro', miembros_encargo: 'el acceso de una persona' };
const AJ_ACC = { crear: 'creó', editar: 'cambió', borrar: 'quitó', fase: 'pasó a obra' };

async function vistaAjustes(s, qs) {
  const [fest, us, encs, od, clis, pa, rh, pagos] = await Promise.all([D.festivos(), D.usuarios().catch(() => []), D.encargos(),
    D.MODO_DEMO ? { conectado: false } : D.onedrive('estado').catch(e => ({ error: e.message })), D.clientes().catch(() => []),
    D.panelAjustes().catch(() => null), D.rhPersonas().catch(() => []), D.rhPagos().catch(() => [])]);
  const msjOd = { ok: 'OneDrive quedó conectado.', error: 'No se pudo conectar OneDrive. Vuelve a intentar.', expirado: 'La autorización tardó demasiado. Vuelve a intentar.' }[qs?.get('onedrive')] || '';
  const ROL = { admin: 'Administración', facturacion: 'Facturación', equipo: 'Asociado', cliente: 'Cliente' };
  const cuenta = Object.fromEntries((pa?.cuentas || []).map(c => [c.id, c]));
  const est = pa?.estado || {};
  const recargar = () => vistaAjustes(s, null);
  const sw = (on, attrs, nom, dis = false) => `<button type="button" class="enc-switch" role="switch" aria-checked="${on}" aria-label="${on ? 'Apagar' : 'Encender'} ${esc(nom)}" title="${on ? 'Activo: toca para apagar' : 'Apagado: toca para encender'}" ${attrs}${dis ? ' disabled' : ''}><i></i></button>`;

  // ── Gestionar ──
  const tUsuarios = () => `<table class="t-compacta t-ajustes t-usuarios"><thead><tr><th>Nombre</th><th>Rol</th><th class="col-opc">Encargos</th><th class="col-opc">Último ingreso</th><th class="aj-c">Activo</th><th></th></tr></thead>
    <tbody>${us.map(u => { const c = cuenta[u.id], on = !c?.apagada, rol = u.roles[0] || u.encargos[0]?.rol;
      const tecnica = (u.email || '').endsWith('@clientes.portal.regenerativo.co');   // cuenta de acceso por nombre del encargo: el correo interno no le dice nada a nadie
      return `<tr${on ? '' : ' class="apagada"'}><td><b>${esc(u.nombre || (tecnica ? 'Acceso de cliente' : u.email))}</b>${u.nombre && !tecnica ? `<div class="sub">${esc(u.email || '')}</div>` : ''}</td>
      <td>${rol ? `<span class="etiqueta">${ROL[rol] || esc(rol)}</span>` : '—'}</td>
      <td class="col-opc sub">${u.roles.includes('admin') ? 'Todos' : u.encargos.map(x => esc(x.nombre)).join(', ') || '—'}</td>
      <td class="col-opc sub">${pa ? hace(c?.ultimo) : '—'}</td>
      <td class="aj-c">${sw(on, `data-us-on="${u.id}"`, u.nombre || u.email, u.id === s.id || !pa)}</td>
      <td class="acciones-fila">${btnIco('editar', 'Editar usuario', `data-us="${u.id}"`)}${u.id !== s.id ? btnIco('borrar', 'Quitar cuenta', `data-quitar-us="${u.id}"`) : ''}</td></tr>`; }).join('') || '<tr><td colspan="6" class="sub">Sin usuarios.</td></tr>'}</tbody></table>`;
  const tClientes = () => `<table class="t-compacta t-ajustes t-una-linea"><thead><tr><th>Cliente</th><th class="col-opc">Documento</th><th class="col-opc">Correo</th><th class="col-opc">Teléfono</th><th></th></tr></thead>
    <tbody>${clis.map(c => `<tr><td title="${esc(c.nombre)}"><b>${esc(c.nombre)}</b> <span class="sub">· ${c.tipo === 'empresa' ? 'Empresa' : 'Persona'}${c.representante ? ' · ' + esc(c.representante) : ''}</span></td>
      <td class="col-opc">${c.documento ? esc((c.tipo_documento ? c.tipo_documento + ' ' : '') + c.documento) : '<span class="sub">Sin documento</span>'}</td>
      <td class="col-opc">${c.email ? esc(c.email) : '<span class="xxx">Sin correo</span>'}</td>
      <td class="col-opc">${esc(c.telefono || '—')}</td>
      <td class="acciones-fila">${btnIco('editar', 'Editar cliente', `data-cli="${c.id}"`)}</td></tr>`).join('') || '<tr><td colspan="5" class="sub">Sin clientes.</td></tr>'}</tbody></table>`;
  const deTab = t => rh.filter(p => t === 'equipo' ? ['empleado', 'contratista'].includes(p.tipo || 'empleado') : (p.tipo || 'empleado') === t)
    .sort((a, b) => (b.activa - a.activa) || a.nombre.localeCompare(b.nombre, 'es'));
  const resumen = p => { const l = pagos.filter(x => x.persona_id === p.id); return l.length ? `${l.length} ${l.length === 1 ? 'pago' : 'pagos'} · ${cop(l.reduce((t, x) => t + Number(x.valor), 0))}` : 'Sin pagos'; };
  const tPersonas = t => { const l = deTab(t); return `<table class="t-compacta t-ajustes"><thead><tr><th>Nombre</th><th class="col-opc">${t === 'equipo' ? 'Tipo' : 'En pagos'}</th><th class="col-opc">Pagos</th><th class="aj-c">Activo</th><th></th></tr></thead>
    <tbody>${l.map(p => `<tr${p.activa ? '' : ' class="apagada"'}><td><b>${esc(p.nombre)}</b></td>
      <td class="col-opc sub">${t === 'equipo' ? RH_TIPOS[p.tipo || 'empleado'] : esc(p.nombre_corto || '—')}</td>
      <td class="col-opc sub">${resumen(p)}</td>
      <td class="aj-c">${sw(!!p.activa, `data-rh-on="${p.id}"`, p.nombre)}</td>
      <td class="acciones-fila">${btnIco('editar', 'Ver y editar la ficha', `data-rh="${p.id}"`)}</td></tr>`).join('') || `<tr><td colspan="5" class="sub">Todavía no hay nadie aquí.</td></tr>`}</tbody></table>`; };
  const AYUDA = { usuarios: 'Cuentas del equipo y de clientes que entran al portal. Apagada no puede entrar; no se borra nada.',
    clientes: 'Cada cliente se escribe una sola vez: propuestas, encargos, contratos y cuentas de cobro toman sus datos de aquí.',
    equipo: 'Empleados y contratistas que eliges en Nómina y honorarios. Apagado no aparece en los pagos nuevos; sus pagos se conservan.',
    proveedor: 'Empresas y personas que eliges en los pagos a proveedores. Apagado no aparece en los pagos nuevos.',
    asociado: 'Asociados de regenerativo. Apagado no aparece en los pagos nuevos.' };
  // Asociados con cuenta en el portal: qué encargos ve y edita; el lápiz cambia los encargos
  const asocs = us.filter(u => !u.roles.length && u.encargos.some(x => x.rol === 'equipo'));
  const tCuentasAsoc = () => `<table class="t-compacta t-ajustes"><thead><tr><th>Acceso al portal</th><th>Encargos que ve y edita</th><th></th></tr></thead>
    <tbody>${asocs.map(u => `<tr><td><b>${esc(u.nombre || u.email)}</b>${u.nombre ? `<div class="sub">${esc(u.email || '')}</div>` : ''}</td>
      <td class="sub">${u.encargos.filter(x => x.rol === 'equipo').map(x => esc(x.nombre)).join(', ')}</td>
      <td class="acciones-fila">${btnIco('editar', 'Cambiar sus encargos', `data-us="${u.id}"`)}</td></tr>`).join('') || '<tr><td colspan="3" class="sub">Ningún asociado tiene cuenta todavía. Créala en Usuarios con «+ Nuevo usuario», rol Asociado.</td></tr>'}</tbody></table>`;
  const cuerpoTab = t => t === 'usuarios' ? tUsuarios() : t === 'clientes' ? tClientes() : t === 'asociado' ? tPersonas(t) + tCuentasAsoc() : tPersonas(t);
  const accTab = t => t === 'usuarios' ? '<button type="button" class="btn mini" data-aj-nuevo>+ Nuevo usuario</button>'
    : t === 'clientes' ? '<button type="button" class="btn mini" data-aj-nuevo>+ Nuevo cliente</button>'
    : `<label class="btn sec mini" id="rh-rut-l" title="Elige el PDF del RUT y la ficha se llena sola">${ico('subir')}Crear desde el RUT<input type="file" id="rh-rut" accept="application/pdf,.pdf" hidden></label><button type="button" class="btn mini" data-aj-nuevo>+ Nuevo</button>`;   // con texto: el ícono solo no decía qué hacía (Andrés, 26 dic 2026)

  // ── Estado del sistema: se calcula al abrir la página ──
  const tile = (tono, nom, txt, href) => `<a class="aj-est ${tono}" href="${href}"><b><span class="punto"></span>${nom}</b><span class="sub">${txt}</span></a>`;
  const pl = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  const estado = !pa ? '<p class="sub">No se pudo leer el estado del sistema.</p>' : `<div class="aj-estados">
    <div class="aj-est aj-est-od ${od?.conectado ? 'ok' : 'mal'}"><b><span class="punto"></span>OneDrive</b><span class="sub" title="${esc(od?.cuenta || '')}">${od?.conectado ? `Conectado · ${esc(od.cuenta || '')}` : 'Sin conectar'}</span><button type="button" class="btn sec mini" id="od-conectar">${od?.conectado ? 'Volver a conectar' : 'Conectar'}</button></div>
    ${tile('ok', 'Encargos', pl(encs.filter(x => x.estado === 'activo' || x.estado === 'por_iniciar').length, 'encargo vigente', 'encargos vigentes'), '#/encargos')}
    ${tile(est.accesos ? 'ok' : 'gris', 'Acceso de clientes', est.accesos ? pl(est.accesos, 'acceso activo', 'accesos activos') : 'Ningún acceso activo', '#/ajustes')}
    ${tile(est.por_confirmar ? 'ojo' : 'ok', 'Finanzas', est.por_confirmar ? pl(est.por_confirmar, 'movimiento por confirmar', 'movimientos por confirmar') : 'Todo confirmado', '#/finanzas')}
    ${tile(est.enviados_30 || est.recibidos_30 ? 'ok' : 'gris', 'Correos', `${pl(est.enviados_30, 'enviado', 'enviados')} y ${pl(est.recibidos_30, 'recibido', 'recibidos')} en 30 días`, '#/encargos')}
    ${tile(est.excel ? 'ok' : 'gris', 'Excel', est.excel ? `${pl(est.excel, 'archivo sincronizado', 'archivos sincronizados')} · ${hace(est.excel_ultimo)}` : 'Sin archivos sincronizados', '#/encargos')}
    ${tile(est.dispositivos ? 'ok' : 'ojo', 'Notificaciones', est.dispositivos ? `Llegan a ${pl(est.dispositivos, 'dispositivo', 'dispositivos')}` : 'Ningún dispositivo las recibe', '#/ajustes')}
    ${tile('ok', 'Propuestas', est.propuestas_espera ? pl(est.propuestas_espera, 'en espera', 'en espera') : 'Ninguna en espera', '#/propuestas')}</div>`;
  const lista = (l, fila, vacio) => l.length ? `<ul class="aj-lista">${l.map(fila).join('')}</ul>` : `<p class="sub">${vacio}</p>`;
  const actividad = lista(pa?.actividad || [], a => `<li><span class="aj-cuando">${hace(a.fecha)}</span><span class="aj-que">${esc(a.quien || 'El sistema')} ${AJ_ACC[a.accion] || 'cambió'} ${AJ_QUE[a.tabla] || 'un registro'}${a.encargo ? ` <span class="sub">· ${esc(a.encargo)}</span>` : ''}</span></li>`, 'Sin actividad registrada.');
  const enviados = lista(pa?.enviados || [], c => `<li><span class="aj-cuando">${hace(c.fecha)}</span><span class="aj-que" title="${esc(c.asunto || '')}">${esc(c.asunto || 'Sin asunto')}${c.encargo ? ` <span class="sub">· ${esc(c.encargo)}</span>` : ''}</span></li>`, 'El portal no ha enviado correos de encargos.');

  const html = `
    ${msjOd ? `<div class="aviso-ej">${msjOd}</div>` : ''}
    <div class="aj-ancla"><div class="aj-campana-menu" id="aj-avisos" hidden><section class="panel" id="avisos-disp"></section><section class="panel" id="avisos-prefs"></section></div></div>
    <section class="panel aj-gestionar">
      <div class="od-cab"><h3>Gestionar</h3><span class="sub" id="aj-ayuda">${AYUDA[_ajTab]}</span><span class="aj-gest-acc" id="aj-acc">${accTab(_ajTab)}</span></div>
      <nav class="lv-seg" role="tablist" aria-label="Gestionar">${AJ_TABS.map(([k, t]) => `<button type="button" role="tab" class="${k === _ajTab ? 'activo' : ''}" aria-selected="${k === _ajTab}" data-aj-tab="${k}">${t}</button>`).join('')}</nav>
      <div class="tabla-cont" id="aj-tabla">${cuerpoTab(_ajTab)}</div>
    </section>
    <div class="aj-dos">
      <section class="panel"><div class="od-cab"><h3>Estado del sistema</h3><span class="sub">Portal ${VERSION_PORTAL} · calculado al abrir esta página</span></div>${estado}</section>
      <section class="panel"><div class="od-cab"><h3>Actividad reciente</h3><span class="sub">Cambios en encargos, propuestas y finanzas</span></div>${actividad}</section>
    </div>
    <section class="panel">
      <div class="od-cab"><h3>Accesos de clientes</h3><span class="sub">Pestaña Clientes del acceso · su correo y un código de 6 dígitos</span></div>
      <div class="tabla-cont"><table class="t-compacta t-ajustes t-accesos"><thead><tr><th>Encargo</th><th>Ingreso con correo</th><th class="col-opc">Estado</th><th class="col-opc">Último ingreso</th><th></th></tr></thead>
      <tbody>${encs.map(x => `<tr><td><b>${esc(x.nombre)}</b><div class="sub">${esc(x.cliente?.nombre || '')}</div></td>
        <td>${x.acceso_correo ? `<span class="aj-val">${esc(String(x.cliente?.email || '').split(/[,;\s]+/)[0])}</span>` : x.cliente?.email ? '<span class="sub">Apagado</span>' : '<span class="sub">Sin correo del cliente</span>'}</td>
        <td class="col-opc">${x.estado === 'cerrado' ? '<span class="etiqueta">Apagado · cancelado</span>' : x.cliente_usuario_id && x.acceso_correo ? '<span class="etiqueta despego">Activo</span>' : '<span class="etiqueta">Sin acceso</span>'}</td>
        <td class="col-opc sub">${x.cliente_usuario_id && pa ? hace(cuenta[x.cliente_usuario_id]?.ultimo) : '—'}</td>
        <td class="acciones-fila"><button type="button" class="btn mini sec" data-acceso="${esc(D.slugEncargo(x))}">Gestionar</button></td></tr>`).join('')}</tbody></table></div>
    </section>
    <section class="panel" id="aj-correos"><div class="od-cab"><h3>Últimos correos</h3><span class="sub">Enviados y recibidos en tu buzón, también los de propuestas</span></div>${enviados}</section>
    <div class="aj-config">
      <section class="panel" id="dos-pasos"></section>
      <section class="panel"><div class="od-cab"><h3>Base de precios y festivos</h3><span class="sub">APU, insumos y calendario de Colombia</span></div>
        <div class="aj-botones"><a class="btn sec mini" href="#/base-precios">Base de precios</a><button type="button" class="btn sec mini" id="aj-festivos" aria-expanded="false">Festivos</button></div></section>
    </div>
    <section class="panel" id="aj-cal" hidden><div class="od-cab"><h3>Festivos</h3><span class="sub">Cuentan para los días de trabajo de los encargos</span></div><div id="calendario"></div></section>
    ${D.MODO_DEMO ? '<button class="btn sec mini" id="reiniciar">Reiniciar datos de ejemplo</button>' : ''}`;
  const campana = `<button type="button" class="btn sec mini ico" id="aj-campana" title="Notificaciones: este dispositivo y qué recibo" aria-label="Notificaciones" aria-expanded="false" aria-controls="aj-avisos">${ico('campana')}</button>`;
  marco(s, { titulo: 'Ajustes', h1: 'Ajustes', eyebrow: 'Personas, estado y configuración', ruta: 'Ajustes generales', activo: 'ajustes', html, acciones: campana });
  // Últimos correos del buzón (Outlook), enviados y recibidos: se leen aparte para no demorar la página
  D.ultimosCorreos().then(cs => {
    const caja = $('#aj-correos'); if (!caja || !cs.length) return;
    caja.querySelector('.aj-lista, p.sub')?.replaceWith(Object.assign(document.createElement('div'), { innerHTML: lista(cs, c => `<li><span class="aj-cuando">${hace(c.fecha)}</span><span class="aj-que" title="${esc(c.asunto || '')}">${esc(c.asunto || 'Sin asunto')} <span class="sub">· ${c.direccion === 'enviado' ? 'para' : 'de'} ${esc(c.con || '')}</span></span></li>`, '') }).firstElementChild);
  }).catch(() => {});

  calendarioFestivos($('#calendario'), fest);
  panelAvisos($('#avisos-disp')).then(() => panelPrefsAvisos($('#avisos-prefs')));
  panelDosPasos($('#dos-pasos'));
  $('#aj-festivos').onclick = ev => { const c = $('#aj-cal'), b = ev.currentTarget; c.hidden = !c.hidden; b.setAttribute('aria-expanded', String(!c.hidden)); if (!c.hidden) c.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); };
  // Campana: abre y cierra el menú de notificaciones; se cierra al tocar fuera o con Esc
  const menu = $('#aj-avisos'), bCamp = $('#aj-campana');
  const abrirCampana = si => { menu.hidden = !si; bCamp.setAttribute('aria-expanded', String(si)); };
  bCamp.onclick = () => abrirCampana(menu.hidden);
  if (!vistaAjustes.campana) {
    document.addEventListener('click', ev => { const m = $('#aj-avisos'); if (m && !m.hidden && !m.contains(ev.target) && !ev.target.closest('#aj-campana')) { m.hidden = true; $('#aj-campana')?.setAttribute('aria-expanded', 'false'); } });
    document.addEventListener('keydown', ev => { const m = $('#aj-avisos'); if (ev.key === 'Escape' && m && !m.hidden) { m.hidden = true; $('#aj-campana')?.setAttribute('aria-expanded', 'false'); } });
    vistaAjustes.campana = true;
  }
  const r = $('#reiniciar'); if (r) r.onclick = () => { D.reiniciarDemo(); location.hash = '#/'; ir(); };
  $('#od-conectar').onclick = async () => { try { location.href = (await D.onedrive('url')).url; } catch (e) { alert(msg(e)); } };
  // Accesos de clientes: «Gestionar» abre el acceso de ese encargo aquí mismo
  document.querySelectorAll('[data-acceso]').forEach(b => b.onclick = () => modalAccesoCliente(b.dataset.acceso));
  document.querySelectorAll('[data-copia]').forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.copia); } catch (err) {} const o = b.textContent; b.textContent = 'Copiado ✓'; setTimeout(() => b.textContent = o, 1600); });

  // Pestañas de Gestionar: una a la vez, se recuerda la última
  const enlazar = () => {
    const t = _ajTab, cont = $('#aj-tabla');
    $('[data-aj-nuevo]').onclick = () => t === 'usuarios' ? modalNuevaCuenta(encs, us) : t === 'clientes' ? modalCliente(null, c => { if (c) recargar(); })
      : fichaPersona({ tipo: t === 'equipo' ? 'empleado' : t }, rh, recargar);
    const rut = $('#rh-rut'); if (rut) rut.onchange = ev => leerRutPersona(ev, rh, recargar);
    cont.querySelectorAll('[data-us]').forEach(b => b.onclick = () => modalUsuario(us.find(u => u.id === b.dataset.us), encs));
    cont.querySelectorAll('[data-quitar-us]').forEach(b => b.onclick = () => quitarCuenta(us.find(u => u.id === b.dataset.quitarUs), us, encs, b));
    cont.querySelectorAll('[data-cli]').forEach(b => b.onclick = () => modalCliente(clis.find(c => c.id === b.dataset.cli), c => { if (c) recargar(); }));
    cont.querySelectorAll('[data-rh]').forEach(b => b.onclick = () => fichaPersona(rh.find(p => p.id === b.dataset.rh), rh, recargar));
    cont.querySelectorAll('[data-us-on]').forEach(b => b.onclick = async () => {
      const u = us.find(x => x.id === b.dataset.usOn), on = b.getAttribute('aria-checked') === 'true';
      if (on && !await confirmar(`¿Apagar la cuenta de ${u.nombre || u.email}?\n\nNo podrá entrar al portal hasta que la vuelvas a encender. No se borra nada.`, { ok: 'Apagar' })) return;
      b.disabled = true;
      try { await D.activarCuenta(u.id, !on); if (cuenta[u.id]) cuenta[u.id].apagada = on; else cuenta[u.id] = { id: u.id, apagada: on }; b.setAttribute('aria-checked', String(!on)); b.closest('tr').classList.toggle('apagada', on); }
      catch (e) { alert(msg(e)); }
      b.disabled = false;
    });
    cont.querySelectorAll('[data-rh-on]').forEach(b => b.onclick = async () => {
      const p = rh.find(x => x.id === b.dataset.rhOn), on = b.getAttribute('aria-checked') === 'true';
      b.disabled = true;
      try { await D.rhGuardarPersona({ id: p.id, activa: !on }); p.activa = !on; b.setAttribute('aria-checked', String(!on)); b.closest('tr').classList.toggle('apagada', on); }
      catch (e) { alert(msg(e)); }
      b.disabled = false;
    });
  };
  document.querySelectorAll('[data-aj-tab]').forEach(b => b.onclick = () => {
    _ajTab = b.dataset.ajTab;
    document.querySelectorAll('[data-aj-tab]').forEach(x => { const a = x === b; x.classList.toggle('activo', a); x.setAttribute('aria-selected', String(a)); });
    $('#aj-ayuda').textContent = AYUDA[_ajTab]; $('#aj-acc').innerHTML = accTab(_ajTab); $('#aj-tabla').innerHTML = cuerpoTab(_ajTab);
    enlazar();
  });
  enlazar();
}

// Ingresar una persona o proveedor desde el PDF de su RUT (Ajustes → Gestionar)
async function leerRutPersona(ev, lista, recargar) {
  const a = ev.target.files[0]; ev.target.value = ''; if (!a) return;
  const l = $('#rh-rut-l'); l?.classList.add('cargando');
  let datos = {}, aviso = '';
  try { const { leerRut } = await import('./rut.js?v=422'); datos = await leerRut(a); }
  catch (e) { console.error(e); aviso = 'No se pudo leer el PDF.'; }
  l?.classList.remove('cargando');
  const n = Object.keys(datos).length;
  if (!aviso) aviso = !n ? 'No encontré texto en este PDF; puede ser un RUT escaneado. Llena los datos a mano.' : !datos.nombre || !datos.nit ? 'Leí parte del RUT. Completa lo que falte y revisa todo antes de guardar.' : 'Datos leídos del RUT. Revísalos antes de guardar.';
  fichaPersona({ ...datos, tipo: datos.tipo_persona === 'juridica' ? 'proveedor' : 'empleado' }, lista, recargar, aviso);
}

// Calendario mensual de festivos: un punto en cada festivo, flechas para cambiar de mes
function calendarioFestivos(el, fest) {
  const MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const hoy = iso(new Date());
  const porFecha = Object.fromEntries(fest.map(f => [f.fecha, f.nombre]));
  let a = new Date().getFullYear(), m = new Date().getMonth();
  const pintar = () => {
    const pad = n => String(n).padStart(2, '0');
    const primero = (new Date(a, m, 1).getDay() + 6) % 7, dias = new Date(a, m + 1, 0).getDate();
    const celdas = [...Array(primero).fill(''), ...Array.from({ length: dias }, (_, i) => i + 1)];
    const delMes = fest.filter(f => f.fecha.startsWith(`${a}-${pad(m + 1)}`));
    el.innerHTML = `<div class="cal">
      <div class="cal-cab"><button type="button" class="cal-flecha" data-d="-1" aria-label="Mes anterior">‹</button><b>${MES[m]} ${a}</b><button type="button" class="cal-flecha" data-d="1" aria-label="Mes siguiente">›</button></div>
      <div class="cal-grilla">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(d => `<span class="cal-dsem">${d}</span>`).join('')}
        ${celdas.map(d => { if (!d) return '<span></span>'; const f = `${a}-${pad(m + 1)}-${pad(d)}`, fe = porFecha[f];
          return `<span class="cal-dia${fe ? ' festivo' : ''}${f === hoy ? ' hoy' : ''}" ${fe ? `title="${esc(fe)}"` : ''}>${d}${fe ? '<i></i>' : ''}</span>`; }).join('')}</div>
      <ul class="cal-lista">${delMes.length ? delMes.map(f => `<li><i></i><b>${Number(f.fecha.slice(8))}</b> ${esc(f.nombre)}</li>`).join('') : '<li class="sub">Sin festivos este mes.</li>'}</ul></div>`;
    el.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { m += Number(b.dataset.d); if (m < 0) { m = 11; a--; } if (m > 11) { m = 0; a++; } pintar(); });
  };
  pintar();
}

// Clientes: los datos legales y de contacto quedan en un solo lugar (propuestas, contratos, avisos)
// Selector de cliente de la propuesta y del encargo: «+ Nuevo cliente…» abre la ficha completa (documento opcional) y
// debajo se ven los datos de la ficha, con un enlace para completarla. En la propuesta, el documento vacío o «XXX» se toma de la ficha.
function selectorCliente(f, cli, fondo, { mayus = false, documento = false } = {}) {
  const caja = $('.ficha-cli', fondo);
  const docDe = c => c?.documento ? [c.tipo_documento, c.documento].filter(Boolean).join(' ') : '';
  const pintar = () => {
    const c = cli.find(x => x.id === f.cliente_id.value);
    if (!caja) return;
    if (!c) { caja.innerHTML = ''; return; }
    const datos = [docDe(c), c.email, c.telefono].filter(Boolean);
    caja.innerHTML = `${datos.length ? datos.map(esc).join(' · ') : 'Ficha sin documento, correo ni teléfono'} · <a href="#" class="completar-ficha">${datos.length === 3 ? 'Editar ficha' : 'Completar ficha'}</a>`;
    $('.completar-ficha', caja).onclick = ev => { ev.preventDefault(); modalCliente(c, n => { if (n) { Object.assign(c, n); llenarDoc(true); pintar(); } }); };
    llenarDoc();
  };
  const llenarDoc = (forzar = false) => {
    if (!documento || !f.documento_cliente) return;
    const c = cli.find(x => x.id === f.cliente_id.value), d = docDe(c);
    if (d && (forzar || !f.documento_cliente.value.trim() || /^xxx$/i.test(f.documento_cliente.value.trim()))) f.documento_cliente.value = d;
  };
  f.cliente_id.onchange = () => {
    if (f.cliente_id.value !== '__nuevo') return pintar();
    modalCliente(null, c => {
      if (!c) { f.cliente_id.value = ''; return pintar(); }
      if (mayus && c.nombre !== c.nombre.toUpperCase()) { c.nombre = c.nombre.toUpperCase(); D.actualizarCliente(c.id, { nombre: c.nombre }).catch(() => {}); }
      cli.push(c);
      // El cliente nuevo entra en su lugar alfabético, debajo de «— Elegir —» (antes quedaba encima)
      const sig = [...f.cliente_id.options].find(o => o.value && o.value !== '__nuevo' && o.text.localeCompare(c.nombre, 'es') > 0) || f.cliente_id.querySelector('option[value="__nuevo"]');
      sig.insertAdjacentHTML('beforebegin', `<option value="${c.id}">${esc(c.nombre)}</option>`);
      f.cliente_id.value = c.id; pintar();
    });
  };
  pintar();
  return { pintar };
}

// Ficha única del cliente: la usan propuestas, encargos, contratos, cuentas de cobro y avisos. El documento es opcional
// (no todos los clientes tienen RUT: a veces es solo el número). alListo(cliente) se usa al crearlo desde una propuesta o un encargo.
function modalCliente(c, alListo = null, nombreInicial = '') {
  const fondo = document.createElement('div'); fondo.className = 'modal-fondo';
  const v = k => esc(c?.[k] || (k === 'nombre' ? nombreInicial : ''));
  fondo.innerHTML = `<form class="modal" id="fcli"><h2>${c ? 'Cliente' : 'Nuevo cliente'}</h2>
    <p class="sub">Se escribe una sola vez y lo usan la propuesta, el encargo, los contratos y las cuentas de cobro. El documento es opcional: si tiene RUT puedes leerlo, si no, basta con el número o dejarlo vacío.</p>
    <label class="btn sec mini" id="cli-rut-l" style="margin:4px 0 12px;display:inline-flex">${ico('subir')}Crear desde el RUT<input type="file" id="cli-rut" accept="application/pdf,.pdf" hidden></label>
    <div class="grilla-form">
      <div class="ancho"><label>Nombre o razón social</label><input name="nombre" required value="${v('nombre')}"></div>
      <div><label>Tipo</label><select name="tipo"><option value="persona"${c?.tipo !== 'empresa' ? ' selected' : ''}>Persona</option><option value="empresa"${c?.tipo === 'empresa' ? ' selected' : ''}>Empresa</option></select></div>
      <div><label>Tipo de documento</label><select name="tipo_documento">${['', 'CC', 'NIT', 'CE', 'Pasaporte'].map(t => `<option${(c?.tipo_documento || '') === t ? ' selected' : ''} value="${t}">${t || '—'}</option>`).join('')}</select></div>
      <div><label>Número de documento</label><input name="documento" value="${v('documento')}"></div>
      <div><label>Representante legal</label><input name="representante" value="${v('representante')}"></div>
      <div><label>Documento del representante</label><input name="documento_representante" value="${v('documento_representante')}"></div>
      <div><label>Correo</label><input name="email" placeholder="uno o varios, separados por coma" value="${v('email')}"></div>
      <div><label>Teléfono</label><input name="telefono" value="${v('telefono')}"></div>
      <div><label>Ciudad</label><input name="ciudad" value="${v('ciudad')}"></div>
      <div><label>Dirección</label><input name="direccion" value="${v('direccion')}"></div>
    </div>
    <div class="aviso" id="aviso"></div>
    <div class="pie-modal"><button type="button" class="btn sec" id="cancelar">Cancelar</button><button class="btn" type="submit">Guardar</button></div></form>`;
  document.body.appendChild(fondo);
  $('#cancelar', fondo).onclick = () => { fondo.remove(); if (alListo) alListo(null); };
  // RUT opcional: prellena la ficha (el PDF no se sube ni se guarda)
  $('#cli-rut', fondo).onchange = async ev => {
    const a = ev.target.files[0]; ev.target.value = ''; if (!a) return;
    const f = $('#fcli', fondo), av = $('#aviso', fondo); $('#cli-rut-l', fondo).classList.add('cargando');
    try {
      const { leerRut } = await import('./rut.js?v=422'); const r = await leerRut(a);
      const pon = (k, x) => { if (x && f[k]) f[k].value = x; };
      pon('nombre', r.nombre); pon('email', r.correo); pon('telefono', r.telefono); pon('ciudad', r.ciudad); pon('direccion', r.direccion);
      if (r.nit) { f.tipo_documento.value = 'NIT'; f.documento.value = r.nit + (r.dv ? '-' + r.dv : ''); }
      if (r.tipo_persona) f.tipo.value = r.tipo_persona === 'juridica' ? 'empresa' : 'persona';
      av.textContent = Object.keys(r).length ? 'Datos leídos del RUT. Revísalos antes de guardar.' : 'No encontré texto en este PDF; llena los datos a mano.';
    } catch (e) { av.textContent = 'No se pudo leer el PDF. Llena los datos a mano.'; }
    $('#cli-rut-l', fondo).classList.remove('cargando');
  };
  $('#fcli', fondo).onsubmit = async ev => {
    ev.preventDefault();
    const d = Object.fromEntries([...new FormData(ev.target)].map(([k, x]) => [k, String(x).trim() || null]));
    if (!d.nombre) { $('#aviso', fondo).textContent = 'Escribe el nombre del cliente.'; return; }
    if (d.email && !d.email.split(',').every(x => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x.trim()))) { $('#aviso', fondo).textContent = 'Revisa el correo: no parece válido.'; return; }
    d.tipo = d.tipo || 'persona';
    try {
      if (c) {
        await D.actualizarCliente(c.id, d);
        // Las propuestas de este cliente con Word: los corchetes que sigan pendientes (documento, correo, teléfono…) se llenan con la ficha nueva
        D.propuestas().then(ps => ps.filter(p => p.cliente_id === c.id && p.archivo_ruta && p.estado !== 'despego')
          .forEach(p => D.docsWord('escribir_propuesta', { propuesta_id: p.id, campos: [] }).catch(() => {}))).catch(() => {});
        if (alListo) { fondo.remove(); alListo({ ...c, ...d }); return; }
      } else { const n = await D.crearCliente(d); if (alListo) { fondo.remove(); alListo(n); return; } }
      fondo.remove(); ir();
    }
    catch (err) { $('#aviso', fondo).textContent = msg(err); }
  };
}

// Quitar una cuenta: pide confirmación y nunca deja el portal sin Administración (la función lo vuelve a revisar)
async function quitarCuenta(u, us, encs, b) {
  if (!u) return;
  const ROL = { admin: 'Administración', facturacion: 'Facturación' };
  if (u.roles.includes('admin') && us.filter(x => x.roles.includes('admin')).length <= 1)
    return dialogo('No se puede quitar esta cuenta\n\nEs la única cuenta de Administración y el portal necesita al menos una.', { ok: 'Entendido' });
  const accesos = encs.filter(x => x.cliente_usuario_id === u.id).map(x => x.nombre);
  const efecto = accesos.length ? `Es el acceso de cliente de ${accesos.join(', ')}. El cliente deja de poder entrar hasta que actives otra vez «Ingreso con correo» en los Ajustes del encargo.`
    : u.encargos.length ? `Deja de ver ${u.encargos.map(x => x.nombre).join(', ')}.`
    : u.roles.length ? `Pierde el acceso de ${u.roles.map(r => ROL[r] || r).join(' y ')}.` : 'Ya no podrá entrar al portal.';
  if (!await confirmar(`¿Quitar la cuenta ${u.email}?\n\n${efecto} No se puede deshacer: para volver a darle acceso hay que crear la cuenta otra vez.`, { ok: 'Quitar cuenta', peligro: true })) return;
  b.disabled = true;
  try { await D.quitarCuenta(u.id); ir(); }
  catch (err) { b.disabled = false; dialogo('No se pudo quitar la cuenta\n\n' + msg(err), { ok: 'Entendido' }); }
}

// Nueva cuenta: usa la misma invitación del engranaje del encargo (le llega un correo para crear su contraseña)
function modalNuevaCuenta(encs, us) {
  const fondo = document.createElement('div'); fondo.className = 'modal-fondo';
  const lista = encs.filter(x => x.estado !== 'cerrado');
  fondo.innerHTML = `<form class="modal" id="fnc"><h2>Nueva cuenta</h2>
    <p class="sub">Le llega un correo para crear su contraseña. El acceso de un cliente con el nombre del encargo y una contraseña se asigna en Accesos de clientes.</p>
    <div class="grilla-form">
      <div><label>Correo</label><input name="email" type="email" inputmode="email" autocomplete="off" required></div>
      <div><label>Nombre (opcional)</label><input name="nombre" autocomplete="off"></div>
      <div class="ancho"><label>Rol</label><select name="rol" id="nc-rol">
        <option value="equipo">Asociado · ve y edita solo los encargos que le asocies</option>
        <option value="cliente">Cliente · solo ve sus encargos, con su propio correo</option>
        <option value="facturacion">Facturación · solo ve Finanzas</option></select></div>
      <div class="ancho" id="nc-encs"><label>Encargos</label>${lista.length ? `<div class="lv-checks">${lista.map(x => `<label class="lv-check"><input type="checkbox" name="enc" value="${x.id}"> ${esc(x.nombre)}</label>`).join('')}</div>` : '<p class="sub">No hay encargos activos.</p>'}</div>
      <p class="sub ancho" id="nc-fact" hidden>La cuenta de Facturación debe ser un correo de regenerativo.co.</p>
    </div>
    <div class="aviso" id="aviso"></div>
    <div class="pie-modal"><button type="button" class="btn sec" id="cancelar">Cancelar</button><button class="btn" type="submit" id="nc-crear">Crear y enviar invitación</button></div></form>`;
  document.body.appendChild(fondo);
  const $f = q => $(q, fondo), aviso = t => { $f('#aviso').style.color = ''; $f('#aviso').textContent = t; };
  $f('#cancelar').onclick = () => fondo.remove();
  $f('#nc-rol').onchange = ev => { const fact = ev.target.value === 'facturacion'; $f('#nc-encs').hidden = fact; $f('#nc-fact').hidden = !fact; };
  $f('#fnc').onsubmit = async ev => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    const email = String(f.get('email') || '').trim().toLowerCase(), nombre = String(f.get('nombre') || '').trim(), rol = f.get('rol');
    const sel = f.getAll('enc');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return aviso('Revisa el correo: no parece válido.');
    if (rol === 'facturacion' && !/@regenerativo\.co$/.test(email)) return aviso('La cuenta de Facturación debe ser un correo de regenerativo.co.');
    if (rol !== 'facturacion' && !sel.length) return aviso('Elige al menos un encargo.');
    const ya = us.find(x => (x.email || '').toLowerCase() === email);
    if (ya && rol === 'facturacion') return aviso('Ese correo ya tiene cuenta.');
    const btn = $f('#nc-crear'); btn.disabled = true; btn.textContent = 'Creando…';
    try {
      if (rol === 'facturacion') await D.invitar(email, null, 'facturacion');
      else for (const id of sel) await D.invitar(email, id, rol);
      if (nombre) { const u = (await D.usuarios()).find(x => (x.email || '').toLowerCase() === email); if (u) await D.actualizarPerfil(u.id, { nombre }); }
      fondo.remove(); ir();
    } catch (err) { btn.disabled = false; btn.textContent = 'Crear y enviar invitación'; aviso(msg(err)); }
  };
}

function modalUsuario(u, encs = []) {
  const fondo = document.createElement('div'); fondo.className = 'modal-fondo';
  // Asociado (cuenta sin rol general, con acceso de equipo): aquí se eligen sus encargos
  const asoc = !u.roles.length && u.encargos.some(x => x.rol === 'equipo') && !u.encargos.some(x => x.rol === 'cliente');
  const suyos = new Set(u.encargos.filter(x => x.rol === 'equipo').map(x => x.id));
  const lista = encs.filter(x => x.estado !== 'cerrado' || suyos.has(x.id));
  fondo.innerHTML = `<form class="modal" id="fus"><h2>${asoc ? 'Asociado' : 'Usuario'}</h2><p class="sub">${esc(u.email || '')}</p>
    <div class="grilla-form"><div><label>Nombre</label><input name="nombre" value="${esc(u.nombre || '')}"></div><div><label>Teléfono</label><input name="telefono" value="${esc(u.telefono || '')}"></div>
    ${asoc ? `<div class="ancho"><label>Encargos que ve y edita</label><div class="lv-checks">${lista.map(x => `<label class="lv-check"><input type="checkbox" name="enc" value="${x.id}"${suyos.has(x.id) ? ' checked' : ''}> ${esc(x.nombre)}</label>`).join('')}</div></div>` : ''}</div>
    <p class="sub modal-nota">${asoc ? 'No ve otros encargos, ni las finanzas de la empresa, ni Ajustes. Para quitar la cuenta, usa la papelera de su fila en Usuarios.' : 'Para darle otro encargo, invítala desde el engranaje (Ajustes) del encargo. Para quitar la cuenta, usa la papelera de su fila.'}</p>
    <div class="aviso" id="aviso"></div>
    <div class="pie-modal"><button type="button" class="btn sec" id="cancelar">Cancelar</button><button class="btn" type="submit">Guardar</button></div></form>`;
  document.body.appendChild(fondo);
  $('#cancelar', fondo).onclick = () => fondo.remove();
  $('#fus', fondo).onsubmit = async ev => {
    ev.preventDefault();
    const fd = new FormData(ev.target), v = Object.fromEntries(fd), ids = fd.getAll('enc');
    if (asoc && !ids.length) return $('#aviso', fondo).textContent = 'Elige al menos un encargo. Para quitarle todo el acceso, apaga o quita la cuenta.';
    try { await D.actualizarPerfil(u.id, { nombre: v.nombre.trim() || null, telefono: v.telefono.trim() || null }); if (asoc) await D.asociarEncargos(u.id, ids); fondo.remove(); ir(); }
    catch (err) { $('#aviso', fondo).textContent = msg(err); }
  };
}

// ---------------- Propuestas preliminares ----------------
// ---------------- Marketing: ideas de mejora para la web, se aprueban o descartan ----------------
const EST_IDEA = { pendiente: 'Por decidir', aprobada: 'Aprobada', hecha: 'Hecha', descartada: 'Descartada' };
let mkFiltro = 'pendiente';
const mkTabs = act => `<nav class="lv-seg seg-enlaces" aria-label="Marketing">${MK_TABS.map(([k, t]) => `<a href="#/marketing/${k}" class="${act === k ? 'activo' : ''}">${t}</a>`).join('')}</nav>`;
let mkPlan = null;
async function vistaMarketing(s, tab) {
  tab = MK_TABS.some(([k]) => k === tab) ? tab : 'resumen';
  if (tab === 'ideas') return vistaIdeas(s);
  try { mkPlan = mkPlan || await D.marketingPlan(); }
  catch (e) { return marco(s, { titulo: 'Marketing', ruta: 'Portal', activo: 'marketing', eyebrow: 'Plan de contenido', html: `${mkTabs(tab)}<div class="vacio">${/marketing_plan|relation|schema cache/i.test(msg(e)) ? 'El plan de contenido se está activando. Vuelve a abrirlo en un momento.' : esc(msg(e))}</div>` }); }
  const d = mkPlan.datos;
  const pintar = () => {
    marco(s, { titulo: 'Marketing', ruta: 'Portal', activo: 'marketing', eyebrow: 'Plan de contenido · ' + d.ciclo, html: `${mkTabs(tab)}<div class="mk-plan mk-${tab}">${planHTML(d, tab)}</div>` });
    enlazarPlan(d, async x => { try { await D.guardarPlan(mkPlan.id, x); } catch (e) { alert(msg(e)); } }, pintar);
  };
  pintar();
}
async function vistaIdeas(s) {
  let lista = [];
  try { lista = await D.marketingIdeas(); } catch (e) { return marco(s, { titulo: 'Marketing', ruta: 'Portal', activo: 'marketing', eyebrow: 'Ideas para la web', html: `<div class="vacio">${/marketing_ideas|relation|schema cache/i.test(msg(e)) ? 'La pestaña de Marketing se está activando. Vuelve a abrirla en un momento.' : esc(msg(e))}</div>` }); }
  const n = k => lista.filter(x => x.estado === k).length;
  const html = `${mkTabs('ideas')}
    <p class="sub mk-intro">Ideas para mejorar cada parte de la web. Apruébalas o descártalas; las aprobadas se montan en regenerativo.co.</p>
    <div class="lv-filtros"><div class="lv-seg" id="mk-seg">${['pendiente', 'aprobada', 'hecha', 'descartada', ''].map(k => `<button type="button" data-f="${k}" class="${mkFiltro === k ? 'activo' : ''}">${k ? { pendiente: 'Por decidir', aprobada: 'Aprobadas', hecha: 'Hechas', descartada: 'Descartadas' }[k] : 'Todas'}</button>`).join('')}</div></div>
    <div id="mk-lista"></div>`;
  marco(s, { titulo: 'Marketing', ruta: 'Portal', activo: 'marketing', html, eyebrow: 'Ideas para la web',
    acciones: '<button class="btn" id="mk-nueva"><span class="mas">+</span> Nueva idea</button>' });
  const pintar = () => {
    const f = lista.filter(x => !mkFiltro || x.estado === mkFiltro);
    const areas = [...new Set(f.map(x => x.area))];
    $('#mk-lista').innerHTML = f.length ? areas.map(ar => `
      <section class="panel mk-area"><h3>${esc(ar)}</h3><ul class="mk-ideas">${f.filter(x => x.area === ar).map(x => `
        <li class="mk-idea" data-id="${x.id}">
          <div class="mk-txt"><b>${esc(x.titulo)}</b><p class="sub">${esc(x.detalle)}</p>${x.nota ? `<p class="sub mk-nota">Nota: ${esc(x.nota)}</p>` : ''}</div>
          <div class="mk-acc"><span class="etiqueta mk-${x.estado}">${EST_IDEA[x.estado]}</span>
            ${x.estado === 'pendiente' ? `<button type="button" class="btn mini" data-mk="aprobada">Aprobar</button><button type="button" class="btn sec mini" data-mk="descartada">Descartar</button>` : ''}
            ${x.estado === 'aprobada' ? `<button type="button" class="btn sec mini" data-mk="pendiente">Volver a decidir</button>` : ''}
            ${x.estado === 'descartada' ? `<button type="button" class="btn sec mini" data-mk="pendiente">Recuperar</button>` : ''}
          </div></li>`).join('')}</ul></section>`).join('')
      : `<div class="vacio">${mkFiltro === 'pendiente' ? 'No hay ideas por decidir.' : 'No hay ideas en este grupo.'}</div>`;
    document.querySelectorAll('[data-mk]').forEach(b => b.onclick = async () => {
      const id = b.closest('[data-id]').dataset.id, est = b.dataset.mk;
      let nota = null;
      if (est === 'descartada') { nota = await preguntar('¿Por qué la descartas?\n\nOpcional: una nota corta para no volver a proponerla.', { opcional: true, ok: 'Descartar' }); if (nota === null) return; }
      b.disabled = true;
      try { await D.decidirIdea(id, est, nota || null); const x = lista.find(y => y.id === id); Object.assign(x, { estado: est, nota: nota || null }); vistaIdeas(s); }
      catch (e) { b.disabled = false; alert(msg(e)); }
    });
  };
  document.querySelectorAll('#mk-seg button').forEach(b => b.onclick = () => { mkFiltro = b.dataset.f; document.querySelectorAll('#mk-seg button').forEach(y => y.classList.toggle('activo', y === b)); pintar(); });
  $('#mk-nueva').onclick = async () => {
    const titulo = await preguntar('Nueva idea para la web\n\nEscribe la idea en una frase.', { ok: 'Siguiente' }); if (!titulo) return;
    const area = await preguntar('¿En qué parte de la web?\n\nInicio, Encargos, About, Contacto, Google o Instagram.', { valor: 'Inicio', ok: 'Guardar' }); if (!area) return;
    try { await D.crearIdea({ titulo: titulo.trim(), area: area.trim(), detalle: '', orden: 1000 }); mkFiltro = 'pendiente'; vistaIdeas(s); } catch (e) { alert(msg(e)); }
  };
  pintar();
}

// ---------------- Recursos ----------------
// Por ahora solo nombres. Es la lista que se elige en cada pago de Nómina y honorarios (Finanzas).
// Quitar a alguien que ya tiene pagos lo saca de la lista sin borrarlo: su nombre se queda en esos pagos.
const RH_TIPOS = { asociado: 'Asociado', empleado: 'Empleado', contratista: 'Contratista', proveedor: 'Proveedor' };
// Recursos: un solo directorio. Pestaña Personas y proveedores (pagos de Finanzas) y pestaña Clientes (ficha única del cliente).
// Ficha de una persona o proveedor: nombre, nombre corto para pagos, tipo y datos del RUT.
// El NIT y el contacto solo los pueden leer Administración y Facturación (lo controla la base de datos).
function fichaPersona(p, lista, recargar, aviso = '') {
  const fondo = document.createElement('div'); fondo.className = 'modal-fondo';
  const v = k => esc(p[k] || '');
  const op = (val, txt, sel) => `<option value="${val}" ${val === (sel || '') ? 'selected' : ''}>${txt}</option>`;
  fondo.innerHTML = `<form class="modal rh-ficha" id="rh-f" autocomplete="off">
    <h2>${p.id ? 'Ficha' : 'Nueva ficha'}</h2>
    ${aviso ? `<p class="rh-aviso">${esc(aviso)}</p>` : ''}
    <div class="grilla-form">
      <div class="ancho"><label>Nombre o razón social</label><input name="nombre" required maxlength="120" value="${v('nombre')}"></div>
      <div class="ancho"><label>Nombre para pagos <span class="sub">(opcional)</span></label><input name="nombre_corto" maxlength="40" value="${v('nombre_corto')}" placeholder="Cómo aparece en Finanzas"></div>
      <div><label>Tipo</label><select name="tipo">${Object.entries(RH_TIPOS).map(([k, t]) => op(k, t, p.tipo || 'empleado')).join('')}</select></div>
      <div><label>Persona</label><select name="tipo_persona">${op('', '—', p.tipo_persona)}${op('natural', 'Natural', p.tipo_persona)}${op('juridica', 'Jurídica', p.tipo_persona)}</select></div>
      <div><label>NIT o cédula</label><input name="nit" inputmode="numeric" maxlength="15" value="${v('nit')}"></div>
      <div><label>DV</label><input name="dv" inputmode="numeric" maxlength="1" value="${v('dv')}"></div>
      <div><label>Actividad (código CIIU)</label><input name="actividad" inputmode="numeric" maxlength="4" value="${v('actividad')}"></div>
      <div><label>Teléfono</label><input name="telefono" inputmode="tel" maxlength="20" value="${v('telefono')}"></div>
      <div class="ancho"><label>Correo</label><input name="correo" type="email" maxlength="120" value="${v('correo')}"></div>
      <div class="ancho"><label>Dirección</label><input name="direccion" maxlength="160" value="${v('direccion')}"></div>
      <div class="ancho"><label>Ciudad</label><input name="ciudad" maxlength="80" value="${v('ciudad')}"></div>
    </div>
    <p class="sub">El NIT y el contacto solo los ven Administración y Facturación.</p>
    <div class="aviso" id="rh-av"></div>
    <div class="pie-modal"><button type="button" class="btn sec" id="rh-cancelar">Cancelar</button><button class="btn" type="submit">Guardar</button></div>
  </form>`;
  document.body.appendChild(fondo);
  const f = $('#rh-f', fondo);
  $('#rh-cancelar', fondo).onclick = () => fondo.remove();
  f.nit.oninput = () => { f.nit.value = f.nit.value.replace(/\D/g, ''); };
  f.dv.oninput = () => { f.dv.value = f.dv.value.replace(/\D/g, ''); };
  f.onsubmit = async ev => {
    ev.preventDefault();
    const d = Object.fromEntries([...new FormData(f)].map(([k, x]) => [k, String(x).trim().replace(/\s+/g, ' ') || null]));
    const otros = lista.filter(x => x.id !== p.id);
    const igual = d.nit ? otros.find(x => x.nit && x.nit === d.nit) : otros.find(x => x.nombre.toLowerCase() === (d.nombre || '').toLowerCase());
    if (igual) { $('#rh-av', fondo).textContent = `${igual.nombre} ya está en la lista${igual.activa ? '' : ' de quitadas; usa «Volver a la lista»'}.`; return; }
    const reg = { ...d, tipo: d.tipo || 'empleado' };
    if (p.id) reg.id = p.id; else reg.orden = Math.max(0, ...lista.map(x => x.orden || 0)) + 1;
    const b = f.querySelector('[type=submit]'); b.disabled = true;
    try { await D.rhGuardarPersona(reg); fondo.remove(); recargar(); }
    catch (e) { b.disabled = false; $('#rh-av', fondo).textContent = msg(e); }
  };
}

async function vistaPropuestas(s) {
  const lista = await D.propuestas();
  // Datos de los Word de OneDrive: si alguno cambió desde la última lectura, el portal los toma y vuelve a pintar (cada 10 minutos como máximo)
  if (!D.MODO_DEMO) { let t = 0; try { t = Number(sessionStorage.getItem('reg-sinc-prop')) || 0; } catch (_) {}
    if (Date.now() - t > 600000) { try { sessionStorage.setItem('reg-sinc-prop', String(Date.now())); } catch (_) {}
      D.docsWord('sincronizar_propuestas').then(r => { if ((r.propuestas || []).some(x => x.campos?.length) && location.hash.startsWith('#/propuestas')) ir(); }).catch(() => {}); } }
  const n = k => lista.filter(p => p.estado === k).length;
  const html = `
    <div class="lv-filtros"><div class="lv-seg" id="seg"><button type="button" data-f="" class="activo">Todas</button>${Object.entries(D.ESTADOS_PROPUESTA).filter(([k]) => n(k)).map(([k, v]) => `<button type="button" data-f="${k}">${v}</button>`).join('')}</div></div>
    <div id="tabla"></div>`;
  let est = '';
  marco(s, { titulo: 'Propuestas', ruta: 'Portal', activo: 'propuestas', html, eyebrow: 'Propuestas preliminares',
    acciones: btnFolder('id="prop-folder"', 'Abrir el folder de propuestas en OneDrive') + '<button class="btn" id="nueva"><span class="mas">+</span> Nueva propuesta</button>' });
  const pintar = () => {
    const f = lista.filter(p => !est || p.estado === est);
    $('#tabla').innerHTML = f.length ? `
      <div class="tabla-cont"><table class="t-prop">
        <thead><tr><th class="col-opc">Código</th><th>Propuesta</th><th class="col-opc">Cliente</th><th class="num col-opc">Honorarios</th><th class="col-opc">Enviada</th><th>Estado</th><th></th></tr></thead>
        <tbody>${f.map(p => `
          <tr style="--acc-w:${((accionesPropuesta(p).match(/<(button|a) /g) || []).length) * 40 + 8}px">
            <td class="sub col-opc">${esc(p.codigo)}</td>
            <td class="prop-nombre" data-abrir="${p.id}" title="Ver la descripción de la propuesta"><b>${esc(p.nombre)}</b><div class="sub">${servs(p).map(esc).join(' · ') || 'Sin servicio'}<span class="solo-movil"> · ${esc(p.codigo)}</span></div><div class="sub solo-movil">${esc(p.cliente?.nombre || 'Sin cliente')} · ${p.honorarios ? cop(p.honorarios) : 'Sin valor'} · ${p.fecha_envio ? 'Enviada ' + fecha(p.fecha_envio) : 'Sin fecha de envío'}</div></td>
            <td class="col-opc">${p.cliente?.nombre ? esc(p.cliente.nombre) : '<span class="sub">Sin cliente</span>'}</td>
            <td class="num col-opc">${p.honorarios ? cop(p.honorarios) : '—'}</td>
            <td class="col-opc">${`<label class="fecha-envio" title="Fecha de envío · clic para cambiarla">${p.fecha_envio ? fecha(p.fecha_envio) : '<span class="xxx">Sin fecha</span>'}${ico('editar')}<input type="date" data-fenvio="${p.id}" value="${p.fecha_envio || ''}" aria-label="Fecha de envío"></label>${p.estado === 'en_espera' && p.fecha_envio ? `<div class="sub">${quedan(p.fecha_envio)}</div>` : ''}`}</td>
            <td><span class="etiqueta ${p.estado}">${D.ESTADOS_PROPUESTA[p.estado]}</span><div class="doc-estado revisando" data-docs="${p.id}">Revisando documentos…</div>${p.estado === 'no_despego' && p.motivo ? `<div class="sub">${esc(p.motivo)}</div>` : ''}${htmlCorreosProp(p, false, true)}</td>
            <td class="acciones-fila">${accionesPropuesta(p)}</td>
          </tr>`).join('')}</tbody></table></div>`
      : `<div class="vacio">${lista.length ? 'Ninguna propuesta coincide.' : 'Todavía no hay propuestas preliminares.'}</div>`;
    document.querySelectorAll('[data-acc]').forEach(b => b.onclick = () => accion(b.dataset.acc, lista.find(p => p.id === b.dataset.id)));
    // Tocar el nombre de la propuesta abre su descripción (los mismos detalles del botón «Detalles»)
    document.querySelectorAll('[data-abrir]').forEach(td => td.onclick = () => modalPropuesta(lista.find(p => p.id === td.dataset.abrir)));
    // Documentos de cada propuesta (Word y PDF) leídos de su carpeta en OneDrive
    document.querySelectorAll('[data-docs]').forEach(async el => {
      const pintarDocs = a => {
        const w = a.some(x => /\.docx?$/i.test(x.nombre)), f = a.some(x => /\.pdf$/i.test(x.nombre));
        // Word cambiado después de su PDF: el portal lo rehace solo en la próxima hora
        const atras = a.some(x => /\.docx$/i.test(x.nombre) && a.some(y => y.nombre.toLowerCase() === x.nombre.replace(/\.docx$/i, '.pdf').toLowerCase() && new Date(y.fecha) - new Date(x.fecha) < -120000));
        el.className = 'doc-estado ' + (w && f && !atras ? 'si' : 'no');
        el.textContent = atras ? 'PDF por actualizar (se hace solo)' : w && f ? 'Documentos cargados' : w ? 'Falta el PDF (se hace solo)' : f ? 'Falta el Word' : 'Sin documentos';
        el.title = a.map(x => x.nombre).join(' · ') || 'No hay Word ni PDF en la carpeta de la propuesta';
      };
      const k = 'reg-docs-' + el.dataset.docs;
      try { const c = JSON.parse(sessionStorage.getItem(k)); if (c && Date.now() - c.t < 600000) return pintarDocs(c.a); } catch (_) {}
      if (D.MODO_DEMO) return pintarDocs([]);
      try { const r = await D.onedrive('archivos_propuesta', { propuesta_id: el.dataset.docs }); try { sessionStorage.setItem(k, JSON.stringify({ t: Date.now(), a: r.archivos })); } catch (_) {} pintarDocs(r.archivos); }
      catch (_) { el.className = 'doc-estado'; el.textContent = 'Documentos sin revisar'; }
    });
    montarCorreosProp($('#tabla'), { alAbrir: id => modalPropuesta(lista.find(p => p.id === id), { correos: true }) });
    contarCorreosProp($('#tabla'));
    document.querySelectorAll('.fecha-envio').forEach(l => l.onclick = () => { const i = l.querySelector('input'); try { i.showPicker(); } catch (_) { i.focus(); } });
    document.querySelectorAll('[data-fenvio]').forEach(inp => inp.onchange = async () => {
      try { await D.actualizarPropuesta(inp.dataset.fenvio, { fecha_envio: inp.value || null }); await fechaAlWord(lista.find(x => x.id === inp.dataset.fenvio)); ir(); } catch (err) { alert(msg(err)); }
    });
  };
  // La fecha de envío cambiada desde la lista también queda en el encabezado del Word
  const fechaAlWord = p => (!D.MODO_DEMO && p?.archivo_nombre && !p.encargo_id ? D.docsWord('escribir_propuesta', { propuesta_id: p.id, campos: ['fecha_envio'] }).catch(() => {}) : null);
  const accion = async (acc, p) => {
    try {
      const hoy = iso(new Date());
      if (acc === 'seguimiento') {   // solo abre un correo en su app de correo para que él lo escriba y lo envíe; el portal no envía nada
        const nom = String(p.nombre || '').replace(/^\d{2}\s+I\s+/, '').toUpperCase();
        location.href = `mailto:${encodeURIComponent(p.cliente?.email || '')}?subject=${encodeURIComponent(`REG  I  ${nom}  I  Seguimiento a la propuesta económica`)}`; return;
      }
      if (acc === 'enviar') { await D.actualizarPropuesta(p.id, { estado: 'en_espera', fecha_envio: hoy }); await fechaAlWord(p); }
      if (acc === 'no') {
        const motivo = await preguntar('¿Por qué no despegó?\n\nOpcional: escribe el motivo o deja el espacio vacío.', { ok: 'Guardar', opcional: true });
        if (motivo === null) return;
        await D.actualizarPropuesta(p.id, { estado: 'no_despego', fecha_decision: hoy, motivo: motivo || 'Sin motivo' });
      }
      if (acc === 'reabrir') { await D.actualizarPropuesta(p.id, { estado: 'en_espera', fecha_envio: hoy, motivo: null, fecha_decision: null }); await fechaAlWord(p); }
      if (acc === 'despego') {
        if (!await confirmar(`¿${p.nombre} despegó?\n\nSe crea el encargo con toda la información de la cotización.`, { ok: 'Sí, despegó' })) return;
        await despegarYAbrir(p, () => { p.estado = 'despego'; p.fecha_decision = hoy; if ($('#tabla')) pintar(); }); return;
      }
      if (acc === 'eliminar') {
        const conEnc = p.encargo_id ? ' También se elimina su encargo, con sus cuentas de cobro y cronogramas; los movimientos de finanzas pasan a regenerativo (general).' : '';
        if (!await pedirClaveAdmin(`¿Eliminar la propuesta ${p.codigo} · ${p.nombre}?`, `Se quita del portal y su carpeta de OneDrive pasa a obsoletos.${conEnc} Escribe tu contraseña para confirmar.`)) return;
        if (p.encargo_id) await D.eliminarEncargo(p.encargo_id);
        const r = await D.odAccion('eliminar_propuesta', { propuesta_id: p.id });
        alert(r.carpeta ? `Propuesta eliminada.\nSu carpeta pasó a obsoletos: ${r.obsoletos}` : 'Propuesta eliminada. No tenía carpeta en OneDrive.');
        ir(); return;
      }
      if (acc === 'cancelar') {
        const motivo = await preguntar(`¿Cancelar ${p.nombre}?\n\nDijeron que sí pero no se hizo. El encargo pasa a Cancelado y deja de contar en Por cobrar.\n\nOpcional: escribe el motivo.`, { ok: 'Cancelar encargo', opcional: true });
        if (motivo === null) return;
        await D.actualizarEncargo(p.encargo_id, { estado: 'cerrado' });
        await D.actualizarPropuesta(p.id, { estado: 'no_despego', fecha_decision: hoy, motivo: motivo ? 'Cancelado: ' + motivo : 'Cancelado después de despegar' });
      }
      if (acc === 'reactivar') {
        if (!await confirmar(`¿Reactivar ${p.nombre}?\n\nEl encargo vuelve a Por iniciar y cuenta otra vez en Por cobrar.`, { ok: 'Reactivar' })) return;
        await D.actualizarEncargo(p.encargo_id, { estado: 'por_iniciar' });
        await D.actualizarPropuesta(p.id, { estado: 'despego', motivo: null });
      }
      if (acc === 'editar') { modalPropuesta(p); return; }
      if (acc === 'ver') { const e3 = await D.encargo(p.codigo); location.hash = `#/${e3 ? D.slugEncargo(e3) : p.codigo}`; return; }
      ir();
    } catch (err) { alert(msg(err)); }
  };
  document.querySelectorAll('#seg button').forEach(b => b.onclick = () => { est = b.dataset.f; document.querySelectorAll('#seg button').forEach(x => x.classList.toggle('activo', x === b)); pintar(); });
  pintar();
  $('#nueva').onclick = () => modalPropuesta();
  // FOLDER: la carpeta REG  I  PROPUESTAS en OneDrive
  $('#prop-folder').onclick = async ev => { const b = ev.currentTarget, w = ventanaEspera('OneDrive'); b.disabled = true;
    try { const r = await D.onedrive('explorar_reg', { ruta: 'REG  I  GESTION INTEGRAL/REG  I  PROPUESTAS' }); if (w && !w.closed) w.location.href = r.web; else location.href = r.web; }
    catch (err) { if (w && !w.closed) w.close(); alert(msg(err)); } finally { b.disabled = false; } };
}

// Correos de la propuesta (Andrés, 27 dic 2026): desplegable «Correos (N)» con la trazabilidad de la etapa de propuesta.
// Solo antes de despegar; al nacer el encargo, sus correos siguen en el encargo. Se leen en vivo de Outlook y se guardan 10 minutos en la sesión.
const conCorreosProp = p => p && p.estado !== 'despego';
// En la lista solo aparece cuando hay correos (nada de «Correos (0)»): nace oculto y se muestra al saber que N > 0
const htmlCorreosProp = (p, abierto = false, lista = false) => conCorreosProp(p) ? `<details class="prop-correos" data-correos="${p.id}"${abierto ? ' open' : ''}${lista ? ' hidden data-solo-con' : ''}>
    <summary>${ico('correo')}<span>Correos</span><span class="pc-n" aria-label="cantidad de correos"></span></summary><div class="pc-l"><p class="sub">Buscando en Outlook…</p></div></details>` : '';
const memoCorreos = (k, v) => { try { if (v === undefined) { const c = JSON.parse(sessionStorage.getItem(k)); return c && Date.now() - c.t < 600000 ? c.v : null; } sessionStorage.setItem(k, JSON.stringify({ t: Date.now(), v })); } catch (_) { return null; } };
function pintarListaCorreos(caja, cs) {
  const hora = f => new Date(f).toLocaleString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' });
  caja.innerHTML = cs.length ? `<ul class="pc-filas">${cs.map(c => `<li class="pc-f ${c.direccion}">
      <span class="pc-dir" title="${c.direccion === 'enviado' ? 'Enviado' : 'Recibido'}">${c.direccion === 'enviado' ? '↗' : '↙'}</span>
      <span class="pc-t"><b>${esc(c.asunto || '(sin asunto)')}</b><span class="sub">${c.direccion === 'enviado' ? 'Enviado' : 'Recibido'} · ${esc(hora(c.fecha))}${c.con ? ` · ${esc(c.direccion === 'enviado' ? 'para ' : 'de ')}${esc(c.con.length > 60 ? c.con.slice(0, 60) + '…' : c.con)}` : ''}</span>
        ${c.adjuntos?.length ? `<span class="pc-adj">${c.adjuntos.map(a => `<span class="pc-a">${ico('archivo')}${esc(a)}</span>`).join('')}</span>` : ''}</span>
      ${c.web ? `<a class="acc-folder" href="${esc(c.web)}" target="_blank" rel="noopener" title="Abrir en Outlook" aria-label="Abrir en Outlook">${ico('ver')}</a>` : ''}</li>`).join('')}</ul>`
    : '<p class="sub">Todavía no hay correos con el código ni el nombre de esta propuesta en el asunto. Formato: «REG  I  NOMBRE  I  REGPE_26XXX v01 · texto».</p>';
}
function montarCorreosProp(raiz, { alAbrir } = {}) {
  raiz.querySelectorAll('details.prop-correos').forEach(d => {
    const id = d.dataset.correos;
    const cargar = async () => {
      if (d.dataset.cargado) return; d.dataset.cargado = '1';
      const k = 'reg-correos-' + id; let cs = memoCorreos(k);
      try { if (!cs) { cs = await D.correosPropuesta(id); memoCorreos(k, cs); } pintarListaCorreos(d.querySelector('.pc-l'), cs); d.querySelector('.pc-n').textContent = `(${cs.length})`; }
      catch (err) { delete d.dataset.cargado; d.querySelector('.pc-l').innerHTML = `<p class="sub">No se pudieron leer los correos: ${esc(msg(err))}</p>`; }
    };
    // En iPad y computador los correos se ven dentro del detalle de la propuesta; en el celular se despliegan en la misma tarjeta
    d.querySelector('summary').addEventListener('click', ev => { if (alAbrir && innerWidth >= 700) { ev.preventDefault(); alAbrir(id); } });
    d.addEventListener('toggle', () => { if (d.open) cargar(); });
    if (d.open) cargar();
  });
}
async function contarCorreosProp(raiz) {
  const ds = [...raiz.querySelectorAll('details.prop-correos')]; if (!ds.length) return;
  const ponerN = (d, n) => { const e = d.querySelector('.pc-n'); if (e && !d.dataset.cargado) e.textContent = `(${n})`; if (d.hasAttribute('data-solo-con')) d.hidden = !(Number(n) > 0); };
  const faltan = [];
  ds.forEach(d => { const n = memoCorreos('reg-correos-n-' + d.dataset.correos); n == null ? faltan.push(d) : ponerN(d, n); });
  if (!faltan.length) return;
  try { const c = await D.conteoCorreosPropuestas(faltan.map(d => d.dataset.correos));
    faltan.forEach(d => { const n = c[d.dataset.correos] ?? 0; memoCorreos('reg-correos-n-' + d.dataset.correos, n); ponerN(d, n); }); }
  catch (_) { faltan.forEach(d => ponerN(d, '…')); }
}

function quedan(fechaEnvio) {
  const d = 30 - Math.round((new Date() - new Date(fechaEnvio + 'T00:00:00')) / 86400000);
  return d > 0 ? `${d} días para decidir` : 'Vence hoy';
}

function accionesPropuesta(p) {
  const b = (acc, icono, txt, cls = 'sec') => btnIco(icono, txt, `data-acc="${acc}" data-id="${p.id}"`, cls);
  const ed = b('editar', 'detalles', 'Detalles');
  const del = b('eliminar', 'borrar', 'Eliminar', 'sec peligro');
  if (p.estado === 'borrador') return ed + b('enviar', 'enviar', 'Marcar enviada') + del;
  if (p.estado === 'en_espera') return ed + b('despego', 'check', 'Despegó', 'ok') + b('no', 'x', 'No despegó') + del;
  if (p.estado === 'despego') return ed + b('ver', 'ver', 'Ver encargo') + b('cancelar', 'x', 'Cancelar', 'sec peligro') + del;
  if (p.encargo_id) return b('ver', 'ver', 'Ver encargo') + b('reactivar', 'reabrir', 'Reactivar') + del;   // despegó y luego se canceló
  return b('reabrir', 'reabrir', 'Reabrir') + del;
}

// Campos de "Detalles técnicos del encargo" y "Proyecto" (igual que en el Word REGPE_2XXXX_PLANTILLA PROPUESTA)
const DETALLES_PROPUESTA = [
  ['propietario', 'Nombre del propietario'], ['ubicacion_propietario', 'Ubicación del propietario'],
  ['documento_cliente', 'Documento del cliente', 'ancho'],
  ['ubicacion', 'Ubicación del encargo'], ['direccion', 'Dirección del encargo'],
  ['area_predio', 'Área predio'], ['area_licencia', 'Área construida en licencia'],
  ['area_existente', 'Área construida existente'], ['area_intervenida', 'Área intervenida'],
  ['categoria_trabajo', 'Categoría de trabajo', 'ancho'],
];

const aBase64 = archivo => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = mal; r.readAsDataURL(archivo); });

// Lee la propuesta económica en Word (.docx): formato nuevo (etiqueta y debajo el valor, como REGPE_2XXXX_PLANTILLA PROPUESTA)
// y el anterior («Etiqueta: valor»). El mismo lector lo usa el servidor para tomar solos los cambios del Word en OneDrive.
async function leerPropuestaWord(archivo) {
  await cargarJSZip();
  const zip = await JSZip.loadAsync(archivo);
  const xml = await zip.file('word/document.xml').async('string');
  let enc = ''; for (const n of Object.keys(zip.files).filter(n => /^word\/header\d*\.xml$/.test(n))) enc += await zip.file(n).async('string');
  const r = leerPropuestaXml(xml, enc);
  const m = (archivo.name || '').toUpperCase().match(/(?:REGPE|SCREG)_\d{5}/); if (m) r.codigo = m[0].replace(/^SCREG_/, 'REGPE_');
  return r;
}

const cargarJSZip = async () => { if (!window.JSZip) await new Promise((ok, mal) => { const sc = document.createElement('script'); sc.src = 'js/vendor/jszip.min.js'; sc.onload = ok; sc.onerror = () => mal(new Error('No se pudo cargar el lector de Word.')); document.head.appendChild(sc); }); };

function bajarBase64(base64, nombre) {
  const b = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
  const tipo = /\.pdf$/i.test(nombre) ? 'application/pdf' : /\.docx$/i.test(nombre) ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' : 'application/octet-stream';
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([b], { type: tipo })); a.download = nombre;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

// Reescribe en el Word los valores de la página 2 ("Etiqueta: valor" y filas de tabla) y devuelve el .docx en base64
const ETIQUETAS_WORD = {
  propietario: /^nombre del propietario$/, ubicacion_propietario: /^ubicaci[oó]n del propietario$/,
  ubicacion: /^ubicaci[oó]n del encargo$/, direccion: /^direcci[oó]n del encargo$/,
  area_predio: /^[áa]rea( del)? predio$/, area_licencia: /licencia/, area_existente: /existente/,
  area_intervenida: /intervenida/, categoria_trabajo: /^categor[ií]a de trabajo$/,
  documento_cliente: /^documento del cliente$/, cliente_nombre: /^nombre del cliente$/,
};
// Valores para la página 2 del Word: los detalles + el nombre del cliente elegido. En un Word nuevo (desde la plantilla) lo vacío queda XXX.
function valoresWord(v, nuevo, nombreCli) {
  const o = Object.fromEntries(DETALLES_PROPUESTA.map(([k]) => [k, v[k] || (nuevo ? 'XXX' : '')]));
  if (nombreCli) o.cliente_nombre = nombreCli; else if (nuevo) o.cliente_nombre = 'XXX';
  return o;
}
async function escribirPropuestaWord(base64, valores) {
  await cargarJSZip();
  const zip = await JSZip.loadAsync(base64, { base64: true });
  const xml = new DOMParser().parseFromString(await zip.file('word/document.xml').async('string'), 'application/xml');
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const ts = n => [...n.getElementsByTagNameNS(W, 't')];
  const poner = (t, txt) => { t.textContent = txt; t.setAttribute('xml:space', 'preserve'); };
  const clave = etiqueta => { const e = etiqueta.toLowerCase().replace(/\s+/g, ' ').trim(); return Object.keys(ETIQUETAS_WORD).find(k => k in valores && ETIQUETAS_WORD[k].test(e)); };
  let cambios = 0;
  for (const par of xml.getElementsByTagNameNS(W, 'p')) {
    const nodos = ts(par); let acum = '', i = -1;
    for (let j = 0; j < nodos.length; j++) { const pos = nodos[j].textContent.indexOf(':'); if (pos >= 0) { acum += nodos[j].textContent.slice(0, pos); i = j; break; } acum += nodos[j].textContent; }
    if (i < 0 || acum.length > 60) continue;
    const k = clave(acum); if (!k) continue;
    const v = valores[k] || ''; const t = nodos[i]; const pos = t.textContent.indexOf(':');
    if (i + 1 < nodos.length && pos === t.textContent.length - 1) { poner(nodos[i + 1], ' ' + v); nodos.slice(i + 2).forEach(n => poner(n, '')); }
    else { poner(t, t.textContent.slice(0, pos + 1) + ' ' + v); nodos.slice(i + 1).forEach(n => poner(n, '')); }
    cambios++;
  }
  for (const fila of xml.getElementsByTagNameNS(W, 'tr')) {
    const celdas = [...fila.getElementsByTagNameNS(W, 'tc')]; if (celdas.length < 2) continue;
    const k = clave(ts(celdas[0]).map(t => t.textContent).join('')); if (!k) continue;
    const nodos = ts(celdas[1]); if (!nodos.length) continue;
    poner(nodos[0], valores[k] || ''); nodos.slice(1).forEach(n => poner(n, '')); cambios++;
  }
  if (!cambios) throw new Error('No encontré en el Word los campos de la página 2.');
  zip.file('word/document.xml', new XMLSerializer().serializeToString(xml));
  return await zip.generateAsync({ type: 'base64' });
}

async function modalPropuesta(p = null, { correos = false } = {}) {
  const [svc, cli] = await Promise.all([D.servicios(), D.clientes()]);
  const codigo = p?.codigo || await D.siguienteCodigo();
  const op = (l, sel) => l.map(x => `<option value="${x.id}" ${x.id === sel ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('');
  const fondo = document.createElement('div');
  document.querySelectorAll('.modal-fondo.modal-lado').forEach(x => x.remove());   // en iPad se ve una propuesta a la vez, al lado de la lista
  fondo.className = 'modal-fondo' + (p ? ' modal-lado' : '');
  fondo.innerHTML = `<form class="modal ancho" id="fp">
    <h2>${p ? 'Propuesta preliminar' : 'Nueva propuesta preliminar'}</h2>
    <p class="sub">Sube la propuesta en Word aquí o déjala en su carpeta de OneDrive (REG  I  PROPUESTAS): el portal toma solo sus datos (encargo, cliente, áreas, categoría, valor y fecha). Lo que cambies aquí se escribe en el Word y en su PDF. Si el cliente acepta, se crea el encargo con el código de proyecto.</p>
    <div id="docs"></div>
    ${htmlCorreosProp(p, correos)}
    <label for="word">${p?.archivo_nombre ? 'Reemplazar propuesta económica (Word .docx)' : 'Propuesta económica (Word .docx)'}</label><label class="btn sec mini sop-subir" id="word-l">${ico('subir')}<span id="word-n">Elegir el Word</span><input id="word" type="file" accept=".docx" hidden></label>
    <div class="aviso" id="aviso-word" style="color:var(--tinta2)">${p?.archivo_nombre ? '' : 'El Word es opcional: puedes llenar y editar los datos aquí; el documento se carga cuando esté listo (o te lo carga Claude).'}</div>
    ${p && !p.encargo_id && !D.MODO_DEMO ? `<label class="btn sec mini sop-subir" id="rut-l" title="El PDF queda en la carpeta de la propuesta y, al despegar, en LEGALES del encargo">${ico('subir')}<span>Cargar RUT del cliente (PDF)</span><input id="rut" type="file" accept="application/pdf,.pdf" hidden></label><div class="aviso" id="aviso-rut" style="color:var(--tinta2)"></div><div id="rut-dif"></div>` : ''}
    <fieldset id="datos" style="border:0;padding:0;margin:0;min-width:0">
    <div class="grilla-form">
      <div><label>Código</label><input name="codigo" value="${esc(codigo)}" required ${p ? 'readonly' : ''}></div>
      <div><label>Nombre del proyecto (en mayúsculas)</label><input name="nombre" value="${esc(p?.nombre || '')}" placeholder="PROYECTO" required style="text-transform:uppercase"></div>
      <div class="ancho"><label>Código de proyecto (cuando despegue)</label><input id="codproy" readonly tabindex="-1" value=""></div>
      <div><label>Cliente</label><select name="cliente_id"><option value="">— Elegir —</option>${op(cli, p?.cliente_id)}<option value="__nuevo">+ Nuevo cliente…</option></select><p class="sub ficha-cli" style="margin:6px 0 0"></p></div>
      ${checksServicios(svc, p)}
      <input type="hidden" name="tipo" value="${p?.tipo || 'ambos'}">
      <div><label>Fecha de envío</label><input name="fecha_envio" type="date" value="${p?.fecha_envio || ''}"></div>
      <div><label>Valor total final, con descuento, sin IVA (COP)</label><input name="honorarios" inputmode="numeric" placeholder="8.200.000" value="${p?.honorarios ? Number(p.honorarios).toLocaleString('es-CO').replace(/,/g, '.') : ''}"></div>
    </div>
    <h3 style="margin:28px 0 0">Detalles técnicos del encargo</h3>
    <div class="grilla-form">
      ${DETALLES_PROPUESTA.map(([k, t, c]) => `<div class="${c || ''}"><label>${t}</label><input name="${k}" value="${esc(p?.[k] || '')}"${k === 'documento_cliente' ? ' placeholder="NIT o cédula (p. ej. NIT 830.018.957-3) · No aplica · XXX si aún no lo tienes"' : ''}></div>`).join('')}
    </div>
    ${p?.archivo_nombre ? '<p class="sub" style="margin-top:12px">Si cambias los detalles técnicos, el Word de la propuesta económica se actualiza en OneDrive al guardar.</p>' : ''}
    </fieldset>
    <div class="aviso" id="aviso"></div>
    <div class="pie-modal"><button type="button" class="btn sec" id="cancelar">Cancelar</button><button class="btn" type="submit">${p ? 'Guardar' : 'Crear propuesta'}</button></div>
  </form>`;
  document.body.appendChild(fondo);
  const f = $('#fp', fondo);
  const docs = $('#docs', fondo);
  montarCorreosProp(fondo); contarCorreosProp(fondo);
  if (correos) setTimeout(() => $('.prop-correos', fondo)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 120);
  if (p?.archivo_nombre) {
    const tipo = n => /\.pdf$/i.test(n) ? 'PDF' : /\.xlsx?$/i.test(n) ? 'Excel' : 'Word';
    const pintarDocs = lista => {
      // Enviar la propuesta económica al cliente (Andrés, 1 ene 2027): la misma ventana editable; sale el PDF armado o, si aún no está, el Word en PDF
      const w = lista.find(a => a.nombre === p.archivo_nombre) || lista.find(a => /\.docx$/i.test(a.nombre));
      const pdfListo = w && lista.find(a => a.nombre.toLowerCase() === w.nombre.replace(/\.docx$/i, '.pdf').toLowerCase());
      docs.innerHTML = `<div class="prop-docs-cab"><h3 style="margin:8px 0 6px">Documentos de la propuesta</h3>${w && !D.MODO_DEMO ? '<button type="button" class="btn mini" data-prop-enviar>Enviar al cliente</button>' : ''}</div>
        <div class="od-lista prop-docs">${lista.map((a, i) => `<div class="od-fila"><div class="od-nom"><b>${esc(a.nombre)}</b><span class="sub">${tipo(a.nombre)}</span></div>
          <div class="od-acc">${a.web ? enlaceFolder(esc(a.web)) : ''}${btnIco('descargar', 'Descargar ' + tipo(a.nombre), `data-bajar="${i}"`)}</div></div>`).join('')}</div>
        <p class="sub" id="sinc" style="margin-top:8px"></p>`;
      const bajar = async (b, pdf) => {
        const a = lista[b.dataset.bajar ?? b.dataset.pdf]; const t = b.innerHTML; b.disabled = true; b.textContent = '…';
        try {
          if (D.MODO_DEMO) throw new Error('En modo demostración no hay OneDrive: la descarga funciona en el portal real.');
          const r = await D.onedrive('archivo_propuesta', { propuesta_id: p.id, nombre: a.nombre, pdf }); bajarBase64(r.base64, r.nombre);
        } catch (err) { alert(msg(err)); } finally { b.disabled = false; b.innerHTML = t; }
      };
      docs.querySelectorAll('[data-bajar]').forEach(b => b.onclick = () => bajar(b, false));
      docs.querySelectorAll('[data-pdf]').forEach(b => b.onclick = () => bajar(b, true));
      const be = docs.querySelector('[data-prop-enviar]');
      if (be) be.onclick = async () => {
        const a = pdfListo || w; be.disabled = true; be.textContent = 'Preparando…';
        try {
          const r = await D.onedrive('archivo_propuesta', { propuesta_id: p.id, nombre: a.nombre, pdf: !pdfListo });
          await ventanaEnvio({ propuesta_id: p.id, ...(p.encargo_id ? { encargo_id: p.encargo_id } : {}), documento: 'Propuesta económica', version: (a.nombre.match(/_(v\d{2})\./i) || [])[1] || '', nombre: r.nombre }, r.base64);
        } catch (err) { alert(msg(err)); } finally { be.disabled = false; be.textContent = 'Enviar al cliente'; }
      };
    };
    if (D.MODO_DEMO) pintarDocs([{ nombre: p.archivo_nombre, web: '' }]);
    else {
      docs.innerHTML = '<p class="sub">Buscando documentos en OneDrive…</p>';
      D.onedrive('archivos_propuesta', { propuesta_id: p.id })
        .then(r => { pintarDocs(r.archivos?.length ? r.archivos : [{ nombre: p.archivo_nombre, web: p.archivo_web }]); if (!p.encargo_id) sincronizarDesdeWord(); })
        .catch(err => { docs.innerHTML = `<p class="sub">No se pudieron leer los documentos: ${esc(msg(err))}</p>`; });
    }
  }
  // Si el Word se editó en OneDrive (a mano o con Claude), el portal toma sus datos al abrir (lo mismo hace solo cada hora)
  async function sincronizarDesdeWord() {
    const aviso = $('#sinc', fondo);
    try {
      aviso.textContent = 'Comparando con el Word de OneDrive…';
      const r = await D.docsWord('sincronizar_propuestas', { propuesta_id: p.id });   // solo si el Word es más nuevo que lo último guardado: el último cambio manda
      const c = (r.propuestas || [])[0];
      if (c?.error) throw new Error(c.error);
      const n = (c?.campos || []).filter(k => k !== 'archivo_web').length;
      if (n) {
        const q = (await D.propuestas()).find(x => x.id === p.id) || {};
        // Lo que estás escribiendo o marcando en ese momento no se pisa
        const libre = el => el && !el.dataset.tocado;
        for (const [k] of DETALLES_PROPUESTA) if (q[k] !== undefined) { p[k] = q[k]; if (libre(f[k])) f[k].value = q[k] || ''; }
        if (q.honorarios) { p.honorarios = q.honorarios; if (libre(f.honorarios)) f.honorarios.value = Number(q.honorarios).toLocaleString('es-CO').replace(/,/g, '.'); }
        if (q.nombre) { p.nombre = q.nombre; if (libre(f.nombre)) f.nombre.value = q.nombre; }
        if (q.fecha_envio !== undefined) { p.fecha_envio = q.fecha_envio; if (libre(f.fecha_envio)) f.fecha_envio.value = q.fecha_envio || ''; }
        if (q.cliente_id) { p.cliente_id = q.cliente_id; if (libre(f.cliente_id)) { f.cliente_id.value = q.cliente_id; selCli.pintar?.(); } }
        if (q.servicios) { p.servicios = q.servicios.map(D.nombreServicio); if (![...f.querySelectorAll('input[name=servicios]')].some(x => x.dataset.tocado)) f.querySelectorAll('input[name=servicios]').forEach(x => { x.checked = p.servicios.includes(x.value); }); }
        aviso.style.color = 'var(--petroleo)'; aviso.textContent = `Datos actualizados desde el Word de OneDrive (${n}).`;
      } else aviso.textContent = 'Los datos coinciden con el Word de OneDrive.';
    } catch (err) { aviso.textContent = 'No se pudo comparar con el Word: ' + msg(err); }
  }
  $('#cancelar', fondo).onclick = () => fondo.remove();
  f.honorarios.oninput = () => { const n = f.honorarios.value.replace(/\D/g, ''); f.honorarios.value = n ? Number(n).toLocaleString('es-CO').replace(/,/g, '.') : ''; };
  const codProy = () => { const n = f.nombre.value.trim().toUpperCase().replace(/^\d{2}\s+I\s+/, ''); $('#codproy', fondo).value = `${(f.codigo.value.match(/_(\d{2})/) || [, '26'])[1]}  I  ${n || 'NOMBRE'}`; };
  f.nombre.oninput = codProy; f.codigo.oninput = codProy; codProy();
  let archivoWord = null, clienteNuevo = '', leido = null;
  $('#word', fondo).onchange = async ev => {
    const a = ev.target.files[0]; if (!a) return;
    $('#word-n', fondo).textContent = a.name;
    const av = $('#aviso-word', fondo); av.style.color = ''; av.textContent = 'Leyendo la propuesta…';
    try {
      const r = await leerPropuestaWord(a); archivoWord = a; leido = r;
      const fa = a.name.match(/(20\d{2})[ _.-](\d{2})[ _.-](\d{2})/); if (fa && !f.fecha_envio.value) f.fecha_envio.value = `${fa[1]}-${fa[2]}-${fa[3]}`;
      if (r.fecha && !f.fecha_envio.value) f.fecha_envio.value = r.fecha;
      if (r.codigo && !p) f.codigo.value = r.codigo;
      const nombre = (r.encargo || '').toUpperCase().replace(/\s*I\s*/g, ' ').replace(/\s+/g, ' ').trim();
      if (nombre && !f.nombre.value) f.nombre.value = nombre;
      for (const [k] of DETALLES_PROPUESTA) if (r[k]) f[k].value = r[k];
      if (r.honorarios) f.honorarios.value = Number(r.honorarios).toLocaleString('es-CO').replace(/,/g, '.');
      if (r.cliente) {
        const c = cli.find(x => x.nombre.toLowerCase() === r.cliente.toLowerCase());
        if (c) f.cliente_id.value = c.id; else { clienteNuevo = r.cliente; f.cliente_id.value = ''; }
        selCli.pintar();
      }
      if (r.servicios) { const txt = r.servicios.toLowerCase(); svc.forEach(s => { if ([s.nombre, ...(s.alias || [])].some(a => txt.includes(a.toLowerCase()))) { const c = f.querySelector(`input[name=servicios][data-sid="${s.id}"]`); if (c) c.checked = true; } }); }
      codProy(); $('#datos', fondo).disabled = false;
      av.style.color = 'var(--petroleo)';
      av.textContent = 'Datos cargados desde la propuesta. Revísalos y guarda.' + (clienteNuevo ? ` El cliente "${clienteNuevo}" no existe todavía: se crea al guardar.` : '');
    } catch (err) { av.textContent = 'No se pudo leer el Word: ' + msg(err); }
  };
  const selCli = selectorCliente(f, cli, fondo, { mayus: true, documento: true });
  // RUT del cliente: se guarda en la carpeta de la propuesta y llena la ficha del cliente (lo vacío se llena; lo distinto se muestra «antes → RUT» y cambia al guardar)
  let rutCambios = null;
  const rutIn = $('#rut', fondo);
  if (rutIn) rutIn.onchange = async ev => {
    const a = ev.target.files[0]; ev.target.value = ''; if (!a) return;
    const av = $('#aviso-rut', fondo), dif = $('#rut-dif', fondo), lab = $('#rut-l', fondo);
    const c = cli.find(x => x.id === f.cliente_id.value);
    if (!c) { av.textContent = 'Elige primero el cliente de la propuesta.'; return; }
    lab.classList.add('cargando'); av.textContent = 'Guardando el RUT en OneDrive…'; dif.innerHTML = '';
    try {
      const sub = await D.onedrive('subir_rut_propuesta', { propuesta_id: p.id, cliente: c.nombre, base64: await aBase64(a) });
      let r = {}; try { const { leerRut } = await import('./rut.js?v=422'); r = await leerRut(a); } catch (_) { r = {}; }
      const doc = r.nit ? r.nit + (r.dv ? '-' + r.dv : '') : '';
      const nuevo = { email: r.correo, telefono: r.telefono, ciudad: r.ciudad, direccion: r.direccion, ...(doc ? { tipo_documento: 'NIT', documento: doc } : {}) };
      const NOM = { email: 'Correo', telefono: 'Teléfono', ciudad: 'Ciudad', direccion: 'Dirección', tipo_documento: 'Tipo de documento', documento: 'Documento' };
      const filas = Object.entries(nuevo).filter(([k, x]) => x && String(x).trim() && String(c[k] || '').trim() !== String(x).trim());
      if (doc && !f.documento_cliente.value.trim()) { f.documento_cliente.value = `NIT ${doc}`; f.documento_cliente.dataset.tocado = '1'; }
      rutCambios = { id: c.id, filas };
      dif.innerHTML = filas.length ? `<p class="sub" style="margin:8px 0 4px">Datos del RUT para la ficha de ${esc(c.nombre)} (cambian al guardar):</p>${filas.map(([k, x]) => `<label class="lv-check"><input type="checkbox" data-rutk="${k}" checked><span>${NOM[k]}: ${c[k] ? esc(c[k]) + ' → ' : ''}${esc(x)}</span></label>`).join('')}` : '';
      av.style.color = 'var(--petroleo)';
      av.textContent = `RUT guardado como ${sub.nombre}.` + (Object.keys(r).length ? (filas.length ? '' : ' La ficha del cliente ya tenía esos datos.') : ' No encontré texto en el PDF (puede ser escaneado): llena los datos a mano.');
    } catch (err) { av.textContent = 'No se pudo cargar el RUT: ' + msg(err); }
    lab.classList.remove('cargando');
  };
  // Campo que tocas: la lectura del Word ya no lo cambia
  const tocar = ev => { if (ev.target?.name) ev.target.dataset.tocado = '1'; };
  f.addEventListener('input', tocar); f.addEventListener('change', tocar);
  f.onsubmit = async ev => {
    ev.preventDefault();
    const v = Object.fromEntries(new FormData(f)); leerServicios(f, v);
    if (archivoWord && D.MODO_DEMO) v.archivo_nombre = archivoWord.name;
    v.nombre = v.nombre.trim().toUpperCase().replace(/^\d{2}\s+I\s+/, '');
    v.honorarios = v.honorarios ? Number(v.honorarios.replace(/\D/g, '')) : null;
    v.fecha_envio = v.fecha_envio || null;
    if (!v.cliente_id && clienteNuevo) { const c = await D.crearCliente({ tipo: 'persona', nombre: clienteNuevo.trim().toUpperCase() }); v.cliente_id = c.id; }
    if (!v.cliente_id) v.cliente_id = null;
    const nombreCli = cli.find(c => c.id === v.cliente_id)?.nombre || (clienteNuevo ? clienteNuevo.trim().toUpperCase() : null);
    // Datos del RUT marcados: pasan a la ficha del cliente
    if (rutCambios?.filas.length) {
      const marcados = Object.fromEntries(rutCambios.filas.filter(([k]) => $(`[data-rutk="${k}"]`, fondo)?.checked));
      if (Object.keys(marcados).length) await D.actualizarCliente(rutCambios.id, marcados).catch(() => {});
    }
    for (const [k] of DETALLES_PROPUESTA) v[k] = (v[k] || '').trim() || null;
    // El documento de la propuesta alimenta la ficha del cliente cuando esta no lo tiene
    const docCli = v.documento_cliente && !/^(xxx|no aplica|n\/a)$/i.test(v.documento_cliente) ? v.documento_cliente : null;
    const fichaCli = cli.find(c => c.id === v.cliente_id);
    if (docCli && fichaCli && !fichaCli.documento) {
      const m = docCli.match(/^(NIT|CC|C\.C\.?|CE|Pasaporte)\s*:?\s*(.+)$/i);
      D.actualizarCliente(fichaCli.id, m ? { tipo_documento: m[1].toUpperCase().replace(/C\.C\.?/, 'CC'), documento: m[2].trim() } : { documento: docCli }).catch(() => {});
    }
    try {
      const n = p ? (delete v.codigo, await D.actualizarPropuesta(p.id, v)) : await D.crearPropuesta(v);
      if (!D.MODO_DEMO) {
        try {
          // Lo que cambió en el portal se escribe en el Word (corchetes, valor bajo cada etiqueta, plan de pagos, nombre donde se repite) y en su PDF
          const servsAntes = [...(p?.servicios || [])].sort().join('|'), servsAhora = [...(v.servicios || [])].sort().join('|');
          const campos = p ? [...DETALLES_PROPUESTA.map(([k]) => k).filter(k => (p[k] || null) !== v[k]),
            ...((p.nombre || '') !== v.nombre ? ['nombre'] : []), ...(Number(p.honorarios || 0) !== Number(v.honorarios || 0) ? ['honorarios'] : []),
            ...((p.cliente_id || null) !== v.cliente_id ? ['cliente_id'] : []), ...(servsAntes !== servsAhora ? ['servicios'] : []),
            ...((p.fecha_envio || null) !== (v.fecha_envio || null) ? ['fecha_envio'] : [])] : [];
          const antes = p ? { nombre: p.nombre, propietario: p.propietario, ubicacion: p.ubicacion, cliente: cli.find(c => c.id === p.cliente_id)?.nombre || null } : {};
          let r;
          if (archivoWord) {
            r = await D.onedrive('subir_propuesta', { propuesta_id: n.id, nombre: archivoWord.name, base64: await aBase64(archivoWord) });
            // Lo que se corrigió a mano en el formulario después de leer el Word también queda en el Word
            const L = leido || {};
            const corr = [...DETALLES_PROPUESTA.map(([k]) => k).filter(k => v[k] && v[k] !== (L[k] || null)), ...(v.honorarios && Number(v.honorarios) !== Number(L.honorarios || 0) ? ['honorarios'] : [])];
            if (corr.length) await D.docsWord('escribir_propuesta', { propuesta_id: n.id, campos: corr, antes: { propietario: L.propietario || null } }).catch(() => {});
          } else if (p && p.archivo_nombre) {   // siempre: además de lo que cambió, completa en el Word lo que siga entre corchetes
            try {
              const w = await D.docsWord('escribir_propuesta', { propuesta_id: n.id, campos, antes });
              r = { ruta: w.web };
              alert(w.cambios ? `Propuesta guardada y Word actualizado en OneDrive${w.pdf ? ' (también el PDF)' : ''}.` : 'Propuesta guardada. El Word ya tenía esos datos.');
            } catch (eW) {
              // Respaldo: el camino anterior (corchetes en el servidor y etiquetas «Campo: valor» aquí)
              await D.onedrive('rellenar_propuesta', { propuesta_id: n.id }).catch(() => {});
              const w = await D.onedrive('descargar_propuesta', { propuesta_id: n.id });
              const base64 = await escribirPropuestaWord(w.base64, valoresWord(v, false, (p.cliente_id || null) !== v.cliente_id ? nombreCli : null));
              r = await D.onedrive('subir_propuesta', { propuesta_id: n.id, nombre: w.nombre, base64 });
              alert('Propuesta guardada y Word actualizado en OneDrive.');
            }
          } else if (!p) {
            // Word nuevo desde la plantilla de REG  I  GESTION DOCUMENTAL: el servidor ya le llena los [CAMPOS] con los datos de la propuesta
            r = await D.onedrive('propuesta', { propuesta_id: n.id });
            // Completa en el Word lo que la plantilla deja entre corchetes (servicios, propietario vacío, introducción)
            await D.docsWord('escribir_propuesta', { propuesta_id: n.id, campos: [] }).catch(() => {});
          }
          if (!p || archivoWord) alert(`Propuesta guardada.\nOneDrive: ${r.ruta || r.carpeta}`);
        } catch (e2) { alert('La propuesta se guardó, pero no se pudo guardar en OneDrive: ' + msg(e2)); }
      }
      fondo.remove(); ir();
    } catch (err) { $('#aviso', fondo).textContent = msg(err); }
  };
}

// ---------------- Base de precios ----------------
async function vistaBasePrecios(s, pestana) {
  const v = await M.vistaBase(s.admin, pestana === 'insumos' ? 'insumos' : 'apu');
  marco(s, { titulo: 'Base de precios', eyebrow: 'Común a todos los encargos', ruta: 'Portal · común a todos los encargos', activo: 'base', html: v.html });
  if (v.montar) v.montar(ir);
}

// Nombres como "26  I  REFORMA 102": el HTML junta los espacios dobles en uno; se fijan con espacio duro para que se vean dos
(() => {
  const fijar = raizN => {
    const w = document.createTreeWalker(raizN, NodeFilter.SHOW_TEXT, { acceptNode: t => /\S {2,}\S/.test(t.data) && !t.parentElement?.closest('script,style,textarea,pre,code') ? 1 : 3 });
    const l = []; while (w.nextNode()) l.push(w.currentNode);
    l.forEach(t => { t.data = t.data.replace(/(\S) {2}(?=\S)/g, '$1\u00a0 ').replace(/(\S) {3,}(?=\S)/g, (m, a) => a + '\u00a0 '.repeat(Math.floor((m.length - 1) / 2)) + ((m.length - 1) % 2 ? ' ' : '')); });
  };
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) fijar(n); else if (n.nodeType === 3 && n.parentElement) fijar(n.parentElement); }))).observe(document.body, { childList: true, subtree: true });
  fijar(document.body);
})();

// Títulos que aparecen palabra por palabra (mismo gesto de regenerativo.co)
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const partir = () => document.querySelectorAll('h1:not([data-w])').forEach(h => {
    h.dataset.w = '1';
    if (h.querySelector('img,svg,input,a,button')) return;
    let n = 0;
    const rec = nodo => [...nodo.childNodes].forEach(c => {
      if (c.nodeType === 3) {
        const partes = c.textContent.split(/(\s+)/);
        const fr = document.createDocumentFragment();
        partes.forEach(p => {
          if (!p) return;
          if (/^\s+$/.test(p)) { fr.appendChild(document.createTextNode(p)); return; }
          const w = document.createElement('span'); w.className = 'lv-w';
          const i = document.createElement('span'); i.style.setProperty('--wd', (n++ * 70) + 'ms'); i.textContent = p;
          w.appendChild(i); fr.appendChild(w);
        });
        c.replaceWith(fr);
      } else if (c.nodeType === 1 && c.tagName !== 'BR') rec(c);
    });
    rec(h);
  });
  new MutationObserver(partir).observe(document.body, { childList: true, subtree: true });
  partir();
})();

// Acceso: alterna "No intervenimos, regeneramos." y "Together is more." con un desvanecido lento
setInterval(() => {
  const fr = document.querySelectorAll('.lv-acc-frase');
  if (fr.length < 2 || document.hidden) return;
  const i = [...fr].findIndex(f => f.classList.contains('on'));
  fr[i].classList.remove('on'); fr[i].setAttribute('aria-hidden', 'true');
  const n = fr[(i + 1) % fr.length]; n.classList.add('on'); n.removeAttribute('aria-hidden');
}, 6500);

