// Íconos de línea para botones de acción (mismo trazo en todo el portal)
const P = {
  detalles: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  ver: '<path d="M7 17L17 7M9 7h8v8"/>',
  ojo: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  mover: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M8 13h7M12.5 10.5 15 13l-2.5 2.5"/>',   // mover a otra carpeta: folder con flecha
  borrar: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
  abrir: '<path d="M8.5 15.5 15.5 8.5M10 8.5h5.5V14"/>',   // flecha simple y pequeña (pedido de Andrés, 25 dic 2026: la de antes se veía gigante)
  carpeta: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  descargar: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  enviar: '<path d="M21 3L10 14M21 3l-7 18-4-7-7-4z"/>',
  firmar: '<path d="M4 20h6M14.5 4.5l5 5L9 20H4v-5z"/>',
  reabrir: '<path d="M4 12a8 8 0 1 0 2.3-5.7M4 4v5h5"/>',
  copiar: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  correo: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
  tabla: '<path d="M4 5h16v14H4zM4 10h16M4 15h16M10 5v14"/>',
  excel: '<path d="M9 4h10a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H9"/><path d="M15 8h2.5M15 12h2.5M15 16h2.5"/><rect x="3" y="7" width="9.5" height="10" rx="1.6"/><path d="M5.9 9.8l3.7 4.4M9.6 9.8l-3.7 4.4"/>',   // hoja con la «X» de Excel
  subir: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>',
  archivo: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
  atras: '<path d="M15 18l-6-6 6-6"/>',
  editar: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  campana: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
  mas: '<path d="M12 5v14M5 12h14"/>',
  ajustes: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  conectar: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
};
// Íconos del menú y de las barras: un solo juego de línea (trazo 1,5 px, puntas redondeadas), el de la propuesta de Figma v01.
// El activo no cambia de dibujo: cambia el color y el fondo (azul en las barras de celular e iPad, beige en el menú de escritorio).
const L = {
  'inicio': '<path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z"/>',
  'propuestas': '<path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20z"/><path d="M14 3.5V8h4M9.5 12.5h5M9.5 16h5"/>',
  'encargos': '<rect x="4.5" y="4.5" width="15" height="15" rx="2.5"/><path d="M4.5 10h15M10 10v9.5"/>',
  'finanzas': '<path d="M5 20V12M10 20V6M15 20v-9M20 20V4"/>',
  'personal': '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  'marketing': '<path d="M4.5 10v4l10 4.5v-13zM14.5 7.5l4-2v13l-4-2M7 14.5l1 5"/>',
  'folder': '<path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4.5l2 2.5H19a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18z"/>',
  'coordinacion': '<path d="m12 4 8.5 4.5L12 13 3.5 8.5z"/><path d="m3.5 12.5 8.5 4.5 8.5-4.5M3.5 16.5 12 21l8.5-4.5"/>',
  'presupuesto': '<rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="M8.5 8h7M8.5 12h2M13.5 12h2M8.5 16h2M13.5 16h2"/>',
  'programacion': '<path d="M4 6.5h9M4 12h13M4 17.5h7"/><path d="M15.5 4.5v4M19.5 10v4M13.5 15.5v4"/>',
  'mas': '<path d="M5.5 12h1M11.5 12h1M17.5 12h1" stroke-width="2.4"/>',
  'buscar': '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  'avisos': '<path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5z"/><path d="M10 20.5h4"/>',
  'ajustes': '<circle cx="12" cy="12" r="3"/><path d="M12 3.5V6M12 18v2.5M3.5 12H6M18 12h2.5M6 6l1.8 1.8M16.2 16.2 18 18M6 18l1.8-1.8M16.2 7.8 18 6"/>',
  'ver-como-cliente': '<path d="M3 12s3.3-6 9-6 9 6 9 6-3.3 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.5"/>',
  'agregar': '<path d="M12 5v14M5 12h14"/>',
  'pendiente': '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  'informe': '<path d="M6.5 3.5h11v17h-11z"/><path d="M9.5 8h5M9.5 11.5h5M9.5 15h3"/>',
  'volver': '<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>',
  'siguiente': '<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>',
  'cuenta-de-cobro': '<rect x="3.5" y="6" width="17" height="12" rx="2"/><path d="M3.5 10h17M7 14.5h4"/>',
  'alerta': '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V13M12 16.2v.3"/>',
  'reloj': '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  'visita': '<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7H8l1.5-2h5L16 7h2.5A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="12.5" r="3.2"/>',
  'correo': '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>',
  'documento': '<path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20z"/><path d="M14 3.5V8h4M9.5 12.5h5M9.5 16h5"/>',
  'comentarios': '<path d="M4.5 6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H10l-4 3.5v-3.5a1.5 1.5 0 0 1-1.5-1.5z"/>',
  'descargar': '<path d="M12 4.5v11M7.5 11l4.5 4.5 4.5-4.5M5 19.5h14"/>',
  'salir': '<path d="M10 4.5H6a1.5 1.5 0 0 0-1.5 1.5v12A1.5 1.5 0 0 0 6 19.5h4M14 8l4 4-4 4M18 12H9"/>',
  'base': '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11l9 9-7 7-9-9z"/><circle cx="8.5" cy="8.5" r="1.3"/>',
  'enviados': '<path d="M20 4 10.5 13.5M20 4l-6 16-3.5-6.5L4 10z"/>',
  'resena': '<path d="m12 4.5 2.3 4.8 5.2.7-3.8 3.6.9 5.2L12 16.3l-4.6 2.5.9-5.2L4.5 10l5.2-.7z"/>',
};
const ALIAS = { inicio: 'inicio', resumen: 'inicio', propuestas: 'propuestas', propuesta: 'propuestas', encargos: 'encargos', finanzas: 'finanzas', personal: 'personal', rrhh: 'personal', marketing: 'marketing', folders: 'folder', carpetas: 'folder', folder: 'folder', coordinacion: 'coordinacion', presupuesto: 'presupuesto', gantt: 'programacion', programacion: 'programacion', mas: 'mas', buscar: 'buscar', avisos: 'avisos', ajustes: 'ajustes', comentarios: 'comentarios', informes: 'informe', informe: 'informe', correos: 'correo', recibidos: 'correo', historial: 'reloj', legales: 'documento', contrato: 'documento', adendas: 'documento', documento: 'documento', volver: 'volver', salir: 'salir', alerta: 'alerta', reloj: 'reloj', visita: 'visita', correo: 'correo', descargar: 'descargar', agregar: 'agregar', pendiente: 'pendiente', siguiente: 'siguiente', obra: 'visita', tecnica: 'coordinacion', 'ver-como-cliente': 'ver-como-cliente', 'cuenta-de-cobro': 'cuenta-de-cobro' };
export const icoMenu = n => { const d = L[ALIAS[n] || n]; return d ? `<svg class="ico-menu im-${n}" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>` : ''; };
export const ico = n => `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;
// Botón de solo ícono: texto como título (tooltip) y etiqueta accesible
export const btnIco = (n, titulo, attrs = '', cls = 'sec') => `<button type="button" class="btn ${cls} mini ico" title="${titulo}" aria-label="${titulo}" ${attrs}>${ico(n)}</button>`;
// Todo lo que abre el drive (OneDrive) lleva solo el ícono de folder, sin texto ni nombre de carpeta (Andrés, 25 dic 2026).
// La flecha queda para abrir algo dentro del portal.
export const enlaceFolder = (href, titulo = 'Abrir en OneDrive', cls = '') => `<a class="acc-folder${cls ? ' ' + cls : ''}" href="${href}" target="_blank" rel="noopener" title="${titulo}" aria-label="${titulo}">${ico('carpeta')}</a>`;
export const btnFolder = (attrs = '', titulo = 'Abrir el folder') => `<button type="button" class="acc-folder" title="${titulo}" aria-label="${titulo}" ${attrs}>${ico('carpeta')}</button>`;
