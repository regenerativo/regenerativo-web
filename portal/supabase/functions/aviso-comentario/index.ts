// Aviso al equipo cuando un cliente escribe una duda o un comentario en el portal. POST {comentario_id}.
// Lo pide quien escribió el comentario (o administración). Llega a proyectos@ con el asunto de Andrés:
// «REG  I  NOMBRE DE PROYECTO  I  Duda del cliente» (o «Comentario del cliente»).
// Reemplaza la acción 'aviso_comentario' de onedrive-conexion, que mandaba «Duda de cliente · 26  I  NOMBRE».
import { createClient } from "npm:@supabase/supabase-js@2";

const TENANT = "d5bde326-cff3-4067-b8ed-8821209cee21";
const CLIENTE = "5fb20396-2b10-470b-b028-86f4b6e9d9ca";
const CORREO_PROYECTOS = "proyectos@regenerativo.co";
const PORTAL = "https://regenerativo.co/portal/";
const MEMB = "https://regenerativo.co/portal/assets/correo";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (c: unknown, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const URL_SB = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const esc = (s: string) => (s || "").replace(/[&<>]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" } as Record<string, string>)[x]);
// «26  I  CASA E» → «REG  I  CASA E  I  texto» (formato de asunto de Andrés, igual que en correo-cliente)
const asuntoREG = (encargo: string, texto: string) => `REG  I  ${String(encargo || "").replace(/^\s*\d{2}\s+I\s+/, "").trim()}  I  ${texto}`;

const membrete = (contenido: string) => `<!doctype html><html><head><meta charset="utf-8"><style>@font-face{font-family:"Metronic Pro";src:url(https://regenerativo.co/portal/assets/fonts/metronic-regular.woff) format("woff")}</style></head>
<body style="margin:0;padding:0;background:#ffffff"><table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;background:#ffffff;border-collapse:collapse;margin:0">
<tr><td style="padding:32px 32px 0"><img src="${MEMB}/membrete-sup.png" width="440" alt="PORTAL DE ENCARGOS · regenerativo" style="display:block;width:440px;max-width:100%;height:auto;border:0"></td></tr>
<tr><td style="padding:30px 32px 8px;font-family:'Metronic Pro',Arial,sans-serif;color:#1D1D1B;font-size:15px;line-height:1.55">${contenido}</td></tr>
<tr><td style="padding:34px 32px 32px"><img src="${MEMB}/membrete-inf.png" width="440" alt="Área de Proyectos · Por _ regenerativo · www.regenerativo.co · @_regenerativo_ · +57 320 215 0932" style="display:block;width:440px;max-width:100%;height:auto;border:0"></td></tr>
</table></body></html>`;
const CEJA = (t: string) => `<p style="margin:0 0 6px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#7A7A7A">${t}</p>`;

async function tokenCorreo() {
  const { data: ig } = await admin.from("integraciones").select("refresh_token").eq("id", "onedrive").maybeSingle();
  if (!ig?.refresh_token) throw new Error("OneDrive no está conectado.");
  const r = await fetch(`https://login.microsoftonline.com/${TENANT}/oauth2/v2.0/token`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CLIENTE, client_secret: Deno.env.get("MS_CLIENT_SECRET") ?? "", scope: "offline_access Mail.Send", grant_type: "refresh_token", refresh_token: ig.refresh_token }),
  });
  const t = await r.json();
  if (!r.ok) throw new Error("Falta el permiso para enviar correos: reconecta OneDrive en Ajustes.");
  if (t.refresh_token) await admin.from("integraciones").update({ refresh_token: t.refresh_token, actualizado: new Date().toISOString() }).eq("id", "onedrive");
  return t.access_token as string;
}

async function avisar(id: string) {
  const { data: c } = await admin.from("comentarios").select("id,texto,tipo,autor_nombre,avisado,creado,encargo:encargos(nombre,codigo)").eq("id", id).single();
  if (!c) throw new Error("Comentario no encontrado.");
  if (c.avisado) return { enviado: true, ya: true };
  let at: string;
  try { at = await tokenCorreo(); } catch (err) { return { enviado: false, motivo: (err as Error).message }; }
  const e: any = c.encargo || {};
  const tipo = c.tipo === "duda" ? "Duda" : "Comentario";
  const html = membrete(`${CEJA(`${tipo} del cliente`)}
    <h2 style="margin:0 0 6px;font-weight:400;font-size:22px;line-height:1.3">${esc(e.nombre)}</h2>
    <p style="color:#7A7A7A;margin:0 0 18px">${esc(c.autor_nombre || "Cliente")} · ${new Date(c.creado).toLocaleString("es-CO", { timeZone: "America/Bogota" })}</p>
    <p style="font-size:16px;line-height:1.5;border-top:1px dotted #CFCFCF;border-bottom:1px dotted #CFCFCF;padding:12px 0">${esc(c.texto).replace(/\n/g, "<br>")}</p>
    <p style="margin:24px 0"><a href="${PORTAL}#/encargos" style="display:inline-block;background:#1D1D1B;color:#fff;text-decoration:none;border-radius:999px;padding:11px 22px;font-size:14px">Responder en el portal</a></p>`);
  const r = await fetch("https://graph.microsoft.com/v1.0/me/sendMail", {
    method: "POST", headers: { Authorization: `Bearer ${at}`, "Content-Type": "application/json" },
    body: JSON.stringify({ message: { subject: asuntoREG(e.nombre, `${tipo} del cliente`), body: { contentType: "HTML", content: html }, toRecipients: [{ emailAddress: { address: CORREO_PROYECTOS } }] }, saveToSentItems: false }),
  });
  if (!r.ok) return { enviado: false, motivo: "No se pudo enviar el correo." };
  await admin.from("comentarios").update({ avisado: new Date().toISOString() }).eq("id", id);
  return { enviado: true };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const b = await req.json().catch(() => ({}));
    if (!b.comentario_id) return json({ error: "Falta el comentario." }, 400);
    const usuario = createClient(URL_SB, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: yo } = await usuario.auth.getUser();
    if (!yo?.user) return json({ error: "Sesión no válida." }, 401);
    const [{ data: esAdmin }, { data: c }] = await Promise.all([usuario.rpc("es_admin"), usuario.from("comentarios").select("id,autor").eq("id", b.comentario_id).maybeSingle()]);
    if (!c || (c.autor !== yo.user.id && !esAdmin)) return json({ error: "Sin acceso." }, 403);
    return json(await avisar(c.id));
  } catch (err) {
    return json({ error: (err as Error).message }, 500);
  }
});
