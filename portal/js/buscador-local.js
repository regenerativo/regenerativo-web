// El portal tiene un solo buscador: el botón de colores (pedido de Andrés, 25 dic 2026).
// Cada pantalla con una lista larga (actividades, ítems, movimientos, insumos…) registra aquí sus filas,
// y el buscador las muestra arriba como «En esta pantalla». Al cambiar de página se olvidan.
let fuente = null;

/** Registra lo que se puede buscar en la pantalla abierta. filas() → [{ titulo, sub?, texto?, ir() }] */
export function buscarEnPantalla(nombre, filas) {
  fuente = { nombre, filas };
  dispatchEvent(new CustomEvent('reg-buscar-pantalla'));
}
export const fuenteActual = () => fuente;
export function olvidarPantalla() { fuente = null; }

export const sinTildes = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Filas de la pantalla que contienen todas las palabras buscadas */
export function enPantalla(q, max = 8) {
  if (!fuente) return [];
  const palabras = sinTildes(q).split(/\s+/).filter(Boolean);
  if (!palabras.length) return [];
  let filas = [];
  try { filas = fuente.filas() || []; } catch (_) { return []; }
  return filas.filter(f => { const t = sinTildes(`${f.titulo} ${f.sub || ''} ${f.texto || ''}`); return palabras.every(p => t.includes(p)); }).slice(0, max);
}

/** Lleva la vista a un elemento de la página y lo marca un momento, para que se vea cuál es */
export function mostrarEnPagina(el) {
  if (!el || !el.isConnected) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.classList.remove('bus-visto'); void el.offsetWidth; el.classList.add('bus-visto');
  setTimeout(() => el.classList.remove('bus-visto'), 2200);
}
