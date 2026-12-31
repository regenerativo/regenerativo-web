// Resumen semanal al cliente (Andrés, 31 dic 2026): ya no hay avisos de cada hora. Cada hora (pg_cron, clave 'cron') se anota lo nuevo
// o actualizado que el cliente ve en su portal (LEGALES, DOC _ ENV, DOC _ REC y la carpeta DOC _ CLIENTE de PRESUPUESTO y PROGRAMACIÓN),
// y solo el domingo entre las 7 y las 8 p. m. (hora de Bogotá) sale un correo con esa lista, sin adjuntos. Si no hubo nada, no sale.
// Lo que Andrés manda con «Enviar» sale en el momento desde la ventana de envío, aparte de esto.
// No avisa nada de carpetas internas (COOR…, carpetas ZL_), ni Word de legales, ni datos del resumen.
import { createClient } from "npm:@supabase/supabase-js@2";
import { correoResumenSemanalCliente } from "../_shared/correo.ts";

const TENANT = "d5bde326-cff3-4067-b8ed-8821209cee21";
const CLIENTE = "5fb20396-2b10-470b-b028-86f4b6e9d9ca";
const PORTAL = "https://regenerativo.co/portal/";
const CORREO_PROYECTOS = "proyectos@regenerativo.co";   // remitente de todo correo que le llega al cliente
const ENVIADOS = ["DOC _ ENV", "DOC _ ENVIADOS"];
const RECIBIDOS = ["DOC _ REC", "DOC _ RECIBIDOS"];
// Legales que ve el cliente en su portal (solo PDF)
const LEGALES = [["LEGALES/00 PROPUESTA", "LEGALES/PROP _ ECONOMICAS"], ["LEGALES/01 CONTRATOS", "LEGALES/OPS CONTRATOS"], ["LEGALES/02 ADENDAS"],
  ["LEGALES/03 ACTAS DE ENTREGA", "LEGALES/04 ACTAS DE ENTREGA"], ["LEGALES/04 CUENTAS DE COBRO", "LEGALES/05 CUENTAS DE COBRO", "LEGALES/CUENTAS DE COBRO"], ["LEGALES/05 FACTURACION"]];
// Carpetas que el cliente abre desde el visor de Presupuesto y Programación (todos los archivos)
const CARPETAS_OBRA = [["PRESUPUESTO"], ["PROGRAMACIÓN", "PROGRAMACION"]];
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const json = (c: unknown, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { "Content-Type": "application/json" } });
const esc = (s: string) => String(s ?? "").replace(/[&<>"]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" } as any)[x]);
const enc = (p: string) => p.split("/").map(encodeURIComponent).join("/");

