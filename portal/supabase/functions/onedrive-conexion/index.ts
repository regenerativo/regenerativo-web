// Conexión del portal con el OneDrive de regenerativo (Microsoft Graph, permisos delegados de apardo@).
// GET  ?code=…&state=…  → regreso de Microsoft: guarda el token y vuelve al portal.
// POST {accion}         → solo administración:
//   'url'      → dirección para autorizar la conexión
//   'estado'   → si está conectado
//   'despegar' → {encargo_id}: crea "REG/26  I  NOMBRE" desde la plantilla; copia Word+PDF de la propuesta a LEGALES/00 PROPUESTA y solo el PDF a DOC _ ENV/AAAA MM DD _ PROPUESTA ECONÓMICA
//   'subir'    → {encargo_id, carpeta, nombre, base64}: guarda un archivo en la carpeta del encargo
//   'propuesta'→ {propuesta_id}: crea la carpeta de la propuesta "REGPE_26xxx_NOMBRE" en REG  I  PROPUESTAS y su Word desde la plantilla de REG  I  GESTION DOCUMENTAL, con los [CAMPOS] llenos
//   'rellenar_propuesta' → {propuesta_id}: llena en su Word los [CAMPOS] que sigan entre corchetes con los datos actuales de la propuesta
//   'subir_propuesta' → {propuesta_id, nombre, base64}: guarda el Word de la propuesta en su carpeta (y su ruta en la propuesta)
//   'descargar_propuesta' → {propuesta_id}: devuelve el Word de la propuesta en base64
//   'archivos_propuesta' → {propuesta_id}: lista Word/PDF/Excel de la carpeta de la propuesta
//   'archivo_propuesta'  → {propuesta_id, nombre, pdf?}: descarga uno (pdf=true convierte el Word a PDF)
//   'eliminar_propuesta' → {propuesta_id}: borra la propuesta del portal y manda su carpeta de REG  I  PROPUESTAS a la papelera de OneDrive
//   'archivos_encargo' → {encargo_id, fuentes}: documentos de las carpetas del módulo (plantilla nueva o nombres viejos)
//   'conteos_encargo'  → {encargo_id, modulos}: cuántos documentos tiene cada módulo
//   'explorar'         → {encargo_id, ruta}: carpetas y archivos de una carpeta del encargo
//   'archivo_encargo'  → {encargo_id, carpeta, ruta, pdf?}: descarga uno
//   'explorar_reg' / 'archivo_reg' → {ruta}: folders de toda la carpeta REG (solo administración)
//   'aviso_respuesta' → {comentario_id}: correo al cliente con la respuesta de regenerativo
//   'gantt_excel'     → {encargo_id, crear?}: (administración y equipo) pasa el cronograma del portal al Excel de PROGRAMACIÓN; crear=true lo crea desde la plantilla
//   'revisar_envios'  → {clave}: (cada hora, pg_cron) correo al cliente con los documentos nuevos de DOC _ ENV
import { createClient } from "npm:@supabase/supabase-js@2";
import { unzipSync, zipSync, strFromU8, strToU8 } from "npm:fflate@0.8.2";
import { GESTION, PLANTILLAS_REG, llenarDocx, resolverComun, datosPropuesta } from "./plantillas.ts";
import { membrete } from "../_shared/correo.ts";

const TENANT = "d5bde326-cff3-4067-b8ed-8821209cee21";
const CLIENTE = "5fb20396-2b10-470b-b028-86f4b6e9d9ca";
const ALCANCE = "offline_access Files.ReadWrite Mail.Read User.Read";
// Al conectar se pide también Mail.Send (avisos de comentarios de clientes). La renovación usa ALCANCE para no romper OneDrive.
const ALCANCE_CONEXION = ALCANCE + " Mail.Send";
const CORREO_PROYECTOS = "proyectos@regenerativo.co";
const CARPETAS_CLIENTE = ["DOC _ ENV", "DOC _ ENVIADOS"];
const CARPETAS_RECIBIDOS = ["DOC _ REC", "DOC _ RECIBIDOS"];
// Legales que ve el cliente: mismas secciones que el equipo, pero solo los PDF
const LEGALES_CLIENTE: [string, string[]][] = [
  ["Propuesta", ["LEGALES/00 PROPUESTA", "LEGALES/PROP _ ECONOMICAS"]],
  ["Contratos", ["LEGALES/01 CONTRATOS", "LEGALES/OPS CONTRATOS"]],
  ["Adendas", ["LEGALES/02 ADENDAS"]],
  ["Actas de entrega", ["LEGALES/03 ACTAS DE ENTREGA", "LEGALES/04 ACTAS DE ENTREGA"]],
  ["Cuentas de cobro", ["LEGALES/04 CUENTAS DE COBRO", "LEGALES/05 CUENTAS DE COBRO", "LEGALES/CUENTAS DE COBRO"]],
  ["Facturación", ["LEGALES/05 FACTURACION"]],
];
const RAICES_LEGALES = LEGALES_CLIENTE.flatMap(([, c]) => c);
async function legalesCliente(at: string, encargoId: string) {
  const una = async (cands: string[]) => {
    for (const c of cands) {
      const r = await archivosEncargo(at, encargoId, [[c]]);
      if (!r.web) continue;   // esa carpeta no existe: se prueba la siguiente
      return { titulo: c.split("/").pop(), archivos: r.archivos.filter((a: any) => /\.pdf$/i.test(a.nombre) && !/XXXX/.test(a.ruta)).map(({ web: _w, ...a }: any) => a) };
    }
    return null;
  };
  // con el nombre de la carpeta tal cual está en OneDrive, en el orden de LEGALES
  return { secciones: (await Promise.all(LEGALES_CLIENTE.map(([, c]) => una(c)))).filter(Boolean) };
}
const CARPETAS_VISOR: Record<string, string[]> = { presupuesto: ["PRESUPUESTO"], gantt: ["PROGRAMACIÓN", "PROGRAMACION"] };
const PORTAL = "https://regenerativo.co/portal/";
const RAIZ = "REG";
const PROPUESTAS = "REG/REG  I  GESTION INTEGRAL/REG  I  PROPUESTAS";
// Plantilla de gestión documental de regenerativo (REG  I  GESTION INTEGRAL/REG  I  LIBRERIAS/REG_TEM DOCUMENTAL)
const ESTRUCTURA = [
  "ADMIN _ ASOCIADOS",   // contratos internos (contratistas, asociados, joint venture): el cliente no la ve (Andrés, 27 dic 2026)
  "COOR _ ADMIN", "COOR _ ADMIN/00 INFORMES ADMIN", "COOR _ OBRA", "COOR _ OBRA/00 INFORMES OBRA", "COOR _ OBRA/COOR _ PERSONAL",
  "COOR _ TÉCNICA", "COOR _ TÉCNICA/00 INFORMES TÉCNICOS", "COOR _ TÉCNICA/ARQ", "COOR _ TÉCNICA/MEP", "COOR _ TÉCNICA/STR",
  "DOC _ ENV", "DOC _ REC", "IMAGEN _ VISUAL",
  "LEGALES", "LEGALES/00 PROPUESTA", "LEGALES/01 CONTRATOS", "LEGALES/02 ADENDAS",
  "LEGALES/03 ACTAS DE ENTREGA", "LEGALES/04 CUENTAS DE COBRO", "LEGALES/05 FACTURACION",
  "PRESUPUESTO", "PRESUPUESTO/DOC _ CLIENTE", "PROGRAMACIÓN", "PROGRAMACIÓN/DOC _ CLIENTE", "ZL_OBSOLETOS",   // DOC _ CLIENTE: lo único que ve el cliente ahí (31 dic 2026)
];
const CARPETA_PROPUESTA = "LEGALES/00 PROPUESTA";
// Paquete de carpetas de proyecto: primero el de REG  I  GESTION DOCUMENTAL; si no está, el de LIBRERIAS; si tampoco, la lista fija ESTRUCTURA
const PLANTILLAS_CARPETAS = [`${GESTION}/REG_TEM DOCUMENTAL`, "REG/REG  I  GESTION INTEGRAL/REG  I  LIBRERIAS/REG_TEM DOCUMENTAL"];
const PLANTILLA = PLANTILLAS_CARPETAS[0];
async function raizPlantilla(at: string) {
  for (const r of PLANTILLAS_CARPETAS) { try { await graph(at, `/me/drive/root:/${enc(r)}?$select=id`); return r; } catch (_) { /* siguiente */ } }
  return null;
}
// Lee la plantilla viva de OneDrive: cualquier carpeta que se agregue allá se crea en los encargos nuevos
async function carpetasPlantilla(at: string, raiz: string, rel = "", out: string[] = []) {
  for (const h of await hijos(at, rel ? `${raiz}/${rel}` : raiz)) {
    if (!h.folder) continue;
    const r = rel ? `${rel}/${h.name}` : h.name;
    out.push(r);
    await carpetasPlantilla(at, raiz, r, out);
  }
  return out;
}
// El Excel interno del presupuesto (función presupuesto) no se muestra en el visor del cliente
const esInterno = (n: string) => /PRESUPUESTO INTERNO/i.test(n || "") || (/\.xlsx$/i.test(n || "") && /PPTO/i.test(n || ""));   // el Excel interno del presupuesto (PPTO INTERNO, PPTO OBRA, PPTO DISEÑO) no lo ve el cliente

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (c: unknown, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const URL_SB = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const REDIRECCION = `${URL_SB}/functions/v1/onedrive-conexion`;
const enc = (p: string) => p.split("/").map(encodeURIComponent).join("/");

async function token(form: Record<string, string>) {
  const r = await fetch(`https://login.microsoftonline.com/${TENANT}/oauth2/v2.0/token`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CLIENTE, client_secret: Deno.env.get("MS_CLIENT_SECRET") ?? "", scope: ALCANCE, ...form }),
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error_description || d.error || "Microsoft rechazó la conexión");
  return d;
}

