// Selectores propios del portal para Finanzas, Finanzas personales y Presupuesto (Andrés, 28 dic 2026: «la selección de mes o
// fechas … no un cuadrado feo»). Cambian la lista gris del sistema, el calendario y el reloj del navegador por una hoja redondeada
// de regenerativo, con fundido. El campo original (select o input de fecha u hora) se queda en la página, escondido: el resto del
// código sigue leyendo y escribiendo su valor y escuchando sus eventos como siempre. En celular, la hoja sale desde abajo.
import { icoSol } from './iconos.js?v=417';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const DIAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const celular = matchMedia('(max-width: 699px), (max-width: 1023px) and (max-height: 599px)');
const MODULOS = /^#\/(finanzas|personal)|\/(finanzas|presupuesto)(\/|$)/;   // Finanzas, Finanzas personales, Finanzas y Presupuesto del encargo
const ESTILO = ['fontFamily', 'fontSize', 'fontWeight', 'letterSpacing', 'color', 'backgroundColor', 'borderTop', 'borderRight', 'borderBottom', 'borderLeft',
  'borderRadius', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'height', 'minHeight', 'boxShadow'];
const dos = n => String(n).padStart(2, '0');
const isoDe = d => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
const deIso = v => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };

// ---- La hoja: una sola abierta a la vez ----
let abierta = null;
function cerrar(enfocar = false) {
  const h = abierta; if (!h) return; abierta = null;
  h.campo.setAttribute('aria-expanded', 'false'); if (enfocar) h.campo.focus();
  h.el.classList.remove('si'); setTimeout(() => h.el.remove(), 220);
  removeEventListener('scroll', h.alMover, true); removeEventListener('resize', h.alMover);
}
function abrir(campo, contenido, clase) {
  cerrar();
  const el = document.createElement('div'); el.className = `cp-hoja ${clase}`; el.setAttribute('role', 'dialog');
  el.appendChild(contenido); document.body.appendChild(el);
  const ubicar = () => {
    if (celular.matches) { el.classList.add('abajo'); el.style.left = el.style.top = el.style.width = ''; return; }
    el.classList.remove('abajo');
    const r = campo.getBoundingClientRect(), w = Math.max(r.width, clase === 'cp-lista' ? 200 : 296);
    el.style.width = w + 'px';
    const alto = el.offsetHeight, arriba = r.bottom + 8 + alto > innerHeight && r.top - 8 - alto > 0;
    el.style.left = Math.min(Math.max(8, r.left), innerWidth - w - 8) + scrollX + 'px';
    el.style.top = (arriba ? r.top - 8 - alto : r.bottom + 8) + scrollY + 'px';
  };
  ubicar();
  const alMover = ev => { if (ev && ev.type === 'scroll' && el.contains(ev.target)) return; if (celular.matches) return; cerrar(); };
  abierta = { el, campo, alMover };
  campo.setAttribute('aria-expanded', 'true');
  requestAnimationFrame(() => el.classList.add('si'));
  setTimeout(() => { addEventListener('scroll', alMover, true); addEventListener('resize', alMover); }, 50);
  return el;
}
document.addEventListener('pointerdown', ev => { if (abierta && !abierta.el.contains(ev.target) && !abierta.campo.contains(ev.target)) cerrar(); }, true);
document.addEventListener('keydown', ev => { if (abierta && ev.key === 'Escape') { ev.preventDefault(); cerrar(true); } });

