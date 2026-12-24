// REG — Portal · movimiento: escalonado de entradas, cifras que cuentan hasta su valor y sombra de la barra al hacer scroll.
// Funciona sobre lo que pinta app.js; no cambia datos ni comportamiento.
const raiz = document.getElementById('raiz');
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Índice de cada hijo para el escalonado (--i)
const LISTAS = '.cont, .kpis, .tiles, .recordatorios, .cifras-emp, .tarjetas-cli, .lista-filas, .od-lista, .mon-cols, tbody, .barra-apilada';
function escalonar(base) {
  base.querySelectorAll(LISTAS).forEach(l => [...l.children].forEach((h, i) => h.style.setProperty('--i', Math.min(i, 14))));
  base.querySelectorAll('.mon-col').forEach((c, i) => c.querySelectorAll('.mon-gasto, .mon-pres').forEach(b => b.style.setProperty('--i', i)));
  base.querySelectorAll('.g-col').forEach((c, i) => c.querySelectorAll('span').forEach(b => b.style.setProperty('--i', i)));
  base.querySelectorAll('.lista-filas .barra i, td .barra i').forEach((b, i) => b.style.setProperty('--i', Math.min(i, 10)));
}

// Cifras que cuentan desde 0 hasta su valor (formato 1.234.567 COP)
const CIFRAS = '.kpi .va, .ce-va, .mon-cifra, .cifra-grande, .tile b';
// Una cifra se anima una sola vez por página: cuando el portal se refresca solo (cambios en tiempo real), no vuelve a contar desde 0
const yaContadas = new Set();
function contar(base) {
  if (quieto) return;
  base.querySelectorAll(CIFRAS).forEach(el => {
    if (el.dataset.contado || el.hasAttribute('data-no-cuenta')) return;
    if (el.closest('.ppto, .cr-kpis, .pp-cli')) return;   // presupuesto y programación: la cifra exacta de una vez, como el referente TOTTO (antes se veía «0 COP» mientras contaba)
    if (/\d\s*\/\s*\d/.test(el.textContent)) return;   // una fecha (23/12/2026) no se cuenta: antes salía «0/12/2026»
    const nodo = [...el.childNodes].find(n => n.nodeType === 3 && /\d/.test(n.textContent));
    if (!nodo) return;
    const txt = nodo.textContent, m = txt.match(/\d[\d.]*/);
    if (!m) return;
    const fin = Number(m[0].replace(/\./g, ''));
    if (!fin || fin < 2) return;
    el.dataset.contado = '1';
    const clave = location.hash + '|' + txt;
    if (yaContadas.has(clave)) return;
    yaContadas.add(clave);
    if (document.hidden) return;   // en segundo plano no se anima: queda la cifra exacta
    el.setAttribute('aria-label', el.textContent.trim());   // los lectores de pantalla leen la cifra final
    const fmt = n => Math.round(n).toLocaleString('es-CO').replace(/,/g, '.');
    const antes = txt.slice(0, m.index), despues = txt.slice(m.index + m[0].length);
    const t0 = performance.now(), dur = 900;
    const paso = t => {
      const p = Math.min(1, Math.max(0, (t - t0) / dur)), e = 1 - Math.pow(1 - p, 4);   // nunca negativo: el reloj del cuadro puede venir un poco atrás
      nodo.textContent = antes + fmt(fin * e) + despues;
      if (p < 1) requestAnimationFrame(paso); else nodo.textContent = txt;
    };
    requestAnimationFrame(paso);
    setTimeout(() => { nodo.textContent = txt; }, dur + 150);   // siempre termina en la cifra exacta, aunque el navegador pause la animación
  });
}

let pendiente = false;
new MutationObserver(() => {
  if (pendiente) return; pendiente = true;
  requestAnimationFrame(() => { pendiente = false; escalonar(raiz); contar(raiz); });
}).observe(raiz, { childList: true, subtree: true });

addEventListener('scroll', () => document.documentElement.classList.toggle('desplazado', scrollY > 8), { passive: true });
