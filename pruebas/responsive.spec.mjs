// Pruebas responsive: cada pantalla de RUTAS en cada dispositivo de la matriz.
// Por pantalla: captura completa, desbordes horizontales, elementos fuera del viewport, imágenes que no cargan,
// errores de consola, recursos que fallan, elementos tapados, tamaño mínimo de letra y de zonas táctiles,
// y comparación visual contra la captura de referencia (regresión visual).
import { test, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { RUTAS } from './rutas.mjs';

const FECHA = new Date('2026-12-26T10:00:00-05:00');   // hora fija: saludos, fechas y "versículo del día" no cambian entre corridas

async function preparar(page) {
  await page.clock.setFixedTime(FECHA);
  await page.addInitScript(() => { try { localStorage.setItem('reg-quieto', '1'); } catch (e) {} });
}

// Mide en la página: devuelve hallazgos objetivos (nada de criterio visual)
async function medir(page, tactil) {
  return page.evaluate(({ tactil }) => {
    const vw = innerWidth, vh = innerHeight, out = { desbordeX: 0, fuera: [], imagenes: [], tapados: [], letraMin: null, letraChica: [], toqueChico: [] };
    out.desbordeX = Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const visible = el => { const s = getComputedStyle(el); if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) === 0) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const desc = el => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.classList.length ? '.' + [...el.classList].slice(0, 3).join('.') : ''}`;
    const enScroll = el => { for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) { const s = getComputedStyle(a); if (/(auto|scroll|hidden|clip)/.test(s.overflowX)) return true; } return false; };
    const decorativo = el => el.closest('[aria-hidden="true"], .bgfix, script, style, noscript, [hidden]');
    // Elementos que se salen del ancho visible (y no están dentro de algo que hace scroll o recorta)
    for (const el of document.body.querySelectorAll('*')) {
      if (decorativo(el) || !visible(el)) continue;
      const r = el.getBoundingClientRect(), s = getComputedStyle(el);
      if (s.position === 'fixed' && (r.right <= 0 || r.left >= vw || r.bottom <= 0 || r.top >= vh)) continue;   // cajones fijos guardados fuera de pantalla a propósito
      if ((r.right > vw + 1 || r.left < -1) && !enScroll(el)) out.fuera.push(`${desc(el)} (${Math.round(r.left)}→${Math.round(r.right)} de ${vw})`);
    }
    out.fuera = [...new Set(out.fuera)].slice(0, 15);
    // Imágenes visibles que no cargaron
    for (const img of document.images) if (img.getAttribute('src') && !decorativo(img) && visible(img) && img.complete && img.naturalWidth === 0) out.imagenes.push(img.currentSrc || img.getAttribute('src') || `imagen sin dirección: ${img.outerHTML.slice(0, 90)}`);
    // Botones y enlaces visibles en la primera pantalla que quedan tapados por otro elemento
    const inter = [...document.querySelectorAll('a[href], button, [role="button"], [role="tab"], input, select, textarea')].filter(el => !decorativo(el) && visible(el));
    for (const el of inter) {
      const r = el.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2;
      if (x < 0 || y < 0 || x > vw || y > vh) continue;
      const arriba = document.elementFromPoint(x, y);
      if (arriba && arriba !== el && !el.contains(arriba) && !arriba.contains(el) && !arriba.closest('label')?.contains(el)) out.tapados.push(`${desc(el)} «${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)}» bajo ${desc(arriba)}`);
      // Zona de toque: cuenta lo que de verdad recibe el dedo (un área ampliada con ::before también vale), probando 12 px arriba y abajo del centro
      const recibe = (px, py) => { const t = document.elementFromPoint(px, py); return !!t && (t === el || el.contains(t)); };
      const altoReal = r.height >= 24 || (recibe(x, y - 12) && recibe(x, y + 11.5)), anchoReal = r.width >= 24 || (recibe(x - 12, y) && recibe(x + 11.5, y));
      if (tactil && !(altoReal && anchoReal) && !el.matches('input[type=checkbox], input[type=radio]')) out.toqueChico.push(`${desc(el)} «${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 24)}» ${Math.round(r.width)}×${Math.round(r.height)}`);
    }
    out.tapados = out.tapados.slice(0, 15); out.toqueChico = [...new Set(out.toqueChico)].slice(0, 15);
    // Tamaño de letra más pequeño de los textos visibles
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = walker.nextNode());) {
      if (!n.textContent.trim()) continue; const el = n.parentElement; if (!el || decorativo(el) || !visible(el)) continue;
      const f = parseFloat(getComputedStyle(el).fontSize); if (out.letraMin === null || f < out.letraMin) out.letraMin = f;
      if (f < 11) out.letraChica.push(`${desc(el)} ${f}px «${n.textContent.trim().slice(0, 24)}»`);
    }
    out.letraChica = [...new Set(out.letraChica)].slice(0, 10);
    out.h1 = (() => { const h = document.querySelector('h1'); return h && visible(h) ? parseFloat(getComputedStyle(h).fontSize) : null; })();
    return out;
  }, { tactil });
}

for (const ruta of RUTAS) {
  test(ruta.titulo, async ({ page }, info) => {
    const d = info.project.metadata;
    // SALTAR_HECHOS=1: retoma una corrida que se cortó (salta las pantallas que ya tienen su medición guardada)
    if (process.env.SALTAR_HECHOS) { const { existsSync } = await import('node:fs'); test.skip(existsSync(`pruebas/capturas/${d.nombre.replace(/[^\w-]+/g, '_')}/${ruta.id}.json`), 'ya medida'); }
    const consola = [], recursos = [];
    page.on('pageerror', e => consola.push(`Error de página: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') consola.push(m.text()); });
    page.on('requestfailed', r => recursos.push(`${r.failure()?.errorText || 'falló'} · ${r.url()}`));
    page.on('response', r => { if (r.status() >= 400) recursos.push(`${r.status()} · ${r.url()}`); });
    await preparar(page);
    await page.goto(ruta.url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);   // el portal pinta después de cargar los datos de ejemplo
    await page.evaluate(() => document.fonts.ready);
    const m = await medir(page, d.tactil);
    const propios = recursos.filter(x => x.includes('localhost'));
    const externos = recursos.filter(x => !x.includes('localhost'));
    // Captura completa para el informe (en píxeles CSS para que pese poco)
    const dir = `pruebas/capturas/${d.nombre.replace(/[^\w-]+/g, '_')}`; await mkdir(dir, { recursive: true });
    await page.screenshot({ path: `${dir}/${ruta.id}.jpg`, fullPage: true, type: 'jpeg', quality: 60, scale: 'css', animations: 'disabled' });
    const resultado = { ruta: ruta.id, titulo: ruta.titulo, dispositivo: d.nombre, ...m, consola, recursosPropios: propios, recursosExternos: externos };
    await info.attach('mediciones', { body: JSON.stringify(resultado, null, 1), contentType: 'application/json' });
    await writeFile(`${dir}/${ruta.id}.json`, JSON.stringify(resultado));
    // Lo que hace fallar la prueba: errores objetivos
    expect.soft(m.desbordeX, 'desborde horizontal (px)').toBe(0);
    expect.soft(m.fuera, 'elementos fuera del ancho visible').toEqual([]);
    expect.soft(m.imagenes, 'imágenes que no cargaron').toEqual([]);
    expect.soft(consola, 'errores de consola').toEqual([]);
    expect.soft(propios, 'recursos propios que fallaron').toEqual([]);
    // Regresión visual: la primera pantalla contra su captura de referencia aprobada
    // SIN_COMPARAR=1: se miden las páginas sin comparar píxeles (útil cuando el lote cambia a propósito algo que se ve en todas las pantallas)
    if (!process.env.SIN_COMPARAR) await expect.soft(page).toHaveScreenshot(`${ruta.id}.png`);
  });
}