async function token(scope: string) {
  const { data: ig } = await admin.from("integraciones").select("refresh_token").eq("id", "onedrive").maybeSingle();
  if (!ig?.refresh_token) throw new Error("OneDrive no está conectado.");
  const r = await fetch(`https://login.microsoftonline.com/${TENANT}/oauth2/v2.0/token`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CLIENTE, client_secret: Deno.env.get("MS_CLIENT_SECRET") ?? "", scope, grant_type: "refresh_token", refresh_token: ig.refresh_token }),
  });
  const t = await r.json(); if (!r.ok) throw new Error(t.error_description || "Microsoft rechazó la conexión.");
  return t.access_token as string;
}
async function hijos(at: string, ruta: string) {
  const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${enc(ruta)}:/children?$top=200&$select=name,file,folder,lastModifiedDateTime`, { headers: { Authorization: `Bearer ${at}` } });
  if (!r.ok) return null;
  return (await r.json()).value || [];
}
async function documentos(at: string, base: string) {
  const out: { ruta: string; nombre: string; fecha: string }[] = [];
  const andar = async (rel: string, l: any[], prof: number, soloPdf: boolean) => {
    for (const h of l) { const r = `${rel}/${h.name}`;
      if (h.file) { if (!soloPdf || /\.pdf$/i.test(h.name)) out.push({ ruta: r, nombre: h.name, fecha: h.lastModifiedDateTime }); }
      else if (h.folder && prof > 0) await andar(r, (await hijos(at, `${base}/${r}`)) || [], prof - 1, soloPdf); }
  };
  for (const c of ENVIADOS) { const raiz = await hijos(at, `${base}/${c}`); if (!raiz) continue; await andar(c, raiz, 3, false); break; }
  for (const c of RECIBIDOS) { const raiz = await hijos(at, `${base}/${c}`); if (!raiz) continue; await andar(c, raiz, 3, false); break; }
  for (const g of LEGALES) for (const c of g) { const raiz = await hijos(at, `${base}/${c}`); if (!raiz) continue; await andar(c, raiz, 3, true); break; }
  for (const g of CARPETAS_OBRA) for (const c of g) { const raiz = await hijos(at, `${base}/${c}`); if (!raiz) continue; await andar(c, raiz, 3, false); break; }
  // Lo interno no se avisa: lo mismo que el portal le esconde al cliente (enlace-onedrive)
  const oculto = (n: string) => /^ZL_/i.test(n) || n.startsWith("~") || n.startsWith(".") || /PRESUPUESTO INTERNO/i.test(n) || (/\.xlsx$/i.test(n) && /PPTO/i.test(n)) || /^SOPORTES DE OBRA$/i.test(n)
    || (/\.xlsx$/i.test(n) && (/^(\d{6}_)?REGCRO_/i.test(n) || /CRONOGRAMA DE OBRA/i.test(n)));
  return out.filter((d) => !/XXXX/.test(d.ruta) && !d.ruta.split("/").some(oculto));
}
// La plantilla de los correos está en ../_shared/correo.ts (una sola para todo el portal).

// Sale como proyectos@regenerativo.co con copia a apardo@. Si Microsoft no deja "Enviar como" proyectos@, sale de apardo@ con copia a proyectos@.
const CORREO_APARDO = "apardo@regenerativo.co";
let comoProyectos: boolean | null = null;
// «26  I  CASA E» → «REG  I  CASA E  I  texto» (formato de asunto de Andrés)
const asuntoREG = (encargo: string, texto: string) => `REG  I  ${String(encargo || "").replace(/^\s*\d{2}\s+I\s+/, "").trim()}  I  ${texto}`;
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

async function revisar() {
  const at = await token("offline_access Files.ReadWrite User.Read");
  let atCorreo: string | null = null;
  const { data: encs } = await admin.from("encargos").select("id,nombre,onedrive_carpeta,avisos_cliente,activo_cliente,cliente:clientes(email,nombre)").not("onedrive_carpeta", "is", null).neq("estado", "cerrado");   // cancelado: sin avisos al cliente
  const res: any[] = [];
  for (const e of encs || []) {
    // Sin activar para el cliente: no le llega nada (los documentos se toman como base para cuando se active)
    const para = (e as any).activo_cliente === false ? [] : String((e as any).cliente?.email || "").split(/[,;\s]+/).map((x) => x.trim().toLowerCase()).filter((x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));
    const est = (e.avisos_cliente && typeof e.avisos_cliente === "object") ? e.avisos_cliente : {};
    const primera = !est.docs;
    const docsAntes: Record<string, string> = est.docs || {};
    let docs: any[] = [];
    try { docs = await documentos(at, e.onedrive_carpeta); } catch (_) { continue; }
    // La trazabilidad de costos y pagos nunca se avisa (Andrés, 31 dic 2026): solo la envía él, a quien la necesite
    docs = docs.filter((d) => !/TRAZABILIDAD/i.test(d.ruta));
    // De PRESUPUESTO y PROGRAMACIÓN solo entra lo de su carpeta DOC _ CLIENTE (lo que el cliente ve); la propuesta la envía Andrés
    docs = docs.filter((d) => !/^(PRESUPUESTO|PROGRAMACI[OÓ]N)\//.test(d.ruta) || /\/DOC _ CLIENTE\//i.test(d.ruta));
    const esPropuesta = (d: any) => /^LEGALES\/(00 PROPUESTA|PROP _ ECONOMICAS)\//.test(d.ruta) || /PROPUESTA ECON[OÓ]MICA/i.test(d.ruta);
    // Lo nuevo o actualizado desde la revisión anterior se anota para el resumen del domingo (la primera vez solo se toma como base)
    const semana: Record<string, string> = primera || !para.length ? {} : { ...(est.semana || {}) };
    if (!primera) for (const d of docs) {
      if (esPropuesta(d)) continue;
      const antes = docsAntes[d.ruta];
      if (!antes && !est.rec_base && /^DOC _ REC/i.test(d.ruta)) continue;   // DOC _ REC entró al resumen el 31 dic: lo que ya estaba es la base
      if (!antes || new Date(d.fecha).getTime() - new Date(antes).getTime() > 60000) semana[d.ruta] = d.fecha;
    }
    const docsAhora = Object.fromEntries(docs.map((d) => [d.ruta, d.fecha]));
    const nuevo: any = { legales_base: true, obra_base: true, rec_base: true, docs: docsAhora, semana };
    if (est.ultimo_resumen) nuevo.ultimo_resumen = est.ultimo_resumen;
    let enviado = false;
    const bog = new Date(Date.now() - 5 * 3600e3);
    const esDomingo = bog.getUTCDay() === 0 && bog.getUTCHours() === 19;
    const yaSalio = est.ultimo_resumen && Date.now() - new Date(est.ultimo_resumen).getTime() < 20 * 3600e3;
    if (esDomingo && !yaSalio && para.length && Object.keys(semana).length) {
      atCorreo = atCorreo || await token("offline_access Mail.Send");
      // Por cada carpeta del portal, su nombre y abajo los documentos de la semana
      const RAIZ: Record<string, string> = { LEGALES: "Legales", PRESUPUESTO: "Presupuesto", "PROGRAMACIÓN": "Programación", PROGRAMACION: "Programación",
        "DOC _ ENV": "Documentos enviados", "DOC _ ENVIADOS": "Documentos enviados", "DOC _ REC": "Documentos recibidos", "DOC _ RECIBIDOS": "Documentos recibidos" };
      const grupos = new Map<string, Set<string>>();
      for (const r of Object.keys(semana).sort()) {
        const s0 = r.split("/"); const t = RAIZ[s0[0]] || s0[0];
        if (!grupos.has(t)) grupos.set(t, new Set());
        grupos.get(t)!.add(s0[s0.length - 1]);
      }
      const cli = String((e as any).cliente?.nombre || "");
      const html = correoResumenSemanalCliente({ encargo: e.nombre, cliente: cli, correos: para, grupos: [...grupos].map(([titulo, l]) => ({ titulo, items: [...l] })) });
      enviado = await enviarCliente(atCorreo, para, asuntoREG(e.nombre, "Resumen semanal de documentos"), html);
      if (enviado) { nuevo.semana = {}; nuevo.ultimo_resumen = new Date().toISOString(); }
    }
    // Sin correo del cliente: se toma lo actual como base, para no avisar cosas viejas cuando se agregue el correo
    await admin.from("encargos").update({ avisos_cliente: nuevo }).eq("id", e.id);
    res.push({ encargo: e.nombre, base: primera, en_la_semana: Object.keys(nuevo.semana).length, enviado, sin_correo: !para.length });
  }
  return { revisados: res.length, desde: comoProyectos === false ? CORREO_APARDO : comoProyectos ? CORREO_PROYECTOS : null, detalle: res };
}

Deno.serve(async (req) => {
  try {
    const b = await req.json().catch(() => ({}));
    const { data: k } = await admin.from("integraciones").select("refresh_token").eq("id", "cron").maybeSingle();
    if (!k?.refresh_token || b.clave !== k.refresh_token) return json({ error: "Sin acceso." }, 403);
    return json(await revisar());
  } catch (err) { return json({ error: (err as Error).message }, 500); }
});
