// OneDrive para el asociado (rol equipo de un encargo): ve los documentos y el folder del encargo tal cual administración.
// POST {accion:'archivos_encargo'|'conteos_encargo'|'explorar'|'archivo_encargo', encargo_id, ...} → igual que onedrive-conexion.
// POST {accion:'subir_enviado', encargo_id, nombre, base64, envio?} → sube un archivo a DOC _ ENV del encargo.
//   Con «envio» (nombre del envío) va en la subcarpeta «AAAA MM DD _ ENVÍO» y el archivo queda «AAMMDD_NOMBRE», todo en mayúscula.
// POST {accion:'buscar_archivos', q} → (administración) archivos de OneDrive por nombre o código, de encargos y propuestas.
// POST {accion:'enlace', url} → enlace compartido de un archivo o carpeta, solo si está dentro de la carpeta de un encargo suyo.
// Acciones del folder del encargo (solo equipo y administración; rutas relativas a la carpeta del encargo):
// POST {accion:'carpetas', encargo_id} → todas las carpetas del encargo (para «Mover»), sin entrar en la de obsoletos.
// POST {accion:'mover', encargo_id, ruta, destino} → mueve el archivo o carpeta a otra carpeta del mismo encargo.
// POST {accion:'renombrar', encargo_id, ruta, nombre} → le cambia el nombre (la extensión del archivo se conserva).
// POST {accion:'obsoleto', encargo_id, ruta} → «Eliminar»: lo mueve a la carpeta de obsoletos del encargo (nunca se borra).
//   Usa la carpeta de obsoletos que ya tenga el encargo (ZL_OBSOLETOS u otra con OBSOLETO en el nombre); si no hay, crea ZL_OBSOLETOS.
// Menú Folders (administración; rutas relativas a REG): 'reg_carpetas' {ruta}, 'reg_mover' {ruta, destino}, 'reg_renombrar' {ruta, nombre},
//   'reg_obsoleto' {ruta} → a REG  I  OBSOLETOS de REG  I  GESTION INTEGRAL (nunca se borra; las carpetas principales de REG no se tocan).
// POST {accion:'eliminar_propuesta', propuesta_id} → (administración) quita la propuesta del portal y su carpeta pasa a obsoletos (no se borra).
// POST {accion:'carpeta_modulo', encargo_id, modulo:'presupuesto'|'gantt'} → (administración) crea solo la carpeta del componente activado.
import { createClient } from "npm:@supabase/supabase-js@2";

