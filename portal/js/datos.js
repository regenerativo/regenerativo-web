// Capa de datos: Supabase cuando está configurado; si no, modo demostración (localStorage).
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js?v=419';
import { clienteDemo } from './demo-finanzas.js?v=419';
// Todo error que sale de la base de datos sale ya en español (antes llegaban textos técnicos en inglés a las ventanas)
const TRAD = [
  [/failed to fetch|networkerror|load failed|network request failed/i, 'Sin conexión. Revisa el internet y vuelve a intentarlo.'],
  [/permission denied|row-level security|42501/i, 'No tienes permiso para hacer este cambio.'],
  [/jwt expired|session.*expired|refresh token|auth session missing/i, 'Tu sesión venció. Vuelve a entrar.'],
  [/duplicate key|23505/i, 'Ese dato ya existe; no se puede repetir.'],
  [/null value in column "?([\w_]+)/i, m => `Falta un dato obligatorio (${m[1].replace(/_id$/, '').replace(/_/g, ' ')}).`],
  [/violates check constraint|23514/i, 'Uno de los valores no es válido. Revisa los datos.'],
  [/violates foreign key|23503/i, 'Ese registro está ligado a otros datos y no se puede cambiar así.'],
  [/invalid input syntax for type (\w+)/i, m => /date|time/.test(m[1]) ? 'Revisa la fecha.' : /numeric|integer|bigint/.test(m[1]) ? 'Revisa el valor: solo números.' : 'Revisa los datos.'],
  [/value too long/i, 'Uno de los textos es demasiado largo.'],
  [/payload too large|exceeded the maximum allowed size|413/i, 'El archivo es demasiado pesado.'],
  [/rate limit|too many requests/i, 'Demasiados intentos. Espera un momento y vuelve a intentarlo.'],
  [/timeout|timed out|57014/i, 'El servidor tardó demasiado. Vuelve a intentarlo.'],
];
const enEspanol = error => {
  const t = String(error?.message || error || '');
  for (const [re, es] of TRAD) { const m = t.match(re); if (m) { const e = new Error(typeof es === 'function' ? es(m) : es); e.code = error?.code; e.status = error?.status; e.original = t; return e; } }
  return error instanceof Error ? error : Object.assign(new Error(t || 'No se pudo completar.'), { code: error?.code, status: error?.status });
};
const hoyISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };   // hoy en hora local, no UTC

// Demostración: sin base de datos, o abriendo regenerativo.co/portal/?demo (datos ficticios guardados solo en el navegador)
export const MODO_DEMO = !SUPABASE_URL || !SUPABASE_ANON_KEY || new URLSearchParams(location.search).has('demo');
let sb = null;
// «Iniciar sesión como cliente» (solo lectura): se abre en una pestaña aparte con ?revision=<encargo>; esa sesión vive solo
// en la pestaña (sessionStorage), sin tocar la del administrador, y el servidor no le deja escribir nada.
export const REVISION = (() => { try { const q = new URLSearchParams(location.search); if (q.get('revision')) sessionStorage.setItem('reg-revision', q.get('revision')); return !!sessionStorage.getItem('reg-revision'); } catch (_) { return false; } })();
export const revisionEncargo = () => { try { return sessionStorage.getItem('reg-revision'); } catch (_) { return null; } };
const LLAVE_REVISION = 'reg-revision-sesion';

// En la demostración no se llama a las funciones del servidor (antes salían errores 401 con sesiones viejas guardadas)
const SIN_SERVIDOR = { invoke: async () => ({ data: null, error: Object.assign(new Error('En la demostración no se conecta con el servidor.'), { context: { json: async () => ({}) } }) }) };
async function funciones() { return MODO_DEMO ? SIN_SERVIDOR : (await cliente()).functions; }

let _demoC = null;
const demoC = () => _demoC || (_demoC = clienteDemo({ encargos: () => leer().encargos, propuestas: () => leer().propuestas || [] }));
async function cliente() {
  if (MODO_DEMO) return demoC();   // la demostración nunca toca el servidor real
  if (!sb) {
    let mod;
    // Librería guardada en el mismo sitio (no depende de servidores externos); el CDN queda solo de respaldo
    try { mod = await import('./lib/supabase-2.119.0.esm.js'); }
    catch (e) {
      try { mod = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm'); }
      catch (e2) { throw new Error('No se pudo conectar con el servidor. Revisa tu conexión a internet y recarga la página.'); }
    }
    const { createClient } = mod;
    sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, REVISION ? { auth: { storage: sessionStorage, storageKey: LLAVE_REVISION } } : undefined);
  }
  return sb;
}

// ---------------- Datos de ejemplo ----------------
const FESTIVOS_CO = [
  ['2026-01-01','Año Nuevo'],['2026-01-12','Reyes Magos'],['2026-03-23','San José'],['2026-04-02','Jueves Santo'],
  ['2026-04-03','Viernes Santo'],['2026-05-01','Día del Trabajo'],['2026-05-18','Ascensión del Señor'],['2026-06-08','Corpus Christi'],
  ['2026-06-15','Sagrado Corazón'],['2026-06-29','San Pedro y San Pablo'],['2026-07-20','Independencia'],['2026-08-07','Batalla de Boyacá'],
  ['2026-08-17','Asunción de la Virgen'],['2026-10-12','Día de la Raza'],['2026-11-02','Todos los Santos'],['2026-11-16','Independencia de Cartagena'],
  ['2026-12-08','Inmaculada Concepción'],['2026-12-25','Navidad'],
  ['2027-01-01','Año Nuevo'],['2027-01-11','Reyes Magos'],['2027-03-22','San José'],['2027-03-25','Jueves Santo'],
  ['2027-03-26','Viernes Santo'],['2027-05-01','Día del Trabajo'],['2027-05-10','Ascensión del Señor'],['2027-05-31','Corpus Christi'],
  ['2027-06-07','Sagrado Corazón'],['2027-07-05','San Pedro y San Pablo'],['2027-07-20','Independencia'],['2027-08-07','Batalla de Boyacá'],
  ['2027-08-16','Asunción de la Virgen'],['2027-10-18','Día de la Raza'],['2027-11-01','Todos los Santos'],['2027-11-15','Independencia de Cartagena'],
  ['2027-12-08','Inmaculada Concepción'],['2027-12-25','Navidad'],
].map(([fecha, nombre]) => ({ fecha, nombre }));

const SEMILLA = {
  servicios: [
    { id: 's6', nombre: 'Urbanismo', orden: 1 },
    { id: 's7', nombre: 'Paisaje', orden: 2 },
    { id: 's1', nombre: 'Arquitectura', orden: 3 },
    { id: 's2', nombre: 'Interiorismo', orden: 4, alias: ['Diseño de Espacios'] },
    { id: 's3', nombre: 'Producto', orden: 5, alias: ['Muebles y Objetos'] },
    { id: 's4', nombre: 'Experiencia', orden: 6, alias: ['Conceptualización de Proyectos'] },
    { id: 's5', nombre: 'Otro', orden: 7 },
  ],
  clientes: [
    { id: 'c1', tipo: 'empresa', nombre: 'CLIENTE EMPRESA SAS', documento: 'NIT XXX', representante: '' },
    { id: 'c2', tipo: 'persona', nombre: 'XXX', documento: '', representante: '' },
  ],
  encargos: [
    { id: 'e1', codigo: 'REGPE_20001', nombre: '20  I  PROYECTO', cliente_id: 'c2', servicio_id: 's2', tipo: 'obra',
      direccion: 'XXX', ciudad: 'Bogotá', area_m2: null, inicio: '2026-11-10', fin: '2026-12-10',
      dias_trabajo: 'lv', fecha_corte: null, estado: 'activo', modulo_presupuesto: true, modulo_programacion: true },   // en la demostración, Presupuesto y Programación activados
    { id: 'e2', codigo: 'REGPE_20002', nombre: '20  I  PROYECTO DOS', cliente_id: 'c1', servicio_id: 's2', tipo: 'diseno',
      direccion: 'XXX', ciudad: 'Bogotá', area_m2: null, inicio: '2026-07-30', fin: '2026-12-18',
      dias_trabajo: 'lv', fecha_corte: null, estado: 'activo' },
  ],
  responsables: [],
  festivos: FESTIVOS_CO,
};

const CLAVE = 'reg-portal-demo-v4';
function leer() {
  try { const d = JSON.parse(localStorage.getItem(CLAVE)); if (d && d.encargos) return d; } catch (e) {}
  return structuredClone(SEMILLA);
}
function guardar(d) { try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch (e) {} }
const nuevoId = () => Math.random().toString(36).slice(2, 10);

// ---------------- Sesión ----------------
export async function sesion() {
  if (MODO_DEMO) {
    // Demo (datos de ejemplo, sin base real): ?demo=equipo o ?demo=cliente entra directo, para revisar la interfaz
    const como = new URLSearchParams(location.search).get('demo');
    if (como === 'equipo' || como === 'cliente') { const s = { email: como === 'cliente' ? 'cliente@demo' : 'equipo@demo', id: 'demo', admin: true }; try { sessionStorage.setItem('reg-demo-sesion', JSON.stringify(s)); } catch (e) {} return s; }
    try { return JSON.parse(sessionStorage.getItem('reg-demo-sesion')); } catch (e) { return null; }
  }
  const c = await cliente();
  let { data, error } = await c.auth.getSession();
  // La sesión guardada no se pierde por un fallo de red al abrir (app que despierta, Safari que reabre):
  // se reintenta la renovación; solo se pide la contraseña si el servidor dice que la sesión ya no existe.
  const guardada = () => { try { return REVISION ? !!sessionStorage.getItem(LLAVE_REVISION) : !!localStorage.getItem('sb-vevhopknufhfglfqribk-auth-token'); } catch (_) { return false; } };
  for (let i = 0; !data.session && guardada() && i < 3; i++) {
    await new Promise(r => setTimeout(r, 700 * (i + 1)));
    const r = await c.auth.refreshSession().catch(e => ({ data: { session: null }, error: e }));
    data = r.data; error = r.error;
    if (r.error && !/fetch|network|timeout|load failed|retryable/i.test(`${r.error.name} ${r.error.message}`)) break;   // la sesión ya no vale
  }
  if (!data.session) return guardada() && error ? { sinRed: true } : null;
  // Verificación en dos pasos: si la cuenta la tiene activa y esta sesión aún no puso el código, falta ese paso
  let mfaFalta = false;
  try { const { data: n } = await c.auth.mfa.getAuthenticatorAssuranceLevel(); mfaFalta = n?.nextLevel === 'aal2' && n?.currentLevel !== 'aal2'; } catch (_) {}
  return { email: data.session.user.email, id: data.session.user.id, mfaFalta };
}