// ---- El botón que reemplaza al campo: toma el aspecto del campo original en su lugar ----
function boton(orig, tipo) {
  const b = document.createElement('button'); b.type = 'button'; b.className = `cp-campo cp-${tipo}`;
  b.setAttribute('aria-haspopup', tipo === 'sel' ? 'listbox' : 'dialog'); b.setAttribute('aria-expanded', 'false');
  const cs = getComputedStyle(orig); ESTILO.forEach(k => { b.style[k] = cs[k]; });
  if (/rgba\(0, 0, 0, 0\)|transparent/.test(cs.color)) b.style.color = '';   // el campo de fecha del portal escondía su texto para pintar otro encima
  // Mismo ancho que el campo: si llenaba su espacio, lo sigue llenando; si no, conserva su medida como mínimo
  const ancho = orig.offsetWidth, cupo = orig.parentElement?.clientWidth || 0;
  if (orig.style.width) b.style.width = orig.style.width; else if (ancho && cupo && ancho >= cupo - 2) b.style.width = '100%'; else if (ancho) b.style.minWidth = ancho + 'px';
  const et = orig.labels?.[0] ? (() => { const c = orig.labels[0].cloneNode(true); c.querySelectorAll('select, option, button, input').forEach(x => x.remove()); return c.textContent.trim(); })() : '';   // solo el texto de la etiqueta, sin las opciones
  const lab = et || orig.getAttribute('aria-label') || orig.name || '';
  if (lab) b.setAttribute('aria-label', lab);
  b.innerHTML = `<span class="cp-txt"></span>${tipo === 'sel' ? `<span class="cp-chev" aria-hidden="true">${icoSol('chev', 16)}</span>` : ''}`;
  orig.classList.add('cp-nativo'); orig.tabIndex = -1; orig.setAttribute('aria-hidden', 'true');
  orig.after(b);
  orig.addEventListener('focus', () => b.focus());
  return b;
}
// Cuando el código cambia el valor del campo original, el botón se pone al día
function vigilar(orig, pintar) {
  const proto = Object.getPrototypeOf(orig), d = Object.getOwnPropertyDescriptor(proto, 'value');
  if (d?.set) Object.defineProperty(orig, 'value', { configurable: true, get() { return d.get.call(this); }, set(v) { d.set.call(this, v); pintar(); } });
  if (orig.tagName === 'SELECT') {
    const di = Object.getOwnPropertyDescriptor(proto, 'selectedIndex');
    if (di?.set) Object.defineProperty(orig, 'selectedIndex', { configurable: true, get() { return di.get.call(this); }, set(v) { di.set.call(this, v); pintar(); } });
    new MutationObserver(pintar).observe(orig, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
  } else new MutationObserver(pintar).observe(orig, { attributes: true, attributeFilter: ['disabled', 'min', 'max'] });
  orig.addEventListener('change', pintar); orig.addEventListener('input', pintar);
}
const avisar = orig => { orig.dispatchEvent(new Event('input', { bubbles: true })); orig.dispatchEvent(new Event('change', { bubbles: true })); };

// ---- Lista (select) ----
function mejorarSelect(sel) {
  const b = boton(sel, 'sel');
  const pintar = () => { const o = sel.options[sel.selectedIndex]; b.querySelector('.cp-txt').textContent = o ? o.textContent : ''; b.disabled = sel.disabled; };
  vigilar(sel, pintar); pintar();
  const abrirLista = () => {
    if (sel.disabled) return;
    const ul = document.createElement('ul'); ul.className = 'cp-ops'; ul.setAttribute('role', 'listbox');
    [...sel.options].forEach((o, i) => {
      if (o.hidden) return;
      const li = document.createElement('li'); li.setAttribute('role', 'option'); li.tabIndex = -1; li.dataset.i = i;
      li.setAttribute('aria-selected', String(i === sel.selectedIndex)); if (o.disabled) li.setAttribute('aria-disabled', 'true');
      li.innerHTML = '<span></span>'; li.firstChild.textContent = o.textContent;   // la opción elegida se marca con la burbuja azul
      ul.appendChild(li);
    });
    const elegir = li => { if (!li || li.getAttribute('aria-disabled')) return; const i = +li.dataset.i; const cambia = i !== sel.selectedIndex; sel.selectedIndex = i; cerrar(true); if (cambia) avisar(sel); };
    ul.addEventListener('click', ev => elegir(ev.target.closest('li')));
    ul.addEventListener('keydown', ev => {
      const items = [...ul.children], k = items.indexOf(document.activeElement);
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); items[Math.min(items.length - 1, Math.max(0, k + (ev.key === 'ArrowDown' ? 1 : -1)))]?.focus(); }
      else if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); elegir(document.activeElement.closest('li')); }
      else if (ev.key === 'Tab') cerrar();
    });
    abrir(b, ul, 'cp-lista');
    const actual = ul.querySelector('[aria-selected="true"]') || ul.firstChild; actual?.scrollIntoView({ block: 'nearest' }); actual?.focus({ preventScroll: true });
  };
  b.addEventListener('click', () => (abierta?.campo === b ? cerrar() : abrirLista()));
  b.addEventListener('keydown', ev => { if (['ArrowDown', 'ArrowUp'].includes(ev.key)) { ev.preventDefault(); abrirLista(); } });
}

