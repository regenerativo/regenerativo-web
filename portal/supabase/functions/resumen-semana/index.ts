// Resumen de lunes y jueves (7:23 a. m. Bogotá, pg_cron con la clave 'cron'): lo que está pendiente en los encargos activos.
// Llega a apardo@regenerativo.co. Incluye: comentarios abiertos, pendientes por hacer, programación
// (tareas que debieron empezar y las que empiezan en los próximos 7 días), propuestas sin decisión y finanzas en una línea.
// Los encargos cancelados (estado 'cerrado') y finalizados no entran.
import { createClient } from "npm:@supabase/supabase-js@2";

const TENANT = "d5bde326-cff3-4067-b8ed-8821209cee21";
const CLIENTE = "5fb20396-2b10-470b-b028-86f4b6e9d9ca";
const PARA = "apardo@regenerativo.co";
const PORTAL = "https://regenerativo.co/portal/";
const MEMB = "https://regenerativo.co/portal/assets/correo";
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const json = (c: unknown, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { "Content-Type": "application/json" } });
const esc = (s: string) => String(s ?? "").replace(/[&<>"]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" } as any)[x]);
const cop = (n: number) => `${Math.round(n).toLocaleString("es-CO")} COP`;
const corto = (n: string) => String(n || "").replace(/^\s*\d{2}\s+I\s+/, "");
const slug = (n: string) => corto(n).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const fecha = (f: string) => String(f || "").slice(0, 10).split("-").reverse().join("/");