// El permiso de Microsoft dura una hora: se guarda en memoria y se reusa (antes se pedía uno nuevo en cada consulta).
// Si llegan varias consultas a la vez mientras se pide, todas esperan el mismo.
let _acceso: { at: string; vence: number } | null = null;
let _pidiendo: Promise<string> | null = null;
const MEDIDA = { token: "" };
async function accesoGraph() {
  if (_acceso && _acceso.vence - Date.now() > 5 * 60 * 1000) { MEDIDA.token = "reusado"; return _acceso.at; }
  if (_pidiendo) return _pidiendo;
  const t0 = performance.now();
  _pidiendo = (async () => {
    const { data } = await admin.from("integraciones").select("refresh_token").eq("id", "onedrive").maybeSingle();
    if (!data?.refresh_token) throw new Error("OneDrive no está conectado. Conéctalo en Ajustes generales.");
    const t = await token({ grant_type: "refresh_token", refresh_token: data.refresh_token });
    if (t.refresh_token) await admin.from("integraciones").update({ refresh_token: t.refresh_token, actualizado: new Date().toISOString() }).eq("id", "onedrive");
    _acceso = { at: t.access_token as string, vence: Date.now() + (Number(t.expires_in) || 3600) * 1000 };
    MEDIDA.token = `nuevo ${Math.round(performance.now() - t0)}ms`;
    return _acceso.at;
  })();
  try { return await _pidiendo; } finally { _pidiendo = null; }
}

async function graph(at: string, ruta: string, init: RequestInit = {}) {
  const r = await fetch(`https://graph.microsoft.com/v1.0${ruta}`, { ...init, headers: { Authorization: `Bearer ${at}`, "Content-Type": "application/json", ...(init.headers || {}) } });
  if (r.status === 204) return null;
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && _acceso?.at === at) _acceso = null;   // permiso vencido o revocado: el siguiente pide uno nuevo
  if (!r.ok) { const e = new Error(d?.error?.message || `Graph ${r.status}`); (e as any).status = r.status; throw e; }
  return d;
}

async function asegurarCarpeta(at: string, ruta: string) {
  const partes = ruta.split("/"); const nombre = partes.pop()!; const padre = partes.join("/");
  try { return await graph(at, `/me/drive/root:/${enc(ruta)}`); } catch (_) { /* no existe */ }
  const destino = padre ? `/me/drive/root:/${enc(padre)}:/children` : `/me/drive/root/children`;
  return await graph(at, destino, { method: "POST", body: JSON.stringify({ name: nombre, folder: {}, "@microsoft.graph.conflictBehavior": "fail" }) });
}

async function despegar(at: string, encargoId: string) {
  const { data: e } = await admin.from("encargos").select("id,codigo,nombre").eq("id", encargoId).single();
  if (!e) throw new Error("Encargo no encontrado");
  const base = `${RAIZ}/${e.nombre.toUpperCase()}`;
  await asegurarCarpeta(at, base);
  let estructura = ESTRUCTURA;
  try { const raiz = await raizPlantilla(at); const p = raiz ? await carpetasPlantilla(at, raiz) : []; if (p.length) estructura = p; } catch (_) { /* si no se lee la plantilla, se usa la lista fija */ }
  // PRESUPUESTO y PROGRAMACIÓN no se crean al despegar: se crean al activarlas en el Inicio del encargo (Andrés, 23 dic 2026)
  estructura = estructura.filter((r) => !/^(PRESUPUESTO|PROGRAMACI[OÓ]N)(\/|$)/i.test(r));
  if (!estructura.includes("ADMIN _ ASOCIADOS")) estructura = ["ADMIN _ ASOCIADOS", ...estructura];   // siempre, aunque la plantilla viva no la tenga
  for (const sub of estructura) await asegurarCarpeta(at, `${base}/${sub}`);
  await admin.from("encargos").update({ onedrive_carpeta: base }).eq("id", e.id);
  // La propuesta aprobada se COPIA (el original queda en REG  I  PROPUESTAS):
  // LEGALES/00 PROPUESTA → Word y PDF sueltos · DOC _ ENV/AAAA MM DD _ PROPUESTA ECONÓMICA → solo el PDF
  const legales: string[] = []; let enviados: any = null;
  try {
    const ap = await propuestaAprobada(at, e.id);
    const dl = await asegurarCarpeta(at, `${base}/${CARPETA_PROPUESTA}`);
    if (ap.word) legales.push(await copiarItem(at, ap.word, dl.id));
    if (ap.pdf) legales.push(await copiarItem(at, ap.pdf, dl.id));
    else if (ap.word) { const n = await pdfDesdeWord(at, ap.word, dl.id); if (n) legales.push(n); }
    enviados = await propuestaEnviados(at, e.id, ap);
    if (ap.rut?.length) {
      const leg = await asegurarCarpeta(at, `${base}/LEGALES`);
      for (const x of ap.rut) { await graph(at, `/me/drive/items/${x.id}?@microsoft.graph.conflictBehavior=replace`, { method: "PATCH", body: JSON.stringify({ parentReference: { id: leg.id } }) }); legales.push(x.name); }
    }
  } catch (_) { /* no detiene el despegue */ }
  // El presupuesto interno ya no se crea al despegar: se crea al activar Presupuesto en el Inicio del encargo
  const presupuesto: string | null = null;
  return { carpeta: base, legales, enviados, presupuesto };
}

