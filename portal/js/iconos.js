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
// Juego sólido anterior (v380/v381): solo para la navegación del celular y del iPad (Andrés, 27 dic 2026: «los iconos anteriores funcionaban mucho mejor»).
// El escritorio usa texto con el juego de línea L. Mismo dibujo que en la v381, sin cambios.
const M = {
  mas: '<circle cx="5" cy="12" r="2.1"/><circle cx="12" cy="12" r="2.1"/><circle cx="19" cy="12" r="2.1"/>',
  inicio: '<path d="M12 3.2c.4 0 .8.1 1.1.4l7 5.8c.4.3.6.8.6 1.3V19a2 2 0 0 1-2 2h-3.2v-5.2a1.5 1.5 0 0 0-1.5-1.5h-4a1.5 1.5 0 0 0-1.5 1.5V21H5.3a2 2 0 0 1-2-2v-8.3c0-.5.2-1 .6-1.3l7-5.8c.3-.3.7-.4 1.1-.4z"/>',
  propuestas: '<path d="M7 2.5h6.2c.5 0 1 .2 1.4.6l4.3 4.3c.4.4.6.9.6 1.4v10.7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2z"/>',
  propuesta: '<path d="M7 2.5h6.2c.5 0 1 .2 1.4.6l4.3 4.3c.4.4.6.9.6 1.4v10.7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2z"/>',
  encargos: '<path d="M5 21V5.5A2.5 2.5 0 0 1 7.5 3h6A2.5 2.5 0 0 1 16 5.5V9h2.5A2.5 2.5 0 0 1 21 11.5V21zm4-14v2h3V7zm0 4v2h3v-2zm0 4v2h3v-2zm8-2v2h2v-2zm0 4v2h2v-2z"/>',
  personal: '<path d="M5.5 6h12A2.5 2.5 0 0 1 20 8.5V10h-4.5a3 3 0 0 0 0 6H20v1.5a2.5 2.5 0 0 1-2.5 2.5h-12A2.5 2.5 0 0 1 3 17.5v-9A2.5 2.5 0 0 1 5.5 6zM15.5 11.5H21v3h-5.5a1.5 1.5 0 0 1 0-3zM6 3.5h9.5a1 1 0 0 1 .9.6L17 5H5.3l-.1-.4a.9.9 0 0 1 .8-1.1z"/>',
  finanzas: '<rect x="3.5" y="12" width="4.5" height="8.5" rx="1.6"/><rect x="9.75" y="4" width="4.5" height="16.5" rx="1.6"/><rect x="16" y="8.5" width="4.5" height="12" rx="1.6"/>',
  folders: '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.6c.6 0 1.2.3 1.6.7L12 7h6.5A2.5 2.5 0 0 1 21 9.5v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/>',
  carpetas: '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.6c.6 0 1.2.3 1.6.7L12 7h6.5A2.5 2.5 0 0 1 21 9.5v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/>',
  base: '<path d="M3 5a2 2 0 0 1 2-2h6.2c.5 0 1 .2 1.4.6l8 8a2 2 0 0 1 0 2.8l-6.2 6.2a2 2 0 0 1-2.8 0l-8-8A2 2 0 0 1 3 11.2zm5 1.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"/>',
  correos: '<path d="M4.5 5h15A2.5 2.5 0 0 1 22 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 16.5v-9A2.5 2.5 0 0 1 4.5 5zm.3 2.2 7.2 5.1 7.2-5.1z"/>',
  avisos: '<path d="M12 2.5a6.5 6.5 0 0 1 6.5 6.5v3.6l1.7 3.1a1 1 0 0 1-.9 1.5H4.7a1 1 0 0 1-.9-1.5l1.7-3.1V9A6.5 6.5 0 0 1 12 2.5zM9.3 18.7h5.4a2.7 2.7 0 0 1-5.4 0z"/>',
  buscar: '<path d="M10.5 3a7.5 7.5 0 0 1 6 12l4.3 4.3-1.5 1.5-4.3-4.3A7.5 7.5 0 1 1 10.5 3zm0 2a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z"/>',
  historial: '<path fill-rule="evenodd" d="M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19zM11 7v5.6l4.2 2.5.9-1.5-3.3-1.9V7z"/>',
  comentarios: '<path d="M12 3.5c5 0 9 3.4 9 7.6s-4 7.6-9 7.6c-1 0-2-.1-2.9-.4L5 20.5l1-3.6C4.2 15.5 3 13.4 3 11.1 3 6.9 7 3.5 12 3.5z"/>',
  ajustes: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z M12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8z"/>',
  resumen: '<rect x="3" y="3" width="8" height="8" rx="2.4"/><rect x="13" y="3" width="8" height="8" rx="2.4"/><rect x="3" y="13" width="8" height="8" rx="2.4"/><rect x="13" y="13" width="8" height="8" rx="2.4"/>',
  obra: '<path d="M9 2.5h6a1 1 0 0 1 1 1V4h1.5A2.5 2.5 0 0 1 20 6.5v12a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18.5v-12A2.5 2.5 0 0 1 6.5 4H8v-.5a1 1 0 0 1 1-1z"/>',
  tecnica: '<path d="M12 3 3 7.5l9 4.5 9-4.5L12 3z"/><path d="m3 12 9 4.5 9-4.5"/><path d="m3 16.5 9 4.5 9-4.5"/>',
  legales: '<path d="M15.6 3.4a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L9.5 19.5 4 21l1.5-5.5z"/>',
  resena: '<path d="M12 2.8l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.7l-5.4 2.9 1.1-6.1-4.5-4.3 6.1-.8z"/>',
  contrato: '<path d="M15.6 3.4a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L9.5 19.5 4 21l1.5-5.5z"/>',
  adendas: '<path d="M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zm5 5v3H8v2h3v3h2v-3h3v-2h-3V8z"/>',
  presupuesto: '<path d="M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm2 4v2h8V7zm0 4v2h8v-2zm0 4v2h5v-2z"/>',
  rrhh: '<circle cx="9" cy="7.8" r="3.6"/><path d="M9 13c3.7 0 6.6 2.5 6.6 6 0 .8-.6 1.4-1.4 1.4H3.8c-.8 0-1.4-.6-1.4-1.4 0-3.5 2.9-6 6.6-6z"/><circle cx="17" cy="8.4" r="2.9"/><path d="M17.6 13.3c2.4.3 4 2.3 4 5 0 .7-.5 1.2-1.1 1.2h-3.1c.1-.4.2-.9.2-1.4 0-1.9-.7-3.6-2-4.8.6-.1 1.3-.1 2 0z"/>',
  marketing: '<path d="M18.6 3.2c.9-.5 2 .2 2 1.2v13.2c0 1-1.1 1.7-2 1.2L13 15.6H9.8l1 4a1.5 1.5 0 0 1-1.5 1.9H8a1.5 1.5 0 0 1-1.4-1.1l-1.3-4.8A4.5 4.5 0 0 1 7 7h6z"/>',
  gantt: '<rect x="3" y="4.5" width="11" height="4" rx="2"/><rect x="7" y="10" width="14" height="4" rx="2"/><rect x="3" y="15.5" width="9" height="4" rx="2"/>',
  coordinacion: '<path d="M12 3 3 7.5l9 4.5 9-4.5L12 3z"/><path d="m3 12 9 4.5 9-4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="m3 16.5 9 4.5 9-4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  informes: '<path d="M9 2.5h6a1 1 0 0 1 1 1V4h1.5A2.5 2.5 0 0 1 20 6.5v12a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18.5v-12A2.5 2.5 0 0 1 6.5 4H8v-.5a1 1 0 0 1 1-1z"/>',
  enviados: '<path d="M21.4 2.6c.3.3.4.8.2 1.2l-7 16.4c-.4.9-1.6.9-2-.1l-2.2-6.5-6.5-2.2c-1-.3-1-1.6-.1-2l16.4-7c.4-.2.9-.1 1.2.2z"/>',
  recibidos: '<path d="M5.6 4h12.8c.9 0 1.7.6 1.9 1.5L22 13v5a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-5l1.7-7.5C3.9 4.6 4.7 4 5.6 4zM4.3 13H8a1 1 0 0 1 1 1 1.5 1.5 0 0 0 1.5 1.5h3A1.5 1.5 0 0 0 15 14a1 1 0 0 1 1-1h3.7L18.4 6H5.6z"/>',
};
// Juego único de íconos sólidos (Andrés, 28 dic 2026): el mismo dibujo en celular, iPad y escritorio, con el cuerpo de los del iPad.
// Acciones, botones de 17 px, categorías y web: su mismo dibujo de antes, relleno. Parecidos: dibujo propio (Ingreso, Renombrar, Técnica).
const A = {
'ver-como-cliente':'<path d="M12 5.5c-6 0-10 6.5-10 6.5s4 6.5 10 6.5 10-6.5 10-6.5-4-6.5-10-6.5zM12 8.4a3.6 3.6 0 1 1 0 7.2 3.6 3.6 0 0 1 0-7.2zM12 10.3a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4z"/>',
'informe':'<path d="M6.5 2.5h11A1.5 1.5 0 0 1 19 4v16a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 20V4a1.5 1.5 0 0 1 1.5-1.5zM8.8 7v1.8h6.4V7zM8.8 10.6v1.8h6.4v-1.8zM8.8 14.2V16H13v-1.8z"/>',
'pendiente':'<path d="M3.6 12.7l1.9-1.9 4 4 9-9 1.9 1.9L9.5 18.6z"/>',
'cuenta-de-cobro':'<path d="M4.5 5h15a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM2.5 9v2h19V9zM6.2 14v1.8h4.6V14z"/>',
'visita':'<path d="M5.5 6.5H8l1.5-2h5l1.5 2h2.5A1.5 1.5 0 0 1 20 8v10a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18V8a1.5 1.5 0 0 1 1.5-1.5zM12 8.9a3.9 3.9 0 1 0 0 7.8 3.9 3.9 0 0 0 0-7.8zM12 10.8a2 2 0 1 1 0 4 2 2 0 0 1 0-4z"/>',
'agregar':'<path d="M10.7 4.5h2.6v6.2h6.2v2.6h-6.2v6.2h-2.6v-6.2H4.5v-2.6h6.2z"/>',
'descargar':'<path d="M10.7 3.8h2.6v8.6l3.2-3.2 1.8 1.8-6.3 6.3-6.3-6.3 1.8-1.8 3.2 3.2zM4.5 18.2h15v2.6h-15z"/>',
'volver':'<path d="M15.8 6.6 10.4 12l5.4 5.4-1.8 1.8L6.8 12l7.2-7.2z"/>',
'siguiente':'<path d="M8.2 6.6 13.6 12l-5.4 5.4 1.8 1.8 7.2-7.2-7.2-7.2z"/>',
'alerta':'<path d="M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19zM10.8 6.8v7h2.4v-7zM12 15.3a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z"/>',
'salir':'<path d="M5.4 3.5h5.1v2.4H6.9v12.2h3.6v2.4H5.4A1.4 1.4 0 0 1 4 19.1V4.9a1.4 1.4 0 0 1 1.4-1.4zM14.2 7.2 19 12l-4.8 4.8-1.7-1.7 1.9-1.9H9v-2.4h5.4l-1.9-1.9z"/>'
};
const S = {
x:'<path d="M5.6 7.4l1.8-1.8L12 10.2l4.6-4.6 1.8 1.8-4.6 4.6 4.6 4.6-1.8 1.8-4.6-4.6-4.6 4.6-1.8-1.8 4.6-4.6z"/>',
ver:'<path d="M8 5.5h10.5V16h-2.6v-6L7.4 18.5l-1.9-1.9L14 8.1H8z"/>',
mover:'<path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2h8.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5zM12.6 9.6l-1.7 1.7 1.2 1.2H7.5v2.4h4.6l-1.2 1.2 1.7 1.7 4.1-4.1z"/>',
borrar:'<path d="M9 3h6l1 1.5h4.5v2.4h-17V4.5H8zM5.2 8.4h13.6l-1 11.7a1.6 1.6 0 0 1-1.6 1.4H7.8a1.6 1.6 0 0 1-1.6-1.4zM9.3 10.8v8h2v-8zM12.7 10.8v8h2v-8z"/>',
reabrir:'<path d="M12 3.5a8.5 8.5 0 1 1-8.3 10.2l2.5-.5A6 6 0 1 0 8 7.8l2.3 2.2H3.5V3.2l2.7 2.6A8.5 8.5 0 0 1 12 3.5z"/>',
copiar:'<path d="M9.5 3h9A2.5 2.5 0 0 1 21 5.5v9a2.5 2.5 0 0 1-2.5 2.5H17V9.5A2.5 2.5 0 0 0 14.5 7H7V5.5A2.5 2.5 0 0 1 9.5 3zM5.5 8.5h9A2.5 2.5 0 0 1 17 11v8a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 3 19v-8a2.5 2.5 0 0 1 2.5-2.5z"/>',
tabla:'<path d="M5 3.5h14A1.5 1.5 0 0 1 20.5 5v14a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V5A1.5 1.5 0 0 1 5 3.5zM5.8 9.4v3.5h3.6V9.4zM11.2 9.4v3.5h7v-3.5zM5.8 14.7v3.5h3.6v-3.5zM11.2 14.7v3.5h7v-3.5z"/>',
excel:'<path d="M5 3.5h14A1.5 1.5 0 0 1 20.5 5v14a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V5A1.5 1.5 0 0 1 5 3.5zM7.3 7.5l2.4 4.5-2.4 4.5h2.6l1.1-2.4 1.1 2.4h2.6L12.3 12l2.4-4.5h-2.6L11 9.9 9.9 7.5zM15.6 7.5v2h2.6v-2zM15.6 11v2h2.6v-2zM15.6 14.5v2h2.6v-2z"/>',
subir:'<path d="M4.5 3.2h15v2.6h-15zM12 7.2l6.3 6.3-1.8 1.8-3.2-3.2v8.9h-2.6v-8.9l-3.2 3.2-1.8-1.8z"/>',
conectar:'<path d="M13.4 5.2a4.4 4.4 0 0 1 6.2 6.2l-2.6 2.6-1.8-1.8 2.6-2.6a1.9 1.9 0 0 0-2.6-2.6l-2.6 2.6-1.8-1.8zM8.8 9.8l1.8 1.8L8 14.2a1.9 1.9 0 0 0 2.6 2.6l2.6-2.6 1.8 1.8-2.6 2.6a4.4 4.4 0 0 1-6.2-6.2zM14.2 8l1.8 1.8L9.8 16 8 14.2z"/>',
chev:'<path d="M6.6 8.2 12 13.6l5.4-5.4 1.8 1.8-7.2 7.2L4.8 10z"/>',
menu:'<path d="M4 6h16v2.6H4zM4 10.7h16v2.6H4zM4 15.4h16V18H4z"/>',
panel:'<path d="M6.5 4h11A3.5 3.5 0 0 1 21 7.5v9a3.5 3.5 0 0 1-3.5 3.5h-11A3.5 3.5 0 0 1 3 16.5v-9A3.5 3.5 0 0 1 6.5 4zM10.2 6.4v11.2h7.3a1.1 1.1 0 0 0 1.1-1.1v-9a1.1 1.1 0 0 0-1.1-1.1z"/>',
entrar:'<path d="M18.6 3.5h-5.1v2.4h3.6v12.2h-3.6v2.4h5.1a1.4 1.4 0 0 0 1.4-1.4V4.9a1.4 1.4 0 0 0-1.4-1.4zM9.8 7.2 14.6 12l-4.8 4.8-1.7-1.7 1.9-1.9H4v-2.4h5.8L7.9 8.9z"/>',
honorario:'<path d="M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19zM11 5.8v1.3c-1.7.3-2.8 1.4-2.8 2.9 0 1.8 1.4 2.4 3 2.8 1.3.3 1.6.6 1.6 1.1 0 .5-.5.9-1.3.9-.9 0-1.7-.4-2.3-1l-1.2 1.6c.7.7 1.7 1.1 2.9 1.3v1.4h2.1v-1.4c1.7-.3 2.8-1.5 2.8-3 0-1.9-1.4-2.5-3.1-2.9-1.2-.3-1.5-.5-1.5-1 0-.4.4-.8 1.2-.8.7 0 1.4.3 1.9.7l1.2-1.6c-.6-.5-1.4-.9-2.4-1V5.8z"/>',
otros:'<path d="M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19zM10.9 5v5.9H5v2.2h5.9V19h2.2v-5.9H19v-2.2h-5.9V5z"/>',
nomina:'<path d="M12 3a4.3 4.3 0 1 1 0 8.6A4.3 4.3 0 0 1 12 3zM4 20.2c0-4 3.6-6.7 8-6.7s8 2.7 8 6.7v.8H4z"/>',
herramienta:'<path d="M15.3 2.8a5.4 5.4 0 0 1 2.2.5l-3.4 3.4.4 2.8 2.8.4 3.4-3.4a5.4 5.4 0 0 1-6.8 7.1l-7.2 7.2a2.1 2.1 0 0 1-3-3l7.2-7.2a5.4 5.4 0 0 1 4.4-7.8z"/>',
transporte:'<path d="M7 5h10l2.2 5.4A2.5 2.5 0 0 1 21 12.8V17a1 1 0 0 1-1 1h-1v1.5a1.5 1.5 0 0 1-3 0V18H8v1.5a1.5 1.5 0 0 1-3 0V18H4a1 1 0 0 1-1-1v-4.2a2.5 2.5 0 0 1 1.8-2.4zM8.4 7.4l-1.3 3h9.8l-1.3-3zM6.8 12.6a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8zM17.2 12.6a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8z"/>',
viatico:'<path d="M4 9h12.5v1h1a3.5 3.5 0 0 1 0 7h-1.3a6 6 0 0 1-5.2 3H9.5A5.5 5.5 0 0 1 4 14.5zM16.5 12.2V14.8h1a1.3 1.3 0 0 0 0-2.6zM7.4 3.5h1.8v4H7.4zM10.8 3.5h1.8v4h-1.8z"/>',
suscripcion:'<path d="M12 3.5a8.5 8.5 0 0 1 7.6 4.7l1.2-1.2V12h-5l1.9-1.9A6 6 0 0 0 6.2 10.5l-2.4-.6A8.5 8.5 0 0 1 12 3.5zM3.2 12h5l-1.9 1.9a6 6 0 0 0 11.5.4l2.4.6A8.5 8.5 0 0 1 4.4 15.8L3.2 17z"/>',
base:'<path d="M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19zM12 9.6a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8z"/>',
legal:'<path d="M10.8 3h2.4v2.2l5.6 1.4-.4 1.6-.9-.2 3 6.3c0 2-1.6 3.2-3.5 3.2s-3.5-1.2-3.5-3.2l3-6.6-3.3-.8V19h4.3v2H6.5v-2h4.3V6.7l-3.3.8 3 6.6c0 2-1.6 3.2-3.5 3.2S3.5 16.1 3.5 14.1l3-6.3-.9.2-.4-1.6 5.6-1.4zM17 9.6l-1.9 4.2h3.8zM7 9.6l-1.9 4.2h3.8z"/>',
materiales:'<path d="M12 2.5l8.5 4.3v10.4L12 21.5l-8.5-4.3V6.8zM12 5.2 7 7.7l5 2.5 5-2.5zM5.8 9.6v6.3l5 2.6v-6.3zM18.2 9.6l-5 2.6v6.3l5-2.6z"/>',
ahorro:'<path d="M11 4.5c3.6 0 6.6 1.9 7.4 4.6h.8a1.8 1.8 0 0 1 1.8 1.8v2.3a1.8 1.8 0 0 1-1.8 1.8h-1.4a7 7 0 0 1-1.8 1.7V19a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1v-1h-2v1a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-2.5A6.7 6.7 0 0 1 3.5 11c0-3.6 3.4-6.5 7.5-6.5zM15.2 9.8a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2zM8.5 6.7v1.8h4.5V6.7zM18.5 3.5l.3 3.2-2.8-1.1z"/>',
proveedor:'<path d="M2.5 5.5h11.5v3h3.6l3.9 4.4V17h-1.6a2.6 2.6 0 0 1-5.1 0H9.3a2.6 2.6 0 0 1-5.1 0H2.5zM14 10.5v2.8h5.2l-2.4-2.8zM6.7 15.5a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zM17.3 15.5a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z"/>',
formacion:'<path d="M12 3.5l10.5 5.2L12 14 1.5 8.7zM6 12.3l6 3 6-3v4.4C18 18.6 15.3 20 12 20s-6-1.4-6-3.3zM20.2 10.5h1.8v6h-1.8z"/>',
instagram:'<path d="M7.5 2.5h9a5 5 0 0 1 5 5v9a5 5 0 0 1-5 5h-9a5 5 0 0 1-5-5v-9a5 5 0 0 1 5-5zM12 7.3a4.7 4.7 0 1 0 0 9.4 4.7 4.7 0 0 0 0-9.4zM12 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM17.3 5.4a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z"/>',
whatsapp:'<path d="M12 2.5a9.5 9.5 0 0 0-8.2 14.3L2.5 21.5l4.8-1.3A9.5 9.5 0 1 0 12 2.5zM8.6 6.8c.3 0 .6 0 .8.5l1 2.4c.1.3 0 .5-.1.7l-.8.9c.8 1.5 1.9 2.6 3.4 3.4l.9-.9c.2-.2.5-.3.7-.1l2.4 1.1c.4.2.4.4.4.7 0 1-.9 2-2 2.2-1.3.2-3.2-.4-5.3-2.4-2-2-2.8-4-2.6-5.4.2-1.2 1.1-2.1 1.2-2.1z"/>'
};
const N = {
ingreso:'<path d="M10.7 2.8h2.6v7.6l2.6-2.6 1.8 1.8-5.7 5.7-5.7-5.7 1.8-1.8 2.6 2.6zM3 13.5h4.6l1.4 2.5h6l1.4-2.5H21v5.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
legales:'<path d="M6.5 2.5h8l4.5 4.5v13a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 20V4a1.5 1.5 0 0 1 1.5-1.5zM12 11a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.6zM8.5 6.5V8.3h4V6.5z"/>',
contrato:'<path d="M6.5 2.5h11A1.5 1.5 0 0 1 19 4v16a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 20V4a1.5 1.5 0 0 1 1.5-1.5zM8.5 6.5v1.8h7V6.5zM8.5 10v1.8h7V10zM8.3 16.9c1.2-.2 1.9-1.7 2.6-1.7.6 0 .4 1.3 1.1 1.3.6 0 1.1-.8 1.6-.8.4 0 .6.6 1.4.6h.8v1.5h-.8c-.8 0-1.2-.4-1.5-.5-.4.3-.9.8-1.7.8-.9 0-1.2-.6-1.3-.9-.5.6-1.2 1.2-2.2 1.3z"/>',
obra:'<path d="M10.5 4h3a1 1 0 0 1 1 1v3.6l.8-3a7 7 0 0 1 4.7 6.6V15h1.5v2.5h-19V15H4v-2.8a7 7 0 0 1 4.7-6.6l.8 3V5a1 1 0 0 1 1-1z"/>',
tecnica:'<path d="M3.5 3.5 20.5 20.5H4.5a1 1 0 0 1-1-1zM7 11.7V17h5.3z"/>',
renombrar:'<path d="M3.5 6h11v2.4H10.3v8.2H7.7V8.4H3.5zM16.3 4.5h3.8v1.8h-1v11.4h1v1.8h-3.8v-1.8h1V6.3h-1z"/>'
};
const SOL = { ...M, ...A, ...S, ...N,
  pendiente: '<path d="M6 2.5h12v2.4h-1.2v2.3a4.8 4.8 0 0 1-2.4 4.2v1.2a4.8 4.8 0 0 1 2.4 4.2v2.3H18v2.4H6v-2.4h1.2v-2.3a4.8 4.8 0 0 1 2.4-4.2v-1.2a4.8 4.8 0 0 1-2.4-4.2V4.9H6zM9.6 4.9v2.3c0 .9.5 1.7 1.3 2.1l1.1.6 1.1-.6c.8-.4 1.3-1.2 1.3-2.1V4.9z"/>', check: '<path d="M3.6 12.7l1.9-1.9 4 4 9-9 1.9 1.9L9.5 18.6z"/>', 'volver-web': '<path d="M5.4 3.5h5.1v2.4H6.9v12.2h3.6v2.4H5.4A1.4 1.4 0 0 1 4 19.1V4.9a1.4 1.4 0 0 1 1.4-1.4zM13.2 7.2 8.4 12l4.8 4.8 1.7-1.7-1.9-1.9H20v-2.4h-7l1.9-1.9z"/>',
  folder: M.folders, programacion: M.gantt, reloj: M.historial, correo: M.correos, documento: M.propuestas, archivo: M.propuestas,
  legales: M.propuestas, contrato: M.propuestas, obra: A.visita, tecnica: N.tecnica,
  detalles: A.informe, ojo: A['ver-como-cliente'], abrir: S.ver, carpeta: M.folders, enviar: M.enviados, firmar: M.legales, editar: M.legales,
  atras: A.volver,
    // Llevar el menú arriba o al lado (escritorio): el mismo dibujo de antes (marco con la columna del menú), en sólido
    'menu-lado': '<path d="M6.5 4h11A3.5 3.5 0 0 1 21 7.5v9a3.5 3.5 0 0 1-3.5 3.5h-11A3.5 3.5 0 0 1 3 16.5v-9A3.5 3.5 0 0 1 6.5 4zm4 2.2v11.6h7a1.3 1.3 0 0 0 1.3-1.3v-9a1.3 1.3 0 0 0-1.3-1.3z"/>', campana: M.avisos, renombrar: N.renombrar, base: M.base, 'cat-base': S.base };