// ---------------- Verificación en dos pasos (código de 6 dígitos de una app autenticadora) ----------------
export async function mfaEstado() {
  const { data, error } = await (await cliente()).auth.mfa.listFactors();
  if (error) throw enEspanol(error);
  return (data?.totp || []).find(f => f.status === 'verified') || null;
}
export async function mfaInscribir() {
  const c = await cliente();
  const { data: l } = await c.auth.mfa.listFactors();
  for (const f of (l?.all || []).filter(f => f.status !== 'verified')) await c.auth.mfa.unenroll({ factorId: f.id }).catch(() => {});   // intentos anteriores sin terminar
  const { data, error } = await c.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'regenerativo ' + new Date().toISOString().slice(0, 16) });
  if (error) throw enEspanol(error);
  return { id: data.id, qr: data.totp.qr_code, secreto: data.totp.secret };
}
export async function mfaConfirmar(factorId, codigo) {
  const { error } = await (await cliente()).auth.mfa.challengeAndVerify({ factorId, code: String(codigo).replace(/\D/g, '') });
  if (error) throw new Error(/invalid|expired/i.test(error.message) ? 'El código no es correcto o ya venció. Escribe el que aparece ahora en la app.' : error.message);
}
export async function mfaIngresar(codigo) {
  const f = await mfaEstado(); if (!f) return;
  return mfaConfirmar(f.id, codigo);
}
export async function mfaQuitar(factorId) {
  const { error } = await (await cliente()).auth.mfa.unenroll({ factorId });
  if (error) throw enEspanol(error);
}

export async function ingresar(email, clave) {
  if (MODO_DEMO) {
    const s = { email, id: 'demo', admin: true };
    try { sessionStorage.setItem('reg-demo-sesion', JSON.stringify(s)); } catch (e) {}
    return s;
  }
  const { data, error } = await (await cliente()).auth.signInWithPassword({ email, password: clave });
  if (error) throw new Error('Correo o contraseña incorrectos.');
  _admin = null;
  return { email: data.user.email, id: data.user.id };
}

// Clientes: entran con su correo y un código de 6 dígitos que les llega a ese correo (función acceso-codigo)
async function accesoCodigo(body) {
  const { data, error } = await (await funciones()).invoke('acceso-codigo', { body });
  if (error) { let m = 'No se pudo completar. Vuelve a intentarlo.'; try { m = (await error.context.json()).error || m; } catch (_) {} throw new Error(m); }
  if (data?.error) throw new Error(data.error);
  return data;
}
export async function pedirCodigo(correo) {
  if (MODO_DEMO) return { ok: true };
  return accesoCodigo({ accion: 'enviar', correo });
}
/** Devuelve { elegir: [{id, nombre}] } si el correo tiene varios encargos; si no, deja la sesión abierta. */
export async function entrarConCodigo(correo, codigo, encargoId) {
  if (MODO_DEMO) { await ingresar('cliente@demo', ''); return {}; }
  const r = await accesoCodigo({ accion: 'verificar', correo, codigo, encargo_id: encargoId || undefined });
  if (r.elegir) return r;
  const { error } = await (await cliente()).auth.setSession({ access_token: r.access_token, refresh_token: r.refresh_token });
  if (error) throw enEspanol(error);
  _admin = null; return {};
}
/** Chulito «Ingreso con correo» del encargo (administración). */
export async function activarIngresoCorreo(encargoId, activo) {
  if (MODO_DEMO) throw new Error('Disponible cuando el portal esté conectado a la base de datos.');
  return accesoCodigo({ accion: 'activar', encargo_id: encargoId, activo });
}
/** «Iniciar sesión como cliente»: con la contraseña del administrador abre la sesión del cliente solo para mirar. */
export async function entrarRevision(email, clave, encargoId) {
  const r = await accesoCodigo({ accion: 'revision', email, clave, encargo_id: encargoId });
  const { error } = await (await cliente()).auth.setSession({ access_token: r.access_token, refresh_token: r.refresh_token });
  if (error) throw enEspanol(error);
  _admin = null; return r.nombre;
}
/** Correo del administrador con la sesión abierta en este navegador (la pestaña de revisión no la usa, solo la lee para el campo). */
export function correoGuardado() {
  try { return JSON.parse(localStorage.getItem('sb-vevhopknufhfglfqribk-auth-token') || 'null')?.user?.email || ''; } catch (_) { return ''; }
}

/** Clientes (antes): nombre (o código) del encargo + contraseña asignada por regenerativo. */
export async function ingresarCliente(encargo, clave) {
  if (MODO_DEMO) return ingresar('cliente@demo', clave);
  const c = await cliente();
  const { data: email } = await c.rpc('usuario_cliente', { p_encargo: encargo });
  if (!email) throw new Error('Encargo o contraseña incorrectos.');
  const { data, error } = await c.auth.signInWithPassword({ email, password: clave });
  if (error) throw new Error('Encargo o contraseña incorrectos.');
  _admin = null;
  return { email: data.user.email, id: data.user.id };
}

export async function asignarAccesoCliente(encargoId, clave, quitar = false) {
  if (MODO_DEMO) throw new Error('Disponible cuando el portal esté conectado a la base de datos.');
  const { data, error } = await (await funciones()).invoke('acceso-cliente', { body: { encargo_id: encargoId, clave, quitar } });
  if (error) {
    let msg = 'No se pudo guardar el acceso.';
    try { msg = (await error.context.json()).error || msg; } catch (e) {}
    throw new Error(msg);
  }
  return data;
}