// Word y PDF de la propuesta aprobada (carpeta de la propuesta en REG  I  PROPUESTAS o donde indique archivo_ruta)
async function propuestaAprobada(at: string, encargoId: string) {
  const { data: e } = await admin.from("encargos").select("codigo").eq("id", encargoId).single();
  const { data: p } = await admin.from("propuestas").select("fecha_envio,archivo_ruta").eq("encargo_id", encargoId).maybeSingle();
  const archivos: any[] = [];
  const leer = async (ruta: string) => {
    for (const h of await hijos(at, ruta)) {
      if (h.file) archivos.push(h);
      else if (h.folder) for (const x of await hijos(at, `${ruta}/${h.name}`)) if (x.file) archivos.push(x);
    }
  };
  if (p?.archivo_ruta) { try { await leer(p.archivo_ruta.split("/").slice(0, -1).join("/")); } catch (_) { /* ruta vieja */ } }
  if (!archivos.length && e?.codigo) {
    for (const h of await hijos(at, PROPUESTAS)) {
      if (!h.name.toUpperCase().startsWith(e.codigo.toUpperCase())) continue;
      if (h.file) archivos.push(h); else await leer(`${PROPUESTAS}/${h.name}`);
    }
  }
  const rec = (l: any[]) => l.sort((a, b) => (b.lastModifiedDateTime || "").localeCompare(a.lastModifiedDateTime || ""))[0];
  const mejor = (l: any[]) => rec(l.filter((x) => /REGPE_|SCREG_|PROPUESTA/i.test(x.name))) || rec(l);
  return {
    fecha: p?.fecha_envio as string | null,
    pdf: mejor(archivos.filter((x) => /\.pdf$/i.test(x.name) && !esRut(x.name))),
    word: mejor(archivos.filter((x) => /\.docx?$/i.test(x.name))),
    rut: archivos.filter((x) => esRut(x.name)),
  };
}
// RUT del cliente: REG_RUT_NOMBRE DEL CLIENTE.pdf, en la carpeta de la propuesta; al despegar pasa a LEGALES del encargo
const esRut = (n: string) => /^REG_RUT_/i.test(n);
async function subirRutPropuesta(at: string, propuestaId: string, cliente: string, base64: string) {
  const { data: p } = await admin.from("propuestas").select("encargo_id").eq("id", propuestaId).single();
  if (p?.encargo_id) throw new Error("La propuesta ya despegó: el RUT va en LEGALES del encargo.");
  const carpeta = await carpetaDocs(at, propuestaId);
  const nombre = `${new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }).slice(2).replaceAll("-", "")}_REG_RUT_${String(cliente || "CLIENTE").replace(/[\\/:*?"<>|]/g, " ").replace(/\s+/g, " ").trim().toUpperCase()}.pdf`;
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${enc(`${carpeta}/${nombre}`)}:/content`, {
    method: "PUT", headers: { Authorization: `Bearer ${at}`, "Content-Type": "application/pdf" }, body: bytes,
  });
  const d = await r.json(); if (!r.ok) throw new Error(d?.error?.message || "No se pudo subir el RUT.");
  return { nombre, ruta: `${carpeta}/${nombre}`, web: d.webUrl };
}
async function copiarItem(at: string, item: any, destinoId: string) {
  await graph(at, `/me/drive/items/${item.id}/copy?@microsoft.graph.conflictBehavior=replace`, { method: "POST", body: JSON.stringify({ parentReference: { id: destinoId }, name: item.name }) });
  return item.name as string;
}
async function pdfDesdeWord(at: string, word: any, destinoId: string) {
  const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/items/${word.id}/content?format=pdf`, { headers: { Authorization: `Bearer ${at}` } });
  if (!r.ok) return null;
  const nombre = word.name.replace(/\.docx?$/i, ".pdf");
  const u = await fetch(`https://graph.microsoft.com/v1.0/me/drive/items/${destinoId}:/${encodeURIComponent(nombre)}:/content?@microsoft.graph.conflictBehavior=replace`, {
    method: "PUT", headers: { Authorization: `Bearer ${at}`, "Content-Type": "application/pdf" }, body: await r.arrayBuffer(),
  });
  return u.ok ? nombre : null;
}
// DOC _ ENV/"AAAA MM DD _ PROPUESTA ECONÓMICA" (fecha de envío de la propuesta) con solo el PDF aprobado
async function propuestaEnviados(at: string, encargoId: string, ap?: Awaited<ReturnType<typeof propuestaAprobada>>) {
  ap = ap || await propuestaAprobada(at, encargoId);
  const base = await baseEncargo(encargoId);
  const fecha = String(ap.fecha || new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" })).slice(2, 10).replaceAll("-", "");
  const env = (await primeraCarpeta(at, base, CARPETAS_CLIENTE)) || "DOC _ ENV";
  await asegurarCarpeta(at, `${base}/${env}`);
  const nombre = `${fecha}_PROPUESTA ECONÓMICA`;
  const destino = await asegurarCarpeta(at, `${base}/${env}/${nombre}`);
  const archivo = ap.pdf ? await copiarItem(at, ap.pdf, destino.id) : ap.word ? await pdfDesdeWord(at, ap.word, destino.id) : null;
  return { carpeta: `${env}/${nombre}`, archivo };
}

async function carpetaPropuesta(at: string, propuestaId: string) {
  const { data: p } = await admin.from("propuestas").select("*").eq("id", propuestaId).single();
  if (!p) throw new Error("Propuesta no encontrada");
  const ruta = `${PROPUESTAS}/${p.codigo.toUpperCase()}_${p.nombre.toUpperCase()}`;
  await asegurarCarpeta(at, ruta);
  // Propuesta nueva sin Word: se crea desde la plantilla de REG  I  GESTION DOCUMENTAL con sus [CAMPOS] llenos con los datos del portal
  if (!p.archivo_ruta) {
    const t = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${enc(`${GESTION}/${PLANTILLAS_REG.propuesta}`)}:/content`, { headers: { Authorization: `Bearer ${at}` } });
    if (t.ok) {
      const { data: c } = p.cliente_id ? await admin.from("clientes").select("*").eq("id", p.cliente_id).maybeSingle() : { data: null };
      const z = unzipSync(new Uint8Array(await t.arrayBuffer()));
      const textos: Record<string, string> = {}; for (const k of Object.keys(z)) if (/^word\/(document|header\d*|footer\d*)\.xml$/.test(k)) textos[k] = strFromU8(z[k]);
      for (const [k, v] of Object.entries(llenarDocx(textos, resolverComun(datosPropuesta(p, c || {}))))) z[k] = strToU8(v);
      const nombre = `${new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }).slice(2).replaceAll("-", "")}_${p.codigo.toUpperCase()}_${p.nombre.toUpperCase()}.docx`;
      const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${enc(`${ruta}/${nombre}`)}:/content?@microsoft.graph.conflictBehavior=fail`, {
        method: "PUT", headers: { Authorization: `Bearer ${at}`, "Content-Type": "application/octet-stream" }, body: zipSync(z),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok || r.status === 409) {   // 409: ya había un Word con ese nombre; se enlaza sin pisarlo
        await admin.from("propuestas").update({ archivo_ruta: `${ruta}/${nombre}`, archivo_web: d.webUrl, archivo_nombre: nombre }).eq("id", propuestaId);
        return { carpeta: ruta, ruta: `${ruta}/${nombre}`, word: true, llena: r.ok };
      }
    }
  }
  return { carpeta: ruta };
}

// Word de la propuesta ya creado: llena los [CAMPOS] que sigan entre corchetes con los datos actuales del portal (no toca lo ya escrito)
async function rellenarPropuesta(at: string, propuestaId: string) {
  const { data: p } = await admin.from("propuestas").select("*").eq("id", propuestaId).single();
  if (!p?.archivo_ruta) return { ok: true, cambios: 0 };
  const t = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${enc(p.archivo_ruta)}:/content`, { headers: { Authorization: `Bearer ${at}` } });
  if (!t.ok) throw new Error("No encontré el Word de la propuesta.");
  const { data: c } = p.cliente_id ? await admin.from("clientes").select("*").eq("id", p.cliente_id).maybeSingle() : { data: null };
  const z = unzipSync(new Uint8Array(await t.arrayBuffer()));
  const textos: Record<string, string> = {}; for (const k of Object.keys(z)) if (/^word\/(document|header\d*|footer\d*)\.xml$/.test(k)) textos[k] = strFromU8(z[k]);
  const listo = llenarDocx(textos, resolverComun(datosPropuesta(p, c || {})));
  if (!Object.keys(listo).length) return { ok: true, cambios: 0 };
  for (const [k, v] of Object.entries(listo)) z[k] = strToU8(v);
  const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${enc(p.archivo_ruta)}:/content?@microsoft.graph.conflictBehavior=replace`, {
    method: "PUT", headers: { Authorization: `Bearer ${at}`, "Content-Type": "application/octet-stream" }, body: zipSync(z) });
  if (!r.ok) throw new Error("No se pudo actualizar el Word de la propuesta.");
  return { ok: true, cambios: Object.keys(listo).length };
}

// Carpeta donde está el Word de la propuesta (o la carpeta por código si aún no tiene)
async function carpetaDocs(at: string, propuestaId: string) {
  const { data: p } = await admin.from("propuestas").select("archivo_ruta").eq("id", propuestaId).single();
  if (p?.archivo_ruta) return p.archivo_ruta.split("/").slice(0, -1).join("/");
  return (await carpetaPropuesta(at, propuestaId)).carpeta;
}

async function subirPropuesta(at: string, propuestaId: string, nombre: string, base64: string) {
  const carpeta = await carpetaDocs(at, propuestaId);
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${enc(`${carpeta}/${nombre}`)}:/content`, {
    method: "PUT", headers: { Authorization: `Bearer ${at}`, "Content-Type": "application/octet-stream" }, body: bytes,
  });
  const d = await r.json(); if (!r.ok) throw new Error(d?.error?.message || "No se pudo subir");
  await admin.from("propuestas").update({ archivo_ruta: `${carpeta}/${nombre}`, archivo_web: d.webUrl, archivo_nombre: nombre }).eq("id", propuestaId);
  return { ruta: `${carpeta}/${nombre}`, web: d.webUrl };
}

const b64 = (buf: ArrayBuffer) => { const b = new Uint8Array(buf); let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };

async function descargarPropuesta(at: string, propuestaId: string) {
  const { data: p } = await admin.from("propuestas").select("archivo_ruta").eq("id", propuestaId).single();
  if (!p?.archivo_ruta) throw new Error("Esta propuesta no tiene documento cargado.");
  const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${enc(p.archivo_ruta)}:/content`, { headers: { Authorization: `Bearer ${at}` } });
  if (!r.ok) throw new Error("No se pudo descargar el documento de OneDrive.");
  return { base64: b64(await r.arrayBuffer()), nombre: p.archivo_ruta.split("/").pop() };
}

// Documentos de la carpeta de la propuesta (Word, PDF, Excel)
async function archivosPropuesta(at: string, propuestaId: string) {
  const carpeta = await carpetaDocs(at, propuestaId);
  const d = await graph(at, `/me/drive/root:/${enc(carpeta)}:/children?$top=200&$select=name,file,webUrl,size,lastModifiedDateTime`);
  const archivos = (d?.value || []).filter((x: any) => x.file && /\.(docx?|pdf|xlsx?)$/i.test(x.name))
    .map((x: any) => ({ nombre: x.name, web: x.webUrl, tamano: x.size, fecha: x.lastModifiedDateTime }));
  return { carpeta, archivos };
}

