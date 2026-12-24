// Presupuesto para el CLIENTE del encargo (solo lectura). POST {encargo_id}.
// Devuelve solo lo presupuestado por capítulo y por espacio (sin APU, sin precios unitarios, sin ejecutado ni observaciones),
// leído del Excel interno de PRESUPUESTO. Solo responde cuando regenerativo ya publicó un PDF del presupuesto en esa carpeta
// (…PRESUPUESTO POR CAPITULOS.pdf o …POR ESPACIOS.pdf): así el cliente nunca ve un borrador. Acceso: quien tenga rol en el encargo.
import { createClient } from "npm:@supabase/supabase-js@2";

const TENANT = "d5bde326-cff3-4067-b8ed-8821209cee21";
const CLIENTE = "5fb20396-2b10-470b-b028-86f4b6e9d9ca";
const ALCANCE = "offline_access Files.ReadWrite Mail.Read User.Read";
const RAIZ = "REG";
const FILA0 = 11, FILA1 = 208;
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (c: unknown, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const URL_SB = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const enc = (p: string) => p.split("/").map(encodeURIComponent).join("/");
const txt = (v: unknown) => (v == null ? "" : String(v)).trim();
const numero = (v: unknown) => { const n = typeof v === "number" ? v : Number(String(v ?? "").replace(/\./g, "").replace(",", ".")); return Number.isFinite(n) ? n : 0; };
const hoja = (n: string) => `worksheets('${encodeURIComponent(n.replace(/'/g, "''"))}')`;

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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const b = await req.json().catch(() => ({}));
    if (!b.encargo_id) return json({ error: "Falta el encargo." }, 400);
    const usuario = createClient(URL_SB, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const [{ data: esAdmin }, { data: rol }] = await Promise.all([usuario.rpc("es_admin"), usuario.rpc("rol_en_encargo", { p_encargo: b.encargo_id })]);
    if (!esAdmin && !rol) return json({ error: "Sin acceso." }, 403);
    const { data: e } = await admin.from("encargos").select("nombre,onedrive_carpeta,modulo_presupuesto").eq("id", b.encargo_id).single();
    if (!e) return json({ error: "Encargo no encontrado." }, 404);
    if (e.modulo_presupuesto === false) return json({ publicado: false });
    const at = await accesoGraph();
    const carpeta = `${e.onedrive_carpeta || `${RAIZ}/${String(e.nombre).toUpperCase()}`}/PRESUPUESTO`;
    let hijos: any[] = [];
    try { hijos = (await graph(at, `/me/drive/root:/${enc(carpeta)}:/children?$top=200&$select=id,name,file,lastModifiedDateTime`))?.value || []; } catch (_) { hijos = []; }
    const pdfs = hijos.filter((f) => f.file && /PRESUPUESTO POR (CAPITULOS|ESPACIOS)\.pdf$/i.test(f.name) && !/^ZL_/i.test(f.name));
    const xls = hijos.filter((f) => f.file && /\.xlsx$/i.test(f.name) && /PRESUPUESTO INTERNO/i.test(f.name))
      .sort((a, b2) => (b2.lastModifiedDateTime > a.lastModifiedDateTime ? 1 : -1))[0];
    if (!pdfs.length || !xls) return json({ publicado: false });
    // Lectura sin guardar cambios (sesión que no persiste)
    const ses = await graph(at, `/me/drive/items/${xls.id}/workbook/createSession`, { method: "POST", body: JSON.stringify({ persistChanges: false }) });
    const hd = { "workbook-session-id": ses.id };
    const rango = async (nh: string, dir: string) => (await graph(at, `/me/drive/items/${xls.id}/workbook/${hoja(nh)}/range(address='${dir}')?$select=values`, { headers: hd }))?.values || [];
    let datos: unknown[][], filas: unknown[][], caps: unknown[][], esps: unknown[][], cierre: unknown[][];
    try {
      [datos, filas, caps, esps, cierre] = await Promise.all([rango("DATOS", "A10:B10"), rango("PRESUPUESTO", `A${FILA0}:I${FILA1}`), rango("LISTAS", "A5:J54"), rango("LISTAS", "L5:R34"), rango("LISTAS", "T5:V12")]);
    } finally {
      await graph(at, `/me/drive/items/${xls.id}/workbook/closeSession`, { method: "POST", headers: hd, body: "{}" }).catch(() => {});
    }
    const totales = cierre.filter((r) => txt(r[1])).map((r) => ({ texto: txt(r[1]), valor: numero(r[2]) }));
    const val = (t: RegExp) => totales.find((x) => t.test(x.texto))?.valor || 0;
    return json({
      publicado: true,
      documentos: pdfs.map((f) => ({ nombre: f.name, fecha: f.lastModifiedDateTime, vista: /ESPACIOS/i.test(f.name) ? "espacios" : "capitulos" })),
      capitulos: caps.filter((r) => txt(r[0]) && numero(r[9]) > 0).map((r) => ({ titulo: txt(r[2]), grupo: txt(r[3]), subtotal: numero(r[9]) })),
      espacios: esps.filter((r) => txt(r[0]) && numero(r[6]) > 0).map((r) => ({ nombre: txt(r[0]), subtotal: numero(r[6]) })),
      items: filas.filter((r) => txt(r[0]) && numero(r[6]) > 0 && numero(r[8]) > 0)
        .map((r) => ({ capitulo: txt(r[2]), espacio: txt(r[3]) || "General", descripcion: txt(r[4]), unidad: txt(r[5]), cant: numero(r[6]), total: numero(r[8]) })),
      resumen: { capitulos: val(/^total cap/i), total: val(/total del encargo/i) },
      area: numero(datos[0]?.[1]),
    });
  } catch (err) {
    return json({ error: (err as Error).message }, 500);
  }
});
