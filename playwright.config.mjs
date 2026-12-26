// Configuración de Playwright para la web y el portal de regenerativo.
// Un "proyecto" de Playwright por dispositivo de la matriz (pruebas/dispositivos.mjs).
// En el Mac:  npm install  ·  npx playwright install  ·  npm run pruebas
// Variables: CHROMIUM_PATH=ruta a un Chrome ya instalado (para equipos donde no se pueden bajar navegadores);
//            SOLO_CHROMIUM=1 corre todo en Chromium aunque el dispositivo sea Apple (marca la prueba como emulada en Chromium).
import { defineConfig } from '@playwright/test';
import { DISPOSITIVOS } from './pruebas/dispositivos.mjs';

const PUERTO = Number(process.env.PUERTO || 8089);
const soloChromium = !!(process.env.SOLO_CHROMIUM || process.env.CHROMIUM_PATH);

export default defineConfig({
  testDir: './pruebas',
  outputDir: './pruebas/resultados',
  snapshotPathTemplate: '{testDir}/referencias/{projectName}/{arg}{ext}',
  fullyParallel: true,
  workers: process.env.TRABAJADORES ? Number(process.env.TRABAJADORES) : '50%',
  retries: 0,
  timeout: 60_000,
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.002, animations: 'disabled', caret: 'hide', scale: 'css' } },
  reporter: [['list'], ['json', { outputFile: 'pruebas/resultados.json' }], ['html', { outputFolder: 'pruebas/informe-html', open: 'never' }]],
  use: {
    baseURL: `http://localhost:${PUERTO}`,
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
    colorScheme: 'light',
    reducedMotion: 'reduce',
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  },
  webServer: { command: `node herramientas-dev/servidor.mjs ${PUERTO} --sin-recarga`, url: `http://localhost:${PUERTO}/`, reuseExistingServer: true, timeout: 20_000 },
  projects: DISPOSITIVOS.map(d => ({
    name: d.nombre,
    metadata: d,
    use: {
      browserName: soloChromium ? 'chromium' : d.motor,
      viewport: d.viewport, screen: d.pantalla, deviceScaleFactor: d.dpr,
      isMobile: d.movil && (soloChromium || d.motor !== 'firefox'), hasTouch: d.tactil,
    },
  })),
});