// ---- Fecha ----
function mejorarFecha(inp) {
  // La fecha ya se escribe aquí como la escribe Andrés (día/mes/año): el texto que el portal ponía encima del campo sobra
  inp.dataset.fl = '0'; inp.parentElement?.classList.contains('fecha-l') && inp.parentElement.querySelector('.fecha-txt')?.remove();
  const b = boton(inp, 'fecha');
  const pintar = () => { const d = deIso(inp.value); b.querySelector('.cp-txt').textContent = d ? `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()}` : 'Elegir fecha'; b.classList.toggle('vacio', !d); b.disabled = inp.disabled; };
  vigilar(inp, pintar); pintar();
  const abrirCal = () => {
    if (inp.disabled) return;
    const hoy = new Date(), sel = deIso(inp.value), min = deIso(inp.min), max = deIso(inp.max);
    let ver = new Date((sel || hoy).getFullYear(), (sel || hoy).getMonth(), 1);
    const caja = document.createElement('div'); caja.className = 'cp-cal';
    const fuera = d => (min && d < min) || (max && d > max);
    const pintarMes = () => {
      const ini = (ver.getDay() + 6) % 7, dias = new Date(ver.getFullYear(), ver.getMonth() + 1, 0).getDate();
      let celdas = ''; for (let i = 0; i < ini; i++) celdas += '<span></span>';
      for (let n = 1; n <= dias; n++) {
        const d = new Date(ver.getFullYear(), ver.getMonth(), n), v = isoDe(d);
        celdas += `<button type="button" data-d="${v}" class="${v === isoDe(hoy) ? 'hoy' : ''}${sel && v === isoDe(sel) ? ' sel' : ''}"${fuera(d) ? ' disabled' : ''} aria-label="${n} de ${MESES[d.getMonth()].toLowerCase()} de ${d.getFullYear()}">${n}</button>`;
      }
      caja.innerHTML = `<div class="cp-cal-cab"><button type="button" class="cp-flecha" data-mes="-1" aria-label="Mes anterior">${icoSol('volver', 18)}</button>
        <b>${MESES[ver.getMonth()]} ${ver.getFullYear()}</b><button type="button" class="cp-flecha sig" data-mes="1" aria-label="Mes siguiente">${icoSol('volver', 18)}</button></div>
        <div class="cp-cal-dias">${DIAS.map(x => `<span>${x}</span>`).join('')}</div><div class="cp-cal-grid">${celdas}</div>
        <div class="cp-pie"><button type="button" class="cp-pie-b" data-hoy>Hoy</button>${inp.required ? '' : '<button type="button" class="cp-pie-b" data-borrar>Borrar</button>'}</div>`;
    };
    pintarMes();
    const poner = v => { const cambia = v !== inp.value; inp.value = v; cerrar(true); if (cambia) avisar(inp); };
    caja.addEventListener('click', ev => {
      const t = ev.target.closest('button'); if (!t) return;
      if (t.dataset.mes) { ver = new Date(ver.getFullYear(), ver.getMonth() + Number(t.dataset.mes), 1); pintarMes(); caja.querySelector('.cp-cal-cab b')?.focus?.(); return; }
      if (t.dataset.d) poner(t.dataset.d);
      else if ('hoy' in t.dataset) { if (!fuera(hoy)) poner(isoDe(hoy)); }
      else if ('borrar' in t.dataset) poner('');
    });
    abrir(b, caja, 'cp-fecha');
    (caja.querySelector('.cp-cal-grid .sel') || caja.querySelector('.cp-cal-grid .hoy') || caja.querySelector('.cp-cal-grid button'))?.focus({ preventScroll: true });
  };
  b.addEventListener('click', () => (abierta?.campo === b ? cerrar() : abrirCal()));
}

