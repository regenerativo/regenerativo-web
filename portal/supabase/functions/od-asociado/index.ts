// OneDrive para el asociado (rol equipo de un encargo): ve los documentos y el folder del encargo tal cual administración.
// POST {accion:'archivos_encargo'|'conteos_encargo'|'explorar'|'archivo_encargo', encargo_id, ...} → igual que onedrive-conexion.
// POST {accion:'subir_enviado', encargo_id, nombre, base64, envio?} → sube un archivo a DOC _ ENV del encargo.
//   Con «envio» (nombre del envío) va en la subcarpeta «AAAA MM DD _ ENVÍO» y el archivo queda «AAMMDD_NOMBRE», todo en mayúscula.
// POST {accion:'buscar_archivos', q} → (administración) archivos de OneDrive por nombre o código, de encargos y propuestas.
// POST {accion:'enlace', url} → enlace compartido de un archivo o carpeta, solo si está dentro de la carpeta de un encargo suyo.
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
    if (!["archivos_encargo", "conteos_encargo", "explorar", "archivo_encargo", "subir_enviado"].includes(b.accion)) return json({ error: "Acción desconocida" }, 400);
    const { data: rol } = como
      ? { data: ((await admin.from("miembros_encargo").select("rol").eq("usuario_id", como).eq("encargo_id", b.encargo_id).maybeSingle()).data?.rol) || null }
      : await usuario.rpc("rol_en_encargo", { p_encargo: b.encargo_id });
    if (!esAdmin && rol !== "equipo") return json({ error: "Sin acceso." }, 403);
    const at = await accesoGraph();
    if (b.accion === "archivos_encargo") return json(await archivosEncargo(at, b.encargo_id, b.fuentes || b.carpeta));
    if (b.accion === "conteos_encargo") return json(await conteosEncargo(at, b.encargo_id, b.modulos || {}));
    if (b.accion === "explorar") return json(await explorar(at, b.encargo_id, b.ruta || ""));
    if (b.accion === "subir_enviado") return json(await subirEnviado(at, b.encargo_id, b.nombre, b.base64, String(b.envio || "")));
    return json(await archivoEncargo(at, b.encargo_id, b.carpeta, b.ruta, !!b.pdf));
  } catch (err) { return json({ error: (err as Error).message }, 500); }
});
