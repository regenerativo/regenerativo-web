// Presupuesto del encargo desde el portal ⇄ Excel interno de la carpeta PRESUPUESTO (OneDrive de regenerativo).
// POST {accion, encargo_id, ...} · administración y equipo del encargo (la clave del cron sirve para el despegue y las pruebas):
//   {tipo:'obra'|'diseno'} en las acciones pres_*: PPTO OBRA (por defecto) o PPTO DISEÑO, cada uno con su Excel
//   'pres_archivo' → solo si existe el Excel de ese tipo (nombre, enlace), sin abrirlo
//   'pres_leer'    → datos, ítems (con lo ejecutado en obra), capítulos, espacios, cierre y APU leídos del Excel (con las fórmulas ya calculadas)
//   'pres_crear'   → crea el Excel desde REGPE_2XXXX_PLANTILLA PRESUPUESTO.xlsx (REG  I  GESTION DOCUMENTAL) si no existe
//   'pres_guardar' → {items?, datos?, apu?, apu_nuevo?, capitulo_nuevo?, ejecutado?}: escribe en el Excel y devuelve la lectura nueva
//   'pres_pdf'     → {vista:'capitulos'|'espacios', publicar?}: PDF de la hoja del cliente; publicar lo deja en PRESUPUESTO (lo ve el cliente)
//   'crono_detalle'         → capítulo, observación y soportes de cada actividad, leídos de la hoja DETALLE del Excel REGCRO
//   'crono_detalle_guardar' → {actividad, antes, capitulo?, observacion?, espacio?, archivo?:{nombre,base64}}: lo escribe en el Excel y sube el soporte a PROGRAMACIÓN/SOPORTES DE OBRA
//   'crono_pdf_guardar'     → {tipo, publicacion: interna|cliente|enviado, base64, version}: guarda el PDF del cronograma en su carpeta
//   {tipo:'obra'|'diseno'} en las acciones crono_*: CRONOGRAMA DE OBRA (por defecto) o CRONOGRAMA DE DISEÑO
//   'crono_excel'  → {crear?}: pasa el cronograma del portal al Excel de PROGRAMACIÓN (REGCRO_…_CRONOGRAMA DE OBRA.xlsx) sin pisar lo editado a mano
import { createClient } from "npm:@supabase/supabase-js@2";
import { excelPresupuesto, plantillaPresupuesto, leerPresupuesto, guardarPresupuesto, pdfPresupuesto, guardarPdfPresupuesto, publicacionesPresupuesto, tipoDe, guardarVersionExcel, versionExcel } from "./presupuesto.ts";
import { cronogramaExcel, detalleCronograma, guardarDetalleCronograma, guardarPdfCronograma, tipoCrono, excelCronograma } from "./cronograma.ts";

