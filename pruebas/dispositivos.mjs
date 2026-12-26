// Matriz de dispositivos para las pruebas responsive (Playwright).
// Viewport = área CSS visible dentro del navegador (pantalla CSS menos barras del navegador, aproximadas).
// Pantalla = tamaño CSS de la pantalla completa. DPR = densidad de píxeles (píxeles físicos por píxel CSS).
// motor: el navegador real del dispositivo (webkit = Safari, chromium = Chrome). En un equipo sin WebKit
// instalado, todo corre en Chromium y el informe lo marca como emulación en Chromium.
// Fuentes de medidas: especificaciones de Apple y Samsung, y los perfiles de Playwright 1.49 donde existen.

const ios = (nombre, modelo, w, h, dpr, uiAlto = 193, uiAncho = 118) => [
  { grupo: 'Smartphone', nombre: `${nombre} vertical`, modelo, orientacion: 'vertical', pantalla: { width: w, height: h }, viewport: { width: w, height: h - uiAlto }, dpr, movil: true, tactil: true, motor: 'webkit' },
  { grupo: 'Smartphone', nombre: `${nombre} horizontal`, modelo, orientacion: 'horizontal', pantalla: { width: h, height: w }, viewport: { width: h - uiAncho, height: w - 50 }, dpr, movil: true, tactil: true, motor: 'webkit' },
];
const android = (nombre, modelo, w, h, dpr) => [
  { grupo: 'Smartphone', nombre: `${nombre} vertical`, modelo, orientacion: 'vertical', pantalla: { width: w, height: h }, viewport: { width: w, height: h - 76 }, dpr, movil: true, tactil: true, motor: 'chromium' },
  { grupo: 'Smartphone', nombre: `${nombre} horizontal`, modelo, orientacion: 'horizontal', pantalla: { width: h, height: w }, viewport: { width: h - 48, height: w - 56 }, dpr, movil: true, tactil: true, motor: 'chromium' },
];
const tablet = (nombre, modelo, w, h, dpr, motor = 'webkit', ui = 74) => [
  { grupo: 'Tablet', nombre: `${nombre} vertical`, modelo, orientacion: 'vertical', pantalla: { width: w, height: h }, viewport: { width: w, height: h - ui }, dpr, movil: true, tactil: true, motor },
  { grupo: 'Tablet', nombre: `${nombre} horizontal`, modelo, orientacion: 'horizontal', pantalla: { width: h, height: w }, viewport: { width: h, height: w - ui }, dpr, movil: true, tactil: true, motor },
];
const escritorio = (nombre, modelo, w, h, dpr) => ({ grupo: 'Escritorio', nombre, modelo, orientacion: 'horizontal', pantalla: { width: w, height: h }, viewport: { width: w, height: h - 120 }, dpr, movil: false, tactil: false, motor: 'chromium' });
const intermedio = (w, h, nota) => ({ grupo: 'Intermedio', nombre: `Intermedio ${w}`, modelo: nota, orientacion: w > h ? 'horizontal' : 'vertical', pantalla: { width: w, height: h }, viewport: { width: w, height: h }, dpr: 1, movil: w < 1024, tactil: w < 1024, motor: 'chromium' });

export const DISPOSITIVOS = [
  // A. Escritorio
  escritorio('Laptop 13', 'MacBook Air 13" (resolución por defecto 1470×956)', 1470, 956, 2),
  escritorio('Laptop 14', 'MacBook Pro 14" (1512×982)', 1512, 982, 2),
  escritorio('Laptop 14 Windows', 'Huawei MateBook X Pro 2021 (3000×2000 al 200 %)', 1500, 1000, 2),
  escritorio('Laptop 16', 'MacBook Pro 16" (1728×1117)', 1728, 1117, 2),
  escritorio('Monitor 24', 'Monitor 24" Full HD (1920×1080)', 1920, 1080, 1),
  escritorio('Monitor 27', 'Monitor 27" QHD (2560×1440)', 2560, 1440, 1),
  escritorio('Ultrawide 34', 'Monitor 34" ultrawide (3440×1440)', 3440, 1440, 1),
  // B. Tablets
  ...tablet('iPad mini', 'iPad mini 6.ª gen (744×1133)', 744, 1133, 2),
  ...tablet('iPad 11', 'iPad / iPad Air 11" (820×1180)', 820, 1180, 2),
  ...tablet('iPad Pro 11', 'iPad Pro 11" (834×1194)', 834, 1194, 2),
  ...tablet('iPad Pro 13', 'iPad Pro 13" M4 (1032×1376)', 1032, 1376, 2),
  ...tablet('Tablet Android', 'Galaxy Tab A9+ (800×1280)', 800, 1280, 1.5, 'chromium', 80),
  // C. Smartphones
  ...ios('iPhone SE', 'iPhone SE 3.ª gen (375×667)', 375, 667, 2, 120, 88),
  ...ios('iPhone 15', 'iPhone 15 (393×852)', 393, 852, 3),
  ...ios('iPhone 15 Plus', 'iPhone 15 Plus (430×932)', 430, 932, 3),
  ...ios('iPhone 15 Pro', 'iPhone 15 Pro (393×852)', 393, 852, 3),
  ...ios('iPhone 15 Pro Max', 'iPhone 15 Pro Max (430×932)', 430, 932, 3),
  ...android('Galaxy S24', 'Samsung Galaxy S24 (360×780)', 360, 780, 3),
  ...android('Galaxy S24 Ultra', 'Samsung Galaxy S24 Ultra (384×832, QHD+)', 384, 832, 3.75),
  ...android('Android compacto', 'Android compacto tipo Galaxy A / Pixel (360×740)', 360, 740, 3),
  // Tamaños intermedios para mirar el paso entre puntos de quiebre del CSS (600, 760, 1023)
  intermedio(320, 640, 'Pantalla muy angosta (iPhone SE 1.ª gen)'),
  intermedio(600, 900, 'Justo en el quiebre de 600 px'),
  intermedio(761, 1000, 'Justo pasando el quiebre de 760 px'),
  intermedio(1023, 768, 'Justo antes del menú lateral de 1024 px'),
];
