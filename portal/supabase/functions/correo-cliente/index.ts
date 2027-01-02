// Correos al cliente que antes salían de onedrive-conexion, ahora desde proyectos@regenerativo.co:
//   {accion:'revisar_envios', clave}  → (cada hora, pg_cron) documentos nuevos de DOC _ ENV de cada encargo
//   {accion:'aviso_respuesta', comentario_id} → (administración) respuesta de regenerativo a una duda o comentario
//   {accion:'aviso_mensaje', comentario_id}   → (administración) «Mensaje al cliente» escrito en el encargo
//   {accion:'bienvenida', encargo_id}         → (administración, al activar el encargo para el cliente) bienvenida con su acceso al portal
//   {accion:'pausa', encargo_id}              → (administración, al desactivarlo) avisos del portal en pausa
//   {accion:'aviso_ajuste', encargo_id, documento, version} → (administración, al cargar el presupuesto al portal) aviso sin adjunto
//   {accion:'enviar_documento', encargo_id | propuesta_id, documento, version, nombre, base64, previa?, asunto?, mensaje?, links?, anexos?} → (administración) PDF al cliente; previa devuelve la sugerencia para la ventana de envío; con propuesta_id (sin encargo) va al cliente de la propuesta
// Al cliente solo le llegan correos mientras el encargo está activo para él (encargos.activo_cliente).
// Asunto de todo correo al cliente: «REG  I  NOMBRE DE PROYECTO  I  texto» (formato de Andrés).
// Salen como proyectos@regenerativo.co (con copia a apardo@) desde la cuenta conectada a OneDrive.
import { createClient } from "npm:@supabase/supabase-js@2";
import { encodeBase64 } from "jsr:@std/encoding@1/base64";
import { plantillaCliente, P, LISTA, saludo, esc as escC, correoBienvenidaCliente, correoPausaCliente, correoMensajeCliente, correoCambiosAsociado, CORREO_PROYECTOS as PROYECTOS } from "../_shared/correo.ts";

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
async function datosCliente(encargoId: string, aunInactivo = false): Promise<{ para: string[]; nombre: string }> {
  const { data: e } = await admin.from("encargos").select("estado,activo_cliente,cliente:clientes(email,nombre)").eq("id", encargoId).maybeSingle();
  if ((e as any)?.estado === "cerrado") return { para: [], nombre: "" };   // encargo cancelado: no se le escribe al cliente
  if (!aunInactivo && (e as any)?.activo_cliente === false) return { para: [], nombre: "" };   // sin activar para el cliente: no le llega nada
  const para = String((e as any)?.cliente?.email || "").split(/[,;\s]+/).map((x) => x.trim().toLowerCase()).filter((x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));
  return { para, nombre: String((e as any)?.cliente?.nombre || "") };
}
const correosCliente = async (id: string) => (await datosCliente(id)).para;
// La plantilla de los correos está en ../_shared/correo.ts (una sola para todo el portal).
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
  // Apagado (Andrés, 31 dic 2026): ya no salen avisos de cada hora; el cliente recibe un resumen semanal los domingos (avisos-cliente)
  if (Date.now() > 0) return { omitido: "Los avisos de cada hora se apagaron: el resumen semanal de los domingos los reemplaza." } as any;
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
    // Los documentos nuevos de DOC _ ENV ya no salen en un correo aparte: van en «Actualización» (avisos-cliente), un solo correo al día.
    const enviado = false;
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
  const { nombre: cli } = await datosCliente(c.encargo_id);
  const html = correoMensajeCliente({ encargo: nombre, cliente: cli, correos: para, pregunta: String(c.texto || ""), mensaje: String(c.respuesta || "") });
  const ok = await enviar(at, para, asuntoREG(nombre, "Mensaje de regenerativo"), html);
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
  const { nombre: cli } = await datosCliente(c.encargo_id);
  const html = correoMensajeCliente({ encargo: nombre, cliente: cli, correos: para, mensaje: String(c.texto || "") });
  const ok = await enviar(at, para, asuntoREG(nombre, "Mensaje de regenerativo"), html);
  if (ok) await admin.from("comentarios").update({ avisado: new Date().toISOString() }).eq("id", id);
  return ok ? { enviado: true, para: para.join(", ") } : { enviado: false, motivo: "Microsoft no aceptó el envío del correo." };
}
// Bienvenida al despegar: el cliente sabe que su encargo ya está en el portal y cómo entrar (sin la propuesta, que la envía Andrés)
// Una vez al día, en la noche (Andrés, 2 ene 2027: «deberían agruparse todos los ajustes de un solo día y llegar en la noche, no un correo
// por ajuste»): lo que cambió el equipo en cada encargo durante el día → un solo correo por encargo, con los cambios de todos, a quienes deben saberlo.
// Corre con la revisión de cada hora, pero solo envía en la de las 8 p. m. de Bogotá; el resto del día no manda nada.
const TABLA_ES: Record<string, string> = { encargos: "Encargo", encargo_adicionales: "Adicional", fin_movimientos: "Finanzas", documentos: "Documento", gantt_tareas: "Cronograma",
  cuentas_cobro: "Cuenta de cobro", cuotas: "Plan de pagos", plan_pagos: "Plan de pagos", miembros_encargo: "Acceso", encargo_responsables: "Responsable", presupuestos: "Presupuesto",
  presupuesto_capitulos: "Presupuesto", comentarios: "Comentario", encargo_dias_no_laborables: "Día no laborable" };
