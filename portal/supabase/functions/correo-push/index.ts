// Avisos de correo al celular y al portal. Corre cada 5 minutos (pg_cron con la clave 'cron').
// Desde el 23 dic 2026 (revisión general, aprobada por Andrés) solo avisa los correos que tienen que ver con el trabajo:
//   · los que manda un cliente (correo de su ficha en Clientes), o
//   · los que nombran un encargo vivo o una propuesta pendiente (código de 5 cifras o nombre) en el asunto.
// El resto ya lo avisa Outlook; no se repite aquí. Tampoco avisa no deseado, eliminados, borradores ni Bancolombia/Nequi.
// Cada aviso dice a qué correo de regenerativo llegó (apardo@, proyectos@, info@, facturacion@…), para no confundirlos.
// Al tocar el aviso se abre ese correo en Mail de Apple (página /portal/abrir-correo.html; Outlook web queda de respaldo).
// Cada correo se avisa UNA sola vez: se guardan los ya revisados (integraciones id 'correo_push': cuenta = fecha de la última
// revisión, refresh_token = lista de los últimos correos revisados).
// Fecha de envío automática: también revisa Enviados. Si Andrés manda una propuesta con su asunto («REG  I  NOMBRE  I  …» y la
// palabra propuesta o el código REGPE), esa propuesta queda enviada con la fecha del correo (si estaba en borrador o sin fecha).
// Al cliente no le llega nada por esto. Última revisión de Enviados en integraciones id 'propuesta_enviada'.
import { createClient } from "npm:@supabase/supabase-js@2";

const TENANT = "d5bde326-cff3-4067-b8ed-8821209cee21";
const CLIENTE = "5fb20396-2b10-470b-b028-86f4b6e9d9ca";
const DOMINIO = "@regenerativo.co";
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const json = (c: unknown, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { "Content-Type": "application/json" } });
const BANCOS = /bancolombia|nequi|notificacionesbancolombia|alertasynotificaciones/i;
const abrir = (m?: any) => {
  const q = new URLSearchParams();
  if (m?.internetMessageId) q.set("m", m.internetMessageId);
  q.set("w", m?.webLink || "https://outlook.office.com/mail/inbox");
  return `/portal/abrir-correo.html?${q.toString()}`;
};
const norm = (t: string) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const nombreLimpio = (n: string) => norm(String(n || "").replace(/^\d{2}\s+I\s+/i, ""));
const cifras = (codigo: string) => (String(codigo || "").match(/(\d{5})/) || [])[1] || "";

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

// A qué correo(s) de regenerativo llegó: los de Para y CC con @regenerativo.co. Si no aparece ninguno (copia oculta,
// listas de envío), se usa el buzón principal.
function destino(m: any, buzon: string) {
  const dirs = [...(m.toRecipients || []), ...(m.ccRecipients || [])]
    .map((x: any) => String(x?.emailAddress?.address || "").toLowerCase())
    .filter((a: string) => a.endsWith(DOMINIO));
  const unicos = [...new Set(dirs.map((a: string) => a.replace(DOMINIO, "@")))];
  return unicos.length ? unicos.join(" · ") : buzon;
}

// Lo que hace que un correo sea del trabajo: correos de clientes y palabras clave de encargos vivos y propuestas pendientes
async function contexto() {
  const [{ data: clis }, { data: encs }, { data: props }] = await Promise.all([
    admin.from("clientes").select("email"),
    admin.from("encargos").select("codigo,nombre,estado").in("estado", ["activo", "por_iniciar"]),
    admin.from("propuestas").select("id,codigo,nombre,estado,fecha_envio").in("estado", ["borrador", "en_espera"]),
  ]);
  const correos = new Set<string>();
  for (const c of clis || []) for (const a of String(c.email || "").split(/[,;\s]+/)) if (a.includes("@")) correos.add(a.trim().toLowerCase());
  const claves: RegExp[] = [];
  const agregar = (codigo: string, nombre: string) => {
    const n = cifras(codigo); if (n) claves.push(new RegExp(`(^|\\D)${n}(\\D|$)`));
    const l = nombreLimpio(nombre); if (l.length >= 6) claves.push(new RegExp(`(^|[^a-z0-9])${esc(l)}([^a-z0-9]|$)`));
  };
  for (const e of encs || []) agregar(e.codigo, e.nombre);
  for (const p of props || []) agregar(p.codigo, p.nombre);
  return { correos, claves, props: props || [] };
}

