// Trazabilidad de correos por encargo (cada hora, pg_cron, clave interna 'cron').
// Busca en el buzón de regenerativo los correos con cada cliente (enviados y recibidos) y los deja en correos_encargo.
// A qué encargo va: si el asunto o el texto nombra el encargo (nombre o código), a ese; si el cliente tiene un solo
// encargo, a ese; si tiene varios y no se sabe, a sus encargos activos.
import { createClient } from "npm:@supabase/supabase-js@2";

const TENANT = "d5bde326-cff3-4067-b8ed-8821209cee21";
const CLIENTE = "5fb20396-2b10-470b-b028-86f4b6e9d9ca";
const DESDE = "2026-01-01T00:00:00Z";
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const json = (c: unknown, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { "Content-Type": "application/json" } });
// Avisos automáticos del portal (gestión documental): no son correos del proyecto, no se guardan en Correos
const esAviso = (s: string) => /^(Prueba · )?(Nuevo documento|Nuevos documentos|Actualización|regenerativo respondió|El cliente compartió un documento|El cliente descargó un documento) · /i.test((s || "").trim());
const norm = (s: string) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();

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
async function g(at: string, url: string) {
  const r = await fetch(url.startsWith("http") ? url : `https://graph.microsoft.com/v1.0${url}`, { headers: { Authorization: `Bearer ${at}` } });
  const d = await r.json(); if (!r.ok) throw new Error(d?.error?.message || `Graph ${r.status}`);
  return d;
}

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };

// Últimos correos del buzón (Andrés, 26 dic 2026): para «Últimos enviados» en Ajustes, enviados y recibidos, también los de
// propuestas. Solo administración; se leen en vivo de Outlook y no se guardan en ninguna tabla.
async function ultimos(req: Request) {
  const usuario = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const { data: esAdmin } = await usuario.rpc("es_admin");
  if (!esAdmin) return new Response(JSON.stringify({ error: "Solo administración." }), { status: 403, headers: { ...CORS, "Content-Type": "application/json" } });
  const at = await token();
  const sel = "$select=subject,from,toRecipients,sentDateTime,receivedDateTime&$orderby=";
  const [env, rec] = await Promise.all([
    g(at, `/me/mailFolders/sentitems/messages?${sel}sentDateTime desc&$top=12`),
    g(at, `/me/mailFolders/inbox/messages?${sel}receivedDateTime desc&$top=12`),
  ]);
  const fila = (m: any, direccion: string) => ({ direccion, asunto: m.subject || "", fecha: direccion === "enviado" ? m.sentDateTime : m.receivedDateTime,
    con: direccion === "enviado" ? (m.toRecipients || []).map((x: any) => x.emailAddress?.name || x.emailAddress?.address).filter(Boolean).join(", ") : (m.from?.emailAddress?.name || m.from?.emailAddress?.address || "") });
  const lista = [...(env.value || []).map((m: any) => fila(m, "enviado")), ...(rec.value || []).map((m: any) => fila(m, "recibido"))]
    .filter(x => !esAviso(x.asunto)).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))).slice(0, 12);
  return new Response(JSON.stringify({ correos: lista }), { headers: { ...CORS, "Content-Type": "application/json" } });
}

