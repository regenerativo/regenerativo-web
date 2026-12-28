// Reglas de consistencia del portal que Andrés pidió (26 dic 2026). Cada una se mide; nada se da por bueno a ojo.
import { test, expect } from '@playwright/test';
import { RUTAS } from './rutas.mjs';

const portal = RUTAS.filter(r => r.url.includes('demo=equipo'));
const preparar = async page => {
  await page.clock.install({ time: new Date('2026-12-26T10:00:00-05:00') });
  await page.addInitScript(() => { try { localStorage.setItem('reg-quieto', '1'); } catch (_) {} });
};
// Se mide con la página quieta: con la máquina cargada (muchos dispositivos a la vez) la entrada del título puede seguir moviéndose a los 1,2 s
// y daba fallas intermitentes de «botones centrados con el título». Se espera a que terminen las animaciones finitas (las infinitas, como el orbe, no cuentan).
const quieta = page => page.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running' || a.effect?.getComputedTiming?.().iterations === Infinity), null, { timeout: 8000 }).catch(() => {});
const abrir = async (page, url) => { await preparar(page); await page.goto(url, { waitUntil: 'networkidle' }); await page.waitForTimeout(1200); await quieta(page); };

for (const ruta of portal) {
  test(`Cabecera y pestañas · ${ruta.titulo}`, async ({ page }) => {
    await abrir(page, ruta.url);
    const r = await page.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      const vis = el => { const s = getComputedStyle(el), b = el.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && b.width > 0 && b.height > 0; };
      const out = { vw, cab: null, pestanas: [] };
      const tp = document.querySelector('.lv .titulo-pag'), h1 = tp?.querySelector('h1'), ac = tp?.querySelector('.acciones');
      if (tp && h1 && ac && ac.children.length && vis(ac)) {
        const t = tp.getBoundingClientRect(), pr = parseFloat(getComputedStyle(tp).paddingRight), h = h1.getBoundingClientRect();
        const kids = [...ac.children].filter(vis).map(k => k.getBoundingClientRect());
        if (kids.length) {
          const a = { left: Math.min(...kids.map(k => k.left)), right: Math.max(...kids.map(k => k.right)), top: Math.min(...kids.map(k => k.top)), bottom: Math.max(...kids.map(k => k.bottom)) };
          out.cab = { finContenido: Math.round(t.right - pr), finAcciones: Math.round(a.right), mismaFila: a.top < h.bottom && a.bottom > h.top, centroH1: Math.round((h.top + h.bottom) / 2), centroAcc: Math.round((a.top + a.bottom) / 2) };
        }
      }
      document.querySelectorAll('.lv .cont .lv-seg, .lv .titulo-pag .lv-seg').forEach(seg => {
        if (!vis(seg)) return;
        const hijos = [...seg.children].filter(k => vis(k) && !/ind/.test(k.className));
        const filas = new Set(hijos.map(k => Math.round(k.getBoundingClientRect().top))).size;
        const b = seg.getBoundingClientRect();
        out.pestanas.push({ texto: hijos.map(k => k.textContent.trim()).join(' | ').slice(0, 80), filas, sale: Math.round(b.right - vw), desplaza: seg.scrollWidth > seg.clientWidth + 1 && /(auto|scroll)/.test(getComputedStyle(seg).overflowX) });
      });
      return out;
    });
    if (r.cab) {
      expect.soft(Math.abs(r.cab.finAcciones - r.cab.finContenido), `los botones de la cabecera van pegados a la derecha (${JSON.stringify(r.cab)})`).toBeLessThanOrEqual(2);
      if (r.cab.mismaFila) expect.soft(Math.abs(r.cab.centroAcc - r.cab.centroH1), `los botones quedan centrados con el título (${JSON.stringify(r.cab)})`).toBeLessThanOrEqual(6);
    }
    for (const p of r.pestanas) {
      expect.soft(p.filas, `pestañas en un solo renglón: ${p.texto}`).toBe(1);
      expect.soft(p.sale <= 0, `pestañas sin salirse de la pantalla (o con desplazamiento): ${p.texto}`).toBeTruthy();
    }
  });
}

