// Pantallas que se prueban. El portal se prueba en su modo de demostración (?demo=equipo / ?demo=cliente):
// mismos componentes y estilos que el portal real, con datos de ejemplo que viven solo en el navegador.
// Así las pruebas no necesitan contraseñas ni tocan Supabase ni datos reales.
export const RUTAS = [
  // Web pública
  { id: 'web-inicio', titulo: 'Web · Inicio', url: '/' },
  { id: 'web-about', titulo: 'Web · Nosotros', url: '/about' },
  { id: 'web-encargos', titulo: 'Web · Encargos', url: '/encargos' },
  { id: 'web-encargo', titulo: 'Web · Un encargo (Ciento dos)', url: '/encargos/ciento-dos.html' },
  { id: 'web-contacto', titulo: 'Web · Contacto', url: '/contacto' },
  // Portal como equipo
  ...[['inicio', '#/', 'Inicio'], ['encargos', '#/encargos', 'Encargos'], ['propuestas', '#/propuestas', 'Propuestas'], ['finanzas', '#/finanzas', 'Finanzas'],
    ['personal', '#/personal', 'Finanzas personales'], ['marketing', '#/marketing', 'Marketing'], ['ajustes', '#/ajustes', 'Ajustes'], ['base-precios', '#/base-precios', 'Base de precios'],
    ['enc-inicio', '#/proyecto', 'Encargo · Inicio'], ['enc-folder', '#/proyecto/carpetas', 'Encargo · Folder'], ['enc-coordinacion', '#/proyecto/coordinacion', 'Encargo · Coordinación'],
    ['enc-finanzas', '#/proyecto/finanzas', 'Encargo · Finanzas'], ['enc-presupuesto', '#/proyecto/presupuesto', 'Encargo · Presupuesto'], ['enc-programacion', '#/proyecto/gantt', 'Encargo · Programación'],
    ['enc-comentarios', '#/proyecto/comentarios', 'Encargo · Comentarios'], ['enc-historial', '#/proyecto/historial', 'Encargo · Historial']]
    .map(([id, h, t]) => ({ id: `equipo-${id}`, titulo: `Portal equipo · ${t}`, url: `/portal/?demo=equipo&quieto${h}` })),
  // Portal como cliente
  ...[['inicio', '#/', 'Inicio'], ['encargo', '#/proyecto', 'Encargo'], ['presupuesto', '#/proyecto/presupuesto', 'Presupuesto y programación'], ['documentos', '#/proyecto/enviados', 'Documentos']]
    .map(([id, h, t]) => ({ id: `cliente-${id}`, titulo: `Portal cliente · ${t}`, url: `/portal/?demo=cliente&quieto${h}` })),
];