export async function salir() {
  if (MODO_DEMO) { try { sessionStorage.removeItem('reg-demo-sesion'); } catch (e) {} return; }
  if (REVISION) {   // la pestaña de revisión solo cierra su propia sesión; la del administrador sigue igual
    await Promise.race([(await cliente()).auth.signOut({ scope: 'local' }).catch(() => {}), new Promise(r => setTimeout(r, 2000))]);
    try { sessionStorage.removeItem(LLAVE_REVISION); sessionStorage.removeItem('reg-revision'); } catch (_) {}
    return;
  }
  _admin = null; _festivos = null;
  // Copias para ver sin señal: se borran al salir, para que no queden datos en el dispositivo
  try { navigator.serviceWorker?.controller?.postMessage('borrar-datos'); await caches.delete('reg-datos-v1'); } catch (_) {}
  try { Object.keys(localStorage).filter(k => k.startsWith('reg-od-')).forEach(k => localStorage.removeItem(k)); } catch (_) {}   // listas de OneDrive recordadas
  // Solo cierra la sesión de ESTE dispositivo. Antes cerraba todas (iPhone, iPad, Mac) y obligaba a entrar de nuevo en cada uno.
  // signOut primero avisa al servidor y solo después borra la sesión guardada; si la red tarda, no se espera:
  // a los 2 s se borra la sesión de este navegador igual y se sigue al ingreso.
  const fin = (await cliente()).auth.signOut({ scope: 'local' }).catch(() => {});
  await Promise.race([fin, new Promise(r => setTimeout(r, 2000))]);
  try { Object.keys(localStorage).filter(k => /^sb-.+-auth-token/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (_) {}
}

export async function recuperarClave(email) {
  if (MODO_DEMO) return;
  const { error } = await (await cliente()).auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
  if (error) throw enEspanol(error);
}

/** Enlaces de invitación o recuperación: Supabase vuelve con #access_token=…&type=invite|recovery */
export async function procesarEnlace() {
  // Enlaces de invitación y recuperación: los tokens llegan en el hash (#access_token=…) o como ?code= (PKCE).
  // Se leen a mano para que funcione aunque el hash venga mezclado (p. ej. "#/nueva-clave#access_token=…").
  const h = location.hash, code = new URLSearchParams(location.search).get('code');
  if (MODO_DEMO || (!/access_token=|error_description=/.test(h) && !code)) return null;
  const c = await cliente();
  if (code) {
    const { error } = await c.auth.exchangeCodeForSession(code);
    history.replaceState(null, '', location.pathname + '#/nueva-clave');
    if (error) return { error: 'El enlace ya no es válido. Pide uno nuevo.' };
    return { tipo: 'recovery' };
  }
  const q = new URLSearchParams(h.slice(h.lastIndexOf('#') + 1).replace(/^\/?/, ''));
  if (q.get('error_description')) return { error: q.get('error_description') };
  let { data } = await c.auth.getSession();
  if (!data?.session && q.get('access_token') && q.get('refresh_token')) {
    const r = await c.auth.setSession({ access_token: q.get('access_token'), refresh_token: q.get('refresh_token') });
    if (r.error) return { error: 'El enlace ya no es válido. Pide uno nuevo.' };
  }
  history.replaceState(null, '', location.pathname + '#/nueva-clave');
  return { tipo: q.get('type') || 'recovery' };
}

export async function cambiarClave(clave) {
  const { error } = await (await cliente()).auth.updateUser({ password: clave });
  if (error) throw new Error(error.message.includes('least') ? 'La contraseña debe tener al menos 8 caracteres.' : error.message);
}

let _admin = null, _festivos = null;
export async function esAdmin() {
  if (MODO_DEMO) { try { return (JSON.parse(sessionStorage.getItem('reg-demo-sesion')) || {}).email !== 'cliente@demo'; } catch (e) { return true; } }
  if (_admin === null) { const { data } = await (await cliente()).rpc('es_admin'); _admin = !!data; }
  return _admin;
}

/** Datos de regenerativo para los documentos (RUT de las cuentas de cobro). Solo administración. */
// ---------------- Catálogos ----------------
// Nombre actual de un servicio: los nombres anteriores (p. ej. Diseño de Espacios → Interiorismo) viven en «alias»
let nombresServicio = new Map();
export function nombreServicio(n) { const k = String(n ?? '').trim(); return nombresServicio.get(k.toLowerCase()) || k; }
export async function servicios() {
  let lista;
  if (MODO_DEMO) lista = leer().servicios;
  else {
    const { data, error } = await (await cliente()).from('servicios').select('*').eq('activo', true).order('orden');
    if (error) throw enEspanol(error); lista = data;
  }
  nombresServicio = new Map(lista.flatMap(s => [s.nombre, ...(s.alias || [])].map(a => [a.toLowerCase(), s.nombre])));
  return lista;
}
export async function clientes() {
  if (MODO_DEMO) return leer().clientes;
  const { data, error } = await (await cliente()).from('clientes').select('*').order('nombre');
  if (error) throw enEspanol(error); return data;
}
// Versículos del Inicio: tabla privada (solo con sesión del equipo); en demostración no hay
let _versos = null;
export async function versiculos() {
  if (MODO_DEMO) return [];
  if (_versos) return _versos;
  const { data, error } = await (await cliente()).from('versiculos').select('orden,cita,texto').order('orden');
  if (error) throw enEspanol(error); _versos = data || []; return _versos;
}
export async function festivos() {
  if (MODO_DEMO) return leer().festivos;
  if (_festivos) return _festivos;
  const { data, error } = await (await cliente()).from('festivos').select('fecha,nombre').order('fecha');
  if (error) throw enEspanol(error); _festivos = data; return data;
}
export async function crearCliente(c) {
  if (MODO_DEMO) { const d = leer(); const n = { ...c, id: nuevoId() }; d.clientes.push(n); guardar(d); return n; }
  const { data, error } = await (await cliente()).from('clientes').insert(c).select().single();
  if (error) throw enEspanol(error); return data;
}

export async function actualizarCliente(id, cambios) {
  if (MODO_DEMO) { const d = leer(); const c = d.clientes.find(x => x.id === id); Object.assign(c, cambios); guardar(d); return c; }
  const { data, error } = await (await cliente()).from('clientes').update(cambios).eq('id', id).select().single();
  if (error) throw enEspanol(error); alWord(cambios, CAMPOS_DOC.clientes, { cliente_id: id }); return data;
}
/** Usuarios del portal: perfil, rol general y encargos donde participa (solo administración). */
export async function usuarios() {
  if (MODO_DEMO) return [{ id: 'u1', nombre: 'Administración', email: 'apardo@regenerativo.co', telefono: '', roles: ['admin'], encargos: [] }];
  const c = await cliente();
  const [p, r, m] = await Promise.all([
    c.from('perfiles').select('*').order('email'), c.from('roles_usuario').select('*'),
    c.from('miembros_encargo').select('usuario_id, encargo_id, rol, encargo:encargos(nombre)')]);
  for (const x of [p, r, m]) if (x.error) throw x.error;
  return p.data.map(u => ({ ...u, roles: r.data.filter(x => x.usuario_id === u.id).map(x => x.rol),
    encargos: m.data.filter(x => x.usuario_id === u.id).map(x => ({ id: x.encargo_id, nombre: x.encargo?.nombre || '', rol: x.rol })) }));
}
export async function actualizarPerfil(id, cambios) {
  const { data, error } = await (await cliente()).from('perfiles').update(cambios).eq('id', id).select().single();
  if (error) throw enEspanol(error); return data;
}

// ---------------- Encargos ----------------
export async function encargos() {
  if (MODO_DEMO) {
    const d = leer();
    return d.encargos.map(e => ({ ...e,
      cliente: d.clientes.find(c => c.id === e.cliente_id) || null,
      servicio: d.servicios.find(s => s.id === e.servicio_id) || null }));
  }
  const { data, error } = await (await cliente()).from('encargos')
    .select('*, cliente:clientes(*), servicio:servicios(*)').order('codigo', { ascending: false });
  if (error) throw enEspanol(error); return data;
}

/** Dirección limpia del encargo: "26  I  PRUEBA ENCARGO DEMO" → "prueba-encargo-demo" */
export const slugEncargo = e => (e.nombre || e.codigo).replace(/^\s*\d{2}\s+I\s+/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export async function encargo(codigo) {
  const lista = await encargos();
  const e = lista.find(x => x.codigo === codigo || slugEncargo(x) === codigo);
  if (!e) return null;
  if (MODO_DEMO) { e.responsables = leer().responsables.filter(r => r.encargo_id === e.id).sort((a, b) => a.numero - b.numero); return e; }
  const { data } = await (await cliente()).from('encargo_responsables').select('*').eq('encargo_id', e.id).order('numero');
  e.responsables = data || [];
  return e;
}

/** Siguiente código REGPE_aaNNN según los existentes del año. */
export async function siguienteCodigo(anio = new Date().getFullYear()) {
  const aa = String(anio).slice(2);
  const usados = [...(await encargos()), ...(await propuestas().catch(() => []))];
  const nums = usados.map(e => (new RegExp(`^(?:REGPE|SCREG)_${aa}(\\d{3})$`).exec(e.codigo) || [])[1]).filter(Boolean).map(Number);
  const n = (nums.length ? Math.max(...nums) : 0) + 1;
  return `REGPE_${aa}${String(n).padStart(3, '0')}`;
}

export async function crearEncargo(e) {
  if (MODO_DEMO) {
    const d = leer();
    if (d.encargos.some(x => x.codigo === e.codigo)) throw new Error('Ya existe un encargo con ese código.');
    const n = { ...e, id: nuevoId() }; d.encargos.push(n); guardar(d); return n;
  }
  const { data, error } = await (await cliente()).from('encargos').insert(e).select().single();
  if (error) throw new Error(error.message.includes('duplicate') ? 'Ya existe un encargo con ese código.' : error.message);
  return data;
}

// Confirma la contraseña del administrador sin tocar la sesión abierta: se prueba en un cliente aparte que no guarda nada
// y se cierra solo localmente (cerrar en todas partes sacaría también la sesión del portal y su segundo paso).
export async function verificarClave(email, clave) {
  if (!clave) return false;
  if (MODO_DEMO) return true;
  const { createClient } = await import('./lib/supabase-2.119.0.esm.js');
  const aparte = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'reg-verificar-clave' } });
  const { error } = await aparte.auth.signInWithPassword({ email, password: clave });
  if (!error) await aparte.auth.signOut({ scope: 'local' }).catch(() => {});
  return !error;
}
// Eliminar un encargo (solo administración, con su contraseña): antes de borrar, el servidor guarda una copia .zip con todos
// sus datos en REG  I  COPIAS DE SEGURIDAD; si no puede, no borra. Se va con lo suyo (cuentas de cobro, cronogramas, comentarios…);
// los movimientos de finanzas quedan en regenerativo (general) y los archivos de OneDrive no se tocan.
export async function eliminarEncargo(id) {
  if (MODO_DEMO) { const d = leer(); d.encargos = d.encargos.filter(x => x.id !== id); guardar(d); return {}; }
  const { data, error } = await (await funciones()).invoke('eliminar-encargo', { body: { encargo_id: id } });
  if (error) { let m = error.message; try { m = (await error.context.json()).error || m; } catch (_) {} throw new Error(m); }
  if (data?.error) throw new Error(data.error);
  return data;
}
export async function actualizarEncargo(id, cambios) {
  if (MODO_DEMO) { const d = leer(); const e = d.encargos.find(x => x.id === id); Object.assign(e, cambios); guardar(d); return e; }
  const { data, error } = await (await cliente()).from('encargos').update(cambios).eq('id', id).select().single();
  if (error) throw enEspanol(error); alWord(cambios, CAMPOS_DOC.encargos, { encargo_id: id }); return data;
}

export const responsablesEncargo = encargoId => q(c => c.from('encargo_responsables').select('*').eq('encargo_id', encargoId).order('numero')).then(ok);
export const crearTarea = fila => q(c => c.from('gantt_tareas').insert(fila).select().single()).then(ok);
export const borrarTarea = id => q(c => c.from('gantt_tareas').delete().eq('id', id)).then(ok);
export async function guardarResponsables(encargoId, lista) {
  if (MODO_DEMO) {
    const d = leer();
    d.responsables = d.responsables.filter(r => r.encargo_id !== encargoId)
      .concat(lista.map((r, i) => ({ ...r, id: r.id || nuevoId(), encargo_id: encargoId, numero: i + 1 })));
    guardar(d); return;
  }
  const c = await cliente();
  const { error } = await c.rpc('guardar_responsables', { p_encargo: encargoId, p_lista: lista.map((r, i) => ({ ...r, numero: i + 1 })) });
  if (error) throw enEspanol(error);
}

export async function invitar(email, encargoId, rol) {
  if (MODO_DEMO) throw new Error('Las invitaciones se activan cuando el portal esté conectado a la base de datos.');
  const { data, error } = await (await funciones()).invoke('invitar',
    { body: { email, encargo_id: encargoId, rol, redirect: location.origin + location.pathname } });
  if (error) {
    let msg = 'No se pudo enviar la invitación.';
    try { msg = (await error.context.json()).error || msg; } catch (e) {}
    throw new Error(msg);
  }
  return data;
}

/** Personas con acceso a un encargo (equipo y cliente), con su correo y nombre de perfil (solo administración). */
export async function miembrosEncargo(encargoId) {
  if (MODO_DEMO) return [];
  const c = await cliente();
  const { data: m, error } = await c.from('miembros_encargo').select('usuario_id, rol').eq('encargo_id', encargoId);
  if (error) throw enEspanol(error);
  if (!m?.length) return [];
  const { data: p } = await c.from('perfiles').select('id, nombre, email').in('id', m.map(x => x.usuario_id));
  return m.map(x => { const q = (p || []).find(y => y.id === x.usuario_id) || {}; return { usuario_id: x.usuario_id, rol: x.rol, nombre: q.nombre || '', email: (q.email || '').toLowerCase() }; });
}

/** Asociado: deja su acceso exactamente en los encargos elegidos (ve y edita solo esos; la base lo hace cumplir por encargo). */
export async function asociarEncargos(usuarioId, ids) {
  if (MODO_DEMO) throw new Error('Asociar encargos se activa cuando el portal esté conectado a la base de datos.');
  const c = await cliente();
  const { data: ya, error } = await c.from('miembros_encargo').select('encargo_id').eq('usuario_id', usuarioId).eq('rol', 'equipo');
  if (error) throw enEspanol(error);
  const tiene = new Set(ya.map(x => x.encargo_id)), quiere = new Set(ids);
  const nuevos = ids.filter(id => !tiene.has(id)), fuera = [...tiene].filter(id => !quiere.has(id));
  if (nuevos.length) { const r = await c.from('miembros_encargo').insert(nuevos.map(encargo_id => ({ encargo_id, usuario_id: usuarioId, rol: 'equipo' }))); if (r.error) throw enEspanol(r.error); }
  if (fuera.length) { const r = await c.from('miembros_encargo').delete().eq('usuario_id', usuarioId).eq('rol', 'equipo').in('encargo_id', fuera); if (r.error) throw enEspanol(r.error); }
}

