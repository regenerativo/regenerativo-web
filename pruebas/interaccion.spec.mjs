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
    if (caja && caja.x >= 0 && caja.x + caja.width <= vp.width + 1 && caja.y >= 0 && caja.y + caja.height <= vp.height + 1) return el;
  }
  throw new Error('No hay ninguno a la vista');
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

test('Ventana «Nuevo gasto»: se abre y se puede cerrar', async ({ page }) => {
  await page.goto('/portal/?demo=equipo&quieto#/finanzas', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  await (await aLaVista(page, page.getByRole('button', { name: /gasto/i }))).click();
  const ventana = page.locator('.modal, [role="dialog"]').filter({ visible: true }).first();
  await expect(ventana).toBeVisible();
  const cerrar = ventana.getByRole('button', { name: /cerrar|cancelar/i }).filter({ visible: true }).first();
  await expect(cerrar, 'la ventana debe tener a la vista un botón para cerrarla').toBeVisible();
  await expect(cerrar, 'el botón de cerrar debe quedar dentro de la pantalla').toBeInViewport();
  await cerrar.click();
  await expect(ventana).toBeHidden();
});

test('Ventana «Nueva propuesta»: se abre y se puede cerrar', async ({ page }) => {
  await page.goto('/portal/?demo=equipo&quieto#/propuestas', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  await (await aLaVista(page, page.getByRole('button', { name: /nueva propuesta/i }))).click();
  const ventana = page.locator('.modal, [role="dialog"]').filter({ visible: true }).first();
  await expect(ventana).toBeVisible();
  const cerrar = ventana.getByRole('button', { name: /cerrar|cancelar/i }).filter({ visible: true }).first();
  await expect(cerrar, 'la ventana debe tener a la vista un botón para cerrarla').toBeVisible();
  await cerrar.click();
  await expect(ventana).toBeHidden();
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