const TENANT = "d5bde326-cff3-4067-b8ed-8821209cee21";
const CLIENTE = "5fb20396-2b10-470b-b028-86f4b6e9d9ca";
const ALCANCE = "offline_access Files.ReadWrite Mail.Read User.Read";
const GESTION = "REG/REG  I  GESTION INTEGRAL/REG  I  GESTION DOCUMENTAL";
const RAIZ = "REG";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (c: unknown, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const URL_SB = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const enc = (p: string) => p.split("/").map(encodeURIComponent).join("/");

async function accesoGraph() {
  const { data } = await admin.from("integraciones").select("refresh_token").eq("id", "onedrive").maybeSingle();
  if (!data?.refresh_token) throw new Error("OneDrive no está conectado. Conéctalo en Ajustes generales.");
  const r = await fetch(`https://login.microsoftonline.com/${TENANT}/oauth2/v2.0/token`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CLIENTE, client_secret: Deno.env.get("MS_CLIENT_SECRET") ?? "", scope: ALCANCE, grant_type: "refresh_token", refresh_token: data.refresh_token }),
  });
  const t = await r.json(); if (!r.ok) throw new Error(t.error_description || "Microsoft rechazó la conexión.");
  if (t.refresh_token) await admin.from("integraciones").update({ refresh_token: t.refresh_token, actualizado: new Date().toISOString() }).eq("id", "onedrive");
  return t.access_token as string;
}
async function graph(at: string, ruta: string, init: RequestInit = {}) {
  const r = await fetch(`https://graph.microsoft.com/v1.0${ruta}`, { ...init, headers: { Authorization: `Bearer ${at}`, "Content-Type": "application/json", ...(init.headers || {}) } });
  if (r.status === 204) return null;
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(d?.error?.message || `Graph ${r.status}`); (e as any).status = r.status; throw e; }
  return d;
}
async function baseEncargo(encargoId: string) {
  const { data: e } = await admin.from("encargos").select("nombre,onedrive_carpeta").eq("id", encargoId).single();
  if (!e) throw new Error("Encargo no encontrado");
  return e.onedrive_carpeta || `${RAIZ}/${e.nombre.toUpperCase()}`;
}
async function asegurarCarpeta(at: string, ruta: string) {
  const partes = ruta.split("/"); const nombre = partes.pop()!; const padre = partes.join("/");
  try { return await graph(at, `/me/drive/root:/${enc(ruta)}`); } catch (_) { /* no existe */ }
  const destino = padre ? `/me/drive/root:/${enc(padre)}:/children` : `/me/drive/root/children`;
  return await graph(at, destino, { method: "POST", body: JSON.stringify({ name: nombre, folder: {}, "@microsoft.graph.conflictBehavior": "fail" }) });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const b = await req.json().catch(() => ({}));
    if (!b.encargo_id) return json({ error: "Falta el encargo." }, 400);
    const usuario = createClient(URL_SB, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const [{ data: esAdmin }, { data: rol }] = await Promise.all([usuario.rpc("es_admin"), usuario.rpc("rol_en_encargo", { p_encargo: b.encargo_id })]);
    const { data: k } = b.clave ? await admin.from("integraciones").select("refresh_token").eq("id", "cron").maybeSingle() : { data: null };
    const conClave = !!(k?.refresh_token && b.clave === k.refresh_token);
    if (!esAdmin && rol !== "equipo" && !conClave) return json({ error: "Sin acceso." }, 403);   // el cliente nunca ve el presupuesto interno
    const h = { at: await accesoGraph(), graph, enc, admin, baseEncargo, asegurarCarpeta, GESTION };
    // Paso de diseño a obra (presupuesto o programación): queda en el historial del encargo, así el aviso de cambios de cada hora
    // se lo cuenta a los asociados del encargo. Al cliente no le llega nada (Andrés, 30 dic 2026).
    const aObra = async (tabla: string, registro: string) => {
      const { data: u } = await usuario.auth.getUser(); const id = u?.user?.id; if (!id) return;
      const { data: p } = await admin.from("perfiles").select("nombre,email").eq("id", id).maybeSingle();
      await admin.from("historial_encargo").insert({ encargo_id: b.encargo_id, usuario: id, usuario_nombre: p?.nombre || p?.email || null, tabla, accion: "fase", registro });
    };
    if (b.accion === "crono_excel") {
      const pasa = !!b.crear && b.desde === "diseno" && tipoCrono(b.tipo) === "obra" && (!!esAdmin || conClave);
      const antes = pasa ? await excelCronograma(h.at, b.encargo_id, false, "obra").catch(() => null) : null;
      const r = await cronogramaExcel(h, b.encargo_id, !!b.crear && (!!esAdmin || conClave), tipoCrono(b.tipo), b.desde === "diseno" ? "diseno" : null);
      if (pasa && !antes) await aObra("gantt_tareas", "CRO OBRA").catch(() => {});
      return json(r);
    }
    // Publicar cliente / Publicar interno: copia del Excel con fecha y versión en ZL_VERSIONES (nueva solo si el Excel cambió)
    if (b.accion === "version_guardar" || b.accion === "version_actual") {
      let carpeta = "", item: any = null;
      if (b.modulo === "gantt") { const c = await excelCronograma(h.at, b.encargo_id, false, tipoCrono(b.tipo)); if (c) { carpeta = `${await baseEncargo(b.encargo_id)}/${c.fase}`; item = c.item; } }
      else { const x = await excelPresupuesto(h, b.encargo_id, false, tipoDe(b.tipo)); if (x) { carpeta = x.fase; item = x.item; } }
      if (!item) return json(b.accion === "version_actual" ? { version: null } : { error: "Este encargo todavía no tiene el Excel de esa fase." }, b.accion === "version_actual" ? 200 : 400);
      if (b.accion === "version_actual") return json({ version: await versionExcel(h, carpeta, item) });
      return json(await guardarVersionExcel(h, carpeta, item));
    }
    if (b.accion === "crono_detalle") return json(await detalleCronograma(h, b.encargo_id, tipoCrono(b.tipo)));
    if (b.accion === "crono_detalle_guardar") return json(await guardarDetalleCronograma(h, b.encargo_id, b));
    if (b.accion === "crono_pdf_guardar") {
      if ((b.publicacion === "cliente" || b.publicacion === "enviado") && !esAdmin) return json({ error: "Solo administración publica al cliente." }, 403);
      return json(await guardarPdfCronograma(h, b.encargo_id, tipoCrono(b.tipo), String(b.publicacion || "interna"), String(b.base64 || ""), String(b.version || "")));
    }
    if (b.accion === "plantillas") {
      // Solo lectura: de qué plantillas (y en qué versión) salen los presupuestos y cronogramas nuevos
      const pp = await plantillaPresupuesto(h).catch(() => null);
      let pc: any = null;
      for (const raiz of [`${GESTION}/REG_TEM DOCUMENTAL`, "REG/REG  I  GESTION INTEGRAL/REG  I  LIBRERIAS/REG_TEM DOCUMENTAL"]) {
        try { const xs = ((await graph(h.at, `/me/drive/root:/${enc(`${raiz}/PROGRAMACIÓN`)}:/children?$select=id,name,file`))?.value || []).filter((x: any) => x.file && /\.xlsx$/i.test(x.name)); pc = xs.find((x: any) => /^REGCRO_.*PLANTILLA/i.test(x.name)) || xs[0] || null; } catch (_) { /* siguiente */ }
        if (pc) break;
      }
      return json({ presupuesto: pp?.name || null, programacion: pc?.name || null });
    }
    const tipo = tipoDe(b.tipo);
    if (b.accion === "pres_archivo") { const x = await excelPresupuesto(h, b.encargo_id, false, tipo); return json({ archivo: x ? { nombre: x.item.name, web: x.item.webUrl, ruta: `${x.carpeta.slice(x.base.length + 1)}/${x.item.name}` } : null }); }
    if (b.accion === "pres_leer") return json(await leerPresupuesto(h, b.encargo_id, tipo));
    if (b.accion === "pres_crear") {
      const x = await excelPresupuesto(h, b.encargo_id, true, tipo, b.desde === "diseno" ? "diseno" : null);
      if (x?.nuevo && x?.copia && tipo === "obra") await aObra("presupuestos", "PPTO OBRA").catch(() => {});
      if (b.solo_archivo) return json({ archivo: { nombre: x?.item?.name, web: x?.item?.webUrl, nuevo: x?.nuevo, copia: !!x?.copia } });
      return json(await leerPresupuesto(h, b.encargo_id, tipo));
    }
    if (b.accion === "pres_guardar") return json(await guardarPresupuesto(h, b.encargo_id, b));
    if (b.accion === "pres_pdf_guardar") {
      if ((b.publicacion === "cliente" || b.publicacion === "enviado") && !esAdmin && !conClave) return json({ error: "Solo administración publica al cliente." }, 403);
      return json(await guardarPdfPresupuesto(h, b.encargo_id, String(b.vista || "capitulos"), tipo, String(b.publicacion || "interna"), String(b.base64 || ""), String(b.version || "")));
    }
    if (b.accion === "pres_publicaciones") return json(await publicacionesPresupuesto(h, b.encargo_id, tipo));
    if (b.accion === "pres_pdf") return json(await pdfPresupuesto(h, b.encargo_id, String(b.vista || "capitulos"), !!b.publicar && (!!esAdmin || conClave), tipo));
    return json({ error: "Acción desconocida" }, 400);
  } catch (err) {
    return json({ error: (err as Error).message }, 500);
  }
});