// ---- Hora ----
function mejorarHora(inp) {
  const b = boton(inp, 'hora');
  const pintar = () => { const v = (inp.value || '').slice(0, 5); b.querySelector('.cp-txt').textContent = v || 'Elegir hora'; b.classList.toggle('vacio', !v); b.disabled = inp.disabled; };
  vigilar(inp, pintar); pintar();
  const abrirReloj = () => {
    if (inp.disabled) return;
    const [h0, m0] = (inp.value || '').split(':');
    const minutos = [...new Set([...Array.from({ length: 12 }, (_, i) => dos(i * 5)), ...(m0 ? [dos(+m0)] : [])])].sort();
    let h = h0 ?? null, m = m0 != null ? dos(+m0) : null;
    const caja = document.createElement('div'); caja.className = 'cp-reloj';
    const col = (lista, actual, k) => `<ul class="cp-col" role="listbox" aria-label="${k === 'h' ? 'Hora' : 'Minutos'}">${lista.map(x => `<li><button type="button" data-${k}="${x}" class="${x === actual ? 'sel' : ''}">${x}</button></li>`).join('')}</ul>`;
    const pintarR = () => {
      caja.innerHTML = `<div class="cp-cols">${col(Array.from({ length: 24 }, (_, i) => dos(i)), h, 'h')}<span class="cp-dos" aria-hidden="true">:</span>${col(minutos, m, 'm')}</div>
        <div class="cp-pie">${inp.required ? '' : '<button type="button" class="cp-pie-b" data-borrar>Borrar</button>'}<button type="button" class="cp-pie-b listo" data-listo>Listo</button></div>`;
      caja.querySelectorAll('.cp-col .sel').forEach(x => x.scrollIntoView({ block: 'center' }));
    };
    pintarR();
    const poner = v => { const cambia = v !== (inp.value || '').slice(0, 5); inp.value = v; cerrar(true); if (cambia) avisar(inp); };
    caja.addEventListener('click', ev => {
      const t = ev.target.closest('button'); if (!t) return;
      if (t.dataset.h) { h = t.dataset.h; if (m == null) m = '00'; caja.querySelectorAll('[data-h]').forEach(x => x.classList.toggle('sel', x === t)); caja.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('sel', x.dataset.m === m)); }
      else if (t.dataset.m) { m = t.dataset.m; if (h == null) h = '08'; caja.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('sel', x === t)); caja.querySelectorAll('[data-h]').forEach(x => x.classList.toggle('sel', x.dataset.h === h)); }
      else if ('borrar' in t.dataset) poner('');
      else if ('listo' in t.dataset) { if (h != null) poner(`${h}:${m ?? '00'}`); else cerrar(true); }
    });
    abrir(b, caja, 'cp-hora');
    caja.querySelector('.cp-col .sel, .cp-col button')?.focus({ preventScroll: true });
  };
  b.addEventListener('click', () => (abierta?.campo === b ? cerrar() : abrirReloj()));
}

// ---- Se aplican solos en esos módulos (y en sus ventanas), a medida que aparecen los campos ----
function mejorar(raiz) {
  if (!MODULOS.test(location.hash)) return;
  raiz.querySelectorAll?.('.lv select:not(.cp-nativo):not([multiple]):not([size]), .modal-fondo select:not(.cp-nativo):not([multiple]):not([size])').forEach(s => { if (s.offsetParent !== null || s.closest('.modal-fondo')) mejorarSelect(s); });
  raiz.querySelectorAll?.('.lv input[type="date"]:not(.cp-nativo), .modal-fondo input[type="date"]:not(.cp-nativo)').forEach(mejorarFecha);
  raiz.querySelectorAll?.('.lv input[type="time"]:not(.cp-nativo), .modal-fondo input[type="time"]:not(.cp-nativo)').forEach(mejorarHora);
}
let pendiente = false;
new MutationObserver(() => { if (pendiente) return; pendiente = true; requestAnimationFrame(() => { pendiente = false; mejorar(document); }); })
  .observe(document.documentElement, { childList: true, subtree: true });
addEventListener('hashchange', () => cerrar());