// Descarga un documento de la carpeta de la propuesta; pdf=true convierte el Word a PDF
async function archivoPropuesta(at: string, propuestaId: string, nombre: string, pdf = false) {
  if (!nombre || nombre.includes("/")) throw new Error("Archivo no válido.");
  const carpeta = await carpetaDocs(at, propuestaId);
  const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${enc(`${carpeta}/${nombre}`)}:/content${pdf ? "?format=pdf" : ""}`, { headers: { Authorization: `Bearer ${at}` } });
  if (!r.ok) throw new Error(pdf ? "No se pudo convertir el Word a PDF." : "No se pudo descargar el archivo.");
  return { base64: b64(await r.arrayBuffer()), nombre: pdf ? nombre.replace(/\.docx?$/i, ".pdf") : nombre };
}

// Elimina una propuesta que no ha despegado: su carpeta en REG  I  PROPUESTAS va a la papelera de OneDrive (recuperable) y se borra del portal
async function eliminarPropuesta(at: string, propuestaId: string) {
  const { data: p } = await admin.from("propuestas").select("id,codigo,nombre,encargo_id,archivo_ruta").eq("id", propuestaId).single();
  if (!p) throw new Error("Propuesta no encontrada");
  if (p.encargo_id) throw new Error("Esta propuesta ya despegó y tiene un encargo: no se puede eliminar desde aquí.");
  const carpeta = p.archivo_ruta ? p.archivo_ruta.split("/").slice(0, -1).join("/") : `${PROPUESTAS}/${p.codigo.toUpperCase()}_${p.nombre.toUpperCase()}`;
  const nombre = carpeta.split("/").pop() || "";
  let borrada: string | null = null;
  // Solo se borra una carpeta propia de la propuesta: dentro de REG  I  PROPUESTAS y con nombre que empieza por su código
  if (carpeta.startsWith(PROPUESTAS + "/") && carpeta.split("/").length === PROPUESTAS.split("/").length + 1 && nombre.toUpperCase().startsWith(p.codigo.toUpperCase())) {
    try {
      const it = await graph(at, `/me/drive/root:/${enc(carpeta)}?$select=id`);
      await graph(at, `/me/drive/items/${it.id}`, { method: "DELETE" });
      borrada = carpeta;
    } catch (e) { if ((e as any).status !== 404) throw e; }
  }
  const { error } = await admin.from("propuestas").delete().eq("id", p.id);
  if (error) throw new Error(error.message);
  return { carpeta: borrada };
}

// Documentos de una carpeta del encargo (incluye un nivel de subcarpetas), para verlos desde el portal
const _bases = new Map<string, { b: string; t: number }>();   // la carpeta de cada encargo, recordada 1 minuto
async function baseEncargo(encargoId: string) {
  const c = _bases.get(encargoId); if (c && Date.now() - c.t < 60000) return c.b;
  const { data: e } = await admin.from("encargos").select("nombre,onedrive_carpeta").eq("id", encargoId).single();
  if (!e) throw new Error("Encargo no encontrado");
  const b = e.onedrive_carpeta || `${RAIZ}/${e.nombre.toUpperCase()}`;
  _bases.set(encargoId, { b, t: Date.now() }); return b;
}
const rutaSegura = (r: string) => { if (!r || r.split("/").some((x) => x === ".." || x === "")) throw new Error("Ruta no válida."); return r; };

// Fuentes de un módulo: lista de grupos; de cada grupo se usa la primera carpeta que exista (plantilla nueva o nombres viejos).
// "RUTA#0" = solo los archivos sueltos de esa carpeta (sin subcarpetas).
type Fuente = string[];
async function hijos(at: string, ruta: string) {
  const sel = "$top=200&$select=id,name,file,folder,webUrl,size,lastModifiedDateTime";
  return (await graph(at, `/me/drive/root:/${enc(ruta)}:/children?${sel}`))?.value || [];
}
// Las subcarpetas se leen todas a la vez (antes una detrás de otra)
async function recorrer(at: string, base: string, rel: string, prof: number, out: any[], lista?: any[]) {
  const subs: Promise<void>[] = [];
  for (const h of lista ?? await hijos(at, `${base}/${rel}`)) {
    const r = `${rel}/${h.name}`;
    if (h.file) out.push({ nombre: h.name, carpeta: rel, ruta: r, web: h.webUrl, fecha: h.lastModifiedDateTime });
    else if (h.folder && prof > 0 && h.folder.childCount !== 0) subs.push(recorrer(at, base, r, prof - 1, out));
  }
  await Promise.all(subs);
}
// Carpeta con nombre viejo (propuesta de Figma «Vincular carpeta», 27 dic 2026): si ninguno de los nombres conocidos existe, cuenta
// la carpeta del mismo nivel cuyo nombre lleva las mismas palabras (COORDINACION _ OBRA = COOR _ OBRA, 01. CONTRATOS = 01 CONTRATOS),
// sin renombrarla en OneDrive. Solo es un respaldo: si existe el nombre de la plantilla, gana siempre ese.
const SINONIMOS: Record<string, string> = { COORDINACION: "COOR", ADMINISTRATIVA: "ADMIN", ADMINISTRACION: "ADMIN", TECNICA: "TECNICA", TECNICO: "TECNICA", TECNICOS: "TECNICA", ENVIADOS: "ENV", RECIBIDOS: "REC", DOCUMENTOS: "DOC", PROGRAMACION: "PROGRAMACION", CRONOGRAMA: "PROGRAMACION" };
const palabras = (n: string) => new Set(n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().split(/[^A-Z0-9]+/).filter((w) => w && !/^\d+$/.test(w)).map((w) => SINONIMOS[w] || w));
async function carpetaParecida(at: string, base: string, ruta: string): Promise<string | null> {
  const partes = ruta.split("/"); const nombre = partes.pop()!; const padre = partes.join("/");
  const quiere = palabras(nombre); if (!quiere.size) return null;
  let l: any[]; try { l = await hijos(at, padre ? `${base}/${padre}` : base); } catch (_) { return null; }
  const x = (l || []).find((h: any) => h.folder && !/^ZL_|OBSOLETO/i.test(h.name) && [...quiere].every((w) => palabras(h.name).has(w)));
  return x ? (padre ? `${padre}/${x.name}` : x.name) : null;
}
async function archivosEncargo(at: string, encargoId: string, fuentes: Fuente[] | string) {
  const base = await baseEncargo(encargoId);
  const grupos: Fuente[] = typeof fuentes === "string" ? [[fuentes]] : fuentes;
  // cada grupo a la vez; dentro del grupo, la primera carpeta que exista (la carpeta y su contenido se piden juntos);
  // si no existe ninguna, la del mismo nivel con las mismas palabras en el nombre
  const leerGrupo = async (g: Fuente) => {
    const r = await leerCands(g);
    if (r) return r;
    const [r0, p0] = g[0].split("#"); const par = await carpetaParecida(at, base, rutaSegura(r0));
    return par ? leerCands([p0 ? `${par}#${p0}` : par]) : null;
  };
  const leerCands = async (g: Fuente) => {
    for (const cand of g) {
      const [ruta, p] = cand.split("#"); rutaSegura(ruta);
      let it, l; try { [it, l] = await Promise.all([graph(at, `/me/drive/root:/${enc(`${base}/${ruta}`)}?$select=webUrl,folder`), hijos(at, `${base}/${ruta}`)]); } catch (_) { continue; }
      const out: any[] = []; await recorrer(at, base, ruta, p === "0" ? 0 : 3, out, l);
      return { web: it.webUrl as string, out };
    }
    return null;
  };
  const res = await Promise.all(grupos.map(leerGrupo));
  const archivos = res.flatMap((r) => r?.out || []);
  const web = res.find((r) => r)?.web || null;
  archivos.sort((a, b) => (b.fecha || "").localeCompare(a.fecha || ""));
  return { web, archivos };
}

// Cuántos archivos tiene cada módulo (para mostrar solo los módulos con datos)
async function conteosEncargo(at: string, encargoId: string, modulos: Record<string, Fuente[]>) {
  const base = await baseEncargo(encargoId);
  const contarGrupo = async (g: Fuente): Promise<number> => {
    for (const cand of g) {
      const [ruta, p] = cand.split("#");
      let it; try { it = await graph(at, `/me/drive/root:/${enc(`${base}/${ruta}`)}?$select=folder`); } catch (_) { continue; }
      return p === "0" ? (await hijos(at, `${base}/${ruta}`)).filter((x: any) => x.file).length : (it.folder?.childCount || 0);
    }
    const [r0, p0] = g[0].split("#"); const par = await carpetaParecida(at, base, r0);   // carpeta con nombre viejo
    if (!par) return 0;
    try { const it = await graph(at, `/me/drive/root:/${enc(`${base}/${par}`)}?$select=folder`); return p0 === "0" ? (await hijos(at, `${base}/${par}`)).filter((x: any) => x.file).length : (it.folder?.childCount || 0); } catch (_) { return 0; }
  };
  const pares = await Promise.all(Object.entries(modulos).map(async ([m, grupos]) => [m, (await Promise.all(grupos.map(contarGrupo))).reduce((a, b) => a + b, 0)] as const));
  return Object.fromEntries(pares);
}

