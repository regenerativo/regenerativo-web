// Pruebas de navegación e interacción en el portal (modo demostración), en cada dispositivo.
import { test, expect } from '@playwright/test';

// El primero de los elementos que la persona de verdad ve en pantalla (no el menú guardado fuera de vista)
async function aLaVista(page, locator) {
  const n = await locator.count();
  for (let i = 0; i < n; i++) {
    const el = locator.nth(i);
    if (!(await el.isVisible())) continue;
    await el.scrollIntoViewIfNeeded().catch(() => {});
    const caja = await el.boundingBox(); const vp = page.viewportSize();
    if (caja && caja.x >= 0 && caja.x + caja.width <= vp.width + 1 && caja.y + caja.height / 2 >= 0 && caja.y + caja.height / 2 <= vp.height) return el;   // su centro a la vista (una tarjeta puede ser más alta que un celular acostado)
  }
  throw new Error('No hay ninguno a la vista');
}

// Toca el fondo de la ventana (arriba a la izquierda, fuera de la ventana) y comprueba que se cierre
async function tocarAfuera(page) {
  const ventana = page.locator('.modal-fondo .modal').last();
  await expect(ventana).toBeVisible();
  const caja = await ventana.boundingBox();
  const y = Math.max(4, Math.round(caja.y / 2)), x = caja.y > 8 ? Math.round(page.viewportSize().width / 2) : 4;
  expect(caja.y > 8 || caja.x > 8, 'queda espacio afuera de la ventana para tocar').toBeTruthy();
  await page.mouse.click(caja.y > 8 ? x : Math.max(2, Math.round(caja.x / 2)), caja.y > 8 ? y : Math.round(caja.y + caja.height / 2));
  await expect(page.locator('.modal-fondo')).toHaveCount(0);
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-26T10:00:00-05:00'));
  await page.addInitScript(() => { try { localStorage.setItem('reg-quieto', '1'); } catch (e) {} });
});

test('Navegación: llegar a Encargos y abrir un encargo desde el menú', async ({ page }) => {
  await page.goto('/portal/?demo=equipo&quieto#/', { waitUntil: 'networkidle' });
  // En celular el menú es la barra de abajo; en escritorio, el menú lateral
  const enlace = await aLaVista(page, page.getByRole('link', { name: 'Encargos', exact: true }));
  await enlace.click();
  await expect(page).toHaveURL(/#\/encargos/);
  await (await aLaVista(page, page.locator('a[href^="#/"]').filter({ has: page.locator('h2') }))).click();
  await expect(page.locator('h1').filter({ visible: true }).first()).toBeVisible();
});

test('Ventana «Nuevo gasto»: se abre y se cierra tocando afuera', async ({ page }) => {
  await page.goto('/portal/?demo=equipo&quieto#/finanzas', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  await (await aLaVista(page, page.getByRole('button', { name: /gasto/i }))).click();
  await tocarAfuera(page);
});

test('Ventana «Nueva propuesta»: se abre y se cierra tocando afuera; campos iguales', async ({ page }) => {
  await page.goto('/portal/?demo=equipo&quieto#/propuestas', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  await (await aLaVista(page, page.getByRole('button', { name: /nueva propuesta/i }))).click();
  const r = await page.evaluate(() => {
    const m = document.querySelector('.modal'), alto = el => Math.round(el.getBoundingClientRect().height);
    const inp = m.querySelector('input[name="codigo"]'), sel = m.querySelector('select'), fec = m.querySelector('input[type="date"]');
    const chips = [...m.querySelectorAll('.lv-checks > .lv-check')], filas = new Set(chips.map(c => Math.round(c.getBoundingClientRect().top))).size;
    return { inp: inp && alto(inp), sel: sel && alto(sel), apariencia: sel && getComputedStyle(sel).appearance, fecha: fec?.closest('.fecha-l')?.querySelector('.fecha-txt')?.textContent, filas, ancho: innerWidth };
  });
  expect.soft(r.apariencia, 'el selector no usa el recuadro del navegador').toBe('none');
  if (r.inp && r.sel) expect.soft(Math.abs(r.inp - r.sel), `selector y campo de texto miden igual (${JSON.stringify(r)})`).toBeLessThanOrEqual(2);
  if (r.fecha) expect.soft(r.fecha, 'la fecha se ve como día/mes/año').toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
  if (r.ancho >= 1024) expect.soft(r.filas, `servicios en un renglón en escritorio (${JSON.stringify(r)})`).toBe(1);
  await tocarAfuera(page);
});
test('Pestañas de Finanzas personales: caben en una línea o se desplazan', async ({ page }) => {
  await page.goto('/portal/?demo=equipo&quieto#/personal', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  const info = await page.evaluate(() => [...document.querySelectorAll('[role="tablist"], .lv-seg')].filter(t => t.offsetWidth).map(t => {
    const hijos = [...t.children].filter(c => c.offsetWidth); const tops = new Set(hijos.map(c => Math.round(c.getBoundingClientRect().top)));
    const s = getComputedStyle(t); return { renglones: tops.size, desplaza: /(auto|scroll)/.test(s.overflowX), sale: t.scrollWidth > t.clientWidth + 1 };
  }));
  for (const t of info) expect.soft(t.renglones === 1 || t.desplaza, `una barra de pestañas se parte en ${t.renglones} renglones`).toBeTruthy();
});

test('Finanzas personales pasa sola al año nuevo (2 de enero de 2027)', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-02T10:00:00-05:00'));
  await page.goto('/portal/?demo=equipo&quieto#/personal', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  await expect(page.locator('.titulo-pag .lv-ceja')).toContainText(/enero de 2027/i);
});

test('Finanzas en celular: cada encargo ocupa dos renglones y la gráfica se lee por mes', async ({ page }) => {
  test.skip((page.viewportSize()?.width || 2000) > 600, 'solo celular');
  await page.goto('/portal/?demo=equipo&quieto#/finanzas', { waitUntil: 'networkidle' });
  await page.waitForSelector('.panel-anio .graf', { timeout: 15000 });
  const r = await page.evaluate(() => {
    const filas = [...document.querySelectorAll('table.t-encfin tbody tr:not(.total)')].map(tr => {
      const tds = [...tr.children].filter(td => getComputedStyle(td).display !== 'none');
      return new Set(tds.map(td => Math.round(td.getBoundingClientRect().top))).size;
    });
    const lista = document.querySelector('.panel-anio .graf-lista'), area = document.querySelector('.panel-anio .graf-area');
    return { filas, lista: lista && getComputedStyle(lista).display !== 'none' ? lista.children.length : 0, area: area ? getComputedStyle(area).display : 'none' };
  });
  for (const n of r.filas) expect.soft(n, 'renglones por encargo').toBeLessThanOrEqual(2);
  expect.soft(r.lista, 'la gráfica muestra un renglón por mes').toBeGreaterThanOrEqual(6);
  expect.soft(r.area, 'las columnas verticales no se muestran en celular').toBe('none');
});

test('Eliminar una propuesta pide la contraseña del administrador', async ({ page }) => {
  await page.goto('/portal/?demo=equipo&quieto#/propuestas', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  const borrar = page.locator('[data-acc="eliminar"]');
  test.skip(!(await borrar.count()), 'la demostración no trae propuestas');
  await (await aLaVista(page, borrar)).click();
  const clave = page.locator('.modal input[type="password"]');
  await expect(clave, 'la ventana pide la contraseña').toBeVisible();
  await page.locator('.modal #cancelar').click();
  await expect(clave).toBeHidden();
});