// Correos de una propuesta (Andrés, 27 dic 2026): trazabilidad de la etapa de propuesta, leída en vivo de Outlook y sin guardar nada.
// Asunto que él usa: «REG  I  NOMBRE DEL PROYECTO  I  REGPE_26XXX v01 · texto». Cuenta un correo si el asunto trae el código REGPE de la
// propuesta (o su número, p. ej. SCREG_26019) o, si no, el nombre del proyecto entre los separadores «I» (sin distinguir mayúsculas,
// espacios dobles ni tildes). Enviados y recibidos, también respuestas y reenvíos (RE:, RV:, FW:). Solo administración.
const sinPrefijo = (s: string) => norm(s).replace(/^((RE|RV|FW|FWD|TR|AW|WG)\s*:\s*)+/g, "");
function asuntoDePropuesta(asunto: string, p: any) {
  const a = sinPrefijo(asunto), num = String(p.codigo || "").match(/(\d{5})\s*$/)?.[1];
  if (p.codigo && a.includes(norm(p.codigo))) return true;
  if (num && new RegExp(`(^|[^0-9])(REGPE|SCREG|SC|REG)[_ ]?${num}([^0-9]|$)`).test(a)) return true;
  const nom = norm(p.nombre).replace(/^\d{2}\s+I\s+/, "");
  if (!nom) return false;
  // Nombre entre separadores «I» (o «|»): el segmento es el nombre, o uno empieza por el otro en palabra completa
  const seg = a.split(/\s+[I|]\s+/).map(x => x.trim()).filter(Boolean);
  return seg.slice(0, 3).some(x => x === nom || (x.length >= 6 && (nom.startsWith(x + " ") || x.startsWith(nom + " "))));
}
async function leerPropuestas(req: Request, ids: string[]) {
  const usuario = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const { data: esAdmin } = await usuario.rpc("es_admin");
  if (!esAdmin) return null;
  const { data } = await admin.from("propuestas").select("id,codigo,nombre,estado,creado,fecha_envio,fecha_decision").in("id", ids.slice(0, 60));
  return data || [];
}
async function correosDePropuesta(at: string, p: any, conAdjuntos: boolean) {
  const nom = norm(p.nombre).replace(/^\d{2}\s+I\s+/, "");
  const num = String(p.codigo || "").match(/(\d{5})\s*$/)?.[1];
  const sel = "$select=id,subject,from,toRecipients,sentDateTime,receivedDateTime,webLink,hasAttachments,parentFolderId,isDraft&$top=50";
  const busq = [p.codigo && `"${p.codigo}"`, num && `"${num}"`, nom && `"subject:${nom.split(" ").slice(0, 2).join(" ")}"`].filter(Boolean) as string[];
  const fuera = new Set<string>();
  for (const f of ["deleteditems", "junkemail", "drafts"]) { try { fuera.add((await g(at, `/me/mailFolders/${f}?$select=id`)).id); } catch (_) { /* sin carpeta */ } }
  let enviados = "";
  try { enviados = (await g(at, `/me/mailFolders/sentitems?$select=id`)).id; } catch (_) { /* sin carpeta */ }
  const vistos = new Map<string, any>();
  for (const q of busq) {
    const d = await g(at, `/me/messages?$search=${encodeURIComponent(q)}&${sel}`).catch(() => ({ value: [] }));
    for (const m of d.value || []) if (!vistos.has(m.id)) vistos.set(m.id, m);
  }
  // Etapa de propuesta: desde un mes antes de crearla o enviarla; si ya despegó, hasta la fecha de decisión
  const ini = [p.creado, p.fecha_envio].filter(Boolean).map((x: string) => new Date(x).getTime()).sort((a, b) => a - b)[0];
  const desde = ini ? ini - 30 * 86400000 : 0;
  const hasta = p.estado === "despego" && p.fecha_decision ? new Date(p.fecha_decision).getTime() + 86400000 : Infinity;
  const lista = [...vistos.values()].filter(m => !m.isDraft && !fuera.has(m.parentFolderId) && !esAviso(m.subject) && !/^RESUMEN DEL /.test(norm(m.subject)) && asuntoDePropuesta(m.subject || "", p))
    .map(m => {
      const de = (m.from?.emailAddress?.address || "").toLowerCase();
      const env = m.parentFolderId === enviados || /@regenerativo\.co$/.test(de);
      return { id: m.id, direccion: env ? "enviado" : "recibido", asunto: m.subject || "", fecha: env ? (m.sentDateTime || m.receivedDateTime) : m.receivedDateTime,
        con: env ? (m.toRecipients || []).map((x: any) => x.emailAddress?.name || x.emailAddress?.address).filter(Boolean).join(", ") : (m.from?.emailAddress?.name || de),
        web: m.webLink, adjuntos: m.hasAttachments ? [] as string[] : null };
    })
    .filter(m => { const t = new Date(m.fecha).getTime(); return t >= desde && t <= hasta; })
    .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  if (conAdjuntos) await Promise.all(lista.filter(m => m.adjuntos).slice(0, 20).map(async m => {
    try { m.adjuntos = ((await g(at, `/me/messages/${m.id}/attachments?$select=name,isInline`)).value || []).filter((x: any) => !x.isInline).map((x: any) => x.name); } catch (_) { /* sin adjuntos legibles */ }
  }));
  return lista.map(({ id: _id, ...m }) => m);
}
async function propuestaCorreos(req: Request, b: any) {
  const r = (c: unknown, st = 200) => new Response(JSON.stringify(c), { status: st, headers: { ...CORS, "Content-Type": "application/json" } });
  const props = await leerPropuestas(req, b.accion === "propuesta" ? [b.propuesta_id] : (b.ids || []));
  if (!props) return r({ error: "Solo administración." }, 403);
  const at = await token();
  if (b.accion === "propuesta") return r({ correos: props[0] ? await correosDePropuesta(at, props[0], true) : [] });
  const conteos: Record<string, number> = {};
  const cola = [...props];
  await Promise.all([0, 1, 2].map(async () => { for (let p = cola.shift(); p; p = cola.shift()) conteos[p.id] = (await correosDePropuesta(at, p, false).catch(() => [])).length; }));
  return r({ conteos });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Método no permitido." }, 405);
  const b = await req.json().catch(() => ({}));
  if (b.accion === "propuesta" || b.accion === "propuestas") { try { return await propuestaCorreos(req, b); } catch (e) { return new Response(JSON.stringify({ error: String((e as Error)?.message || e) }), { status: 500, headers: { ...CORS, "Content-Type": "application/json" } }); } }
  if (b.accion === "ultimos") { try { return await ultimos(req); } catch (e) { return new Response(JSON.stringify({ error: String((e as Error)?.message || e) }), { status: 500, headers: { ...CORS, "Content-Type": "application/json" } }); } }
  const { data: k } = await admin.from("integraciones").select("refresh_token").eq("id", "cron").maybeSingle();
  if (!k?.refresh_token || b.clave !== k.refresh_token) return json({ error: "Sin acceso." }, 403);
  try {
    const at = await token();
    const fuera = new Set<string>();
    for (const f of ["deleteditems", "junkemail"]) { try { fuera.add((await g(at, `/me/mailFolders/${f}?$select=id`)).id); } catch (_) { /* sin carpeta */ } }
    const { data: encs } = await admin.from("encargos").select("id,codigo,nombre,estado,cliente_id,cliente:clientes(email)").neq("estado", "cerrado");   // cancelado: ya no se guardan sus correos
    const porCliente = new Map<string, any[]>();
    for (const e of encs || []) { if (!e.cliente_id || !e.cliente?.email) continue; (porCliente.get(e.cliente_id) || porCliente.set(e.cliente_id, []).get(e.cliente_id)!).push(e); }
    let nuevos = 0, revisados = 0;
    for (const lista of porCliente.values()) {
      const correos = String(lista[0].cliente.email).split(/[,;\s]+/).map(x => x.trim().toLowerCase()).filter(x => /@/.test(x) && !/@regenerativo\.co$/i.test(x));   // un correo del equipo en la ficha del cliente traería todo el buzón a la vista del cliente
      const vistos = new Map<string, any>();
      for (const c of correos) {
        let url = `/me/messages?$search=${encodeURIComponent(`"participants:${c}"`)}&$select=id,internetMessageId,subject,bodyPreview,from,toRecipients,ccRecipients,receivedDateTime,sentDateTime,webLink,hasAttachments,parentFolderId,isDraft&$top=50`;
        let paginas = 0;
        while (url && paginas++ < 6) {
          const d = await g(at, url);
          for (const m of d.value || []) if (!m.isDraft && !fuera.has(m.parentFolderId)) vistos.set(m.internetMessageId || m.id, m);
          url = d["@odata.nextLink"] || "";
        }
      }
      const filas: any[] = [];
      for (const [ref, m] of vistos) {
        const fecha = m.sentDateTime || m.receivedDateTime; if (!fecha || fecha < DESDE) continue;
        if (esAviso(m.subject)) continue;
        revisados++;
        const de = (m.from?.emailAddress?.address || "").toLowerCase();
        const para = [...(m.toRecipients || []), ...(m.ccRecipients || [])].map((x: any) => x.emailAddress?.address).filter(Boolean).join(", ");
        const texto = norm(`${m.subject} ${m.bodyPreview}`);
        const nombrados = lista.filter(e => texto.includes(norm(e.nombre).replace(/^\d{2} I /, "")) || texto.includes(norm(e.codigo || "-")));
        const activos = lista.filter(e => e.estado !== "finalizado");
        const destino = nombrados.length ? nombrados : lista.length === 1 ? lista : (activos.length ? activos : lista);
        for (const e of destino) filas.push({
          encargo_id: e.id, ref: String(ref).slice(0, 300), fecha, direccion: /@regenerativo\.co$/i.test(de) ? "enviado" : "recibido",
          de: m.from?.emailAddress?.name ? `${m.from.emailAddress.name} <${de}>` : de, para, asunto: m.subject || "(sin asunto)",
          resumen: (m.bodyPreview || "").slice(0, 280), web: m.webLink, adjuntos: !!m.hasAttachments,
        });
      }
      if (filas.length) {
        const { data, error } = await admin.from("correos_encargo").upsert(filas, { onConflict: "encargo_id,ref", ignoreDuplicates: true }).select("id");
        if (error) throw error; nuevos += data?.length || 0;
      }
    }
    // 2) Todo el buzón (apardo@ y sus alias: info@, proyectos@, facturacion@, arquitectura@…, que llegan al mismo buzón):
    //    correos que nombran el encargo en el asunto (nombre o código), aunque vengan de alguien que no está en la ficha.
    const interno = (a: string) => !a || /@regenerativo\.co$/i.test(a);
    for (const e of encs || []) {
      const corto = norm(e.nombre).replace(/^\d{2} I /, "");
      const claves = [corto, norm(e.codigo || "")].filter(x => x.length >= 6);
      const re = new RegExp(claves.map(x => "(^|[^A-Z0-9])" + x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "(?:[\\s_-]+I)?[\\s_-]*") + "($|[^A-Z0-9])").join("|"));
      if (!claves.length) continue;
      const vistos = new Map<string, any>();
      for (const c of claves) {
        let url = `/me/messages?$search=${encodeURIComponent(`"${c}"`)}&$select=id,internetMessageId,subject,bodyPreview,from,toRecipients,ccRecipients,receivedDateTime,sentDateTime,webLink,hasAttachments,parentFolderId,isDraft&$top=50`;
        let paginas = 0;
        while (url && paginas++ < 4) {
          const d = await g(at, url);
          for (const m of d.value || []) if (!m.isDraft && !fuera.has(m.parentFolderId) && re.test(norm(m.subject || ""))) vistos.set(m.internetMessageId || m.id, m);
          url = d["@odata.nextLink"] || "";
        }
      }
      const filas: any[] = [];
      for (const [ref, m] of vistos) {
        const fecha = m.sentDateTime || m.receivedDateTime; if (!fecha || fecha < DESDE) continue;
        if (esAviso(m.subject)) continue;
        const de = (m.from?.emailAddress?.address || "").toLowerCase();
        const dest = [...(m.toRecipients || []), ...(m.ccRecipients || [])].map((x: any) => (x.emailAddress?.address || "").toLowerCase()).filter(Boolean);
        if (interno(de) && dest.every(interno)) continue;   // solo correos con alguien de afuera
        if (/no-?reply|notificacion|mailer-daemon/i.test(de)) continue;
        revisados++;
        filas.push({
          encargo_id: e.id, ref: String(ref).slice(0, 300), fecha, direccion: interno(de) ? "enviado" : "recibido",
          de: m.from?.emailAddress?.name ? `${m.from.emailAddress.name} <${de}>` : de, para: dest.join(", "), asunto: m.subject || "(sin asunto)",
          resumen: (m.bodyPreview || "").slice(0, 280), web: m.webLink, adjuntos: !!m.hasAttachments,
        });
      }
      if (filas.length) {
        const { data, error } = await admin.from("correos_encargo").upsert(filas, { onConflict: "encargo_id,ref", ignoreDuplicates: true }).select("id");
        if (error) throw error; nuevos += data?.length || 0;
      }
    }
    return json({ ok: true, clientes: porCliente.size, revisados, nuevos });
  } catch (e) { return json({ error: (e as Error).message }, 500); }
});