// Explorador de carpetas (del encargo o de toda la carpeta REG)
async function explorarEn(at: string, base: string, ruta = "") {
  if (ruta) rutaSegura(ruta);
  const sel = "$top=200&$select=name,file,folder,webUrl,size,lastModifiedDateTime";
  const camino = enc(ruta ? `${base}/${ruta}` : base);
  // la carpeta y su contenido se piden a la vez (antes uno detrás del otro)
  const [raiz, lista] = await Promise.all([graph(at, `/me/drive/root:/${camino}?$select=webUrl`), graph(at, `/me/drive/root:/${camino}:/children?${sel}`)]);
  const l = lista?.value || [];
  const items = l.map((x: any) => ({ nombre: x.name, carpeta: !!x.folder, n: x.folder?.childCount ?? null, web: x.webUrl, fecha: x.lastModifiedDateTime, tamano: x.size }))
    .sort((a: any, b: any) => (Number(b.carpeta) - Number(a.carpeta)) || a.nombre.localeCompare(b.nombre));
  return { web: raiz.webUrl, base, items };
}
const explorar = async (at: string, encargoId: string, ruta = "") => explorarEn(at, await baseEncargo(encargoId), ruta);
async function descargarEn(at: string, ruta: string, pdf = false) {
  const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${enc(ruta)}:/content${pdf ? "?format=pdf" : ""}`, { headers: { Authorization: `Bearer ${at}` } });
  if (!r.ok) throw new Error(pdf ? "No se pudo convertir a PDF." : "No se pudo descargar el archivo.");
  const nombre = ruta.split("/").pop()!;
  return { base64: b64(await r.arrayBuffer()), nombre: pdf ? nombre.replace(/\.[^.]+$/, ".pdf") : nombre };
}

async function archivoEncargo(at: string, encargoId: string, carpeta: string, ruta: string, pdf = false) {
  const base = `${await baseEncargo(encargoId)}/${carpeta ? rutaSegura(carpeta) + "/" : ""}${rutaSegura(ruta)}`;
  const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${enc(base)}:/content${pdf ? "?format=pdf" : ""}`, { headers: { Authorization: `Bearer ${at}` } });
  if (!r.ok) throw new Error(pdf ? "No se pudo convertir a PDF." : "No se pudo descargar el archivo.");
  const nombre = ruta.split("/").pop()!;
  return { base64: b64(await r.arrayBuffer()), nombre: pdf ? nombre.replace(/\.[^.]+$/, ".pdf") : nombre };
}