const encargo = portal.filter(r => r.url.includes('#/proyecto'));
for (const ruta of encargo) {
  test(`Menú marca la página abierta · ${ruta.titulo}`, async ({ page }) => {
    await abrir(page, ruta.url);
    const r = await page.evaluate(() => {
      const vis = el => { const b = el.getBoundingClientRect(), s = getComputedStyle(el); return s.display !== 'none' && b.width > 0 && b.height > 0 && b.right > 0 && b.left < innerWidth && b.top < innerHeight && b.bottom > 0; };
      const menus = [document.querySelector('.lv-tabs-in'), document.querySelector('.lv-lado .lv-nav'), document.querySelector('#lv-isla')].filter(m => m && vis(m));
      const h = location.hash.split('?')[0];
      return menus.map(m => ({ activos: [...m.querySelectorAll(':scope > a.activo, :scope > button.activo, :scope a.activo')].filter(vis).map(a => a.getAttribute('href') || a.textContent.trim()), h }));
    });
    for (const m of r) {
      expect.soft(m.activos.length, `una sola opción marcada en el menú (${JSON.stringify(m)})`).toBeLessThanOrEqual(1);
      if (m.activos.length === 1 && m.activos[0].startsWith('#')) expect.soft(m.h.startsWith(m.activos[0]), `la opción marcada es la página abierta (${JSON.stringify(m)})`).toBeTruthy();
    }
  });
}

// Barras por dispositivo (propuesta de Figma aprobada, 27 dic 2026): en celular, al bajar, la barra de arriba se vuelve una burbuja
// centrada y la de abajo se recoge en una burbuja con la lupa; al subir vuelven a su tamaño. En iPad el riel lateral queda fijo.
test('Barras por dispositivo: celular en burbujas al bajar y de vuelta al subir; riel fijo en iPad; sin franja de contenido encima', async ({ page }) => {
  await abrir(page, '/portal/?demo=equipo&quieto#/finanzas');
  // La tableta táctil horizontal (hasta 1400) también es iPad: riel de íconos
  test.skip(!(await page.evaluate(() => innerWidth <= 1023 || matchMedia('(max-width: 1400px) and (hover: none) and (pointer: coarse)').matches)), 'solo celular y tablet');
  const medir = () => page.evaluate(() => {
    const vis = el => el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0;
    const top = document.querySelector('.lv .lv-top')?.getBoundingClientRect(), tabsEl = document.querySelector('.lv .lv-tabs-in'), riel = document.querySelector('.lv .lv-riel');
    const tabs = vis(tabsEl) ? tabsEl.getBoundingClientRect() : null, r = vis(riel) ? riel.getBoundingClientRect() : null;
    // Lo que hay entre el borde de la pantalla y la barra: debe ser una capa blanca encima del contenido, o una barra opaca flotante
    const capa = getComputedStyle(document.querySelector('.lv'), '::before');
    const tapa = capa.content !== 'none' && capa.position === 'fixed' && Number(capa.zIndex) > 0 && parseFloat(capa.height) >= (top ? top.top : 0);
    return { topAlto: top && Math.round(top.height), topAncho: top && Math.round(top.width), topArriba: top && Math.round(top.top), anchoTabs: tabs && Math.round(tabs.width),
      riel: r && { izq: Math.round(r.left), arriba: Math.round(r.top), alto: Math.round(r.height) }, vw: innerWidth, vh: innerHeight, franja: !tapa, desplazado: Math.round(scrollY), bajando: document.documentElement.classList.contains('bajando') };
  });
  const antes = await medir();
  await page.mouse.move(200, 400);
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 150); await page.waitForTimeout(80); }
  await page.waitForTimeout(700);
  const bajando = await medir();
  if (antes.riel) {   // iPad: el riel no se mueve ni se esconde
    expect.soft(bajando.riel, `el riel sigue a la vista al bajar (${JSON.stringify(bajando)})`).toBeTruthy();
    expect.soft(bajando.riel?.arriba, `el riel queda fijo (${JSON.stringify({ antes, bajando })})`).toBe(antes.riel.arriba);
    expect.soft(bajando.riel?.alto, `el riel ocupa el alto de la pantalla (${JSON.stringify(bajando)})`).toBeGreaterThan(bajando.vh * 0.8);
    return;
  }
  expect.soft(bajando.topAlto, `la barra de arriba se vuelve burbuja al bajar (${JSON.stringify(bajando)})`).toBeLessThanOrEqual(48);
  expect.soft(bajando.topAncho, `la burbuja de arriba es angosta (${JSON.stringify(bajando)})`).toBeLessThanOrEqual(bajando.vw * 0.75);
  expect.soft(bajando.anchoTabs, `la barra de abajo se encoge al bajar (${JSON.stringify(bajando)})`).toBeLessThanOrEqual(bajando.vw * 0.5);
  for (let i = 0; i < 2; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(80); }
  await page.waitForTimeout(700);
  const subiendo = await medir();
  expect.soft(subiendo.topArriba, `la barra de arriba vuelve al subir (${JSON.stringify(subiendo)})`).toBeGreaterThanOrEqual(0);
  expect.soft(subiendo.topAncho, `la barra de arriba vuelve a su ancho (${JSON.stringify(subiendo)})`).toBeGreaterThan(subiendo.vw * 0.8);
  expect.soft(subiendo.anchoTabs, `la barra de abajo vuelve a su tamaño (${JSON.stringify(subiendo)})`).toBeGreaterThan(subiendo.vw * 0.6);
  expect.soft(subiendo.franja, `no se ve contenido por encima de la barra de arriba (${JSON.stringify(subiendo)})`).toBeFalsy();
});

