// Todo lo que llega al correo de regenerativo (buzón principal y sus alias: proyectos@, facturación@, info@…) también llega como
// notificación al celular. Corre cada 5 minutos (pg_cron con la clave 'cron'). No avisa correo no deseado, eliminados, borradores
// ni los avisos de Bancolombia y Nequi (esos ya llegan como «Gasto por aprobar» / «Ingreso por confirmar»).
// Última revisión guardada en integraciones id 'correo_push' (cuenta = fecha ISO). La primera vez arranca desde ahora.
import { createClient } from "npm:@supabase/supabase-js@2";

const TENANT = "d5bde326-cff3-4067-b8ed-8821209cee21";
const CLIENTE = "5fb20396-2b10-470b-b028-86f4b6e9d9ca";
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const json = (c: unknown, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { "Content-Type": "application/json" } });
const BANCOS = /bancolombia|nequi|notificacionesbancolombia|alertasynotificaciones/i;

async function token() {
  const { data: ig } = await admin.from("integraciones").select("refresh_token").eq("id", "onedrive").maybeSingle();
  if (!ig?.refresh_token) throw new Error("Microsoft no está conectado.");
  const r = await fetch(`https://login.microsoftonline.com/${TENANT}/oauth2/v2.0/token`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CLIENTE, client_secret: Deno.env.get("MS_CLIENT_SECRET") ?? "", scope: "offline_access Mail.Read", grant_type: "refresh_token", refresh_token: ig.refresh_token }),
  });
  const t = await r.json(); if (!r.ok) throw new Error(t.error_description || "Sin permiso de correo.");
  return t.access_token as string;
}

async function avisar(titulo: string, cuerpo: string, url: string, clave: string) {
  await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/avisar-push`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clave, para: "admin", titulo, cuerpo, url, tipo: "correo" }),
  });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Método no permitido." }, 405);
  const b = await req.json().catch(() => ({}));
  const { data: k } = await admin.from("integraciones").select("refresh_token").eq("id", "cron").maybeSingle();
  if (!k?.refresh_token || b.clave !== k.refresh_token) return json({ error: "Sin acceso." }, 403);
  try {
    const { data: est } = await admin.from("integraciones").select("cuenta").eq("id", "correo_push").maybeSingle();
    const ahora = new Date().toISOString().replace(/\.\d+Z$/, "Z");
    if (!est?.cuenta) { await admin.from("integraciones").upsert({ id: "correo_push", refresh_token: "-", cuenta: ahora, actualizado: ahora }); return json({ ok: true, inicio: ahora }); }
    const at = await token();
    // Las reglas de Outlook mueven los correos a otras carpetas: se revisan todas menos enviados, eliminados, no deseado, borradores y bandeja de salida
    const fuera = new Set<string>();
    for (const f of ["sentitems", "deleteditems", "junkemail", "drafts", "outbox"]) {
      try { const x = await fetch(`https://graph.microsoft.com/v1.0/me/mailFolders/${f}?$select=id`, { headers: { Authorization: `Bearer ${at}` } }); if (x.ok) fuera.add((await x.json()).id); } catch (_) { /* sin carpeta */ }
    }
    const url = `https://graph.microsoft.com/v1.0/me/messages?$filter=${encodeURIComponent(`receivedDateTime gt ${est.cuenta}`)}&$orderby=receivedDateTime asc&$top=50&$select=id,internetMessageId,subject,from,bodyPreview,webLink,receivedDateTime,isDraft,parentFolderId`;
    const r = await fetch(url, { headers: { Authorization: `Bearer ${at}` } });
    const d = await r.json(); if (!r.ok) throw new Error(d?.error?.message || `Graph ${r.status}`);
    const vistos = new Set<string>();
    const nuevos = (d.value || []).filter((m: any) => {
      if (m.isDraft || fuera.has(m.parentFolderId)) return false;
      if (BANCOS.test(m.from?.emailAddress?.address || "") || BANCOS.test(m.from?.emailAddress?.name || "")) return false;
      const k = m.internetMessageId || m.id; if (vistos.has(k)) return false; vistos.add(k); return true;   // el mismo correo a varios alias llega una vez
    });
    const ultimo = (d.value || []).reduce((u: string, m: any) => (m.receivedDateTime > u ? m.receivedDateTime : u), est.cuenta);
    if (nuevos.length > 4) {
      await avisar(`${nuevos.length} correos nuevos`, nuevos.slice(0, 4).map((m: any) => `${m.from?.emailAddress?.name || m.from?.emailAddress?.address}: ${m.subject || "(sin asunto)"}`).join(" · ").slice(0, 230), "https://outlook.office.com/mail/inbox", k.refresh_token);
    } else {
      for (const m of nuevos) {
        const de = m.from?.emailAddress?.name || m.from?.emailAddress?.address || "Correo";
        await avisar(`${de}`.slice(0, 80), `${m.subject || "(sin asunto)"}${m.bodyPreview ? " · " + m.bodyPreview : ""}`.slice(0, 230), m.webLink || "https://outlook.office.com/mail/inbox", k.refresh_token);
      }
    }
    await admin.from("integraciones").update({ cuenta: ultimo, actualizado: ahora }).eq("id", "correo_push");
    return json({ ok: true, revisados: (d.value || []).length, avisados: nuevos.length });
  } catch (e) { return json({ error: (e as Error).message }, 500); }
});