/** Quita una cuenta del portal (Ajustes → Usuarios). La función cuida que siempre quede una cuenta de Administración. */
// Ajustes: estado de cada área, actividad, correos enviados, último ingreso y cuentas apagadas (solo administración)
export async function panelAjustes() {
  if (MODO_DEMO) {
    const h = d => new Date(Date.now() - d * 864e5).toISOString();
    return { cuentas: [{ id: 'u1', ultimo: h(0), apagada: false }],
      actividad: [{ fecha: h(0), quien: 'Administración', tabla: 'encargos', accion: 'editar', encargo: '26  I  PROYECTO UNO' },
        { fecha: h(1), quien: 'Administración', tabla: 'fin_movimientos', accion: 'crear', encargo: '26  I  PROYECTO DOS' },
        { fecha: h(3), quien: 'Administración', tabla: 'propuestas', accion: 'editar', encargo: null }],
      enviados: [{ fecha: h(2), asunto: 'REG  I  PROYECTO UNO  I  Cuenta de cobro de ejemplo', encargo: '26  I  PROYECTO UNO' }],
      estado: { encargos: 2, accesos: 1, onedrive: null, por_confirmar: 2, enviados_30: 1, recibidos_30: 0, excel: 0, excel_ultimo: null, dispositivos: 0, propuestas_espera: 0 } };
  }
  const { data, error } = await (await cliente()).rpc('panel_ajustes');
  if (error) throw enEspanol(error); return data;
}
// Últimos correos del buzón de regenerativo (enviados y recibidos, también los de propuestas), leídos en vivo de Outlook
export async function ultimosCorreos() {
  if (MODO_DEMO) return [{ direccion: 'enviado', asunto: 'REG  I  PROYECTO UNO  I  Propuesta económica', fecha: new Date().toISOString(), con: 'Cliente de ejemplo' }];
  const { data, error } = await (await funciones()).invoke('correos-encargos', { body: { accion: 'ultimos' } });
  if (error) throw error; return data?.correos || [];
}
// Correos de cada propuesta (etapa de propuesta), leídos en vivo de Outlook por el asunto «REG  I  NOMBRE  I  REGPE_26XXX v01 · …»
const correosDemo = id => { const hoy = Date.now(), d = n => new Date(hoy - n * 86400000).toISOString();
  return id === 'p1' ? [] : [{ direccion: 'recibido', asunto: 'RE: REG  I  PROYECTO DE EJEMPLO  I  REGPE_99002 v02 · Ajustes a la propuesta', fecha: d(2), con: 'Cliente de ejemplo', adjuntos: null },
    { direccion: 'enviado', asunto: 'REG  I  PROYECTO DE EJEMPLO  I  REGPE_99002 v02 · Propuesta económica con ajustes', fecha: d(4), con: 'Cliente de ejemplo', adjuntos: ['REGPE_99002_PROYECTO DE EJEMPLO_v02.pdf'] },
    { direccion: 'enviado', asunto: 'REG  I  PROYECTO DE EJEMPLO  I  REGPE_99002 v01 · Propuesta económica', fecha: d(9), con: 'Cliente de ejemplo', adjuntos: ['REGPE_99002_PROYECTO DE EJEMPLO_v01.pdf'] }]; };
export async function correosPropuesta(propuestaId) {
  if (MODO_DEMO) return correosDemo(propuestaId);
  const { data, error } = await (await funciones()).invoke('correos-encargos', { body: { accion: 'propuesta', propuesta_id: propuestaId } });
  if (error) throw error; return data?.correos || [];
}
export async function conteoCorreosPropuestas(ids) {
  if (MODO_DEMO) return Object.fromEntries(ids.map(id => [id, correosDemo(id).length]));
  const { data, error } = await (await funciones()).invoke('correos-encargos', { body: { accion: 'propuestas', ids } });
  if (error) throw error; return data?.conteos || {};
}
// Encender o apagar una cuenta: apagada no puede entrar; no se borra nada
export async function activarCuenta(usuarioId, activa) {
  if (MODO_DEMO) throw new Error('Encender y apagar cuentas se activa cuando el portal esté conectado a la base de datos.');
  const { data, error } = await (await funciones()).invoke('activar-cuenta', { body: { usuario_id: usuarioId, activa } });
  if (error) {
    let m = 'No se pudo cambiar la cuenta.';
    try { m = (await error.context.json()).error || m; } catch (e) {}
    throw new Error(m);
  }
  return data;
}
export async function quitarCuenta(usuarioId) {
  if (MODO_DEMO) throw new Error('Quitar cuentas se activa cuando el portal esté conectado a la base de datos.');
  const { data, error } = await (await funciones()).invoke('quitar-cuenta', { body: { usuario_id: usuarioId } });
  if (error) {
    let msg = 'No se pudo quitar la cuenta.';
    try { msg = (await error.context.json()).error || msg; } catch (e) {}
    throw new Error(msg);
  }
  return data;
}

export function reiniciarDemo() { try { localStorage.removeItem(CLAVE); } catch (e) {} }

// ---------------- Propuestas preliminares ----------------
export const ESTADOS_PROPUESTA = { borrador: 'Borrador', en_espera: 'En espera', despego: 'Despegó', no_despego: 'No despegó' };

export async function propuestas() {
  if (MODO_DEMO) {
    const d = leer(); d.propuestas = d.propuestas || [];
    const hoy = hoyISO();
    d.propuestas.forEach(p => { if (p.estado === 'en_espera' && p.fecha_envio && diasEntre(p.fecha_envio, hoy) >= 30) { p.estado = 'no_despego'; p.motivo = p.motivo || 'Sin respuesta en 30 días'; } });
    guardar(d);
    return d.propuestas.map(p => ({ ...p, cliente: d.clientes.find(c => c.id === p.cliente_id) || null, servicio: d.servicios.find(x => x.id === p.servicio_id) || null }));
  }
  const c = await cliente();
  await c.rpc('vencer_propuestas');
  const { data, error } = await c.from('propuestas').select('*, cliente:clientes(*), servicio:servicios(*)').order('codigo', { ascending: false });
  if (error) throw enEspanol(error); return data;
}

export async function crearPropuesta(p) {
  if (MODO_DEMO) { const d = leer(); d.propuestas = d.propuestas || []; const n = { ...p, id: nuevoId(), estado: 'borrador', fecha: hoyISO() }; d.propuestas.push(n); guardar(d); return n; }
  const { data, error } = await (await cliente()).from('propuestas').insert(p).select().single();
  if (error) throw new Error(error.message.includes('duplicate') ? 'Ya existe una propuesta con ese código.' : error.message);
  return data;
}

export async function actualizarPropuesta(id, cambios) {
  if (MODO_DEMO) { const d = leer(); const p = d.propuestas.find(x => x.id === id); Object.assign(p, cambios); guardar(d); return p; }
  const { data, error } = await (await cliente()).from('propuestas').update(cambios).eq('id', id).select().single();
  if (error) throw enEspanol(error); if (data?.encargo_id) alWord(cambios, CAMPOS_DOC.propuestas, { encargo_id: data.encargo_id }); return data;
}

/** Propuesta (cotización) de la que nació el encargo: ahí vive la información del proyecto. */
export async function propuestaDeEncargo(encargoId) {
  if (MODO_DEMO) { const d = leer(); return (d.propuestas || []).find(p => p.encargo_id === encargoId) || null; }
  try {
    const c = await cliente();
    const { data } = await c.from('propuestas').select('*').eq('encargo_id', encargoId).maybeSingle();
    if (data) return data;
    // El cliente no lee la tabla de propuestas: recibe solo los datos del proyecto (sin código, honorarios ni notas)
    const { data: d2 } = await c.rpc('propuesta_de_mi_encargo', { p_encargo: encargoId });
    return (Array.isArray(d2) ? d2[0] : d2) || null;
  }
  catch (e) { return null; }
}

/** "Despegó": crea el encargo "26  I  NOMBRE" con el mismo código. Devuelve el código. */
export async function despegarPropuesta(id) {
  if (MODO_DEMO) {
    const d = leer(); const p = d.propuestas.find(x => x.id === id);
    const e = { id: nuevoId(), codigo: p.codigo, nombre: `${p.codigo.slice(6, 8)}  I  ${p.nombre.toUpperCase()}`, cliente_id: p.cliente_id, servicio_id: p.servicio_id,
      tipo: p.tipo, inicio: hoyISO(), fin: null, dias_trabajo: 'lv', estado: 'activo' };
    d.encargos.push(e); Object.assign(p, { estado: 'despego', encargo_id: e.id, fecha_decision: e.inicio }); guardar(d); return p.codigo;
  }
  const { data, error } = await (await cliente()).rpc('despegar_propuesta', { p_id: id });
  if (error) throw new Error(error.message.includes('duplicate') ? 'Ya existe un encargo con ese código.' : error.message);
  return data;
}

function diasEntre(a, b) { return Math.round((new Date(b) - new Date(a)) / 86400000); }

// ================= Módulos del encargo =================
async function q(fn) { return fn(await cliente()); }   // en la demostración, cliente() es el de datos de ejemplo (demo-finanzas.js)
const ok = ({ data, error }) => { if (error) throw enEspanol(error); return data; };

// Cuenta de cobro: se arma en el servidor con el membrete y queda en LEGALES/04 CUENTAS DE COBRO (Word y PDF)
// El número del RUT ya va dentro del documento; el correo al cliente anexa el PDF del RUT y el de la cuenta de ahorros (avisos-cliente)
export async function cuentaCobro(body) {
  const { data, error } = await (await funciones()).invoke('cuenta-cobro', { body });
  if (error) { let m = error.message; try { m = (await error.context.json()).error || m; } catch (_) {} throw new Error(m); }
  if (data?.error) throw new Error(data.error);
  return data;
}
// Marketing: ideas de mejora para la web (solo administración)
export const marketingIdeas = () => q(c => c.from('marketing_ideas').select('*').order('orden')).then(ok);
export async function decidirIdea(id, estado, nota) {
  const c = await cliente(); const { data: u } = await c.auth.getUser();
  return q(k => k.from('marketing_ideas').update({ estado, nota: nota ?? null, decidido_por: estado === 'pendiente' ? null : u?.user?.id, decidido_en: estado === 'pendiente' ? null : new Date().toISOString() }).eq('id', id)).then(ok);
}
export const marketingPlan = () => q(c => c.from('marketing_plan').select('*').order('actualizado', { ascending: false }).limit(1).single()).then(ok);
export const guardarPlan = (id, datos) => q(c => c.from('marketing_plan').update({ datos, actualizado: new Date().toISOString() }).eq('id', id)).then(ok);
export const crearIdea = i => q(c => c.from('marketing_ideas').insert(i)).then(ok);
export const documentos = (encargoId, tipo) => q(c => c.from('documentos').select('*').eq('encargo_id', encargoId).eq('tipo', tipo).order('numero').order('version')).then(ok);
export const hayPresupuesto = encargoId => q(c => c.from('presupuestos').select('id', { count: 'exact', head: true }).eq('encargo_id', encargoId)).then(r => { if (r.error) throw r.error; return r.count || 0; });
export const docsEncargo = encargoId => q(c => c.from('documentos').select('id, tipo, estado, numero, version, contenido').eq('encargo_id', encargoId)).then(ok);
export const actualizarDocumento = (id, cambios) => q(c => c.from('documentos').update(cambios).eq('id', id).select().single()).then(ok);
export const aprobarDocumento = (id, nombre, cedula) => q(c => c.rpc('aprobar_documento', { p_doc: id, p_nombre: nombre, p_cedula: cedula })).then(ok);