async function enviar(asunto: string, html: string) {
  const { data: ig } = await admin.from("integraciones").select("refresh_token").eq("id", "onedrive").maybeSingle();
  if (!ig?.refresh_token) throw new Error("Sin conexión con el correo de regenerativo.");
  const r = await fetch(`https://login.microsoftonline.com/${TENANT}/oauth2/v2.0/token`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CLIENTE, client_secret: Deno.env.get("MS_CLIENT_SECRET") ?? "", scope: "offline_access Mail.Send", grant_type: "refresh_token", refresh_token: ig.refresh_token }),
  });
  const t = await r.json(); if (!r.ok) throw new Error(t.error_description || "No se pudo autorizar el correo.");
  const s = await fetch("https://graph.microsoft.com/v1.0/me/sendMail", {
    method: "POST", headers: { Authorization: `Bearer ${t.access_token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ message: { subject: asunto, body: { contentType: "HTML", content: html }, toRecipients: [{ emailAddress: { address: PARA } }] }, saveToSentItems: false }),
  });
  if (!s.ok) throw new Error(`Correo ${s.status}: ${(await s.text()).slice(0, 200)}`);
}

const membrete = (contenido: string) => `<!doctype html><html><head><meta charset="utf-8"><style>@font-face{font-family:"Metronic Pro";src:url(https://regenerativo.co/portal/assets/fonts/metronic-regular.woff) format("woff")}</style></head>
<body style="margin:0;padding:0;background:#ffffff"><table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;background:#ffffff;border-collapse:collapse;margin:0">
<tr><td style="padding:32px 32px 0"><img src="${MEMB}/membrete-sup.png" width="440" alt="PORTAL DE ENCARGOS · regenerativo" style="display:block;width:440px;max-width:100%;height:auto;border:0"></td></tr>
<tr><td style="padding:30px 32px 8px;font-family:'Metronic Pro',Arial,sans-serif;color:#1D1D1B;font-size:15px;line-height:1.55">${contenido}</td></tr>
<tr><td style="padding:34px 32px 32px"><img src="${MEMB}/membrete-inf.png" width="440" alt="Área de Proyectos · Por _ regenerativo · www.regenerativo.co · @_regenerativo_ · +57 320 215 0932" style="display:block;width:440px;max-width:100%;height:auto;border:0"></td></tr>
</table></body></html>`;
const CEJA = (t: string) => `<p style="margin:0 0 6px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#7A7A7A">${t}</p>`;
const sec = (t: string, cuerpo: string) => `<h3 style="font-weight:400;font-size:17px;margin:24px 0 8px">${t}</h3>${cuerpo}`;
const lista = (l: string[]) => `<ul style="font-size:14px;margin:0 0 0 18px;padding:0">${l.map((x) => `<li style="margin:0 0 5px">${x}</li>`).join("")}</ul>`;
const nada = (t: string) => `<p style="font-size:14px;color:#7A7A7A;margin:0">${t}</p>`;
const enlace = (n: string, mod = "") => `<a href="${PORTAL}#/${slug(n)}${mod ? "/" + mod : ""}" style="color:#1D1D1B;text-decoration:none"><b>${esc(corto(n))}</b></a>`;

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Método no permitido." }, 405);
  const b = await req.json().catch(() => ({}));
  const { data: k } = await admin.from("integraciones").select("refresh_token").eq("id", "cron").maybeSingle();
  if (!k?.refresh_token || b.clave !== k.refresh_token) return json({ error: "Sin acceso." }, 403);
  try {
    const ahora = new Date(Date.now() - 5 * 3600e3);   // hora de Bogotá
    const hoy = ahora.toISOString().slice(0, 10);
    const en7 = new Date(ahora.getTime() + 7 * 864e5).toISOString().slice(0, 10);
    const dia = ahora.getUTCDay() === 1 ? "lunes" : ahora.getUTCDay() === 4 ? "jueves" : "";
    const { data: encs } = await admin.from("encargos").select("id,nombre,estado").eq("estado", "activo").order("codigo", { ascending: false });
    const activos = encs || []; const ids = activos.map((e) => e.id); const nom = new Map(activos.map((e) => [e.id, e.nombre]));
    const porEnc = <T extends { encargo_id: string }>(l: T[]) => { const m = new Map<string, T[]>(); l.forEach((x) => (m.get(x.encargo_id) || m.set(x.encargo_id, []).get(x.encargo_id)!).push(x)); return m; };

    // 1. Comentarios abiertos (sin resolver)
    const { data: coms } = ids.length ? await admin.from("comentarios").select("encargo_id,texto,autor_nombre,creado,respuesta,estado").in("encargo_id", ids).eq("estado", "abierto").order("creado") : { data: [] };
    const sinResp = coms || [];   // mismo criterio del portal: abiertos = sin marcar como resueltos
    // 2. Pendientes por hacer
    const { data: pend } = ids.length ? await admin.from("pendientes").select("encargo_id,texto,creado").in("encargo_id", ids).eq("hecho", false).order("creado") : { data: [] };
    // 3. Programación
    const { data: tareas } = ids.length ? await admin.from("gantt_tareas").select("encargo_id,nombre,inicio_esperado,inicio_real,fin_real,avance").in("encargo_id", ids).is("inicio_real", null).not("inicio_esperado", "is", null).lte("inicio_esperado", en7).order("inicio_esperado") : { data: [] };
    const atrasadas = (tareas || []).filter((t: any) => t.inicio_esperado < hoy);
    const proximas = (tareas || []).filter((t: any) => t.inicio_esperado >= hoy);
    // 4. Propuestas sin decisión
    const { data: props } = await admin.from("propuestas").select("nombre,estado,fecha_envio").not("estado", "in", "(despego,no_despego)").order("fecha_envio");
    // 5. Finanzas en una línea
    let porCobrar = 0;   // activos y finalizados con saldo (los cancelados dan 0)
    const { data: todos } = await admin.from("encargos").select("id").neq("estado", "cerrado");
    for (const e of todos || []) { const { data: c } = await admin.rpc("cuentas_encargo", { p_encargo: e.id }); porCobrar += Number(c?.[0]?.por_cobrar || 0); }
    const { count: porConfirmar } = await admin.from("fin_movimientos").select("id", { count: "exact", head: true }).eq("estado", "por_confirmar");

    const bloquePorEnc = (m: Map<string, any[]>, mod: string, fila: (x: any) => string) =>
      [...m.entries()].map(([id, l]) => `${enlace(nom.get(id) || "", mod)}${lista(l.map(fila))}`).join("");
    const html = membrete(`${CEJA(`Resumen del ${dia || "día"} · ${fecha(hoy)}`)}
      <h2 style="font-weight:400;font-size:22px;margin:0 0 6px">Lo que está pendiente en los encargos</h2>
      <p style="color:#7A7A7A;margin:0;font-size:14px">${activos.length} encargo${activos.length === 1 ? "" : "s"} activo${activos.length === 1 ? "" : "s"}</p>
      ${sec(`Comentarios abiertos (${sinResp.length})`, sinResp.length ? bloquePorEnc(porEnc(sinResp as any), "comentarios", (c) => `${esc(String(c.texto || "").slice(0, 140))} <span style="color:#7A7A7A">· ${esc(c.autor_nombre || "Cliente")} · ${fecha(c.creado)}</span>`) : nada("Ninguno."))}
      ${sec(`Pendientes por hacer (${(pend || []).length})`, (pend || []).length ? bloquePorEnc(porEnc(pend as any), "comentarios", (p) => `${esc(String(p.texto || "").slice(0, 140))} <span style="color:#7A7A7A">· desde ${fecha(p.creado)}</span>`) : nada("Ninguno."))}
      ${sec("Programación", `${atrasadas.length ? `<p style="font-size:14px;margin:0 0 6px">Debieron empezar y no han empezado:</p>${bloquePorEnc(porEnc(atrasadas as any), "gantt", (t) => `${esc(t.nombre)} <span style="color:#7A7A7A">· ${fecha(t.inicio_esperado)}</span>`)}` : ""}
        ${proximas.length ? `<p style="font-size:14px;margin:12px 0 6px">Empiezan en los próximos 7 días:</p>${bloquePorEnc(porEnc(proximas as any), "gantt", (t) => `${esc(t.nombre)} <span style="color:#7A7A7A">· ${fecha(t.inicio_esperado)}</span>`)}` : ""}
        ${!atrasadas.length && !proximas.length ? nada("Nada atrasado ni por empezar esta semana.") : ""}`)}
      ${(props || []).length ? sec(`Propuestas sin decisión (${(props || []).length})`, lista((props || []).map((p: any) => `<b>${esc(p.nombre)}</b>${p.fecha_envio ? ` <span style="color:#7A7A7A">· enviada ${fecha(p.fecha_envio)}</span>` : ""}`))) : ""}
      ${sec("Finanzas", `<p style="font-size:14px;margin:0">Por cobrar: <b>${cop(porCobrar)}</b> · Movimientos por confirmar: <b>${porConfirmar || 0}</b> · <a href="${PORTAL}#/finanzas" style="color:#00758F;text-decoration:none">Abrir Finanzas</a></p>`)}
      <p style="margin:26px 0 0"><a href="${PORTAL}" style="display:inline-block;background:#1D1D1B;color:#fff;text-decoration:none;border-radius:999px;padding:11px 22px;font-size:14px">Abrir el portal</a></p>`);
    if (!b.prueba_sin_envio) await enviar(`Resumen del ${dia || "día"} · ${fecha(hoy)} · encargos`, html);
    return json({ ok: true, activos: activos.length, sinResponder: sinResp.length, pendientes: (pend || []).length, atrasadas: atrasadas.length, proximas: proximas.length, propuestas: (props || []).length, porCobrar, porConfirmar });
  } catch (e) { return json({ error: (e as Error).message }, 500); }
});
