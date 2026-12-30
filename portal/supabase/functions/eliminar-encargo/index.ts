// Elimina un encargo (solo administración). Antes de borrar guarda en OneDrive una copia con todos sus datos:
// REG/REG  I  GESTION INTEGRAL/REG  I  COPIAS DE SEGURIDAD/«AAAA MM DD _ ENCARGO ELIMINADO _ CÓDIGO _ NOMBRE.zip» (un JSON por tabla).
// Si la copia no se puede guardar, el encargo no se borra. Los movimientos de finanzas pasan a regenerativo (general).
import { createClient } from "npm:@supabase/supabase-js@2";
import { zipSync, strToU8 } from "npm:fflate@0.8.2";

const TENANT = "d5bde326-cff3-4067-b8ed-8821209cee21";
const CLIENTE = "5fb20396-2b10-470b-b028-86f4b6e9d9ca";
const CARPETA = "REG/REG  I  GESTION INTEGRAL/REG  I  COPIAS DE SEGURIDAD";
// Todo lo que cuelga del encargo (se borra con él, salvo finanzas y propuestas, que quedan sin encargo)
const TABLAS = ["comentarios", "correos_encargo", "cuentas_cobro", "documentos", "documentos_datos", "encargo_adicionales", "encargo_cuotas",
  "encargo_dias_no_laborables", "encargo_responsables", "excel_sincronia", "fin_cambios", "fin_movimientos", "gantt_detalle", "gantt_publicado",
  "gantt_tareas", "historial_encargo", "invitaciones", "miembros_encargo", "pendientes", "presupuesto_ejecutado", "presupuestos", "propuestas"];