export async function presupuestoCompleto(encargoId) {
  const lista = await q(c => c.from('presupuestos').select('*, capitulos:presupuesto_capitulos(*, actividades:presupuesto_actividades(*, items:presupuesto_items(*, apu:apus(codigo))))').eq('encargo_id', encargoId).order('version', { ascending: false })).then(ok);
  const p = lista[0]; if (!p) return null;
  p.capitulos.sort((a, b) => a.orden - b.orden).forEach(c => { c.actividades.sort((a, b) => a.orden - b.orden).forEach(a => a.items.sort((x, y) => x.orden - y.orden)); });
  return p;
}
export async function presupuestoResumen(encargoId) {
  const lista = await q(c => c.from('presupuestos').select('*').eq('encargo_id', encargoId).order('version', { ascending: false })).then(ok);
  const p = lista[0]; if (!p) return null;
  p.resumen = await q(c => c.rpc('presupuesto_resumen', { p_presupuesto: p.id })).then(ok);
  p.totalesActividad = await q(c => c.rpc('presupuesto_totales_actividad', { p_presupuesto: p.id })).then(ok);
  return p;
}
export const actualizarItem = (id, cambios) => q(c => c.from('presupuesto_items').update(cambios).eq('id', id)).then(ok);
export const actualizarPresupuesto = (id, cambios) => q(c => c.from('presupuestos').update(cambios).eq('id', id)).then(ok);

export const apus = () => q(c => c.from('v_apus').select('*').order('codigo')).then(ok).then(l => l.sort((a, b) => ordenCodigo(a.codigo, b.codigo)));
export const apuDetalle = id => q(c => c.from('apu_insumos').select('coeficiente, orden, insumo:insumos(*)').eq('apu_id', id).order('orden')).then(ok);
export const insumos = () => q(c => c.from('insumos').select('*').order('nombre')).then(ok);
export const actualizarInsumo = (id, cambios) => q(c => c.from('insumos').update(cambios).eq('id', id)).then(ok);

/** Versión del cronograma publicada al cliente: el cliente ve solo esta foto (sin notas), no las tareas vivas. */
// Dos cronogramas por encargo: tipo 'obra' (el de siempre) o 'diseno' (Andrés, 25 dic 2026)
export const ganttPublicado = (encargoId, tipo = 'obra') => MODO_DEMO ? Promise.resolve(tipo === 'diseno' ? null : { version: 1, corte: new Date().toISOString().slice(0, 10), tareas: ganttDemo(), publicado_en: new Date().toISOString() })
  : q(c => c.from('gantt_publicado').select('*').eq('encargo_id', encargoId).eq('tipo', tipo).maybeSingle()).then(ok);
export const publicarGantt = fila => MODO_DEMO ? Promise.resolve(fila) : q(c => c.from('gantt_publicado').upsert({ tipo: 'obra', ...fila }, { onConflict: 'encargo_id,tipo' }).select().single()).then(ok);
export const ganttTareas = (encargoId, tipo = 'obra') => MODO_DEMO ? Promise.resolve(tipo === 'diseno' ? [] : ganttDemo()) : q(c => c.from('gantt_tareas').select('*').eq('encargo_id', encargoId).eq('tipo', tipo).order('orden')).then(ok);
/** Capítulo, observación de obra y soportes de cada actividad: viven en el Drive (hoja DETALLE del Excel REGCRO y carpeta
 *  PROGRAMACIÓN/SOPORTES DE OBRA). Devuelve { detalle: { 'nombre en minúsculas': {capitulo, observacion, soportes:[{nombre, web}]} } }. */
let detDemo = null;
export async function ganttDetalle(encargoId, tipo = 'obra') {
  if (MODO_DEMO) return { demo: true, detalle: JSON.parse(JSON.stringify(detDemo = detDemo || { 'pañetes y estucos': { capitulo: '2.3 Muros y techos', espacio: 'Sala comedor', observacion: 'Se reprogramó porque el estuco llegó tarde; el contratista pide 3 días más.', soportes: [{ nombre: '261218_FOTO AVANCE ESTUCO.jpg', web: 'https://example.com/foto' }] } })) };
  return presupuesto('crono_detalle', { encargo_id: encargoId, tipo });
}
/** Guarda en el Excel REGCRO (hoja DETALLE) el capítulo y la observación de una actividad, y sube un soporte a su carpeta del Drive. */
export async function guardarDetalleCrono(encargoId, cambios) {
  if (MODO_DEMO) { detDemo = detDemo || {}; const k = cambios.actividad.toLowerCase(); const d = detDemo[k] = detDemo[k] || { capitulo: '', observacion: '', soportes: [] };
    if (cambios.capitulo !== undefined) d.capitulo = cambios.capitulo; if (cambios.observacion !== undefined) d.observacion = cambios.observacion; if (cambios.espacio !== undefined) d.espacio = cambios.espacio;
    if (cambios.archivo) d.soportes.push({ nombre: cambios.archivo.nombre.toUpperCase(), web: '#' }); return { ok: true }; }
  return presupuesto('crono_detalle_guardar', { encargo_id: encargoId, ...cambios });
}
// Cronograma de ejemplo para la demostración (datos inventados)
let gDemo = null;
function ganttDemo() {
  if (gDemo) return gDemo;
  const d = n => { const x = new Date(); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
  const A = [['Preliminares y demoliciones', -38, 6, -38, -33, 1, '1.1 Actividades preliminares'], ['Redes eléctricas', -31, 15, -30, -10, 1, '1.4 Salidas de luminarias'], ['Redes hidrosanitarias', -31, 12, -31, -18, 1, '2.5 Baños y servicios'],
    ['Muros livianos y cielos rasos', -22, 15, -21, null, 0.85, '2.3 Muros y techos'], ['Pañetes y estucos', -12, 12, -10, null, 0.4, '2.3 Muros y techos'], ['Enchapes de baños y cocina', -7, 15, null, null, 0, '2.5 Baños y servicios'],
    ['Pisos de madera', 12, 10, null, null, 0, '2.2 Pisos'], ['Carpintería de cocina', 15, 12, null, null, 0, null], ['Pintura', 26, 10, null, null, 0, '2.3 Muros y techos'], ['Aseo y entrega', 40, 6, null, null, 0, '2.8 Aseo general']];
  return (gDemo = A.map(([nombre, i, dias, ir, fr, av, cap], k) => ({ id: 'gd' + (k + 1), encargo_id: 'demo', orden: k + 1, nombre, responsable_id: null, peso_manual: null, inicio_esperado: d(i), dias_esperados: dias, inicio_real: ir == null ? null : d(ir), fin_real: fr == null ? null : d(fr), avance: av, capitulo: cap })));
}
export async function reemplazarTareas(encargoId, filas, tipo = 'obra') {
  await q(c => c.from('gantt_tareas').delete().eq('encargo_id', encargoId).eq('tipo', tipo)).then(ok);   // solo las del mismo cronograma
  if (filas.length) await q(c => c.from('gantt_tareas').insert(filas.map(f => ({ ...f, tipo })))).then(ok);
}
export const actualizarTarea = (id, cambios) => MODO_DEMO ? Promise.resolve(Object.assign(ganttDemo().find(t => t.id === id) || {}, cambios)) : q(c => c.from('gantt_tareas').update(cambios).eq('id', id)).then(ok);

export function ordenCodigo(a, b) {
  const n = s => s.split(/[.\-]/).map(Number);
  const x = n(a), y = n(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; }
  return 0;
}

const demoCliente = () => { try { return (JSON.parse(sessionStorage.getItem('reg-demo-sesion')) || {}).email === 'cliente@demo'; } catch (e) { return false; } };
export const miRol = encargoId => MODO_DEMO ? Promise.resolve(demoCliente() ? 'cliente' : 'admin') : q(c => c.rpc('rol_en_encargo', { p_encargo: encargoId })).then(ok);

// ================= Finanzas (solo perfil de facturación) =================
export const esFacturacion = () => MODO_DEMO ? Promise.resolve(!demoCliente()) : q(c => c.rpc('es_facturacion')).then(ok);
export const finCategorias = () => q(c => c.from('fin_categorias').select('*').eq('activa', true).order('tipo').order('orden')).then(ok);
export const finMovimientos = () => q(c => c.from('fin_movimientos').select('*, categoria:fin_categorias(nombre,icono), encargo:encargos(codigo,nombre), persona:rh_personas(nombre,nombre_corto)').order('fecha', { ascending: false })).then(ok);
export const finGuardarMovimiento = m => q(c => (m.id ? c.from('fin_movimientos').update(m).eq('id', m.id) : c.from('fin_movimientos').insert(m)).select('id,fecha').maybeSingle()).then(ok);   // devuelve el id: el ingreso puede pagar una cuota
export const finBorrarMovimiento = id => q(c => c.from('fin_movimientos').delete().eq('id', id)).then(ok);
export const finBorrarEjemplos = () => q(c => c.from('fin_movimientos').delete().eq('ejemplo', true)).then(ok);
export const finActualizarCategoria = (id, cambios) => q(c => c.from('fin_categorias').update(cambios).eq('id', id)).then(ok);
export const finMovimientosEncargo = encargoId => q(c => c.from('fin_movimientos').select('*, categoria:fin_categorias(nombre,icono), persona:rh_personas(nombre,nombre_corto)').eq('encargo_id', encargoId).order('fecha', { ascending: false })).then(ok);
// ---- Recursos: personas que se eligen en cada pago de Nómina y honorarios (solo nombres por ahora) ----
export const rhPersonas = () => q(c => c.from('rh_personas').select('*').order('orden').order('nombre')).then(ok);
export const rhGuardarPersona = p => q(c => p.id ? c.from('rh_personas').update(p).eq('id', p.id) : c.from('rh_personas').insert(p)).then(ok);
export const rhBorrarPersona = id => q(c => c.from('rh_personas').delete().eq('id', id)).then(ok);
export const rhPagos = () => q(c => c.from('fin_movimientos').select('persona_id, valor').not('persona_id', 'is', null).neq('estado', 'descartado')).then(ok);
export const finPropuestasEncargos = () => q(c => c.from('propuestas').select('id, encargo_id, honorarios').not('encargo_id', 'is', null)).then(ok);
export const finDocumentosCobro = () => q(c => c.from('documentos').select('encargo_id, tipo, estado, contenido').in('tipo', ['propuesta', 'adenda'])).then(ok);

// Soportes contables (PDF, XML, fotos) por movimiento — bucket privado "soportes"
export const finSoportes = movId => q(c => c.from('fin_soportes').select('*').eq('movimiento_id', movId).order('creado')).then(ok);
export async function finSubirSoporte(movId, archivo) {
  const limpio = archivo.name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.\- ]/g, '_');
  const ruta = `${movId}/${Date.now()}_${limpio}`;
  const c = await cliente();
  const { error } = await c.storage.from('soportes').upload(ruta, archivo, { contentType: archivo.type || 'application/octet-stream' });
  if (error) throw enEspanol(error);
  return q(c2 => c2.from('fin_soportes').insert({ movimiento_id: movId, nombre: archivo.name, ruta })).then(ok);
}
export async function finUrlSoporte(ruta) {
  const { data, error } = await (await cliente()).storage.from('soportes').createSignedUrl(ruta, 300);
  if (error) throw enEspanol(error); return data.signedUrl;
}
export async function finBorrarSoporte(s) {
  await (await cliente()).storage.from('soportes').remove([s.ruta]);
  return q(c => c.from('fin_soportes').delete().eq('id', s.id)).then(ok);
}