// En los botones de 17 px «mas» es el signo de agregar, no los tres puntos
const SOL17 = { ...SOL, mas: A.agregar };
const svgSol = (d, cls, w) => `<svg${cls ? ` class="${cls}"` : ''} viewBox="0 0 24 24" width="${w}" height="${w}" fill="currentColor" fill-rule="evenodd" aria-hidden="true">${d}</svg>`;
export const icoSol = (n, w = 20, cls = '') => SOL[n] ? svgSol(SOL[n], cls, w) : '';
export const icoMenu = n => { const d = SOL[n] || SOL[ALIAS[n]]; return d ? svgSol(d, `ico-menu im-${n}`, 24) : ''; };
// Navegación: el mismo ícono sólido en los tres dispositivos.
export const icoNav = icoMenu;
export const ico = n => SOL17[n] ? svgSol(SOL17[n], '', 17) : '';
// Botón de solo ícono: texto como título (tooltip) y etiqueta accesible
// Botón con ícono y texto: para acciones que comparten dibujo con otras (Andrés, 28 dic 2026)
export const btnTxt = (n, texto, titulo, attrs = '', cls = 'sec') => `<button type="button" class="btn ${cls} mini" title="${titulo}" aria-label="${titulo}" ${attrs}>${ico(n)}${texto}</button>`;
export const btnIco = (n, titulo, attrs = '', cls = 'sec') => `<button type="button" class="btn ${cls} mini ico" title="${titulo}" aria-label="${titulo}" ${attrs}>${ico(n)}</button>`;
// Todo lo que abre el drive (OneDrive) lleva solo el ícono de folder, sin texto ni nombre de carpeta (Andrés, 25 dic 2026).
// La flecha queda para abrir algo dentro del portal.
export const enlaceFolder = (href, titulo = 'Abrir en OneDrive', cls = '') => `<a class="acc-folder${cls ? ' ' + cls : ''}" href="${href}" target="_blank" rel="noopener" title="${titulo}" aria-label="${titulo}">${ico('carpeta')}</a>`;
export const btnFolder = (attrs = '', titulo = 'Abrir el folder') => `<button type="button" class="acc-folder" title="${titulo}" aria-label="${titulo}" ${attrs}>${ico('carpeta')}</button>`;