const ACCION_ES: Record<string, string> = { crear: "creado", editar: "editado", borrar: "borrado", fase: "pasó de diseño a obra" };
const corto = (v: unknown) => { const t = v === null || v === undefined || v === "" ? "vacío" : String(v); return t.length > 40 ? t.slice(0, 39) + "…" : t; };
async function cambiosAsociados() {
  const { data: admins } = await admin.from("roles_usuario").select("usuario_id").eq("rol", "admin");
  const esAdm = new Set((admins || []).map((x: any) => x.usuario_id));
  const { data: encs } = await admin.from("encargos").select("id,nombre,cambios_avisados_hasta,cliente:clientes(nombre)").neq("estado", "cerrado");
  let at: string | null = null; const res: any[] = [];
  for (const e of encs || []) {
    const desde = (e as any).cambios_avisados_hasta;
    const { data: h } = await admin.from("historial_encargo").select("fecha,usuario,usuario_nombre,tabla,accion,registro,cambios").eq("encargo_id", e.id).gt("fecha", desde).order("fecha").limit(500);
    // Quién debe saberlo: los cambios de un asociado le llegan a proyectos@ y a los otros asociados del encargo;
    // los cambios de administración les llegan a los asociados del encargo
    const deAsoc = (h || []).filter((x: any) => x.usuario);
    const { data: mies } = await admin.from("miembros_encargo").select("usuario_id").eq("encargo_id", e.id).eq("rol", "equipo");
    const ids = (mies || []).map((m: any) => m.usuario_id).filter((id: string) => !esAdm.has(id));
    const { data: pers } = ids.length ? await admin.from("perfiles").select("id,email").in("id", ids) : { data: [] };
    const asociados = (pers || []).map((m: any) => ({ id: m.id, email: String(m.email || "").toLowerCase() })).filter((m: any) => m.email);
    if ((h || []).length) {
      // Un solo correo por encargo con los cambios del día de todas las personas
      let ok = true;
      const l = deAsoc;
      if (l.length) {
        const autores = [...new Set(l.map((x: any) => x.usuario))];
        const nombres = [...new Set(l.map((x: any) => x.usuario_nombre || "Un asociado"))];
        const quien = nombres.length === 1 ? nombres[0] : `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
        const lineas = l.map((x: any) => {
          const base = `${nombres.length > 1 ? (x.usuario_nombre || "Un asociado") + " · " : ""}${TABLA_ES[x.tabla] || x.tabla}: ${x.registro ? "«" + corto(x.registro) + "» " : ""}${ACCION_ES[x.accion] || x.accion}`;
          const c = x.cambios && typeof x.cambios === "object" ? Object.entries(x.cambios).slice(0, 3).map(([k, v]: any) => `${k.replace(/_/g, " ")} de ${corto(v?.[0])} a ${corto(v?.[1])}`).join("; ") : "";
          return c ? `${base} (${c})` : base;
        });
        const lista = lineas.length > 40 ? [...lineas.slice(0, 40), `Y ${lineas.length - 40} cambios más (míralos en el historial del encargo)`] : lineas;
        // proyectos@ se entera si algún cambio es de un asociado; cada asociado recibe el resumen salvo que todos los cambios sean suyos
        const deAsociado = autores.some((a: string) => !esAdm.has(a));
        const para = [...new Set([...(deAsociado ? [PROYECTOS] : []), ...asociados.filter((m: any) => !(autores.length === 1 && m.id === autores[0])).map((m: any) => m.email)])];
        if (para.length) {   // encargo sin asociados: los cambios de administración no se avisan a nadie
          at = at || await token("offline_access Mail.Send");
          const html = correoCambiosAsociado({ encargo: e.nombre, cliente: (e as any).cliente?.nombre, quien, cuando: l[l.length - 1].fecha, cambios: lista });
          const enviado = await enviar(at, para, asuntoREG(e.nombre, "Cambios del día en el portal"), html);
          ok = enviado; res.push({ encargo: e.nombre, quien, cambios: l.length, enviado });
        }
      }
      if (ok) await admin.from("encargos").update({ cambios_avisados_hasta: h![h!.length - 1].fecha }).eq("id", e.id);
    }
  }
  return res;
}

async function bienvenida(encargoId: string) {
  // Sale cuando administración activa el encargo para el cliente (Configuración del encargo)
  const { data: e } = await admin.from("encargos").select("id,nombre").eq("id", encargoId).maybeSingle();
  if (!e) return { enviado: false, motivo: "No encontré el encargo." };
  const { para, nombre: cli } = await datosCliente(encargoId);
  if (!para.length) return { enviado: false, motivo: "El cliente no tiene correo para avisos, o el encargo no está activo para el cliente." };
  const at = await token("offline_access Mail.Send");
  const html = correoBienvenidaCliente({ encargo: e.nombre, cliente: cli, correos: para });
  const ok = await enviar(at, para, asuntoREG(e.nombre, "Bienvenida al portal"), html);
  if (ok) await admin.from("encargos").update({ bienvenida_enviada: new Date().toISOString() }).eq("id", encargoId);
  return ok ? { enviado: true, para: para.join(", ") } : { enviado: false, motivo: "Microsoft no aceptó el envío del correo." };
}
// Al desactivar el encargo para el cliente: un último correo que le dice que los avisos quedan en pausa (no es borrar el encargo)
async function pausa(encargoId: string) {
  const { data: e } = await admin.from("encargos").select("id,nombre").eq("id", encargoId).maybeSingle();
  if (!e) return { enviado: false, motivo: "No encontré el encargo." };
  const { para, nombre: cli } = await datosCliente(encargoId, true);
  if (!para.length) return { enviado: false, motivo: "El cliente no tiene correo para avisos." };
  const at = await token("offline_access Mail.Send");
  const html = correoPausaCliente({ encargo: e.nombre, cliente: cli, correos: para });
  const ok = await enviar(at, para, asuntoREG(e.nombre, "Avisos del portal en pausa"), html);
  return ok ? { enviado: true, para: para.join(", ") } : { enviado: false, motivo: "Microsoft no aceptó el envío del correo." };
}

// «Enviar documento al cliente» (Publicar cliente, 30 dic 2026): solo cuando administración lo pide, y primero la vista previa
// para aprobarla. Sale de proyectos@ con copia a apardo@ y el PDF adjunto. Va aunque el encargo no esté activo para el cliente,
// porque es un envío que Andrés decide uno por uno.
// Envío de un documento al cliente (Andrés, 31 dic 2026): la ventana del portal pide primero la sugerencia (previa) y deja
// editar el asunto y el mensaje, agregar links y anexar archivos; si no se edita nada, sale la sugerencia tal cual.
// mensaje: texto plano; un renglón en blanco separa párrafos. links: [{texto, url https}]. anexos: [{nombre, base64, tipo}].
const MAX_CORREO = 3_900_000;   // base64 de todo lo adjunto: Microsoft recibe hasta ~4 MB por correo con adjuntos en línea
// Propuesta económica todavía sin encargo (Andrés, 1 ene 2027): el correo va al cliente de la propuesta
async function destinoPropuesta(propuestaId: string) {
  const { data: p } = await admin.from("propuestas").select("id,nombre,codigo,encargo_id,cliente:clientes(email,nombre)").eq("id", propuestaId).maybeSingle();
  if (!p) return null;
  const para = String((p as any).cliente?.email || "").split(/[,;\s]+/).map((x) => x.trim().toLowerCase()).filter((x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));
  return { e: { id: (p as any).encargo_id, nombre: (p as any).nombre, codigo: (p as any).codigo }, para, cli: String((p as any).cliente?.nombre || "") };
}
async function enviarDocumento(b: any) {
  let e: any, para: string[], cli: string;
  if (b.propuesta_id && !b.encargo_id) {
    const d = await destinoPropuesta(String(b.propuesta_id));
    if (!d) return { enviado: false, motivo: "No encontré la propuesta." };
    ({ e, para, cli } = d);
    if (!para.length) return { enviado: false, motivo: "El cliente de esta propuesta no tiene correo registrado. Agrégalo en los datos del cliente." };
  } else {
    ({ data: e } = await admin.from("encargos").select("id,nombre,codigo,estado").eq("id", String(b.encargo_id || "")).maybeSingle());
    if (!e) return { enviado: false, motivo: "No encontré el encargo." };
    ({ para, nombre: cli } = await datosCliente(e.id, true));
    if (!para.length) return { enviado: false, motivo: "Este cliente no tiene correo registrado. Agrégalo en Ajustes › Accesos de clientes." };
  }
  const doc = String(b.documento || "Documento").trim(), v = String(b.version || "").trim();
  const asuntoSug = asuntoREG(e.nombre, `${[e.codigo, v].filter(Boolean).join(" ")} · ${doc}`);
  const hola = saludo(cli) ? `${saludo(cli)}, te` : "Te";
  const fem = /^(carta|adenda|propuesta|cuenta|programaci)/i.test(doc);   // «la carta», «la adenda»; «el acta» va con el
  const mensajeSug = `${hola} enviamos ${fem ? "la" : "el"} ${doc.charAt(0).toLowerCase() + doc.slice(1)}${v ? ` (${v})` : ""}. ${fem ? "La" : "Lo"} encuentras adjunt${fem ? "a" : "o"} a este correo.\n\nSi tienes una duda, escríbenos a proyectos@regenerativo.co.`;
  if (b.previa) return { previa: true, para: para.join(", "), copia: CORREO_APARDO, desde: CORREO_PROYECTOS, asunto: asuntoSug, mensaje: mensajeSug, adjunto: String(b.nombre || "") };
  const asunto = String(b.asunto || "").replace(/[\r\n]+/g, " ").trim().slice(0, 250) || asuntoSug;
  const parrafos = String(b.mensaje || "").trim() ? String(b.mensaje).trim().split(/\n\s*\n/) : mensajeSug.split("\n\n");
  const links = (Array.isArray(b.links) ? b.links : []).slice(0, 10)
    .map((l: any) => ({ texto: String(l?.texto || "").trim().slice(0, 120), url: String(l?.url || "").trim() }))
    .filter((l: any) => /^https:\/\/[^\s"<>]+$/i.test(l.url));
  const html = plantillaCliente({ encargo: e.nombre, cliente: cli, correos: para, ceja: doc, boton: false,
    cuerpo: parrafos.map((t, i) => P(escC(t.trim()).replace(/\n/g, "<br>"), i === parrafos.length - 1 && !links.length ? 0 : 12)).join("")
      + (links.length ? P(links.map((l: any) => `<a href="${escC(l.url)}" style="color:#00758F">${escC(l.texto || l.url)}</a>`).join("<br>"), 0) : "") });
  const pdf = String(b.base64 || "");
  if (pdf.length < 100) return { enviado: false, motivo: "No llegó el PDF." };
  const anexos = (Array.isArray(b.anexos) ? b.anexos : []).slice(0, 8)
    .map((a: any) => ({ nombre: String(a?.nombre || "anexo").replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 150) || "anexo", base64: String(a?.base64 || "").replace(/^data:[^,]*,/, ""), tipo: String(a?.tipo || "application/octet-stream") }))
    .filter((a: any) => a.base64.length > 0);
  const peso = pdf.length + anexos.reduce((t: number, a: any) => t + a.base64.length, 0);
  if (peso > MAX_CORREO) return { enviado: false, motivo: "Lo adjunto pesa demasiado para un correo (más de 3 MB). Quita anexos o compártelos como link." };
  const at = await token("offline_access Mail.Send");
  const adj = [{ "@odata.type": "#microsoft.graph.fileAttachment", name: String(b.nombre || "documento.pdf"), contentType: "application/pdf", contentBytes: pdf },
    ...anexos.map((a: any) => ({ "@odata.type": "#microsoft.graph.fileAttachment", name: a.nombre, contentType: a.tipo, contentBytes: a.base64 }))];
  const ok = await enviar(at, para, asunto, html, adj);
  return ok ? { enviado: true, para: para.join(", "), desde: comoProyectos === false ? CORREO_APARDO : CORREO_PROYECTOS } : { enviado: false, motivo: "Microsoft no aceptó el envío del correo." };
}

// «Cargar al portal del cliente» (30 dic 2026, presupuesto y programación): aviso corto de que se publicó un ajuste, sin documento adjunto; el cliente lo revisa
// y lo descarga en su portal. Solo si el encargo está activo para el cliente.
async function avisoAjuste(b: any) {
  const { data: e } = await admin.from("encargos").select("id,nombre,codigo").eq("id", String(b.encargo_id || "")).maybeSingle();
  if (!e) return { enviado: false, motivo: "No encontré el encargo." };
  const { para, nombre: cli } = await datosCliente(e.id);
  if (!para.length) return { enviado: false, motivo: "El encargo no está activo para el cliente, o el cliente no tiene correo." };
  const doc = String(b.documento || "Presupuesto").trim(), v = String(b.version || "").trim();
  const que = b.modulo === "gantt" ? "Ajuste de la programación" : "Ajuste del presupuesto";
  const hola = saludo(cli) ? `${escC(saludo(cli))}, publicamos` : "Publicamos";
  const html = plantillaCliente({ encargo: e.nombre, cliente: cli, correos: para, ceja: que,
    cuerpo: P(`${hola} un ajuste del ${escC(doc.charAt(0).toLowerCase() + doc.slice(1))}${v ? ` (${escC(v)})` : ""}.`)
      + P("Puedes revisarlo y descargarlo en tu portal.", 0) });
  const at = await token("offline_access Mail.Send");
  const ok = await enviar(at, para, asuntoREG(e.nombre, `${[e.codigo, v].filter(Boolean).join(" ")} · ${que}`), html);
  return ok ? { enviado: true, para: para.join(", ") } : { enviado: false, motivo: "Microsoft no aceptó el envío del correo." };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const b = await req.json().catch(() => ({}));
    if (b.accion === "revisar_envios") {
      const { data: k } = await admin.from("integraciones").select("refresh_token").eq("id", "cron").maybeSingle();
      if (!k?.refresh_token || b.clave !== k.refresh_token) return json({ error: "Sin acceso." }, 403);
      const envios = await revisarEnvios();
      // Los cambios del equipo salen una sola vez al día, en la revisión de las 8 p. m. de Bogotá
      const horaBog = Number(new Date().toLocaleString("en-US", { timeZone: "America/Bogota", hour: "numeric", hour12: false }));
      const cambios = horaBog === 20 ? await cambiosAsociados().catch((err) => [{ error: (err as Error).message }]) : { omitido: "Los cambios del equipo se avisan una vez al día, a las 8 p. m." };
      return json({ ...envios, cambios_asociados: cambios });
    }
    // Prueba: un aviso de ejemplo solo a apardo@, saliendo como proyectos@ (dice de qué cuenta salió)
    if (b.accion === "prueba") {
      const { data: k } = await admin.from("integraciones").select("refresh_token").eq("id", "cron").maybeSingle();
      if (!k?.refresh_token || b.clave !== k.refresh_token) return json({ error: "Sin acceso." }, 403);
      const at = await token("offline_access Mail.Send");
      const html = plantillaCliente({ ceja: "Actualización", encargo: "26  I  EJEMPLO (PRUEBA)", cliente: "Cliente de ejemplo", correos: [CORREO_APARDO],
        cuerpo: P("Revisa los archivos nuevos en:", 14) + LISTA("DOCUMENTOS", ["EJEMPLO DE DOCUMENTO.pdf"]) + `<p style="color:#7A7A7A;font-size:12px">Este es un correo de prueba del portal: así le llegan los avisos al cliente.</p>` });
      const ok = await enviarCliente(at, [CORREO_APARDO], "Prueba · Nuevo documento · 26  I  EJEMPLO", html);
      return json({ enviado: ok, desde: comoProyectos ? CORREO_PROYECTOS : CORREO_APARDO });
    }
    if (b.accion === "aviso_respuesta") {
      const usuario = createClient(URL_SB, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
      const { data: esAdmin } = await usuario.rpc("es_admin");
      if (!esAdmin) return json({ error: "Solo administración." }, 403);
      return json(await avisoRespuesta(String(b.comentario_id || "")));
    }
    if (b.accion === "enviar_documento" || b.accion === "aviso_ajuste") {
      const usuario = createClient(URL_SB, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
      const { data: esAdmin } = await usuario.rpc("es_admin");
      if (!esAdmin) return json({ error: "Solo administración envía documentos al cliente." }, 403);
      return json(b.accion === "aviso_ajuste" ? await avisoAjuste(b) : await enviarDocumento(b));
    }
    if (b.accion === "aviso_mensaje" || b.accion === "bienvenida" || b.accion === "pausa") {
      const usuario = createClient(URL_SB, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
      const { data: esAdmin } = await usuario.rpc("es_admin");
      if (!esAdmin) return json({ error: "Solo administración." }, 403);
      if (b.accion === "bienvenida") return json(await bienvenida(String(b.encargo_id || "")));
      if (b.accion === "pausa") return json(await pausa(String(b.encargo_id || "")));
      const { data: u } = await usuario.auth.getUser();
      return json(await avisoMensaje(String(b.comentario_id || ""), u?.user?.id || ""));
    }
    return json({ error: "Acción no válida." }, 400);
  } catch (err) { return json({ error: (err as Error).message }, 500); }
});