// OneDrive (función onedrive-conexion): url | estado | despegar | subir
const OD_ASOCIADO = ['archivos_encargo', 'conteos_encargo', 'explorar', 'archivo_encargo'];
export async function onedrive(accion, extra = {}) {
  // El cronograma de obra (REGCRO) se escribe desde la función presupuesto, que compara con lo editado a mano en el Excel
  if (accion === 'gantt_excel' && !MODO_DEMO) return presupuesto('crono_excel', extra);
  // El asociado (equipo) lee los documentos de su encargo por una función propia
  const fn = OD_ASOCIADO.includes(accion) && extra.encargo_id && !(await esAdmin()) ? 'od-asociado' : 'onedrive-conexion';
  const { data, error } = await (await funciones()).invoke(fn, { body: { accion, ...extra } });
  if (error) { let m = error.message; try { m = (await error.context.json()).error || m; } catch (_) {} throw new Error(m); }
  if (data?.error) throw new Error(data.error);
  return data;
}

/** Folder del encargo (solo equipo y administración): carpetas | mover | renombrar | obsoleto («Eliminar» = va a la carpeta de obsoletos). */
export async function odAccion(accion, extra = {}) {
  if (MODO_DEMO) throw new Error('En el portal real esto mueve, renombra o manda a obsoletos el archivo en OneDrive.');
  const { data, error } = await (await funciones()).invoke('od-asociado', { body: { accion, ...extra } });
  if (error) { let m = error.message; try { m = (await error.context.json()).error || m; } catch (_) {} throw enEspanol(new Error(m)); }
  if (data?.error) throw enEspanol(new Error(data.error));
  return data;
}

/** Trazabilidad del cliente en PDF (la arma el servidor con el Word de trazabilidad como molde). */
export async function trazabilidadPDF(encargoId) {
  if (MODO_DEMO) return { nombre: '261231_REGAD_20000_TRAZABILIDAD.pdf', web: '', base64: '' };
  const { data, error } = await (await funciones()).invoke('trazabilidad', { body: { encargo_id: encargoId } });
  if (error) { let m = error.message; try { m = (await error.context.json()).error || m; } catch (_) {} throw enEspanol(new Error(m)); }
  if (data?.error) throw enEspanol(new Error(data.error));
  return data;
}

/** Administración o asociado sube un archivo a DOC _ ENV del encargo (el nombre lleva la fecha de hoy al inicio). */
export async function subirEnviado(encargoId, nombre, base64, envio = '') {
  const { data, error } = await (await funciones()).invoke('od-asociado', { body: { accion: 'subir_enviado', encargo_id: encargoId, nombre, base64, envio } });
  if (error) { let m = error.message; try { m = (await error.context.json()).error || m; } catch (_) {} throw enEspanol(new Error(m)); }
  if (data?.error) throw enEspanol(new Error(data.error));
  return data;
}

/** El cliente comparte un documento: queda en DOC _ REC / "AAAA MM DD _ DOCUMENTOS DEL CLIENTE" y avisa a proyectos@. */
export async function subirCliente(body) {
  const { data, error } = await (await funciones()).invoke('subir-cliente', { body });
  if (error) { let m = error.message; try { m = (await error.context.json()).error || m; } catch (_) {} throw new Error(m); }
  if (data?.error) throw new Error(data.error);
  return data;
}

/** Documentos en Word conectados (legales y propuestas): plantillas, crear desde el portal y PDF al día con la letra de regenerativo. */
// Datos que van escritos en los documentos del encargo (contratos, cuentas de cobro, actas…): al cambiar en el portal se escriben en cada Word
const CAMPOS_DOC = { clientes: ['nombre', 'tipo_documento', 'documento', 'email', 'telefono', 'direccion'], encargos: ['direccion'], propuestas: ['propietario', 'categoria_trabajo'] };
function alWord(cambios, campos, donde) { if (Object.keys(cambios || {}).some(k => campos.includes(k))) docsWord('datos_madre', donde).catch(() => {}); }
export async function docsWord(accion, extra = {}) {
  const { data, error } = await (await funciones()).invoke('documentos-word', { body: { accion, ...extra } });
  if (error) { let m = error.message; try { m = (await error.context.json()).error || m; } catch (_) {} throw new Error(m); }
  if (data?.error) throw new Error(data.error);
  return data;
}

/** Enlace "cualquiera con el enlace" de un documento de OneDrive (para abrirlo sin iniciar sesión en Microsoft). */
const _enlaces = new Map();
export async function enlaceOneDrive(url) {
  if (_enlaces.has(url)) return _enlaces.get(url);
  const asociado = !(await esAdmin());
  const { data, error } = await (await funciones()).invoke(asociado ? 'od-asociado' : 'enlace-onedrive', { body: asociado ? { accion: 'enlace', url } : { url } });
  if (error || data?.error || !data?.url) return url;
  _enlaces.set(url, data.url); return data.url;
}


/** Presupuesto del encargo (Excel interno de PRESUPUESTO): leer, crear desde la plantilla, guardar cambios y PDF del cliente. */
export async function presupuesto(accion, extra = {}) {
  if (MODO_DEMO) {
    if (accion === 'pres_pdf') throw new Error('El PDF se arma con el portal conectado a OneDrive.');
    const P = JSON.parse(JSON.stringify((await import('./demo-presupuesto.js?v=419')).default));
    if (accion === 'pres_versionar') return { ok: true, v: 'v01' };
    if (accion === 'version_actual') return { version: null };
    if (accion === 'version_guardar') return { v: 'v01', nueva: false, nombre: '(demostración)' };
    if (accion === 'pres_publicaciones') return { documentos: [] };
    if (accion === 'pres_pdf_guardar') throw new Error('Las publicaciones se guardan con el portal conectado a OneDrive.');
    if (extra.tipo === 'diseno' && ['pres_leer', 'pres_archivo', 'pres_cliente'].includes(accion)) return accion === 'pres_cliente' ? { publicado: false } : { archivo: null };   // en la demostración solo hay PPTO OBRA
    if (accion === 'pres_archivo') return { archivo: P.archivo };
    if (accion === 'plantillas') return { presupuesto: 'REGPE_2XXXX_PLANTILLA PRESUPUESTO_v00.xlsx', programacion: 'REGCRO_2XXXX_PLANTILLA CRONOGRAMA DE OBRA_v00.xlsx' };
    if (accion === 'pres_cliente') return { publicado: true, documentos: [{ nombre: 'PRESUPUESTO POR CAPITULOS_v01.pdf', vista: 'capitulos' }],
      version: { nombre: '261224_REGPE_99999_ENCARGO DE EJEMPLO_PRESUPUESTO POR CAPITULOS_v01', ruta: 'PRESUPUESTO/FASE OBRA/261224_REGPE_99999_ENCARGO DE EJEMPLO_PRESUPUESTO POR CAPITULOS_v01.pdf', fecha: new Date().toISOString(), v: 'v01' }, programacion: { nombre: 'REGCRO_99999_ENCARGO DE EJEMPLO_CRONOGRAMA DE OBRA', fecha: new Date().toISOString(), v: 'v01' },
      capitulos: P.capitulos.filter(c => c.subtotal > 0).map(c => ({ titulo: c.titulo, grupo: c.grupo, subtotal: c.subtotal })),
      espacios: P.espacios.filter(x => x.subtotal > 0).map(x => ({ nombre: x.nombre, subtotal: x.subtotal })),
      items: P.items.filter(i => i.cant > 0 && i.total > 0).map(i => ({ capitulo: i.capitulo, espacio: i.espacio || 'General', descripcion: i.descripcion, unidad: i.unidad, cant: i.cant, total: i.total })),
      resumen: { capitulos: P.resumen.capitulos, total: P.resumen.total }, area: Number(P.datos?.area) || 0 };
    return P;
  }
  const { data, error } = await (await funciones()).invoke(accion === 'pres_cliente' || accion === 'pres_versionar' ? 'presupuesto-cliente' : 'presupuesto', { body: { accion, ...extra } });
  if (error) { let m = error.message; try { m = (await error.context.json()).error || m; } catch (_) {} throw enEspanol(new Error(m)); }
  if (data?.error) throw enEspanol(new Error(data.error));
  return data;
}

/** Ejecutado en obra por ítem (interno): tabla presupuesto_ejecutado. El estimado sigue en el Excel. */
let ejecDemo = null;
export async function ejecutadoLeer(encargoId) {
  if (MODO_DEMO) {
    if (!ejecDemo) ejecDemo = JSON.parse(JSON.stringify((await import('./demo-presupuesto.js?v=419')).default.ejecutado || []));
    return ejecDemo.map(x => ({ ...x }));
  }
  return q(c => c.from('presupuesto_ejecutado').select('*').eq('encargo_id', encargoId)).then(ok);
}
export async function ejecutadoGuardar(encargoId, fila) {
  const f = { item: fila.item, espacio: fila.espacio || '', cant_ejec: fila.cant_ejec ?? null, valor_unit_ejec: fila.valor_unit_ejec ?? null, estado: fila.estado || 'sin_registrar', observacion: fila.observacion || null, soporte: fila.soporte || null };
  if (MODO_DEMO) {
    ejecDemo = ejecDemo || [];
    const i = ejecDemo.findIndex(x => x.item === f.item && (x.espacio || '') === f.espacio);
    if (i >= 0) ejecDemo[i] = { ...ejecDemo[i], ...f }; else ejecDemo.push(f);
    return f;
  }
  return q(c => c.from('presupuesto_ejecutado').upsert({ encargo_id: encargoId, ...f }, { onConflict: 'encargo_id,item,espacio' }).select().single()).then(ok);
}