// Propuestas enviadas desde Outlook: Enviados desde la última revisión
async function propuestasEnviadas(at: string, props: any[]) {
  const { data: est } = await admin.from("integraciones").select("cuenta").eq("id", "propuesta_enviada").maybeSingle();
  const ahora = new Date().toISOString().replace(/\.\d+Z$/, "Z");
  if (!est?.cuenta) { await admin.from("integraciones").upsert({ id: "propuesta_enviada", refresh_token: "-", cuenta: ahora, actualizado: ahora }); return 0; }
  const url = `https://graph.microsoft.com/v1.0/me/mailFolders/sentitems/messages?$filter=${encodeURIComponent(`sentDateTime ge ${est.cuenta}`)}&$orderby=sentDateTime asc&$top=50&$select=id,subject,sentDateTime`;
  const r = await fetch(url, { headers: { Authorization: `Bearer ${at}` } });
  const d = await r.json(); if (!r.ok) throw new Error(d?.error?.message || `Graph ${r.status}`);
  let marcadas = 0;
  const pendientes = props.filter((p) => p.estado === "borrador" || !p.fecha_envio);
  for (const m of d.value || []) {
    const s = norm(m.subject || "");
    if (/^(re|rv|fw|fwd|reenviar)\s*:/.test(s)) continue;   // respuestas y reenvíos no cuentan como envío de la propuesta
    if (!/(^|[^a-z])reg\s+i\s/.test(s)) continue;            // solo con su asunto «REG  I  …»
    const conCodigo = (p: any) => { const n = cifras(p.codigo); return n && new RegExp(`(^|\\D)${n}(\\D|$)`).test(s); };
    const conNombre = (p: any) => { const l = nombreLimpio(p.nombre); return l.length >= 4 && new RegExp(`(^|[^a-z0-9])${esc(l)}([^a-z0-9]|$)`).test(s); };
    const habla = /propuesta|regpe/.test(s);
    const cand = pendientes.filter((p) => conCodigo(p) || (habla && conNombre(p)));
    if (cand.length !== 1) continue;                          // si no queda claro cuál propuesta es, no se toca
    const p = cand[0];
    const dia = new Date(m.sentDateTime).toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
    const cambios: Record<string, unknown> = { fecha_envio: p.fecha_envio || dia };
    if (p.estado === "borrador") cambios.estado = "en_espera";
    const { error } = await admin.from("propuestas").update(cambios).eq("id", p.id);
    if (!error) { marcadas++; p.estado = "en_espera"; p.fecha_envio = cambios.fecha_envio; }
  }
  const ultimo = (d.value || []).reduce((u: string, m: any) => (m.sentDateTime > u ? m.sentDateTime : u), est.cuenta);
  await admin.from("integraciones").update({ cuenta: ultimo, actualizado: ahora }).eq("id", "propuesta_enviada");
  return marcadas;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Método no permitido." }, 405);
  const b = await req.json().catch(() => ({}));
  const { data: k } = await admin.from("integraciones").select("refresh_token").eq("id", "cron").maybeSingle();
  if (!k?.refresh_token || b.clave !== k.refresh_token) return json({ error: "Sin acceso." }, 403);
  try {
    const { data: est } = await admin.from("integraciones").select("cuenta,refresh_token").eq("id", "correo_push").maybeSingle();
    const ahora = new Date().toISOString().replace(/\.\d+Z$/, "Z");
    if (!est?.cuenta) { await admin.from("integraciones").upsert({ id: "correo_push", refresh_token: "[]", cuenta: ahora, actualizado: ahora }); return json({ ok: true, inicio: ahora }); }
    let avisados: string[] = [];
    try { const x = JSON.parse(est.refresh_token || "[]"); if (Array.isArray(x)) avisados = x; } catch (_) { /* lista vacía */ }
    const yaAvisado = new Set(avisados);
    const at = await token();
    const ctx = await contexto();
    let enviadas = 0;
    try { enviadas = await propuestasEnviadas(at, ctx.props); } catch (e) { console.error("enviados:", (e as Error).message); }
    // Buzón principal (para los correos sin un alias visible)
    let buzon = "apardo@";
    try { const yo = await fetch("https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName", { headers: { Authorization: `Bearer ${at}` } }); if (yo.ok) { const y = await yo.json(); const a = String(y.mail || y.userPrincipalName || "").toLowerCase(); if (a.endsWith(DOMINIO)) buzon = a.replace(DOMINIO, "@"); } } catch (_) { /* se queda el predeterminado */ }
    // Las reglas de Outlook mueven los correos a otras carpetas: se revisan todas menos enviados, eliminados, no deseado, borradores y bandeja de salida
    const fuera = new Set<string>();
    for (const f of ["sentitems", "deleteditems", "junkemail", "drafts", "outbox"]) {
      try { const x = await fetch(`https://graph.microsoft.com/v1.0/me/mailFolders/${f}?$select=id`, { headers: { Authorization: `Bearer ${at}` } }); if (x.ok) fuera.add((await x.json()).id); } catch (_) { /* sin carpeta */ }
    }
    const url = `https://graph.microsoft.com/v1.0/me/messages?$filter=${encodeURIComponent(`receivedDateTime ge ${est.cuenta}`)}&$orderby=receivedDateTime asc&$top=50&$select=id,internetMessageId,subject,from,toRecipients,ccRecipients,bodyPreview,webLink,receivedDateTime,isDraft,parentFolderId`;
    const r = await fetch(url, { headers: { Authorization: `Bearer ${at}` } });
    const d = await r.json(); if (!r.ok) throw new Error(d?.error?.message || `Graph ${r.status}`);
    const vistos = new Set<string>();
    const delTrabajo = (m: any) => {
      if (ctx.correos.has(String(m.from?.emailAddress?.address || "").toLowerCase())) return true;
      const s = norm(m.subject || "");
      return ctx.claves.some((re) => re.test(s));
    };
    const nuevos = (d.value || []).filter((m: any) => {
      const k = m.internetMessageId || m.id;
      if (yaAvisado.has(k) || vistos.has(k)) return false;   // ya revisado antes, o el mismo correo a varios alias
      vistos.add(k);
      if (m.isDraft || fuera.has(m.parentFolderId)) return false;
      if (BANCOS.test(m.from?.emailAddress?.address || "") || BANCOS.test(m.from?.emailAddress?.name || "")) return false;
      return delTrabajo(m);                                   // lo demás ya lo avisa Outlook
    });
    const ultimo = (d.value || []).reduce((u: string, m: any) => (m.receivedDateTime > u ? m.receivedDateTime : u), est.cuenta);
    // Se guardan como revisados todos los que se vieron (avisados o descartados), para no volver a tomarlos
    const lista = [...avisados, ...vistos].slice(-300);
    await admin.from("integraciones").update({ cuenta: ultimo, refresh_token: JSON.stringify(lista), actualizado: ahora }).eq("id", "correo_push");
    if (nuevos.length > 4) {
      await avisar(`${nuevos.length} correos de encargos o clientes`, nuevos.slice(0, 4).map((m: any) => `[${destino(m, buzon)}] ${m.from?.emailAddress?.name || m.from?.emailAddress?.address}: ${m.subject || "(sin asunto)"}`).join(" · ").slice(0, 230), abrir(), k.refresh_token);
    } else {
      for (const m of nuevos) {
        const de = m.from?.emailAddress?.name || m.from?.emailAddress?.address || "Correo";
        await avisar(`${destino(m, buzon)} · ${de}`.slice(0, 80), `${m.subject || "(sin asunto)"}${m.bodyPreview ? " · " + m.bodyPreview : ""}`.slice(0, 230), abrir(m), k.refresh_token);
      }
    }
    return json({ ok: true, revisados: (d.value || []).length, avisados: nuevos.length, propuestas_enviadas: enviadas });
  } catch (e) { return json({ error: (e as Error).message }, 500); }
});
