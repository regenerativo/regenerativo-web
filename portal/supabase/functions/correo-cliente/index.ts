// Correos al cliente que antes salían de onedrive-conexion, ahora desde proyectos@regenerativo.co:
//   {accion:'revisar_envios', clave}  → (cada hora, pg_cron) documentos nuevos de DOC _ ENV de cada encargo
//   {accion:'aviso_respuesta', comentario_id} → (administración) respuesta de regenerativo a una duda o comentario
//   {accion:'aviso_mensaje', comentario_id}   → (administración) «Mensaje al cliente» escrito en el encargo
//   {accion:'bienvenida', encargo_id}         → (administración, al despegar) bienvenida al cliente con su acceso al portal (sin la propuesta)
// Asunto de todo correo al cliente: «REG  I  NOMBRE DE PROYECTO  I  texto» (formato de Andrés).
// Salen como proyectos@regenerativo.co (con copia a apardo@) desde la cuenta conectada a OneDrive.
import { createClient } from "npm:@supabase/supabase-js@2";
import { encodeBase64 } from "jsr:@std/encoding@1/base64";

const TENANT = "d5bde326-cff3-4067-b8ed-8821209cee21";
const CLIENTE = "5fb20396-2b10-470b-b028-86f4b6e9d9ca";
const CORREO_PROYECTOS = "proyectos@regenerativo.co";
const PORTAL = "https://regenerativo.co/portal/";
const CARPETAS_CLIENTE = ["DOC _ ENV", "DOC _ ENVIADOS"];
const URL_SB = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (c: unknown, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const enc = (p: string) => p.split("/").map(encodeURIComponent).join("/");
const escH = (s: string) => (s || "").replace(/[&<>]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" } as any)[x]);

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
async function hijos(at: string, ruta: string) {
  const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${enc(ruta)}:/children?$top=200&$select=name,file,folder,lastModifiedDateTime`, { headers: { Authorization: `Bearer ${at}` } });
  return r.ok ? ((await r.json()).value || []) : null;
}
async function correosCliente(encargoId: string): Promise<string[]> {
  const { data: e } = await admin.from("encargos").select("estado,cliente:clientes(email)").eq("id", encargoId).maybeSingle();
  if ((e as any)?.estado === "cerrado") return [];   // encargo cancelado: no se le escribe al cliente
  return String((e as any)?.cliente?.email || "").split(/[,;\s]+/).map((x) => x.trim().toLowerCase()).filter((x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));
}
// Membrete de los correos: encabezado y pie van como imagen (Stolzl se ve igual en cualquier correo); el texto en Metronic Pro con Arial de respaldo.
const MEMB = "https://regenerativo.co/portal/assets/correo";
const membrete = (contenido: string) => `<!doctype html><html><head><meta charset="utf-8"><style>@font-face{font-family:"Metronic Pro";src:url(https://regenerativo.co/portal/assets/fonts/metronic-regular.woff) format("woff")}</style></head>
<body style="margin:0;padding:0;background:#ffffff"><table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;background:#ffffff;border-collapse:collapse;margin:0">
<tr><td style="padding:32px 32px 0"><img src="${MEMB}/membrete-sup.png" width="440" alt="PORTAL DE ENCARGOS · regenerativo" style="display:block;width:440px;max-width:100%;height:auto;border:0"></td></tr>
<tr><td style="padding:30px 32px 8px;font-family:'Metronic Pro',Arial,sans-serif;color:#1D1D1B;font-size:15px;line-height:1.55">${contenido}</td></tr>
<tr><td style="padding:34px 32px 32px"><img src="${MEMB}/membrete-inf.png" width="440" alt="Área de Proyectos · Por _ regenerativo · www.regenerativo.co · @_regenerativo_ · +57 320 215 0932" style="display:block;width:440px;max-width:100%;height:auto;border:0"></td></tr>
</table></body></html>`;
const CEJA = (t: string) => `<p style="margin:0 0 6px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#7A7A7A">${t}</p>`;
const BOTON = (url: string) => `<p style="margin:24px 0"><a href="${url}" style="display:inline-block;background:#1D1D1B;color:#fff;text-decoration:none;border-radius:999px;padding:11px 22px;font-size:14px">Ver en el portal</a></p>`;
const NOTA = `<p style="margin:0;color:#7A7A7A;font-size:12px">Entra en la pestaña Clientes con el nombre del encargo y tu contraseña.</p>`;
function plantilla(ceja: string, titulo: string, cuerpo: string) {
  return membrete(`${CEJA(escH(ceja))}<h2 style="margin:0 0 18px;font-weight:400;font-size:22px;line-height:1.3">${escH(titulo)}</h2>${cuerpo}${BOTON(PORTAL)}${NOTA}`);
}
// Sale como proyectos@regenerativo.co con copia a apardo@. Si Microsoft no deja "Enviar como" proyectos@, sale de apardo@ con copia a proyectos@.
const CORREO_APARDO = "apardo@regenerativo.co";
// «26  I  CASA E» → «REG  I  CASA E  I  texto»
const asuntoREG = (encargo: string, texto: string) => `REG  I  ${String(encargo || "").replace(/^\s*\d{2}\s+I\s+/, "").trim()}  I  ${texto}`;
let comoProyectos: boolean | null = null;
// PDF que se adjuntan al aviso (el cliente los recibe en el correo; lo demás lo abre en el portal). Máximo ~3 MB en total.
async function adjuntosPdf(at: string, base: string, rutas: string[]) {
  const out: any[] = []; let total = 0;
  for (const r of rutas.filter((x) => /\.pdf$/i.test(x))) {
    const res = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${enc(`${base}/${r}`)}:/content`, { headers: { Authorization: `Bearer ${at}` } });
    if (!res.ok) continue;
    const b = new Uint8Array(await res.arrayBuffer());
    if (total + b.length > 3_000_000) continue;
    total += b.length;
    out.push({ "@odata.type": "#microsoft.graph.fileAttachment", name: r.split("/").pop(), contentType: "application/pdf", contentBytes: encodeBase64(b) });
  }
  return out;
}
async function enviarCliente(at: string, para: string[], asunto: string, html: string, adjuntos: any[] = []) {
  const dir = (l: string[]) => l.map((a) => ({ emailAddress: { address: a } }));
  const intento = (desde: boolean) => fetch("https://graph.microsoft.com/v1.0/me/sendMail", {
    method: "POST", headers: { Authorization: `Bearer ${at}`, "Content-Type": "application/json" },
    body: JSON.stringify({ message: { subject: asunto, body: { contentType: "HTML", content: html }, toRecipients: dir(para), ...(adjuntos.length ? { attachments: adjuntos } : {}),
      ...(desde ? { from: { emailAddress: { address: CORREO_PROYECTOS, name: "Proyectos · regenerativo" } }, ccRecipients: dir(para.includes(CORREO_APARDO) ? [] : [CORREO_APARDO]) }
        : { ccRecipients: dir(para.includes(CORREO_PROYECTOS) ? [] : [CORREO_PROYECTOS]) }) }, saveToSentItems: true }),
  });
  if (comoProyectos !== false) {
    const r = await intento(true);
    if (r.ok) { comoProyectos = true; return true; }
    if (r.status !== 403 && r.status !== 400) return false;
    comoProyectos = false;
  }
  return (await intento(false)).ok;
}
const enviar = enviarCliente;

// Cada hora: documentos nuevos en DOC _ ENV → correo al cliente. La primera vez solo se toma la línea base.
async function revisarEnvios() {
  const at = await token("offline_access Files.ReadWrite User.Read");
  let atCorreo: string | null = null;
  const { data: encs } = await admin.from("encargos").select("id,nombre,docs_avisados,onedrive_carpeta").not("onedrive_carpeta", "is", null).neq("estado", "cerrado");   // cancelado: sin avisos al cliente
  const res: any[] = [];
  for (const e of encs || []) {
    const lista: { nombre: string; ruta: string }[] = [];
    const andar = async (rel: string, prof: number) => {
      const l = await hijos(at, `${e.onedrive_carpeta}/${rel}`); if (!l) return false;
      for (const h of l) { const r = `${rel}/${h.name}`; if (h.file) lista.push({ nombre: h.name, ruta: r }); else if (h.folder && prof > 0) await andar(r, prof - 1); }
      return true;
    };
    let hay = false; for (const c of CARPETAS_CLIENTE) if (await andar(c, 3)) { hay = true; break; }
    if (!hay) continue;
    const docs = lista.filter((a) => !/XXXX/.test(a.ruta));
    const rutas = docs.map((a) => a.ruta);
    const antes: string[] | null = Array.isArray(e.docs_avisados) ? e.docs_avisados : null;
    // Primera revisión de un encargo nuevo: se avisan los documentos que ya están en DOC _ ENV, menos la propuesta
    // (la propuesta la envía Andrés; la copia «AAAA MM DD _ PROPUESTA ECONÓMICA» que deja el despegue no se avisa)
    const nuevos = antes ? docs.filter((a) => !antes.includes(a.ruta)) : docs.filter((a) => !/PROPUESTA ECON[OÓ]MICA/i.test(a.ruta) && !/^REGPE_|^SCREG_|^\d{6}_REGPE_/i.test(a.nombre));
    let enviado = false;
    if (nuevos.length) {
      const para = await correosCliente(e.id);
      if (para.length) {
        atCorreo = atCorreo || await token("offline_access Mail.Send");
        // Solo las carpetas donde hay algo nuevo (los nombres de los archivos no van en el correo)
        const carpetas = [...new Set(nuevos.map((a) => { const s = a.ruta.split("/"); return s.length > 2 ? s.slice(1, -1).join(" / ") : a.nombre; }))];
        const html = plantilla("Nuevos documentos", e.nombre,
          `<p style="font-size:15px;line-height:1.5;margin:0 0 14px">Revisa los archivos nuevos en:</p>
           <p style="font-size:15px;line-height:1.5;margin:0 0 8px;font-weight:700;letter-spacing:.04em">DOCUMENTOS</p>
           <ul style="list-style:none;margin:0;padding:0;font-size:15px;line-height:1.5;max-width:520px;border-top:1px dotted #CFCFCF">${carpetas.map((c) => `<li style="padding:9px 0;border-bottom:1px dotted #CFCFCF">${escH(c)}</li>`).join("")}</ul>`);
        const adj = await adjuntosPdf(at, e.onedrive_carpeta, nuevos.map((a) => a.ruta)).catch(() => []);
        enviado = await enviar(atCorreo, para, asuntoREG(e.nombre, nuevos.length === 1 ? "Nuevo documento" : "Nuevos documentos"), html, adj);
        if (!enviado) continue;   // se reintenta en la próxima revisión
      }
    }
    if (!antes || nuevos.length || rutas.length !== antes.length) await admin.from("encargos").update({ docs_avisados: rutas }).eq("id", e.id);
    res.push({ encargo: e.nombre, base: !antes, nuevos: nuevos.length, enviado });
  }
  return { revisados: res.length, desde: comoProyectos === false ? CORREO_APARDO : comoProyectos ? CORREO_PROYECTOS : null, detalle: res };
}
// Cuando regenerativo responde una duda o comentario del cliente
async function avisoRespuesta(id: string) {
  const { data: c } = await admin.from("comentarios").select("id,texto,respuesta,respuesta_avisada,encargo_id,encargo:encargos(nombre)").eq("id", id).single();
  if (!c?.respuesta) return { enviado: false, motivo: "Sin respuesta." };
  if (c.respuesta_avisada) return { enviado: true, ya: true };
  const para = await correosCliente(c.encargo_id);
  if (!para.length) return { enviado: false, motivo: "El cliente no tiene correo para avisos (Ajustes del encargo)." };
  const at = await token("offline_access Mail.Send");
  const nombre = (c as any).encargo?.nombre || "";
  const html = plantilla("Respuesta de regenerativo", nombre,
    `<p style="color:#7A7A7A;margin:0 0 6px">Tu mensaje</p><p style="font-size:15px;line-height:1.5;margin:0 0 16px">${escH(c.texto).replace(/\n/g, "<br>")}</p>
     <p style="color:#7A7A7A;margin:0 0 6px">Respuesta</p><p style="font-size:16px;line-height:1.5;border-top:1px dotted #CFCFCF;border-bottom:1px dotted #CFCFCF;padding:12px 0;margin:0">${escH(c.respuesta).replace(/\n/g, "<br>")}</p>`);
  const ok = await enviar(at, para, asuntoREG(nombre, "Respuesta a tu mensaje"), html);
  if (ok) await admin.from("comentarios").update({ respuesta_avisada: new Date().toISOString() }).eq("id", id);
  return { enviado: ok, desde: comoProyectos === false ? CORREO_APARDO : CORREO_PROYECTOS };
}

// «Mensaje al cliente» que escribe administración en el encargo: le llega por correo (una sola vez)
async function avisoMensaje(id: string, uid: string) {
  const { data: c } = await admin.from("comentarios").select("id,texto,autor,avisado,encargo_id,encargo:encargos(nombre)").eq("id", id).single();
  if (!c) return { enviado: false, motivo: "No encontré el mensaje." };
  if (c.autor !== uid) return { enviado: false, motivo: "Solo quien escribió el mensaje puede enviarlo." };
  if (c.avisado) return { enviado: true, ya: true };
  const para = await correosCliente(c.encargo_id);
  if (!para.length) return { enviado: false, motivo: "El cliente no tiene correo para avisos (Ajustes del encargo)." };
  const at = await token("offline_access Mail.Send");
  const nombre = (c as any).encargo?.nombre || "";
  const html = plantilla("Mensaje de regenerativo", nombre,
    `<p style="font-size:16px;line-height:1.5;border-top:1px dotted #CFCFCF;border-bottom:1px dotted #CFCFCF;padding:12px 0;margin:0">${escH(c.texto).replace(/\n/g, "<br>")}</p>
     <p style="color:#7A7A7A;font-size:13px;margin:14px 0 0">Si tienes una duda, respóndela desde el portal en «¿Tienes una duda?».</p>`);
  const ok = await enviar(at, para, asuntoREG(nombre, "Mensaje de regenerativo"), html);
  if (ok) await admin.from("comentarios").update({ avisado: new Date().toISOString() }).eq("id", id);
  return ok ? { enviado: true, para: para.join(", ") } : { enviado: false, motivo: "Microsoft no aceptó el envío del correo." };
}
// Bienvenida al despegar: el cliente sabe que su encargo ya está en el portal y cómo entrar (sin la propuesta, que la envía Andrés)
async function bienvenida(encargoId: string) {
  const { data: e } = await admin.from("encargos").select("id,nombre,bienvenida_enviada").eq("id", encargoId).maybeSingle();
  if (!e) return { enviado: false, motivo: "No encontré el encargo." };
  if ((e as any).bienvenida_enviada) return { enviado: true, ya: true };
  const para = await correosCliente(encargoId);
  if (!para.length) return { enviado: false, motivo: "El cliente no tiene correo para avisos (Ajustes del encargo)." };
  const at = await token("offline_access Mail.Send");
  const html = plantilla("Bienvenida", e.nombre,
    `<p style="font-size:15px;line-height:1.55;margin:0 0 12px">Tu encargo ya está en el portal de regenerativo.</p>
     <p style="font-size:15px;line-height:1.55;margin:0 0 12px">Ahí vas a encontrar los documentos que te enviemos, los pagos, el cronograma y un espacio para escribirnos tus dudas. Cada vez que haya algo nuevo te llega un aviso a este correo.</p>
     <p style="font-size:15px;line-height:1.55;margin:0">Entra en <a href="${PORTAL}" style="color:#1A1A1A">regenerativo.co/portal</a> con el nombre del encargo y la contraseña, que te compartimos por aparte.</p>`);
  const ok = await enviar(at, para, asuntoREG(e.nombre, "Bienvenida al portal"), html);
  if (ok) await admin.from("encargos").update({ bienvenida_enviada: new Date().toISOString() }).eq("id", encargoId);
  return ok ? { enviado: true, para: para.join(", ") } : { enviado: false, motivo: "Microsoft no aceptó el envío del correo." };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const b = await req.json().catch(() => ({}));
    if (b.accion === "revisar_envios") {
      const { data: k } = await admin.from("integraciones").select("refresh_token").eq("id", "cron").maybeSingle();
      if (!k?.refresh_token || b.clave !== k.refresh_token) return json({ error: "Sin acceso." }, 403);
      return json(await revisarEnvios());
    }
    // Prueba: un aviso de ejemplo solo a apardo@, saliendo como proyectos@ (dice de qué cuenta salió)
    if (b.accion === "prueba") {
      const { data: k } = await admin.from("integraciones").select("refresh_token").eq("id", "cron").maybeSingle();
      if (!k?.refresh_token || b.clave !== k.refresh_token) return json({ error: "Sin acceso." }, 403);
      const at = await token("offline_access Mail.Send");
      const html = plantilla("Nuevos documentos", "26  I  EJEMPLO (PRUEBA)",
        `<p style="font-size:15px;line-height:1.5">Hola, te compartimos un documento nuevo del proyecto:</p>
         <ul style="list-style:none;margin:0;padding:0;font-size:15px;line-height:1.5;max-width:520px;border-top:1px dotted #CFCFCF"><li style="padding:9px 0;border-bottom:1px dotted #CFCFCF">EJEMPLO DE DOCUMENTO.pdf</li></ul>
         <p style="color:#7A7A7A;font-size:12px">Este es un correo de prueba del portal: así le llegan los avisos al cliente.</p>`);
      const ok = await enviarCliente(at, [CORREO_APARDO], "Prueba · Nuevo documento · 26  I  EJEMPLO", html);
      return json({ enviado: ok, desde: comoProyectos ? CORREO_PROYECTOS : CORREO_APARDO });
    }
    if (b.accion === "aviso_respuesta") {
      const usuario = createClient(URL_SB, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
      const { data: esAdmin } = await usuario.rpc("es_admin");
      if (!esAdmin) return json({ error: "Solo administración." }, 403);
      return json(await avisoRespuesta(String(b.comentario_id || "")));
    }
    if (b.accion === "aviso_mensaje" || b.accion === "bienvenida") {
      const usuario = createClient(URL_SB, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
      const { data: esAdmin } = await usuario.rpc("es_admin");
      if (!esAdmin) return json({ error: "Solo administración." }, 403);
      if (b.accion === "bienvenida") return json(await bienvenida(String(b.encargo_id || "")));
      const { data: u } = await usuario.auth.getUser();
      return json(await avisoMensaje(String(b.comentario_id || ""), u?.user?.id || ""));
    }
    return json({ error: "Acción no válida." }, 400);
  } catch (err) { return json({ error: (err as Error).message }, 500); }
});