/** Archivos de PRESUPUESTO o PROGRAMACIÓN por subcarpeta, y descarga directa de uno (Documentos del cliente). */
export async function carpetaArchivos(encargoId, modulo) {
  const { data, error } = await (await funciones()).invoke('enlace-onedrive', { body: { accion: 'listar', encargo_id: encargoId, modulo } });
  if (error || data?.error) throw new Error(data?.error || 'No se pudieron leer los documentos.');
  return data.secciones || [];
}
export async function carpetaDescarga(encargoId, ruta) {
  const { data, error } = await (await funciones()).invoke('enlace-onedrive', { body: { accion: 'archivo', encargo_id: encargoId, ruta } });
  if (error || data?.error || !data?.url) throw new Error(data?.error || 'No se pudo descargar.');
  return data.url;
}

// Notificaciones en el celular: guarda la suscripción de este dispositivo y manda una de prueba
export async function guardarPush(sub, dispositivo) {
  const j = sub.toJSON(); const c = await cliente();
  const { error } = await c.from('push_suscripciones').upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, dispositivo }, { onConflict: 'endpoint' });
  if (error) throw enEspanol(error);
  return probarPush();
}
export async function probarPush() {
  const { data, error } = await (await funciones()).invoke('avisar-push', { body: { prueba: true } });
  if (error) throw enEspanol(error); return data;
}
export async function quitarPush(endpoint) {
  const { error } = await (await cliente()).from('push_suscripciones').delete().eq('endpoint', endpoint);
  if (error) throw enEspanol(error);
}
// Campana: historial de notificaciones de quien entra (solo ve las suyas)
export async function avisos(limite = 80) {
  if (MODO_DEMO) return [];
  const { data, error } = await (await cliente()).from('avisos').select('id,fecha,tipo,titulo,cuerpo,url,leido').order('fecha', { ascending: false }).limit(limite);
  if (error) throw enEspanol(error); return data || [];
}
export async function avisosSinLeer() {
  if (MODO_DEMO) return 0;
  const { count, error } = await (await cliente()).from('avisos').select('id', { count: 'exact', head: true }).eq('leido', false);
  if (error) return 0; return count || 0;
}
export async function marcarAvisos(ids) {   // ids = null → todos
  if (MODO_DEMO) return;
  let q = (await cliente()).from('avisos').update({ leido: true }).eq('leido', false);
  if (ids) q = q.in('id', ids);
  const { error } = await q; if (error) throw enEspanol(error);
}
// Qué tipos de notificación recibe (sin fila = encendido)
export async function prefsAvisos() {
  if (MODO_DEMO) return {};
  const { data, error } = await (await cliente()).from('avisos_preferencias').select('tipo,activo');
  if (error) throw enEspanol(error); return Object.fromEntries((data || []).map(x => [x.tipo, x.activo]));
}
export async function guardarPrefAviso(tipo, activo) {
  const { error } = await (await cliente()).from('avisos_preferencias').upsert({ tipo, activo }, { onConflict: 'usuario_id,tipo' });
  if (error) throw enEspanol(error);
}
// Recordatorios propios con fecha y hora (llegan como notificación a su hora)
export async function recordatorios() {
  if (MODO_DEMO) return [];
  const { data, error } = await (await cliente()).from('recordatorios').select('id,texto,cuando,enviado,hecho').eq('hecho', false).order('cuando');
  if (error) throw enEspanol(error); return data || [];
}
export async function crearRecordatorio(texto, cuando) {
  const { error } = await (await cliente()).from('recordatorios').insert({ texto, cuando });
  if (error) throw enEspanol(error);
}
export async function cambiarRecordatorio(id, cambios) {
  const { error } = await (await cliente()).from('recordatorios').update(cambios).eq('id', id);
  if (error) throw enEspanol(error);
}
export async function borrarRecordatorio(id) {
  const { error } = await (await cliente()).from('recordatorios').delete().eq('id', id);
  if (error) throw enEspanol(error);
}
export const PUSH_PUBLICA ='BDJ9r4Z7aTWE03JSJnCwvjUbQMbGUb5-kLChBE3gSzwr2a1DXEoGg2_8D5wn7Itwgpjoq3pHL--88DEQtVPADzo';
// Buscador general (función buscar en la base: respeta los permisos de quien busca)
/** Buscador general. encargo: solo lo de ese encargo; tipo: solo ese tipo de resultado ('Documento', 'Movimiento', …) */
export async function buscar(q, { encargo = null, tipo = null } = {}) {
  if (MODO_DEMO) return [];
  const { data, error } = await (await cliente()).rpc('buscar', { q, p_encargo: encargo || null, p_tipo: tipo || null });
  if (error) throw enEspanol(error); return data || [];
}
/** Archivos de OneDrive por nombre o código (REGAD, REGCC_26011…): solo administración. */
export async function buscarArchivos(q) {
  if (MODO_DEMO) return [];
  const { data } = await (await funciones()).invoke('od-asociado', { body: { accion: 'buscar_archivos', q } }).catch(() => ({ data: null }));
  return data?.archivos || [];
}
// Historial de cambios del encargo (solo administrador): quién cambió qué y cuándo
export async function historialEncargo(encargoId) {
  if (MODO_DEMO) return [];
  const { data, error } = await (await cliente()).from('historial_encargo').select('id,fecha,usuario_nombre,tabla,accion,registro,cambios').eq('encargo_id', encargoId).order('fecha', { ascending: false }).limit(400);
  if (error) throw enEspanol(error); return data || [];
}