const TENANT = "d5bde326-cff3-4067-b8ed-8821209cee21";
const CLIENTE = "5fb20396-2b10-470b-b028-86f4b6e9d9ca";
const ALCANCE = "offline_access Files.ReadWrite Mail.Read User.Read";
const RAIZ = "REG";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (c: unknown, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const URL_SB = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const enc = (p: string) => p.split("/").map(encodeURIComponent).join("/");

async function accesoGraph() {
  const { data } = await admin.from("integraciones").select("refresh_token").eq("id", "onedrive").maybeSingle();
  if (!data?.refresh_token) throw new Error("OneDrive no está conectado.");
  const r = await fetch(`https://login.microsoftonline.com/${TENANT}/oauth2/v2.0/token`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CLIENTE, client_secret: Deno.env.get("MS_CLIENT_SECRET") ?? "", scope: ALCANCE, grant_type: "refresh_token", refresh_token: data.refresh_token }),
  });
  const t = await r.json(); if (!r.ok) throw new Error(t.error_description || "Microsoft rechazó la conexión.");
  if (t.refresh_token) await admin.from("integraciones").update({ refresh_token: t.refresh_token, actualizado: new Date().toISOString() }).eq("id", "onedrive");
  return t.access_token as string;
}
async function graph(at: string, ruta: string, init: RequestInit = {}) {
  const r = await fetch(`https://graph.microsoft.com/v1.0${ruta}`, { ...init, headers: { Authorization: `Bearer ${at}`, "Content-Type": "application/json", ...(init.headers || {}) } });
  if (r.status === 204) return null;
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d?.error?.message || `Graph ${r.status}`);
  return d;
}
async function baseEncargo(id: string) {
  const { data: e } = await admin.from("encargos").select("nombre,onedrive_carpeta").eq("id", id).single();
  if (!e) throw new Error("Encargo no encontrado");
  return e.onedrive_carpeta || `${RAIZ}/${e.nombre.toUpperCase()}`;
}
const rutaSegura = (r: string) => { if (!r || r.split("/").some((x) => x === ".." || x === "")) throw new Error("Ruta no válida."); return r; };
const b64 = (buf: ArrayBuffer) => { const b = new Uint8Array(buf); let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
async function hijos(at: string, ruta: string) {
  return (await graph(at, `/me/drive/root:/${enc(ruta)}:/children?$top=200&$select=id,name,file,folder,webUrl,size,lastModifiedDateTime`))?.value || [];
}
async function recorrer(at: string, base: string, rel: string, prof: number, out: any[]) {
  for (const h of await hijos(at, `${base}/${rel}`)) {
    const r = `${rel}/${h.name}`;
    if (h.file) out.push({ nombre: h.name, carpeta: rel, ruta: r, web: h.webUrl, fecha: h.lastModifiedDateTime });
    else if (h.folder && prof > 0) await recorrer(at, base, r, prof - 1, out);
  }
}
async function archivosEncargo(at: string, id: string, fuentes: string[][] | string) {
  const base = await baseEncargo(id);
  const grupos = typeof fuentes === "string" ? [[fuentes]] : fuentes;
  const archivos: any[] = []; let web: string | null = null;
  for (const g of grupos) for (const cand of g) {
    const [ruta, p] = cand.split("#"); rutaSegura(ruta);
    let it; try { it = await graph(at, `/me/drive/root:/${enc(`${base}/${ruta}`)}?$select=webUrl,folder`); } catch (_) { continue; }
    web = web || it.webUrl;
    await recorrer(at, base, ruta, p === "0" ? 0 : 3, archivos);
    break;
  }
  archivos.sort((a, b) => (b.fecha || "").localeCompare(a.fecha || ""));
  return { web, archivos };
}
async function conteosEncargo(at: string, id: string, modulos: Record<string, string[][]>) {
  const base = await baseEncargo(id);
  const contar = async (g: string[]) => {
    for (const cand of g) {
      const [ruta, p] = cand.split("#");
      let it; try { it = await graph(at, `/me/drive/root:/${enc(`${base}/${ruta}`)}?$select=folder`); } catch (_) { continue; }
      return p === "0" ? (await hijos(at, `${base}/${ruta}`)).filter((x: any) => x.file).length : (it.folder?.childCount || 0);
    }
    return 0;
  };
  return Object.fromEntries(await Promise.all(Object.entries(modulos).map(async ([m, gs]) => [m, (await Promise.all(gs.map(contar))).reduce((a, b) => a + b, 0)])));
}
async function explorar(at: string, id: string, ruta = "") {
  const base = await baseEncargo(id);
  if (ruta) rutaSegura(ruta);
  const p = enc(ruta ? `${base}/${ruta}` : base);
  const raiz = await graph(at, `/me/drive/root:/${p}?$select=webUrl`);
  const l = (await graph(at, `/me/drive/root:/${p}:/children?$top=200&$select=name,file,folder,webUrl,size,lastModifiedDateTime`))?.value || [];
  const items = l.map((x: any) => ({ nombre: x.name, carpeta: !!x.folder, n: x.folder?.childCount ?? null, web: x.webUrl, fecha: x.lastModifiedDateTime, tamano: x.size }))
    .sort((a: any, b: any) => (Number(b.carpeta) - Number(a.carpeta)) || a.nombre.localeCompare(b.nombre));
  return { web: raiz.webUrl, base, items };
}
async function archivoEncargo(at: string, id: string, carpeta: string, ruta: string, pdf = false) {
  const base = `${await baseEncargo(id)}/${carpeta ? rutaSegura(carpeta) + "/" : ""}${rutaSegura(ruta)}`;
  const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${enc(base)}:/content${pdf ? "?format=pdf" : ""}`, { headers: { Authorization: `Bearer ${at}` } });
  if (!r.ok) throw new Error(pdf ? "No se pudo convertir a PDF." : "No se pudo descargar el archivo.");
  const nombre = ruta.split("/").pop()!;
  return { base64: b64(await r.arrayBuffer()), nombre: pdf ? nombre.replace(/\.[^.]+$/, ".pdf") : nombre };
}
const ENVIADOS = ["DOC _ ENV", "DOC _ ENVIADOS"];
const hoyBogota = () => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);   // AAAA-MM-DD
const limpiar = (s: string) => String(s || "").replace(/[\\/:*?"<>|#%]/g, " ").replace(/\s+/g, " ").trim();
async function subirEnviado(at: string, id: string, nombre: string, base64: string, envio = "") {
  const base = await baseEncargo(id);
  let carpeta = "";
  for (const c of ENVIADOS) { try { await graph(at, `/me/drive/root:/${enc(`${base}/${c}`)}?$select=id`); carpeta = c; break; } catch (_) { /* siguiente */ } }
  if (!carpeta) { await graph(at, `/me/drive/root:/${enc(base)}:/children`, { method: "POST", body: JSON.stringify({ name: "DOC _ ENV", folder: {}, "@microsoft.graph.conflictBehavior": "fail" }) }).catch(() => {}); carpeta = "DOC _ ENV"; }
  const hoy = hoyBogota();
  // Nombre del archivo en mayúscula con la fecha AAMMDD_ adelante (si ya trae fecha, se respeta); la extensión queda como venía
  const crudo = limpiar(nombre).slice(0, 180) || "archivo";
  const m = /^(.*?)(\.[A-Za-z0-9]{1,6})?$/.exec(crudo)!;
  let raiz = m[1].toUpperCase(); const ext = (m[2] || "").toLowerCase();
  if (!/^\d{6}_|^\d{4}[\s_]\d{2}[\s_]\d{2}/.test(raiz)) raiz = `${hoy.slice(2).replaceAll("-", "")}_${raiz}`;
  // Subcarpeta del envío: «AAAA MM DD _ NOMBRE DEL ENVÍO»
  const nomEnvio = limpiar(envio).toUpperCase().slice(0, 120);
  let destino = carpeta;
  if (nomEnvio) {
    const sub = /^\d{4} \d{2} \d{2} _ /.test(nomEnvio) ? nomEnvio : `${hoy.replaceAll("-", " ")} _ ${nomEnvio}`;
    await graph(at, `/me/drive/root:/${enc(`${base}/${carpeta}`)}:/children`, { method: "POST", body: JSON.stringify({ name: sub, folder: {}, "@microsoft.graph.conflictBehavior": "fail" }) }).catch(() => {});   // ya existe: se usa
    destino = `${carpeta}/${sub}`;
  }
  const bin = Uint8Array.from(atob(base64 || ""), (c) => c.charCodeAt(0));
  if (!bin.length) throw new Error("El archivo está vacío.");
  if (bin.length > 25e6) throw new Error("El archivo supera 25 MB.");
  const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${enc(`${base}/${destino}/${raiz}${ext}`)}:/content?@microsoft.graph.conflictBehavior=rename`, {
    method: "PUT", headers: { Authorization: `Bearer ${at}`, "Content-Type": "application/octet-stream" }, body: bin,
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d?.error?.message || "No se pudo subir el archivo.");
  return { ok: true, nombre: d.name, carpeta: destino, web: d.webUrl };
}
// Buscador del portal (solo administración): archivos de OneDrive por nombre o código (REGAD, REGCC_26011…), de encargos y propuestas
async function buscarArchivos(at: string, q: string) {
  q = q.trim(); if (q.length < 3) return { archivos: [] };
  const r = await graph(at, `/me/drive/root/search(q='${encodeURIComponent(q.replace(/'/g, "''"))}')?$top=60&$select=id,name,file,webUrl,lastModifiedDateTime,parentReference`).catch(() => null);
  const { data: encs } = await admin.from("encargos").select("id,nombre,onedrive_carpeta");
  const bases = (encs || []).map((e: any) => ({ e, base: (e.onedrive_carpeta || `${RAIZ}/${String(e.nombre).toUpperCase()}`).toUpperCase() + "/" }));
  const PROP = "REG/REG  I  GESTION INTEGRAL/REG  I  PROPUESTAS/";
  const qq = q.toUpperCase();
  const out: any[] = [];
  for (const f of ((r?.value || []) as any[])) {
    if (!f.file || f.name.startsWith("~$") || !f.name.toUpperCase().includes(qq)) continue;   // solo coincidencias en el nombre
    // La búsqueda no siempre trae la ruta de la carpeta: si falta, sale del enlace web (…/Documents/REG/…/archivo)
    const desdeWeb = () => { const m = /\/Documents\/(.+)\/[^/]+$/.exec(decodeURIComponent(String(f.webUrl || "").split("?")[0])); return m ? m[1] : ""; };
    const ruta = (f.parentReference?.path ? decodeURIComponent(String(f.parentReference.path)).replace(/^\/drive\/root:\/?/, "") : desdeWeb()) + "/";
    const b = bases.find((x) => ruta.toUpperCase().startsWith(x.base));
    if (!b && !ruta.toUpperCase().startsWith(PROP.toUpperCase())) continue;
    out.push({ nombre: f.name, carpeta: (b ? ruta.slice(b.base.length) : ruta.slice(PROP.length)).replace(/\/$/, ""), encargo_nombre: b?.e.nombre || null, web: f.webUrl, fecha: f.lastModifiedDateTime });
    if (out.length >= 15) break;
  }
  return { archivos: out };
}
// ---------- Mover, renombrar y obsoletos ----------
const OBSOLETOS = "ZL_OBSOLETOS";   // mismo nombre que la plantilla de carpetas del encargo (REG_TEM DOCUMENTAL)
const esObsoletos = (n: string) => /OBSOLETO/i.test(n);
async function carpetaObsoletos(at: string, base: string, crear: boolean) {
  const raiz = await hijos(at, base);
  const ya = raiz.find((x: any) => x.folder && esObsoletos(x.name));
  if (ya) return { nombre: ya.name as string, creada: false };
  if (!crear) return null;
  const n = await graph(at, `/me/drive/root:/${enc(base)}:/children`, { method: "POST", body: JSON.stringify({ name: OBSOLETOS, folder: {}, "@microsoft.graph.conflictBehavior": "fail" }) });
  return { nombre: n.name as string, creada: true };
}
async function carpetas(at: string, id: string) {
  const base = await baseEncargo(id);
  const out: string[] = [];
  const andar = async (rel: string, prof: number) => {
    const h = (await hijos(at, rel ? `${base}/${rel}` : base)).filter((x: any) => x.folder && !x.name.startsWith("."));
    await Promise.all(h.map(async (x: any) => { const r = rel ? `${rel}/${x.name}` : x.name; out.push(r); if (prof > 0 && !esObsoletos(x.name) && x.folder.childCount) await andar(r, prof - 1); }));
  };
  await andar("", 3);
  return { carpetas: out.sort((a, b) => a.localeCompare(b, "es", { numeric: true })) };
}
const destinoDe = (base: string, rel: string) => ({ path: `/drive/root:/${rel ? `${base}/${rel}` : base}` });
async function itemDe(at: string, base: string, ruta: string) {
  rutaSegura(ruta);
  const it = await graph(at, `/me/drive/root:/${enc(`${base}/${ruta}`)}?$select=id,name,folder,file`);
  // Las carpetas principales del encargo (LEGALES, DOC _ ENV, PRESUPUESTO…) sostienen el portal: no se mueven, renombran ni eliminan desde aquí
  if (it.folder && !ruta.includes("/")) throw new Error("Las carpetas principales del encargo no se mueven, renombran ni eliminan desde el portal.");
  return it;
}
async function mover(at: string, id: string, ruta: string, destino: string) {
  const base = await baseEncargo(id);
  const it = await itemDe(at, base, ruta);
  if (destino) rutaSegura(destino);
  const padre = ruta.split("/").slice(0, -1).join("/");
  if (destino === padre) throw new Error("Ya está en esa carpeta.");
  if (it.folder && (destino === ruta || destino.startsWith(ruta + "/"))) throw new Error("Una carpeta no se puede mover dentro de sí misma.");
  if (destino) { const d = await graph(at, `/me/drive/root:/${enc(`${base}/${destino}`)}?$select=folder`); if (!d?.folder) throw new Error("El destino no es una carpeta."); }
  const r = await graph(at, `/me/drive/items/${it.id}?@microsoft.graph.conflictBehavior=rename`, { method: "PATCH", body: JSON.stringify({ parentReference: destinoDe(base, destino) }) });
  return { ok: true, nombre: r.name, carpeta: destino };
}
async function renombrar(at: string, id: string, ruta: string, nombre: string) {
  const base = await baseEncargo(id);
  const it = await itemDe(at, base, ruta);
  let nuevo = limpiar(nombre).slice(0, 200);
  if (!nuevo) throw new Error("Escribe el nombre nuevo.");
  const ext = it.file ? (/\.[A-Za-z0-9]{1,6}$/.exec(it.name)?.[0] || "") : "";
  if (ext && !nuevo.toLowerCase().endsWith(ext.toLowerCase())) nuevo += ext;   // la extensión del archivo no se pierde
  if (nuevo === it.name) return { ok: true, nombre: it.name };
  const r = await graph(at, `/me/drive/items/${it.id}?@microsoft.graph.conflictBehavior=fail`, { method: "PATCH", body: JSON.stringify({ name: nuevo }) })
    .catch((e) => { throw new Error(/exist|conflict/i.test(e.message) ? "Ya hay un elemento con ese nombre en esta carpeta." : e.message); });
  return { ok: true, nombre: r.name };
}
async function aObsoletos(at: string, id: string, ruta: string) {
  const base = await baseEncargo(id);
  const it = await itemDe(at, base, ruta);
  if (esObsoletos(ruta.split("/")[0])) throw new Error("Ya está en obsoletos.");
  const o = (await carpetaObsoletos(at, base, true))!;
  const r = await graph(at, `/me/drive/items/${it.id}?@microsoft.graph.conflictBehavior=rename`, { method: "PATCH", body: JSON.stringify({ parentReference: destinoDe(base, o.nombre) }) });
  return { ok: true, nombre: r.name, obsoletos: o.nombre, creada: o.creada };
}
// ---------- Menú Folders (toda la carpeta REG, solo administración) ----------
// Las rutas son relativas a REG. Las carpetas principales de REG (los encargos y REG  I  GESTION INTEGRAL) no se mueven,
// renombran ni eliminan desde aquí; mover solo dentro de la misma carpeta principal; eliminar = pasar a REG  I  OBSOLETOS
// (la carpeta de obsoletos de REG  I  GESTION INTEGRAL, que ya existe: no se crea ninguna).
const REG = "REG", GESTION = "REG  I  GESTION INTEGRAL";
async function itemReg(at: string, ruta: string) {
  rutaSegura(ruta);
  if (!ruta.includes("/")) throw new Error("Las carpetas principales de REG no se mueven, renombran ni eliminan desde el portal.");
  return await graph(at, `/me/drive/root:/${enc(`${REG}/${ruta}`)}?$select=id,name,folder,file`);
}
async function carpetasReg(at: string, ruta: string) {
  rutaSegura(ruta);
  const top = ruta.split("/")[0]; const out: string[] = [top];
  const andar = async (rel: string, prof: number) => {
    const h = (await hijos(at, `${REG}/${rel}`)).filter((x: any) => x.folder && !x.name.startsWith("."));
    await Promise.all(h.map(async (x: any) => { const r = `${rel}/${x.name}`; out.push(r); if (prof > 0 && !esObsoletos(x.name) && x.folder.childCount) await andar(r, prof - 1); }));
  };
  await andar(top, 3);
  return { carpetas: out.sort((a, b) => a.localeCompare(b, "es", { numeric: true })) };
}
async function moverReg(at: string, ruta: string, destino: string) {
  const it = await itemReg(at, ruta);
  rutaSegura(destino);
  if (!destino || destino.split("/")[0] !== ruta.split("/")[0]) throw new Error("Solo se mueve dentro de la misma carpeta principal de REG.");
  const padre = ruta.split("/").slice(0, -1).join("/");
  if (destino === padre) throw new Error("Ya está en esa carpeta.");
  if (it.folder && (destino === ruta || destino.startsWith(ruta + "/"))) throw new Error("Una carpeta no se puede mover dentro de sí misma.");
  const d = await graph(at, `/me/drive/root:/${enc(`${REG}/${destino}`)}?$select=folder`); if (!d?.folder) throw new Error("El destino no es una carpeta.");
  const r = await graph(at, `/me/drive/items/${it.id}?@microsoft.graph.conflictBehavior=rename`, { method: "PATCH", body: JSON.stringify({ parentReference: { path: `/drive/root:/${REG}/${destino}` } }) });
  return { ok: true, nombre: r.name, carpeta: destino };
}
async function renombrarReg(at: string, ruta: string, nombre: string) {
  const it = await itemReg(at, ruta);
  let nuevo = limpiar(nombre).slice(0, 200);
  if (!nuevo) throw new Error("Escribe el nombre nuevo.");
  const ext = it.file ? (/\.[A-Za-z0-9]{1,6}$/.exec(it.name)?.[0] || "") : "";
  if (ext && !nuevo.toLowerCase().endsWith(ext.toLowerCase())) nuevo += ext;
  if (nuevo === it.name) return { ok: true, nombre: it.name };
  const r = await graph(at, `/me/drive/items/${it.id}?@microsoft.graph.conflictBehavior=fail`, { method: "PATCH", body: JSON.stringify({ name: nuevo }) })
    .catch((e) => { throw new Error(/exist|conflict/i.test(e.message) ? "Ya hay un elemento con ese nombre en esta carpeta." : e.message); });
  return { ok: true, nombre: r.name };
}
async function aObsoletosReg(at: string, ruta: string) {
  if (ruta.split("/").some((x) => esObsoletos(x))) throw new Error("Ya está en obsoletos.");
  const it = await itemReg(at, ruta);
  const o = (await hijos(at, `${REG}/${GESTION}`)).find((x: any) => x.folder && esObsoletos(x.name));
  if (!o) throw new Error("No encontré REG  I  OBSOLETOS en REG  I  GESTION INTEGRAL: no se eliminó nada.");
  const r = await graph(at, `/me/drive/items/${it.id}?@microsoft.graph.conflictBehavior=rename`, { method: "PATCH", body: JSON.stringify({ parentReference: { path: `/drive/root:/${REG}/${GESTION}/${o.name}` } }) });
  return { ok: true, nombre: r.name, obsoletos: o.name };
}
// Propuesta eliminada: su carpeta no se borra, pasa a obsoletos (Andrés, 25 dic 2026). Solo una carpeta propia de la propuesta
// (dentro de REG  I  PROPUESTAS y con nombre que empieza por su código). Obsoletos: la que tenga REG  I  PROPUESTAS; si no, la de
// REG  I  GESTION INTEGRAL (REG  I  OBSOLETOS). No se crea ninguna carpeta de obsoletos nueva.
const PROPUESTAS = "REG/REG  I  GESTION INTEGRAL/REG  I  PROPUESTAS";
async function eliminarPropuesta(at: string, propuestaId: string) {
  const { data: p } = await admin.from("propuestas").select("id,codigo,nombre,encargo_id,archivo_ruta").eq("id", propuestaId).single();
  if (!p) throw new Error("Propuesta no encontrada");
  if (p.encargo_id) throw new Error("Esta propuesta ya despegó y tiene un encargo: no se puede eliminar desde aquí.");
  const carpeta = p.archivo_ruta ? p.archivo_ruta.split("/").slice(0, -1).join("/") : `${PROPUESTAS}/${p.codigo.toUpperCase()}_${p.nombre.toUpperCase()}`;
  const nombre = carpeta.split("/").pop() || "";
  let movida: string | null = null, obsoletos: string | null = null;
  if (carpeta.startsWith(PROPUESTAS + "/") && carpeta.split("/").length === PROPUESTAS.split("/").length + 1 && nombre.toUpperCase().startsWith(p.codigo.toUpperCase())) {
    const it = await graph(at, `/me/drive/root:/${enc(carpeta)}?$select=id`).catch(() => null);
    if (it) {
      const buscar = async (padre: string) => (await hijos(at, padre)).find((x: any) => x.folder && esObsoletos(x.name));
      const gestion = PROPUESTAS.split("/").slice(0, -1).join("/");
      const o = await buscar(PROPUESTAS); obsoletos = o ? `${PROPUESTAS}/${o.name}` : null;
      if (!obsoletos) { const g = await buscar(gestion); obsoletos = g ? `${gestion}/${g.name}` : null; }
      if (!obsoletos) throw new Error("No encontré la carpeta de obsoletos en REG  I  GESTION INTEGRAL: la propuesta no se eliminó.");
      await graph(at, `/me/drive/items/${it.id}?@microsoft.graph.conflictBehavior=rename`, { method: "PATCH", body: JSON.stringify({ parentReference: { path: `/drive/root:/${obsoletos}` } }) });
      movida = carpeta;
    }
  }
  const { error } = await admin.from("propuestas").delete().eq("id", p.id);
  if (error) throw new Error(error.message);
  return { carpeta: movida, obsoletos };
}
// Componente activado en el Inicio del encargo: solo su carpeta (PRESUPUESTO o PROGRAMACIÓN). El Excel se crea desde adentro del componente.
async function carpetaModulo(at: string, id: string, modulo: string) {
  const base = await baseEncargo(id);
  const nombres = modulo === "presupuesto" ? ["PRESUPUESTO"] : ["PROGRAMACIÓN", "PROGRAMACION"];
  const ya = (await hijos(at, base)).find((x: any) => x.folder && nombres.includes(String(x.name).toUpperCase()));
  if (ya) return { carpeta: ya.name, creada: false };
  const n = await graph(at, `/me/drive/root:/${enc(base)}:/children`, { method: "POST", body: JSON.stringify({ name: nombres[0], folder: {}, "@microsoft.graph.conflictBehavior": "fail" }) });
  return { carpeta: n.name, creada: true };
}
const codificar = (u: string) => "u!" + btoa(unescape(encodeURIComponent(u))).replace(/=+$/, "").replace(/\//g, "_").replace(/\+/g, "-");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const usuario = createClient(URL_SB, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const b = await req.json().catch(() => ({}));
    // Llamada interna del servidor (misma clave que usan las tareas programadas): sirve para revisar la función sin una cuenta de asociado
    const { data: k } = b.clave ? await admin.from("integraciones").select("refresh_token").eq("id", "cron").maybeSingle() : { data: null };
    const servidor = !!(k?.refresh_token && b.clave === k.refresh_token);
    // con la clave interna se puede revisar "como" un usuario (prueba de lo que vería un asociado)
    const como = servidor && b.como ? String(b.como) : "";
    const { data: yo } = servidor ? { data: { user: { id: como } } } : await usuario.auth.getUser();
    if (!yo?.user) return json({ error: "Sesión no válida." }, 401);
    const { data: esAdmin } = servidor ? { data: !como } : await usuario.rpc("es_admin");
    if (b.accion === "eliminar_propuesta") { if (!esAdmin || servidor) return json({ error: "Solo administración." }, 403); return json(await eliminarPropuesta(await accesoGraph(), String(b.propuesta_id || ""))); }
    if (b.accion === "carpeta_modulo") { if (!esAdmin || servidor) return json({ error: "Solo administración." }, 403); return json(await carpetaModulo(await accesoGraph(), String(b.encargo_id || ""), String(b.modulo || ""))); }
    if (["reg_carpetas", "reg_mover", "reg_renombrar", "reg_obsoleto"].includes(b.accion)) {
      if (!esAdmin || servidor) return json({ error: "Solo administración." }, 403);   // cambios en OneDrive: nunca por la vía interna
      const at = await accesoGraph(), ruta = String(b.ruta || "");
      if (b.accion === "reg_carpetas") return json(await carpetasReg(at, ruta));
      if (b.accion === "reg_mover") return json(await moverReg(at, ruta, String(b.destino || "")));
      if (b.accion === "reg_renombrar") return json(await renombrarReg(at, ruta, String(b.nombre || "")));
      return json(await aObsoletosReg(at, ruta));
    }
    if (b.accion === "buscar_archivos") { if (!esAdmin) return json({ error: "Solo administración." }, 403); return json(await buscarArchivos(await accesoGraph(), String(b.q || ""))); }
    if (b.accion === "enlace") {
      const url = String(b.url || "");
      if (!/^https:\/\/[a-z0-9-]+(-my)?\.sharepoint\.com\//i.test(url)) return json({ error: "Enlace no válido." }, 400);
      const { data: ms } = await admin.from("miembros_encargo").select("encargo_id").eq("usuario_id", yo.user.id).eq("rol", "equipo");
      const ids = (ms || []).map((m: any) => m.encargo_id);
      if (!esAdmin && !ids.length) return json({ error: "Sin acceso." }, 403);
      const { data: es } = ids.length ? await admin.from("encargos").select("onedrive_carpeta").in("id", ids) : { data: [] };
      const carpetas = (es || []).map((x: any) => x.onedrive_carpeta).filter(Boolean) as string[];
      const at = await accesoGraph();
      const it = await graph(at, `/shares/${codificar(url)}/driveItem?$select=id,name,parentReference,webUrl`);
      const ruta = decodeURIComponent(String(it.parentReference?.path || "").replace(/^\/drive\/root:\/?/, "")) + "/" + it.name;
      const limpia = ruta.replace(/^\//, "");
      if (!esAdmin && !carpetas.some((c) => limpia === c || limpia.startsWith(c + "/"))) return json({ error: "Sin acceso." }, 403);
      const drive = it.parentReference?.driveId;
      for (const scope of ["anonymous", "organization"]) {
        try {
          const l = await graph(at, `/drives/${drive}/items/${it.id}/createLink`, { method: "POST", body: JSON.stringify({ type: "edit", scope }) });
          if (l?.link?.webUrl) return json({ url: l.link.webUrl });
        } catch (_) { /* siguiente */ }
      }
      return json({ url: it.webUrl || url });
    }
    if (!["archivos_encargo", "conteos_encargo", "explorar", "archivo_encargo", "subir_enviado", "carpetas", "mover", "renombrar", "obsoleto"].includes(b.accion)) return json({ error: "Acción desconocida" }, 400);
    const { data: rol } = como
      ? { data: ((await admin.from("miembros_encargo").select("rol").eq("usuario_id", como).eq("encargo_id", b.encargo_id).maybeSingle()).data?.rol) || null }
      : await usuario.rpc("rol_en_encargo", { p_encargo: b.encargo_id });
    if (!esAdmin && rol !== "equipo") return json({ error: "Sin acceso." }, 403);
    if (servidor && ["mover", "renombrar", "obsoleto"].includes(b.accion)) return json({ error: "Solo con la sesión de una persona del equipo." }, 403);   // cambios en OneDrive: nunca por la vía interna
    const at = await accesoGraph();
    if (b.accion === "archivos_encargo") return json(await archivosEncargo(at, b.encargo_id, b.fuentes || b.carpeta));
    if (b.accion === "conteos_encargo") return json(await conteosEncargo(at, b.encargo_id, b.modulos || {}));
    if (b.accion === "explorar") return json(await explorar(at, b.encargo_id, b.ruta || ""));
    if (b.accion === "carpetas") return json(await carpetas(at, b.encargo_id));
    if (b.accion === "mover") return json(await mover(at, b.encargo_id, String(b.ruta || ""), String(b.destino || "")));
    if (b.accion === "renombrar") return json(await renombrar(at, b.encargo_id, String(b.ruta || ""), String(b.nombre || "")));
    if (b.accion === "obsoleto") return json(await aObsoletos(at, b.encargo_id, String(b.ruta || "")));
    if (b.accion === "subir_enviado") return json(await subirEnviado(at, b.encargo_id, b.nombre, b.base64, String(b.envio || "")));
    return json(await archivoEncargo(at, b.encargo_id, b.carpeta, b.ruta, !!b.pdf));
  } catch (err) { return json({ error: (err as Error).message }, 500); }
});
