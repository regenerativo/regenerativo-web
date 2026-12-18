// Copia de seguridad semanal de la base de datos del portal (domingo 3:00 a. m. Bogotá, pg_cron con la clave 'cron').
// Guarda un .zip con un JSON por tabla en OneDrive: REG/REG  I  GESTION INTEGRAL/REG  I  COPIAS DE SEGURIDAD.
// Nombre: "AAAA MM DD _ COPIA BASE DE DATOS.zip". Si falla, llega un correo a apardo@regenerativo.co.
import { createClient } from "npm:@supabase/supabase-js@2";
import { zipSync, strToU8 } from "npm:fflate@0.8.2";

const TENANT = "d5bde326-cff3-4067-b8ed-8821209cee21";
const CLIENTE = "5fb20396-2b10-470b-b028-86f4b6e9d9ca";
const CARPETA = "REG/REG  I  GESTION INTEGRAL/REG  I  COPIAS DE SEGURIDAD";
const AVISO = "apardo@regenerativo.co";
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const json = (c: unknown, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { "Content-Type": "application/json" } });
const enc = (p: string) => p.split("/").map(encodeURIComponent).join("/");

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
  if (!r.ok && r.status !== 409) throw new Error(`No se pudo crear la carpeta (${r.status}).`);
}

async function subir(at: string, ruta: string, bin: Uint8Array) {
  // Sesión de carga (sirve para cualquier tamaño)
  const s = await G(at, `/me/drive/root:/${enc(ruta)}:/createUploadSession`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ item: { "@microsoft.graph.conflictBehavior": "replace" } }) });
  const sj = await s.json(); if (!s.ok) throw new Error(sj?.error?.message || `Carga ${s.status}`);
  const PED = 5 * 1024 * 1024; let r: Response | null = null;
  for (let i = 0; i < bin.length; i += PED) {
    const parte = bin.subarray(i, Math.min(i + PED, bin.length));
    r = await fetch(sj.uploadUrl, { method: "PUT", headers: { "Content-Range": `bytes ${i}-${i + parte.length - 1}/${bin.length}` }, body: parte });
    if (!r.ok && r.status !== 202) throw new Error(`Carga ${r.status}: ${(await r.text()).slice(0, 200)}`);
  }
  return r ? await r.json().catch(() => ({})) : {};
}

async function avisarFalla(msg: string) {
  try {
    const at = await token("offline_access Mail.Send");
    await fetch("https://graph.microsoft.com/v1.0/me/sendMail", {
      method: "POST", headers: { Authorization: `Bearer ${at}`, "Content-Type": "application/json" },
      body: JSON.stringify({ message: { subject: "No se pudo hacer la copia de seguridad del portal", body: { contentType: "HTML",
        content: `<div style="font-family:Arial,sans-serif;color:#1E221D;font-size:15px;line-height:1.55"><p>La copia de seguridad semanal de la base de datos del portal no se pudo guardar en OneDrive.</p><p style="color:#7A7A7A">Motivo: ${msg.replace(/[<>&]/g, "")}</p></div>` },
        toRecipients: [{ emailAddress: { address: AVISO } }] }, saveToSentItems: false }),
    });
  } catch (_) { /* sin correo */ }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Método no permitido." }, 405);
  const b = await req.json().catch(() => ({}));
  const { data: k } = await admin.from("integraciones").select("refresh_token").eq("id", "cron").maybeSingle();
  if (!k?.refresh_token || b.clave !== k.refresh_token) return json({ error: "Sin acceso." }, 403);
  try {
    const { data: tablas, error } = await admin.rpc("copia_tablas"); if (error) throw error;
    const archivos: Record<string, Uint8Array> = {}; const resumen: Record<string, number> = {};
    for (const t of [...(tablas as string[]), "auth.users"]) {
      const { data, error: e } = await admin.rpc("copia_tabla", { p_tabla: t }); if (e) throw new Error(`${t}: ${e.message}`);
      const filas = (data as unknown[]) || []; resumen[t] = filas.length;
      archivos[`${t === "auth.users" ? "auth_usuarios" : t}.json`] = strToU8(JSON.stringify(filas, null, 1));
    }
    const ahora = new Date(Date.now() - 5 * 3600e3); // hora de Bogotá
    const dia = ahora.toISOString().slice(0, 10).replace(/-/g, " ");
    archivos["LEEME.txt"] = strToU8(`Copia de seguridad de la base de datos del portal de regenerativo\nFecha: ${ahora.toISOString().slice(0, 16).replace("T", " ")} (Bogotá)\nUn archivo JSON por tabla. auth_usuarios.json trae solo id, correo, fecha y estado de cada usuario (sin contraseñas).\n\nFilas por tabla:\n${Object.entries(resumen).map(([t, n]) => `${t}: ${n}`).join("\n")}\n`);
    const zip = zipSync(archivos, { level: 9 });
    const at = await token("offline_access Files.ReadWrite User.Read");
    await asegurarCarpeta(at, CARPETA);
    const nombre = `${dia} _ COPIA BASE DE DATOS.zip`;
    await subir(at, `${CARPETA}/${nombre}`, zip);
    return json({ ok: true, archivo: nombre, tablas: Object.keys(resumen).length, filas: Object.values(resumen).reduce((a, n) => a + n, 0), bytes: zip.length });
  } catch (e) {
    const msg = (e as Error).message; await avisarFalla(msg);
    return json({ error: msg }, 500);
  }
});