// ---------------- Comentarios y dudas del cliente ----------------
// Correos enviados y recibidos con el cliente del encargo (los trae el buzón cada hora)
export async function correosEncargo(encargoId) {
  if (MODO_DEMO) return [];
  const { data, error } = await (await cliente()).from('correos_encargo').select('id,fecha,direccion,de,para,asunto,resumen,web,adjuntos').eq('encargo_id', encargoId).order('fecha', { ascending: false });
  if (error) throw enEspanol(error); return data || [];
}
export async function comentarios(encargoId) {
  if (MODO_DEMO) return [];
  const { data, error } = await (await cliente()).from('comentarios').select('*').eq('encargo_id', encargoId).order('creado', { ascending: false });
  if (error) throw enEspanol(error); return data || [];
}
export async function comentariosAbiertos() {
  if (MODO_DEMO) return [];
  const { data, error } = await (await cliente()).from('comentarios').select('id,texto,tipo,creado,autor_nombre,encargo:encargos(id,codigo,nombre,estado)').eq('estado', 'abierto').order('creado', { ascending: false });
  if (error) return []; return (data || []).filter(c => c.encargo?.estado !== 'cerrado');   // encargo cancelado: no pide acción
}
/** Guarda el comentario y avisa por correo a proyectos@regenerativo.co (si el correo falla, el comentario igual queda guardado). */
export async function comentar(encargoId, texto, tipo = 'comentario', autorNombre = '', avisar = true, calificacion = null) {
  const c = await cliente();
  const { data: u } = await c.auth.getUser();
  const { data, error } = await c.from('comentarios').insert({ encargo_id: encargoId, texto, tipo, autor: u.user.id, autor_nombre: autorNombre || u.user.email, estado: avisar ? 'abierto' : 'resuelto', ...(calificacion ? { calificacion } : {}) }).select().single();
  if (error) throw enEspanol(error);
  // Aviso al equipo (proyectos@) con el asunto «REG  I  NOMBRE  I  Duda del cliente» (función aviso-comentario)
  const aviso = avisar ? await (await funciones()).invoke('aviso-comentario', { body: { comentario_id: data.id } })
    .then(({ data: r, error: er }) => er ? { enviado: false, motivo: er.message } : r).catch(e => ({ enviado: false, motivo: e.message })) : null;
  return { comentario: data, aviso };
}
/** Acciones de correo al cliente que dispara administración (bienvenida, …). */
// Pie de los PDF que genera el portal: quién lo generó (nombre de su perfil, o su correo) y la fecha y hora de Bogotá
let _autor = null;
export async function autorPdf() {
  if (MODO_DEMO) return 'Equipo demo';
  if (_autor) return _autor;
  try { const c = await cliente(); const { data: u } = await c.auth.getUser(); const id = u?.user?.id;
    const { data: p } = id ? await c.from('perfiles').select('nombre,email').eq('id', id).maybeSingle() : { data: null };
    _autor = String(p?.nombre || '').trim() || p?.email || u?.user?.email || ''; } catch (_) { _autor = ''; }
  return _autor;
}
export const momentoPdf = () => new Date().toLocaleString('es-CO', { timeZone: 'America/Bogota', day: '2-digit', month: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit' }).replace(/[\u00a0\u202f]/g, ' ');   // «a. m.» trae espacios especiales que la fuente del PDF no tiene
// Carpeta del encargo en el Drive (su último nombre), para la ruta «Original» del pie
export const carpetaEncargo = e => String(e?.onedrive_carpeta || '').split('/').filter(Boolean).pop() || e?.nombre || '';
export async function correoCliente(accion, cuerpo = {}) {
  if (MODO_DEMO) return accion === 'enviar_documento' && cuerpo.previa   // la ventana de envío se puede ver en la demo; nada sale
    ? { previa: true, para: 'cliente@ejemplo.com', copia: 'copia@ejemplo.com', desde: 'proyectos@regenerativo.co', asunto: `REG  I  PROYECTO  I  ${cuerpo.documento || 'Documento'}`,
      mensaje: `Hola, te enviamos el ${String(cuerpo.documento || 'documento').toLowerCase()}. Lo encuentras adjunto a este correo.\n\nSi tienes una duda, escríbenos a proyectos@regenerativo.co.` }
    : { enviado: false, motivo: 'Modo demo: no se envía nada.' };
  const { data, error } = await (await funciones()).invoke('correo-cliente', { body: { accion, ...cuerpo } });
  if (error) throw enEspanol(error);
  return data || {};
}
/** «Mensaje al cliente» de administración: le llega por correo al cliente (una sola vez por mensaje). */
export async function avisarMensajeCliente(comentarioId) {
  if (MODO_DEMO) return { enviado: false, motivo: 'Modo demo' };
  const { data, error } = await (await funciones()).invoke('correo-cliente', { body: { accion: 'aviso_mensaje', comentario_id: comentarioId } });
  if (error) throw enEspanol(error);
  return data || {};
}
// Lista de pendientes del encargo (cliente y equipo agregan y chulean)
export async function pendientes(encargoId) {
  if (MODO_DEMO) return [];
  const { data, error } = await (await cliente()).from('pendientes').select('*').eq('encargo_id', encargoId).order('creado');
  if (error) throw enEspanol(error); return data || [];
}
export async function crearPendiente(encargoId, texto, autorNombre) {
  const { error } = await (await cliente()).from('pendientes').insert({ encargo_id: encargoId, texto: texto.trim(), autor_nombre: autorNombre }); if (error) throw enEspanol(error);
}
export async function chulearPendiente(id, hecho) {
  const { error } = await (await cliente()).from('pendientes').update({ hecho }).eq('id', id); if (error) throw enEspanol(error);
}
export async function borrarPendiente(id) {
  const { error } = await (await cliente()).from('pendientes').delete().eq('id', id); if (error) throw enEspanol(error);
}
// El cliente corrige o borra su propio comentario mientras no esté respondido
export async function editarMiComentario(id, texto) {
  const { error } = await (await cliente()).rpc('editar_mi_comentario', { p_id: id, p_texto: texto }); if (error) throw enEspanol(error);
}
export async function borrarMiComentario(id) {
  const { error } = await (await cliente()).rpc('borrar_mi_comentario', { p_id: id }); if (error) throw enEspanol(error);
}
// Historial de cambios de los movimientos (solo administración)
export async function finHistorial(limite = 60) {
  const { data, error } = await (await cliente()).from('fin_historial').select('*').order('creado', { ascending: false }).limit(limite);
  if (error) throw enEspanol(error); return data || [];
}
export async function responderComentario(id, cambios) {
  const c = await cliente();
  const { data: u } = await c.auth.getUser();
  const extra = cambios.respuesta ? { respondido_por: u.user.id, respondido: new Date().toISOString() } : {};
  const { error } = await c.from('comentarios').update({ ...cambios, ...extra }).eq('id', id);
  if (error) throw enEspanol(error);
  // Si hay respuesta, le llega por correo al cliente (si tiene correo para avisos)
  // El correo al cliente sale con copia a proyectos@ (función correo-cliente)
  if (cambios.respuesta && !MODO_DEMO) return (await funciones()).invoke('correo-cliente', { body: { accion: 'aviso_respuesta', comentario_id: id } })
    .then(({ data, error }) => error ? { enviado: false, motivo: error.message } : data).catch(e => ({ enviado: false, motivo: e.message }));
  return null;
}
// Abonos del encargo (fecha y valor) para el cliente y el equipo
export const pagosEncargo = encargoId => q(c => c.rpc('pagos_de_mi_encargo', { p_encargo: encargoId })).then(ok);

// Adicionales del encargo registrados a mano en el portal (además de las adendas aprobadas)
export const adicionalesEncargo = encargoId => q(c => c.from('encargo_adicionales').select('*').eq('encargo_id', encargoId).order('fecha')).then(ok);
export const adicionalesTodos = () => q(c => c.from('encargo_adicionales').select('*')).then(ok);
export const guardarAdicional = a => q(c => a.id ? c.from('encargo_adicionales').update(a).eq('id', a.id) : c.from('encargo_adicionales').insert(a)).then(ok);
export const borrarAdicional = id => q(c => c.from('encargo_adicionales').delete().eq('id', id)).then(ok);
// Plan de pagos del encargo (tabla encargo_cuotas, 27 dic 2026): solo organizativo, se marca pagada al registrar el ingreso
export const cuotasEncargo = encargoId => q(c => c.from('encargo_cuotas').select('*').eq('encargo_id', encargoId).order('orden')).then(ok).catch(() => []);
export const cuotasTodas = () => q(c => c.from('encargo_cuotas').select('*')).then(ok).catch(() => []);
export const guardarCuota = f => q(c => f.id ? c.from('encargo_cuotas').update(f).eq('id', f.id) : c.from('encargo_cuotas').insert(f)).then(ok);
export const borrarCuota = id => q(c => c.from('encargo_cuotas').delete().eq('id', id)).then(ok);
// Cuentas de cobro del encargo (número, nombre, valor y fecha) para el plan de pagos: las ven administración y el equipo del encargo
export const cuentasCobroEncargo = encargoId => q(c => c.from('cuentas_cobro').select('numero,nombre,valor,fecha').eq('encargo_id', encargoId).order('numero')).then(ok).catch(() => []);
export const finTodasCategorias = () => q(c => c.from('fin_categorias').select('*').order('tipo').order('orden')).then(ok);
export const finCrearCategoria = cat => q(c => c.from('fin_categorias').insert(cat)).then(ok);
// MONAI: vista previa (aplicar = false) o importación (true) de la exportación CSV
export const finImportarMonai = (filas, aplicar) => q(c => c.rpc('importar_monai', { p_filas: filas, p_aplicar: aplicar })).then(ok);

// ---- Finanzas personales (solo el dueño ve sus filas; RLS por dueno = auth.uid()) ----
export const perCategorias = () => q(c => c.from('per_categorias').select('*').order('orden')).then(ok);
export const perEtiquetas = () => q(c => c.from('per_etiquetas').select('*').order('nombre')).then(ok);
export const perMovimientos = () => q(async c => {   // en páginas de 1000 (límite del servidor)
  const out = [];
  for (let i = 0; ; i += 1000) { const { data, error } = await c.from('per_movimientos').select('*').order('fecha', { ascending: false }).order('id').range(i, i + 999); if (error) throw new Error(error.message); out.push(...data); if (data.length < 1000) return out; }
});
export const perGuardar = m => q(c => m.id ? c.from('per_movimientos').update(m).eq('id', m.id) : c.from('per_movimientos').insert(m)).then(ok);
export const perBorrar = id => q(c => c.from('per_movimientos').delete().eq('id', id)).then(ok);
export const perActualizarCategoria = (id, cambios) => q(c => c.from('per_categorias').update(cambios).eq('id', id)).then(ok);
export const perCrearCategoria = cat => q(c => c.from('per_categorias').insert(cat)).then(ok);
export const perCrearEtiqueta = nombre => q(c => c.from('per_etiquetas').insert({ nombre })).then(ok);
export const perBorrarEtiqueta = id => q(c => c.from('per_etiquetas').delete().eq('id', id)).then(ok);
// Presupuesto (plan base y ajustes por mes), pagos fijos, proyecciones de proyectos y alertas
export const perPresupuesto = () => q(c => c.from('per_presupuesto').select('*')).then(ok);
export async function perPonerPresupuesto(categoria_id, mes, valor) {
  const c = await cliente();
  let b = c.from('per_presupuesto').select('id').eq('categoria_id', categoria_id); b = mes ? b.eq('mes', mes) : b.is('mes', null);
  const { data: ya, error } = await b; if (error) throw new Error(error.message);
  if (valor == null) { if (ya?.length) ok(await c.from('per_presupuesto').delete().eq('id', ya[0].id)); return; }
  if (ya?.length) ok(await c.from('per_presupuesto').update({ valor }).eq('id', ya[0].id));
  else ok(await c.from('per_presupuesto').insert({ categoria_id, mes: mes || null, valor }));
}
export const perFijos = () => q(c => c.from('per_fijos').select('*').order('dia')).then(ok);
export const perGuardarFijo = f => q(c => f.id ? c.from('per_fijos').update(f).eq('id', f.id) : c.from('per_fijos').insert(f)).then(ok);
export const perBorrarFijo = id => q(c => c.from('per_fijos').delete().eq('id', id)).then(ok);
export const perProyectos = () => q(c => c.from('per_proyectos').select('*').order('creado')).then(ok);
export const perGuardarProyecto = p => q(c => p.id ? c.from('per_proyectos').update(p).eq('id', p.id).select().single() : c.from('per_proyectos').insert(p).select().single()).then(ok);
export const perBorrarProyecto = id => q(c => c.from('per_proyectos').delete().eq('id', id)).then(ok);
export const perItems = () => q(c => c.from('per_proyecto_items').select('*').order('orden')).then(ok);
export const perGuardarItem = i => q(c => i.id ? c.from('per_proyecto_items').update(i).eq('id', i.id) : c.from('per_proyecto_items').insert(i)).then(ok);
export const perBorrarItem = id => q(c => c.from('per_proyecto_items').delete().eq('id', id)).then(ok);
export const perNotas = () => q(c => c.from('per_notas').select('*').order('creado', { ascending: false })).then(ok);
export const perGuardarNota = n => q(c => n.id ? c.from('per_notas').update({ texto: n.texto, actualizado: new Date().toISOString() }).eq('id', n.id) : c.from('per_notas').insert({ texto: n.texto })).then(ok);
export const perBorrarNota = id => q(c => c.from('per_notas').delete().eq('id', id)).then(ok);
export const perAjustes = () => q(c => c.from('per_ajustes').select('*').maybeSingle()).then(ok);
export const perGuardarAjustes = a => q(c => c.from('per_ajustes').upsert(a)).then(ok);
export const perProbarAlertas = () => q(c => c.functions.invoke('alertas-personales', { body: { prueba: true } })).then(({ data, error }) => { if (error) throw new Error(error.message); if (data?.error) throw new Error(data.error); return data; });
// Tiempo real: avisa cuando cambia algo en la base de datos (propuestas, encargos, finanzas, comentarios…)
let _canal = null;
export async function escucharCambios(cb) {
  if (MODO_DEMO || _canal) return;
  const c = await cliente();
  const { data } = await c.auth.getSession();
  if (!data?.session) return;
  c.realtime.setAuth(data.session.access_token);
  _canal = c.channel('portal-cambios');
  ['encargos', 'propuestas', 'comentarios', 'fin_movimientos', 'encargo_adicionales', 'documentos', 'clientes', 'gantt_tareas', 'fin_categorias', 'responsables', 'marketing_ideas', 'pendientes', 'per_movimientos', 'per_categorias']
    .forEach(t => _canal.on('postgres_changes', { event: '*', schema: 'public', table: t }, () => cb(t)));
  _canal.subscribe();
}
export async function dejarDeEscuchar() { if (_canal) { const c = await cliente(); await c.removeChannel(_canal); _canal = null; } }