async function subir(at: string, encargoId: string, carpeta: string, nombre: string, base64: string) {
  const { data: e } = await admin.from("encargos").select("nombre,onedrive_carpeta").eq("id", encargoId).single();
  const base = e?.onedrive_carpeta || `${RAIZ}/${e?.nombre.toUpperCase()}`;
  await asegurarCarpeta(at, base);
  await asegurarCarpeta(at, `${base}/${carpeta}`);
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${enc(`${base}/${carpeta}/${nombre}`)}:/content`, {
    method: "PUT", headers: { Authorization: `Bearer ${at}`, "Content-Type": "application/octet-stream" }, body: bytes,
  });
  const d = await r.json(); if (!r.ok) throw new Error(d?.error?.message || "No se pudo subir");
  return { ruta: `${base}/${carpeta}/${nombre}`, web: d.webUrl };
}

// Aviso por correo de un comentario o duda de cliente a proyectos@regenerativo.co
// Membrete de los correos: encabezado y pie van como imagen (Stolzl se ve igual en cualquier correo); el texto en Metronic Pro con Arial de respaldo.
const MEMB = "https://regenerativo.co/portal/assets/correo";
// Membrete: uno solo para todo el portal, en ../_shared/correo.ts
const CEJA = (t: string) => `<p style="margin:0 0 6px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#7A7A7A">${t}</p>`;
const BOTON = (url: string) => `<p style="margin:24px 0"><a href="${url}" style="display:inline-block;background:#1D1D1B;color:#fff;text-decoration:none;border-radius:999px;padding:11px 22px;font-size:14px">Ver en el portal</a></p>`;
const NOTA = `<p style="margin:0;color:#7A7A7A;font-size:12px">Entra en la pestaña Clientes con el nombre del encargo y tu contraseña.</p>`;
async function avisoComentario(id: string) {
  const { data: c } = await admin.from("comentarios").select("id,texto,tipo,autor_nombre,avisado,creado,encargo:encargos(nombre,codigo)").eq("id", id).single();
  if (!c) throw new Error("Comentario no encontrado.");
  if (c.avisado) return { enviado: true, ya: true };
  const { data: ig } = await admin.from("integraciones").select("refresh_token").eq("id", "onedrive").maybeSingle();
  if (!ig?.refresh_token) return { enviado: false, motivo: "OneDrive no está conectado." };
  let at: string;
  try {
    const t = await token({ grant_type: "refresh_token", refresh_token: ig.refresh_token, scope: "offline_access Mail.Send" });
    at = t.access_token;
  } catch (_) { return { enviado: false, motivo: "Falta el permiso para enviar correos: reconecta OneDrive en Ajustes." }; }
  const e: any = c.encargo || {};
  const esc = (s: string) => (s || "").replace(/[&<>]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" } as any)[x]);
  const html = membrete(`${CEJA(`${c.tipo === "duda" ? "Duda" : "Comentario"} de cliente`)}
    <h2 style="margin:0 0 6px;font-weight:400;font-size:22px;line-height:1.3">${esc(e.nombre)}</h2>
    <p style="color:#7A7A7A;margin:0 0 18px">${esc(c.autor_nombre || "Cliente")} · ${new Date(c.creado).toLocaleString("es-CO", { timeZone: "America/Bogota" })}</p>
    <p style="font-size:16px;line-height:1.5;border-top:1px dotted #CFCFCF;border-bottom:1px dotted #CFCFCF;padding:12px 0">${esc(c.texto).replace(/\n/g, "<br>")}</p>
    <p style="margin:24px 0"><a href="${PORTAL}#/encargos" style="display:inline-block;background:#1D1D1B;color:#fff;text-decoration:none;border-radius:999px;padding:11px 22px;font-size:14px">Responder en el portal</a></p>`);
  const r = await fetch("https://graph.microsoft.com/v1.0/me/sendMail", {
    method: "POST", headers: { Authorization: `Bearer ${at}`, "Content-Type": "application/json" },
    body: JSON.stringify({ message: { subject: `${c.tipo === "duda" ? "Duda" : "Comentario"} de cliente · ${e.nombre}`, body: { contentType: "HTML", content: html }, toRecipients: [{ emailAddress: { address: CORREO_PROYECTOS } }] }, saveToSentItems: false }),
  });
  if (!r.ok) return { enviado: false, motivo: "No se pudo enviar el correo." };
  await admin.from("comentarios").update({ avisado: new Date().toISOString() }).eq("id", id);
  return { enviado: true };
}

async function correoProyectos(asunto: string, html: string) {
  const { data: ig } = await admin.from("integraciones").select("refresh_token").eq("id", "onedrive").maybeSingle();
  if (!ig?.refresh_token) return false;
  try {
    const t = await token({ grant_type: "refresh_token", refresh_token: ig.refresh_token, scope: "offline_access Mail.Send" });
    const r = await fetch("https://graph.microsoft.com/v1.0/me/sendMail", {
      method: "POST", headers: { Authorization: `Bearer ${t.access_token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ message: { subject: asunto, body: { contentType: "HTML", content: html }, toRecipients: [{ emailAddress: { address: CORREO_PROYECTOS } }] }, saveToSentItems: false }),
    });
    return r.ok;
  } catch (_) { return false; }
}
const escH = (s: string) => (s || "").replace(/[&<>]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" } as any)[x]);
async function avisoCliente(encargoId: string, accion: string, archivo: string, web = "") {
  const { data: e } = await admin.from("encargos").select("nombre").eq("id", encargoId).maybeSingle();
  const cuando = new Date().toLocaleString("es-CO", { timeZone: "America/Bogota" });
  const html = membrete(`${CEJA(escH(accion))}
    <h2 style="margin:0 0 6px;font-weight:400;font-size:22px;line-height:1.3">${escH(e?.nombre || "")}</h2>
    <p style="color:#7A7A7A;margin:0 0 18px">${cuando}</p>
    <p style="font-size:16px;line-height:1.5;border-top:1px dotted #CFCFCF;border-bottom:1px dotted #CFCFCF;padding:12px 0">${escH(archivo)}</p>${web ? `<p style="margin:22px 0 0"><a href="${escH(web)}" style="display:inline-block;background:#1D1D1B;color:#fff;text-decoration:none;border-radius:999px;padding:11px 22px;font-size:14px">Abrir en OneDrive</a></p>` : ""}`);
  return correoProyectos(`${accion} · ${e?.nombre || ""}`, html);
}
// ---- Avisos al cliente por correo (desde la cuenta de regenerativo) ----
async function tokenCorreo() {
  const { data: ig } = await admin.from("integraciones").select("refresh_token").eq("id", "onedrive").maybeSingle();
  if (!ig?.refresh_token) throw new Error("OneDrive no está conectado.");
  const t = await token({ grant_type: "refresh_token", refresh_token: ig.refresh_token, scope: "offline_access Mail.Send" });
  return t.access_token as string;
}
async function correosCliente(encargoId: string): Promise<string[]> {
  const { data: e } = await admin.from("encargos").select("estado,activo_cliente,cliente:clientes(email)").eq("id", encargoId).maybeSingle();
  if ((e as any)?.estado === "cerrado" || (e as any)?.activo_cliente === false) return [];   // sin activar para el cliente o cancelado: no le llega nada
  const raw = String((e as any)?.cliente?.email || "");
  return raw.split(/[,;\s]+/).map((x) => x.trim().toLowerCase()).filter((x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));
}
function plantillaCliente(ceja: string, titulo: string, cuerpo: string) {
  return membrete(`${CEJA(escH(ceja))}<h2 style="margin:0 0 18px;font-weight:400;font-size:22px;line-height:1.3">${escH(titulo)}</h2>${cuerpo}${BOTON(PORTAL)}${NOTA}`);
}
async function enviarCorreo(at: string, para: string[], asunto: string, html: string) {
  const r = await fetch("https://graph.microsoft.com/v1.0/me/sendMail", {
    method: "POST", headers: { Authorization: `Bearer ${at}`, "Content-Type": "application/json" },
    body: JSON.stringify({ message: { subject: asunto, body: { contentType: "HTML", content: html }, toRecipients: para.map((a) => ({ emailAddress: { address: a } })) }, saveToSentItems: true }),
  });
  return r.ok;
}
// Cada hora: documentos nuevos en DOC _ ENV de cada encargo → correo al cliente. La primera vez solo toma la línea base.
async function revisarEnvios() {
  // Apagado (Andrés, 31 dic 2026): ya no salen avisos de cada hora; el cliente recibe un resumen semanal los domingos (avisos-cliente)
  if (Date.now() > 0) return { omitido: "Los avisos de cada hora se apagaron: el resumen semanal de los domingos los reemplaza." } as any;
  const at = await accesoGraph();
  let atCorreo: string | null = null;
  const { data: encs } = await admin.from("encargos").select("id,nombre,docs_avisados,onedrive_carpeta").not("onedrive_carpeta", "is", null).neq("estado", "cerrado");
  const res: any[] = [];
  for (const e of encs || []) {
    let lista: any[];
    try { lista = (await archivosEncargo(at, e.id, [CARPETAS_CLIENTE])).archivos.filter((a: any) => !/XXXX/.test(a.ruta)); } catch (_) { continue; }
    const rutas = lista.map((a: any) => a.ruta);
    const antes: string[] | null = Array.isArray(e.docs_avisados) ? e.docs_avisados : null;
    const nuevos = antes ? lista.filter((a: any) => !antes.includes(a.ruta)) : [];
    let enviado = false;
    if (nuevos.length) {
      const para = await correosCliente(e.id);
      if (para.length) {
        atCorreo = atCorreo || await tokenCorreo();
        const items = nuevos.map((a: any) => `<li style="padding:9px 0;border-bottom:1px dotted #CFCFCF">${escH(a.nombre)}</li>`).join("");
        const html = plantillaCliente("Nuevos documentos", e.nombre,
          `<p style="font-size:15px;line-height:1.5">Hola, te compartimos ${nuevos.length === 1 ? "un documento nuevo" : nuevos.length + " documentos nuevos"} del proyecto:</p>
           <ul style="list-style:none;margin:0;padding:0;font-size:15px;line-height:1.5;max-width:520px;border-top:1px dotted #CFCFCF">${items}</ul>`);
        enviado = await enviarCorreo(atCorreo, para, `${nuevos.length === 1 ? "Nuevo documento" : "Nuevos documentos"} · ${e.nombre}`, html);
        if (!enviado) continue;   // se reintenta en la próxima revisión
      }
    }
    if (!antes || nuevos.length || rutas.length !== antes.length) await admin.from("encargos").update({ docs_avisados: rutas }).eq("id", e.id);
    res.push({ encargo: e.nombre, base: !antes, nuevos: nuevos.length, enviado });
  }
  return { revisados: res.length, detalle: res };
}
// Cuando regenerativo responde una duda o comentario del cliente
async function avisoRespuesta(id: string) {
  const { data: c } = await admin.from("comentarios").select("id,texto,respuesta,respuesta_avisada,encargo_id,encargo:encargos(nombre)").eq("id", id).single();
  if (!c?.respuesta) return { enviado: false, motivo: "Sin respuesta." };
  if (c.respuesta_avisada) return { enviado: true, ya: true };
  const para = await correosCliente(c.encargo_id);
  if (!para.length) return { enviado: false, motivo: "El cliente no tiene correo para avisos (Ajustes del encargo)." };
  const at = await tokenCorreo();
  const nombre = (c as any).encargo?.nombre || "";
  const html = plantillaCliente("Respuesta de regenerativo", nombre,
    `<p style="color:#7A7A7A;margin:0 0 6px">Tu mensaje</p><p style="font-size:15px;line-height:1.5;margin:0 0 16px">${escH(c.texto).replace(/\n/g, "<br>")}</p>
     <p style="color:#7A7A7A;margin:0 0 6px">Respuesta</p><p style="font-size:16px;line-height:1.5;border-top:1px dotted #CFCFCF;border-bottom:1px dotted #CFCFCF;padding:12px 0;margin:0">${escH(c.respuesta).replace(/\n/g, "<br>")}</p>`);
  const ok = await enviarCorreo(at, para, `regenerativo respondió · ${nombre}`, html);
  if (ok) await admin.from("comentarios").update({ respuesta_avisada: new Date().toISOString() }).eq("id", id);
  return { enviado: ok };
}
async function primeraCarpeta(at: string, base: string, opciones: string[]) {
  for (const c of opciones) {
    try { await graph(at, `/me/drive/root:/${enc(`${base}/${c}`)}?$select=id`); return c; } catch (_) { /* siguiente */ }
  }
  return null;
}
async function visorCarpeta(at: string, encargoId: string, modulo: string, tipo = "obra") {
  const base = await baseEncargo(encargoId);
  let carpeta = await primeraCarpeta(at, base, CARPETAS_VISOR[modulo] || []);
  if (!carpeta) return { archivo: null };
  const sel = "$top=200&$select=id,name,file,webUrl,size,lastModifiedDateTime";
  // Programación tiene dos Excel REGCRO: el de diseño (…_CRONOGRAMA DE DISEÑO) y el de obra; cada uno se abre con su tipo
  const delTipo = (n: string) => modulo !== "gantt" || !/\.xlsx$/i.test(n) || (/CRO(NOGRAMA DE)? DISE(Ñ|N)O/i.test(n) ? "diseno" : "obra") === tipo;
  const peso = (n: string) => modulo === "gantt" ? (/\.xlsx$/i.test(n) ? 0 : /\.pdf$/i.test(n) ? 1 : 2) : (/\.pdf$/i.test(n) ? 0 : /\.xlsx?$/i.test(n) ? 1 : 2);
  const lista = async (c: string) => {
    const l = ((await graph(at, `/me/drive/root:/${enc(`${base}/${c}`)}:/children?${sel}`).catch(() => null))?.value || []).filter((x: any) => x.file && !esInterno(x.name) && !/^ZL_/i.test(x.name) && delTipo(x.name));
    l.sort((a: any, b: any) => (peso(a.name) - peso(b.name)) || (b.lastModifiedDateTime > a.lastModifiedDateTime ? 1 : -1));
    return l.find((x: any) => peso(x.name) < 2) || l[0];
  };
  // Cada fase en su carpeta (30 dic 2026): primero FASE DISEÑO / FASE OBRA; lo suelto de antes, si no hay nada ahí
  const fase = `${carpeta}/${tipo === "diseno" ? "FASE DISEÑO" : "FASE OBRA"}`;
  let f = await lista(fase);
  if (f) carpeta = fase; else f = await lista(carpeta);
  if (!f) return { archivo: null, carpeta };
  let vista = "";
  try { vista = (await graph(at, `/me/drive/items/${f.id}/preview`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }))?.getUrl || ""; } catch (_) { /* sin vista previa */ }
  return { carpeta, archivo: { nombre: f.name, fecha: f.lastModifiedDateTime, web: f.webUrl, vista, ruta: f.name } };
}