for (const ruta of portal.filter(r => /carpetas|folders/.test(r.url))) {
  test(`Carpetas: los íconos van a la derecha, junto al título si caben · ${ruta.titulo}`, async ({ page }) => {
    await abrir(page, ruta.url);
    const r = await page.evaluate(() => [...document.querySelectorAll('.od-cab')].filter(c => c.querySelector('.od-barra')).map(c => {
      const h = c.querySelector('h3').getBoundingClientRect(), b = c.querySelector('.od-barra').getBoundingClientRect(), cc = c.getBoundingClientRect();
      const cabe = h.width + b.width + 10 <= cc.width;
      return { cabe, mismaFila: b.top < h.bottom && b.bottom > h.top, derecha: Math.round(cc.right - b.right) };
    }));
    for (const x of r) {
      expect.soft(x.derecha, `íconos pegados a la derecha (${JSON.stringify(x)})`).toBeLessThanOrEqual(2);
      if (x.cabe) expect.soft(x.mismaFila, `íconos en el renglón del título (${JSON.stringify(x)})`).toBeTruthy();
    }
  });
}

// Unanimidad (Andrés, 26 dic 2026): la misma pieza mide y se ve igual en todas las páginas del portal
test('Unanimidad: título, ceja, botones de cabecera y pestañas iguales en todas las páginas', async ({ page }) => {
  test.setTimeout(240000);
  const firmas = {};
  for (const ruta of portal.filter(r => !r.url.includes('demo=cliente'))) {
    await abrir(page, ruta.url);
    const f = await page.evaluate(() => {
      const vis = el => el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0;
      const st = (el, ...p) => vis(el) ? p.map(k => k === 'h' ? Math.round(el.getBoundingClientRect().height) : getComputedStyle(el)[k]).join(' ') : null;
      return {
        'título': st(document.querySelector('.titulo-pag h1'), 'fontSize', 'fontWeight'),
        'ceja': st(document.querySelector('.titulo-pag .lv-ceja'), 'fontSize', 'letterSpacing'),
        'botón de ícono en cabecera': st(document.querySelector('.titulo-pag .acciones .btn.ico, .titulo-pag .acciones .btn.mini.ico'), 'h', 'borderRadius'),
        'pestaña': st(document.querySelector('.cont .lv-seg > button, .cont .lv-seg > a'), 'h', 'fontSize'),
      };
    });
    for (const [k, v] of Object.entries(f)) if (v) (firmas[k] ||= {})[v] = [...((firmas[k] || {})[v] || []), ruta.titulo.split('·').pop().trim()];
  }
  for (const [k, vals] of Object.entries(firmas)) expect.soft(Object.keys(vals).length, `${k}: una sola medida en todo el portal (${JSON.stringify(vals)})`).toBe(1);
});