const URL_SB = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (c: unknown, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const enc = (p: string) => p.split("/").map(encodeURIComponent).join("/");
const limpio = (s: string) => String(s || "").replace(/[\\/:*?"<>|#%]/g, " ").replace(/\s+/g, " ").trim().toUpperCase();

async function token(scope: string) {
  const { data } = await admin.from("integraciones").select("refresh_token").eq("id", "onedrive").maybeSingle();
  if (!data?.refresh_token) throw new Error("OneDrive no está conectado.");
  const r = await fetch(`https://login.microsoftonline.com/${TENANT}/oauth2/v2.0/token`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CLIENTE, client_secret: Deno.env.get("MS_CLIENT_SECRET") ?? "", scope, grant_type: "refresh_token", refresh_token: data.refresh_token }),
  });
  const t = await r.json(); if (!r.ok) throw new Error(t.error_description || "Microsoft rechazó la conexión.");
  return t.access_token as string;
}
const G = (at: string, ruta: string, init: RequestInit = {}) => fetch(`https://graph.microsoft.com/v1.0${ruta}`, { ...init, headers: { Authorization: `Bearer ${at}`, ...(init.headers || {}) } });
async function asegurarCarpeta(at: string, ruta: string) {
  if ((await G(at, `/me/drive/root:/${enc(ruta)}?$select=id`)).ok) return;
  const p = ruta.split("/"); const nombre = p.pop()!;
  const r = await G(at, `/me/drive/root:/${enc(p.join("/"))}:/children`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: nombre, folder: {}, "@microsoft.graph.conflictBehavior": "fail" }) });
  if (!r.ok && r.status !== 409) throw new Error(`No se pudo crear la carpeta de copias (${r.status}).`);
}
async function subir(at: string, ruta: string, bin: Uint8Array) {
  const s = await G(at, `/me/drive/root:/${enc(ruta)}:/createUploadSession`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ item: { "@microsoft.graph.conflictBehavior": "rename" } }) });
  const sj = await s.json(); if (!s.ok) throw new Error(sj?.error?.message || `Carga ${s.status}`);
  const PED = 5 * 1024 * 1024; let r: Response | null = null;
  for (let i = 0; i < bin.length; i += PED) {
    const parte = bin.subarray(i, Math.min(i + PED, bin.length));
    r = await fetch(sj.uploadUrl, { method: "PUT", headers: { "Content-Range": `bytes ${i}-${i + parte.length - 1}/${bin.length}` }, body: parte });
    if (!r.ok && r.status !== 202) throw new Error(`Carga ${r.status}`);
  }
  const fin = r ? await r.json().catch(() => ({})) : {};
  if (!fin?.id) throw new Error("OneDrive no confirmó la copia.");
  return fin;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const usuario = createClient(URL_SB, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: esAdmin } = await usuario.rpc("es_admin");
    if (!esAdmin) return json({ error: "Solo administración puede eliminar encargos." }, 403);
    const { encargo_id } = await req.json().catch(() => ({}));
    const { data: e, error: e0 } = await admin.from("encargos").select("*").eq("id", encargo_id).maybeSingle();
    if (e0) throw e0;
    if (!e) return json({ error: "No encontré el encargo." }, 404);

    // 1. Copia de todos sus datos (sin la contraseña de acceso del cliente)
    const { acceso_clave: _fuera, ...encargo } = e as Record<string, unknown>;
    const archivos: Record<string, Uint8Array> = { "encargos.json": strToU8(JSON.stringify([encargo], null, 1)) };
    const resumen: Record<string, number> = { encargos: 1 };
    for (const t of TABLAS) {
      const { data, error } = await admin.from(t).select("*").eq("encargo_id", encargo_id);
      if (error) throw new Error(`${t}: ${error.message}`);
      resumen[t] = (data || []).length;
      if (data?.length) archivos[`${t}.json`] = strToU8(JSON.stringify(data, null, 1));
    }
    const { data: pres } = await admin.from("presupuestos").select("id").eq("encargo_id", encargo_id);
    if (pres?.length) {
      const { data } = await admin.from("presupuesto_capitulos").select("*").in("presupuesto_id", pres.map((p: any) => p.id));
      if (data?.length) { archivos["presupuesto_capitulos.json"] = strToU8(JSON.stringify(data, null, 1)); resumen.presupuesto_capitulos = data.length; }
    }
    if ((e as any).cliente_id) {
      const { data } = await admin.from("clientes").select("*").eq("id", (e as any).cliente_id);
      if (data?.length) archivos["clientes.json"] = strToU8(JSON.stringify(data, null, 1));
    }
    const ahora = new Date(Date.now() - 5 * 3600e3);   // hora de Bogotá
    const dia = ahora.toISOString().slice(0, 10).replace(/-/g, " ");
    archivos["LEEME.txt"] = strToU8(`Copia del encargo ${(e as any).codigo} · ${(e as any).nombre}, guardada antes de eliminarlo del portal de regenerativo.\nFecha: ${ahora.toISOString().slice(0, 16).replace("T", " ")} (Bogotá)\nUn archivo JSON por tabla. Los movimientos de finanzas siguen en el portal, en regenerativo (general).\n\nFilas por tabla:\n${Object.entries(resumen).map(([t, n]) => `${t}: ${n}`).join("\n")}\n`);
    const zip = zipSync(archivos, { level: 9 });
    const nombre = `${dia} _ ENCARGO ELIMINADO _ ${limpio((e as any).codigo)} _ ${limpio(String((e as any).nombre).replace(/^\s*\d{2}\s+I\s+/, ""))}.zip`;
    try {
      const at = await token("offline_access Files.ReadWrite User.Read");
      await asegurarCarpeta(at, CARPETA);
      await subir(at, `${CARPETA}/${nombre}`, zip);
    } catch (err) {
      return json({ error: `No eliminé el encargo porque no se pudo guardar su copia de seguridad en OneDrive: ${(err as Error).message}` }, 502);
    }

    // 2. Ahora sí se borra (lo suyo se va en cascada; finanzas y propuestas quedan sin encargo)
    const { error: e2 } = await admin.from("encargos").delete().eq("id", encargo_id);
    if (e2) return json({ error: `La copia quedó guardada (${nombre}), pero el encargo no se pudo eliminar: ${e2.message}` }, 500);
    return json({ ok: true, copia: nombre, carpeta: "REG  I  COPIAS DE SEGURIDAD" });
  } catch (err) {
    return json({ error: (err as Error).message ?? String(err) }, 500);
  }
});