// ---------------- Cronograma (Gantt) ⇄ Excel de la carpeta PROGRAMACIÓN ----------------
// Escribe en el Excel del encargo (plantilla REG_TEM DOCUMENTAL/PROGRAMACIÓN) lo que hay en el portal:
// datos generales, actividades (máx. 15) y responsables. Solo celdas de entrada: las fórmulas y la gráfica del Excel se recalculan solas.
const DIAS_TXT: Record<string, string> = { lv: "Lunes a viernes", ls: "Lunes a sábado", todos: "Todos los días" };
const serial = (f: string | null) => { if (!f) return ""; const [y, m, d] = f.slice(0, 10).split("-").map(Number); return (Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 864e5; };
async function excelCronograma(at: string, encargoId: string, crear: boolean) {
  const base = await baseEncargo(encargoId);
  let carpeta = await primeraCarpeta(at, base, CARPETAS_VISOR.gantt);
  if (!carpeta) { if (!crear) return null; await asegurarCarpeta(at, base); carpeta = "PROGRAMACIÓN"; await asegurarCarpeta(at, `${base}/${carpeta}`); }
  const l = ((await graph(at, `/me/drive/root:/${enc(`${base}/${carpeta}`)}:/children?$top=200&$select=id,name,file,webUrl,lastModifiedDateTime`))?.value || [])
    .filter((x: any) => x.file && /\.xlsx$/i.test(x.name)).sort((a: any, b: any) => (b.lastModifiedDateTime > a.lastModifiedDateTime ? 1 : -1));
  if (l[0]) return { item: l[0], carpeta };
  if (!crear) return null;
  let pl: any = null;
  // La plantilla REGCRO va en REG  I  GESTION DOCUMENTAL con las demás (1 ene 2027); antes estaba en REG_TEM DOCUMENTAL/PROGRAMACIÓN
  for (const c of [GESTION, ...PLANTILLAS_CARPETAS.map((r) => `${r}/PROGRAMACIÓN`)]) {
    try { pl = ((await graph(at, `/me/drive/root:/${enc(c)}:/children?$top=200&$select=id,name,file`))?.value || []).find((x: any) => x.file && /^REGCRO_.*PLANTILLA.*\.xlsx$/i.test(x.name)); } catch (_) { /* siguiente */ }
    if (pl) break;
  }
  if (!pl) throw new Error("No encontré la plantilla REGCRO del cronograma en REG  I  GESTION DOCUMENTAL.");
  const bin = await fetch(`https://graph.microsoft.com/v1.0/me/drive/items/${pl.id}/content`, { headers: { Authorization: `Bearer ${at}` } });
  if (!bin.ok) throw new Error("No se pudo leer la plantilla del cronograma.");
  const { data: e } = await admin.from("encargos").select("codigo,nombre").eq("id", encargoId).single();
  const nombre = `${new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }).slice(2).replaceAll("-", "")}_${e?.codigo || "REGPE_2XXXX"}_${String(e?.nombre || "").replace(/^\d{2}\s+I\s+/i, "").toUpperCase()}_CRONOGRAMA.xlsx`.replace(/[\\/:*?"<>|]/g, " ");
  const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${enc(`${base}/${carpeta}/${nombre}`)}:/content`, {
    method: "PUT", headers: { Authorization: `Bearer ${at}`, "Content-Type": "application/octet-stream" }, body: await bin.arrayBuffer(),
  });
  const d = await r.json(); if (!r.ok) throw new Error(d?.error?.message || "No se pudo crear el Excel del cronograma.");
  return { item: d, carpeta };
}
async function ganttExcel(at: string, encargoId: string, crear = false) {
  const x = await excelCronograma(at, encargoId, crear);
  if (!x) return { archivo: null };
  const [{ data: e }, { data: resp }, { data: tareas }] = await Promise.all([
    admin.from("encargos").select("codigo,nombre,direccion,ciudad,inicio,fin,dias_trabajo,cliente:clientes(nombre)").eq("id", encargoId).single(),
    admin.from("encargo_responsables").select("id,numero,nombre,cargo").eq("encargo_id", encargoId).order("numero"),
    admin.from("gantt_tareas").select("*").eq("encargo_id", encargoId).order("orden"),
  ]);
  if ((tareas || []).length > 15) throw new Error("El Excel del cronograma tiene 15 filas de actividades; el encargo tiene " + tareas!.length + ".");
  if ((resp || []).length > 10) throw new Error("El Excel del cronograma tiene 10 filas de responsables.");
  const num = new Map((resp || []).map((r: any) => [r.id, r.numero]));
  const n = (tareas || []).length;
  const fila = (i: number) => (tareas || [])[i];
  const col = (f: (t: any) => unknown, ancho = 1) => Array.from({ length: 15 }, (_, i) => { const t = fila(i); return t ? ([] as unknown[]).concat(f(t)) : Array(ancho).fill(""); });
  const ses = await graph(at, `/me/drive/items/${x.item.id}/workbook/createSession`, { method: "POST", body: JSON.stringify({ persistChanges: true }) });
  const h = { "workbook-session-id": ses.id };
  const poner = (dir: string, values: unknown[][]) => graph(at, `/me/drive/items/${x.item.id}/workbook/worksheets('GANTT')/range(address='${dir}')`, { method: "PATCH", headers: h, body: JSON.stringify({ values }) });
  try {
    const ubic = [e?.direccion, e?.ciudad].filter(Boolean).join(", ");
    await poner("D4:D7", [[e?.nombre || "XXX"], [e?.codigo || "REGPE_2XXXX"], [(e as any)?.cliente?.nombre || "XXX"], [ubic || "XXX"]]);
    await poner("J5:J7", [[serial(e?.inicio)], [serial(e?.fin)], [DIAS_TXT[e?.dias_trabajo || "ls"] || "Lunes a sábado"]]);
    await poner("C13:D27", col((t) => [t.nombre, num.get(t.responsable_id) ?? ""], 2));
    await poner("F13:H27", col((t) => [t.peso_manual != null ? Number(t.peso_manual) : (n ? 1 / n : ""), serial(t.inicio_esperado), t.dias_esperados ?? ""], 3));
    await poner("J13:K27", col((t) => [serial(t.inicio_real), serial(t.fin_real)], 2));
    await poner("M13:M27", col((t) => [Number(t.avance) || 0]));
    await poner("C35:D44", Array.from({ length: 10 }, (_, i) => { const r = (resp || [])[i]; return r ? [r.nombre, r.cargo || ""] : ["", ""]; }));
  } finally {
    await graph(at, `/me/drive/items/${x.item.id}/workbook/closeSession`, { method: "POST", headers: h, body: "{}" }).catch(() => {});
  }
  return { archivo: { nombre: x.item.name, web: x.item.webUrl, carpeta: x.carpeta } };
}
async function subirRecibido(at: string, encargoId: string, nombre: string, base64: string) {
  const base = await baseEncargo(encargoId);
  const carpeta = (await primeraCarpeta(at, base, CARPETAS_RECIBIDOS)) || "DOC _ REC";
  const limpio = nombre.replace(/[\\/:*?"<>|#%]/g, " ").trim().slice(0, 180) || "archivo";
  const bin = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  if (bin.length > 60e6) throw new Error("El archivo supera 60 MB.");
  const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${enc(`${base}/${carpeta}/${limpio}`)}:/content?@microsoft.graph.conflictBehavior=rename`, {
    method: "PUT", headers: { Authorization: `Bearer ${at}`, "Content-Type": "application/octet-stream" }, body: bin,
  });
  if (!r.ok) throw new Error("No se pudo subir el archivo.");
  const d = await r.json();
  return { ok: true, nombre: d.name, web: d.webUrl as string };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return servir(req);
  const t0 = performance.now(); MEDIDA.token = "";
  const r = await servir(req);
  console.log(`MEDIDA ${Math.round(performance.now() - t0)}ms · permiso ${MEDIDA.token || "-"}`);
  return r;
});
async function servir(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const u = new URL(req.url);

  // Regreso de Microsoft
  if (req.method === "GET") {
    const code = u.searchParams.get("code"), estado = u.searchParams.get("state");
    const volver = (r: string) => Response.redirect(`${PORTAL}#/ajustes?onedrive=${r}`, 302);
    if (!code || !estado) return volver("error");
    const { data: st } = await admin.from("oauth_estados").delete().eq("estado", estado).select().maybeSingle();
    if (!st || Date.now() - new Date(st.creado).getTime() > 15 * 60 * 1000) return volver("expirado");
    try {
      const t = await token({ grant_type: "authorization_code", code, redirect_uri: REDIRECCION });
      const yo = await graph(t.access_token, "/me?$select=userPrincipalName");
      await admin.from("integraciones").upsert({ id: "onedrive", refresh_token: t.refresh_token, cuenta: yo.userPrincipalName, actualizado: new Date().toISOString() });
      _acceso = null;   // cuenta reconectada: no se reusa el permiso anterior
      return volver("ok");
    } catch (_) { return volver("error"); }
  }

  // Acciones del portal (solo administración)
  try {
    const usuario = createClient(URL_SB, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: esAdmin } = await usuario.rpc("es_admin");
    const b = await req.json();
    if (b.accion === "revisar_envios") {
      const { data: k } = await admin.from("integraciones").select("refresh_token").eq("id", "cron").maybeSingle();
      if (!k?.refresh_token || b.clave !== k.refresh_token) return json({ error: "Sin acceso." }, 403);
      // Propuestas sin Word (creadas por fuera del formulario): carpeta y Word desde la plantilla
      const { data: sin } = await admin.from("propuestas").select("id").is("archivo_ruta", null).gte("creado", "2026-11-01");
      if (sin?.length) { const at0 = await accesoGraph(); for (const p of sin) { try { await carpetaPropuesta(at0, p.id); } catch (_) { /* siguiente */ } } }
      return json(await revisarEnvios());
    }
    // Mantenimiento (clave del cron): sube a la librería de plantillas un archivo publicado en el repositorio de regenerativo
    if (b.accion === "plantilla_desde_repo") {
      const { data: k } = await admin.from("integraciones").select("refresh_token").eq("id", "cron").maybeSingle();
      if (!k?.refresh_token || b.clave !== k.refresh_token) return json({ error: "Sin acceso." }, 403);
      const url = String(b.url || ""), ruta = rutaSegura(String(b.ruta || ""));
      if (!url.startsWith("https://raw.githubusercontent.com/regenerativo/regenerativo-web/") || !PLANTILLAS_CARPETAS.some((p) => ruta.startsWith(p + "/"))) return json({ error: "No permitido." }, 400);
      const f = await fetch(url); if (!f.ok) return json({ error: "No se pudo leer " + url }, 400);
      const at0 = await accesoGraph();
      const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${enc(ruta)}:/content`, { method: "PUT", headers: { Authorization: `Bearer ${at0}`, "Content-Type": "application/octet-stream" }, body: await f.arrayBuffer() });
      const d = await r.json(); if (!r.ok) return json({ error: d?.error?.message || "No se pudo subir" }, 500);
      return json({ ok: true, web: d.webUrl, tamano: d.size });
    }
    // Acciones que puede usar cualquier persona invitada al encargo (clientes incluidos)
    if (["aviso_comentario", "cli_enviados", "cli_archivo", "cli_recibidos", "cli_subir", "cli_legales", "visor"].includes(b.accion)) {
      const { data: yo } = await usuario.auth.getUser();
      if (!yo?.user) return json({ error: "Sesión no válida." }, 401);
      if (b.accion === "aviso_comentario") {
        const { data: c } = await usuario.from("comentarios").select("id,autor").eq("id", b.comentario_id).maybeSingle();
        if (!c || (c.autor !== yo.user.id && !esAdmin)) return json({ error: "Sin acceso." }, 403);
        return json(await avisoComentario(c.id));
      }
      const { data: rol } = await usuario.rpc("rol_en_encargo", { p_encargo: b.encargo_id });
      if (!rol && !esAdmin) return json({ error: "Sin acceso." }, 403);
      const at = await accesoGraph();
      if (b.accion === "cli_enviados") return json(await archivosEncargo(at, b.encargo_id, [CARPETAS_CLIENTE]));
      if (b.accion === "cli_recibidos") return json(await archivosEncargo(at, b.encargo_id, [CARPETAS_RECIBIDOS]));
      if (b.accion === "cli_legales") return json(await legalesCliente(at, b.encargo_id));
      if (b.accion === "visor") return json(await visorCarpeta(at, b.encargo_id, b.modulo, b.tipo === "diseno" ? "diseno" : "obra"));
      if (b.accion === "cli_subir") {
        const r = await subirRecibido(at, b.encargo_id, String(b.nombre || ""), String(b.base64 || ""));
        if (!esAdmin) await avisoCliente(b.encargo_id, "El cliente compartió un documento", r.nombre, r.web);
        return json({ ok: r.ok, nombre: r.nombre });
      }
      const ruta = rutaSegura(b.ruta || "");
      const esLegal = RAICES_LEGALES.some((c) => ruta.startsWith(c + "/"));
      if (esLegal && !/\.pdf$/i.test(ruta)) return json({ error: "Sin acceso." }, 403);   // de legales, el cliente solo baja PDF
      if (!esLegal && ![...CARPETAS_CLIENTE, ...CARPETAS_RECIBIDOS].some((c) => ruta.startsWith(c + "/"))) return json({ error: "Sin acceso." }, 403);
      const archivo = await archivoEncargo(at, b.encargo_id, "", ruta, !esLegal && !!b.pdf);
      if (!esAdmin) {
        let web = ""; try { web = (await graph(at, `/me/drive/root:/${enc(`${await baseEncargo(b.encargo_id)}/${ruta}`)}?$select=webUrl`))?.webUrl || ""; } catch (_) { /* sin enlace */ }
        await avisoCliente(b.encargo_id, "El cliente descargó un documento", ruta.split("/").pop() || ruta, web);
      }
      return json(archivo);
    }
    // Mantenimiento (clave del cron): despegar un encargo de prueba
    if (b.accion === "despegar_prueba") {
      const { data: k } = await admin.from("integraciones").select("refresh_token").eq("id", "cron").maybeSingle();
      if (!k?.refresh_token || b.clave !== k.refresh_token) return json({ error: "Sin acceso." }, 403);
      const { data: e } = await admin.from("encargos").select("codigo").eq("id", b.encargo_id).single();
      if (!/^REGPE_99\d{3}$/.test(e?.codigo || "")) return json({ error: "Solo encargos de prueba (REGPE_99xxx)." }, 400);
      return json(await despegar(await accesoGraph(), b.encargo_id));
    }
    if (b.accion === "gantt_excel") {
      const { data: rol } = await usuario.rpc("rol_en_encargo", { p_encargo: b.encargo_id });
      if (!esAdmin && rol !== "equipo") return json({ error: "Sin acceso." }, 403);
      return json(await ganttExcel(await accesoGraph(), b.encargo_id, !!b.crear && !!esAdmin));
    }
    // Mantenimiento (clave de cron): la propuesta llena desde la plantilla, sin guardar nada
    if (b.accion === "propuesta_prueba") {
      const { data: k } = await admin.from("integraciones").select("refresh_token").eq("id", "cron").maybeSingle();
      if (!k?.refresh_token || b.clave !== k.refresh_token) return json({ error: "Sin acceso." }, 403);
      const at = await accesoGraph();
      const { data: p } = await admin.from("propuestas").select("*").eq("id", String(b.propuesta_id || "")).single();
      if (!p) return json({ error: "Propuesta no encontrada" }, 404);
      const { data: c } = p.cliente_id ? await admin.from("clientes").select("*").eq("id", p.cliente_id).maybeSingle() : { data: null };
      const t = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${enc(`${GESTION}/${PLANTILLAS_REG.propuesta}`)}:/content`, { headers: { Authorization: `Bearer ${at}` } });
      if (!t.ok) return json({ error: "No encontré la plantilla de propuesta." }, 404);
      const z = unzipSync(new Uint8Array(await t.arrayBuffer()));
      const textos: Record<string, string> = {}; for (const kk of Object.keys(z)) if (/^word\/(document|header\d*|footer\d*)\.xml$/.test(kk)) textos[kk] = strFromU8(z[kk]);
      for (const [kk, v] of Object.entries(llenarDocx(textos, resolverComun(datosPropuesta(p, c || {}))))) z[kk] = strToU8(v);
      const u = zipSync(z); let s64 = ""; for (let i = 0; i < u.length; i += 0x8000) s64 += String.fromCharCode(...u.subarray(i, i + 0x8000));
      return json({ ok: true, prueba: true, docx: btoa(s64) });
    }
    if (!esAdmin) return json({ error: "Solo administración." }, 403);
    if (b.accion === "url") {
      const estado = crypto.randomUUID();
      await admin.from("oauth_estados").insert({ estado });
      const q = new URLSearchParams({ client_id: CLIENTE, response_type: "code", redirect_uri: REDIRECCION, response_mode: "query", scope: ALCANCE_CONEXION, state: estado, prompt: "select_account" });
      return json({ url: `https://login.microsoftonline.com/${TENANT}/oauth2/v2.0/authorize?${q}` });
    }
    if (b.accion === "estado") {
      const { data } = await admin.from("integraciones").select("cuenta,actualizado,refresh_token").eq("id", "onedrive").maybeSingle();
      return json({ conectado: !!data?.refresh_token, cuenta: data?.cuenta, secreto: !!Deno.env.get("MS_CLIENT_SECRET") });
    }
    const at = await accesoGraph();
    if (b.accion === "aviso_respuesta") return json(await avisoRespuesta(b.comentario_id));
    if (b.accion === "revisar_envios_ya") return json(await revisarEnvios());
    if (b.accion === "despegar") return json(await despegar(at, b.encargo_id));
    if (b.accion === "propuesta_enviados") return json(await propuestaEnviados(at, b.encargo_id));
    if (b.accion === "subir_rut_propuesta") return json(await subirRutPropuesta(at, b.propuesta_id, b.cliente, b.base64));
    if (b.accion === "subir_propuesta") return json(await subirPropuesta(at, b.propuesta_id, b.nombre, b.base64));
    if (b.accion === "descargar_propuesta") return json(await descargarPropuesta(at, b.propuesta_id));
    if (b.accion === "archivos_propuesta") return json(await archivosPropuesta(at, b.propuesta_id));
    if (b.accion === "archivo_propuesta") return json(await archivoPropuesta(at, b.propuesta_id, b.nombre, !!b.pdf));
    if (b.accion === "eliminar_propuesta") return json(await eliminarPropuesta(at, b.propuesta_id));
    if (b.accion === "archivos_encargo") return json(await archivosEncargo(at, b.encargo_id, b.fuentes || b.carpeta));
    if (b.accion === "conteos_encargo") return json(await conteosEncargo(at, b.encargo_id, b.modulos || {}));
    if (b.accion === "explorar") return json(await explorar(at, b.encargo_id, b.ruta || ""));
    if (b.accion === "explorar_reg") return json(await explorarEn(at, RAIZ, b.ruta || ""));
    if (b.accion === "archivo_reg") return json(await descargarEn(at, `${RAIZ}/${rutaSegura(b.ruta)}`, !!b.pdf));
    if (b.accion === "archivo_encargo") return json(await archivoEncargo(at, b.encargo_id, b.carpeta, b.ruta, !!b.pdf));
    if (b.accion === "propuesta") return json(await carpetaPropuesta(at, b.propuesta_id));
    if (b.accion === "rellenar_propuesta") return json(await rellenarPropuesta(at, b.propuesta_id));
    if (b.accion === "subir") return json(await subir(at, b.encargo_id, b.carpeta, b.nombre, b.base64));
    return json({ error: "Acción desconocida" }, 400);
  } catch (err) {
    return json({ error: (err as Error).message }, 500);
  }
}
