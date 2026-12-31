// Cuenta de cobro de un encargo (solo administración): se arma con la plantilla REGCC_2XXXX_PLANTILLA CUENTA DE COBRO
// (REG  I  GESTION DOCUMENTAL) llenando sus campos [EN CORCHETES] con los datos del encargo,
// y se guarda en Word y PDF en LEGALES/04 CUENTAS DE COBRO de la carpeta del encargo en OneDrive.
// El RUT de regenerativo sale de Ajustes · Cuentas de cobro (tabla datos_regenerativo); la cuenta y el titular están en la plantilla.
//   {accion:'datos', encargo_id}   → número siguiente y datos del cliente para el formulario
//   {accion:'crear', encargo_id, fecha, concepto, valor, cliente:{…}, manual?}  → Word (y PDF; manual=true deja solo el Word para terminarlo a mano)
//   {accion:'pdf', encargo_id, nombre}  → vuelve a armar el PDF desde el Word (con las fuentes de regenerativo) y lee el valor
// El PDF lo arma «documentos-word» (con la letra real); las cuentas hechas a mano las revisa esa misma función cada hora.
import { createClient } from "npm:@supabase/supabase-js@2";
import { unzipSync, zipSync, strFromU8, strToU8 } from "npm:fflate@0.8.2";
import { GESTION, PLANTILLAS_REG, llenarDocx, resolverComun, pendientes, datosCuenta, conceptoSugerido, CAMPOS_PRIVADOS, corto, contacto } from "./plantillas.ts";

const TENANT = "d5bde326-cff3-4067-b8ed-8821209cee21";
const CLIENTE = "5fb20396-2b10-470b-b028-86f4b6e9d9ca";
const ALCANCE = "offline_access Files.ReadWrite Mail.Read User.Read";
const PLANTILLA = `${GESTION}/${PLANTILLAS_REG.cuenta}`;
const CARPETA = "LEGALES/04 CUENTAS DE COBRO";
const URL_SB = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (c: unknown, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const enc = (p: string) => p.split("/").map(encodeURIComponent).join("/");

async function accesoGraph() {
  const { data } = await admin.from("integraciones").select("refresh_token").eq("id", "onedrive").maybeSingle();
  if (!data?.refresh_token) throw new Error("OneDrive no está conectado.");
  const r = await fetch(`https://login.microsoftonline.com/${TENANT}/oauth2/v2.0/token`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CLIENTE, client_secret: Deno.env.get("MS_CLIENT_SECRET") ?? "", scope: ALCANCE, grant_type: "refresh_token", refresh_token: data.refresh_token }),
  });
  const t = await r.json(); if (!r.ok) throw new Error(t.error_description || "Microsoft rechazó la conexión");
  if (t.refresh_token) await admin.from("integraciones").update({ refresh_token: t.refresh_token, actualizado: new Date().toISOString() }).eq("id", "onedrive");
  return t.access_token as string;
}
const G = (at: string, ruta: string, init: RequestInit = {}) => fetch(`https://graph.microsoft.com/v1.0${ruta}`, { ...init, headers: { Authorization: `Bearer ${at}`, ...(init.headers || {}) } });
async function subir(at: string, ruta: string, datos: Uint8Array) {
  const r = await G(at, `/me/drive/root:/${enc(ruta)}:/content?@microsoft.graph.conflictBehavior=replace`, { method: "PUT", headers: { "Content-Type": "application/octet-stream" }, body: datos });
  if (!r.ok) throw new Error(`No se pudo guardar ${ruta.split("/").pop()} en OneDrive`);
  return await r.json();
}
async function existentes(at: string, carpeta: string): Promise<string[]> {
  const r = await G(at, `/me/drive/root:/${enc(carpeta)}:/children?$top=200&$select=name`);
  return r.ok ? ((await r.json()).value || []).map((x: any) => x.name as string) : [];
}

// El PDF lo arma «documentos-word» desde una copia temporal con Metronic Pro y Stolzl incrustadas (el Word no se toca)
const DOCS_WORD = `${URL_SB}/functions/v1/documentos-word`;
async function pdfPorDocs(encargoId: string, rel: string) {
  const { data: k } = await admin.from("integraciones").select("refresh_token").eq("id", "cron").maybeSingle();
  const r = await fetch(DOCS_WORD, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clave: k?.refresh_token, accion: "pdf", encargo_id: encargoId, ruta: rel }) });
  const d = await r.json().catch(() => ({})); if (!r.ok || d.error) throw new Error(d.error || "No se pudo armar el PDF.");
  return d;
}
// Words que quedaron con los nombres internos «MetronicREG»: vuelven a sus nombres de siempre
const ORIGINAL: Record<string, string> = { "MetronicREG": "Metronic Pro", "MetronicREG SemiBold": "METRONICPRO-SEMIBOLD", "MetronicREG Bold": "Metronic Pro Bold",
  "MetronicREG Italic": "Metronic Pro Italic", "MetronicREG Light": "MetronicPro-Light", "MetronicREG Light Italic": "METRONICPRO-LIGHTITALIC" };
function restaurarNombres(z: Record<string, Uint8Array>) {
  let cambio = false;
  for (const k of Object.keys(z)) if (/^word\/[^/]+\.xml$/.test(k)) {
    const t = strFromU8(z[k]); const y = t.replace(/"(MetronicREG[^"]*)"/g, (m, n) => ORIGINAL[n] ? `"${ORIGINAL[n]}"` : m)
      .replace(/<w:embed(Regular|Bold|Italic|BoldItalic) r:id="rIdF[^"]*" w:fontKey="[^"]*"\/>/g, "");
    if (y !== t) { z[k] = strToU8(y); cambio = true; }
  }
  if (cambio) { for (const k of Object.keys(z)) if (/^word\/fonts\/.+\.odttf$/.test(k)) delete z[k]; delete z["word/_rels/fontTable.xml.rels"]; }
  return cambio;
}

// Valor en letras (pesos colombianos)
function enLetras(n: any) {
  const U = ["", "un", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce", "trece", "catorce", "quince", "dieciséis", "diecisiete", "dieciocho", "diecinueve", "veinte", "veintiún", "veintidós", "veintitrés", "veinticuatro", "veinticinco", "veintiséis", "veintisiete", "veintiocho", "veintinueve"];
  const D = ["", "", "", "treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"];
  const C = ["", "ciento", "doscientos", "trescientos", "cuatrocientos", "quinientos", "seiscientos", "setecientos", "ochocientos", "novecientos"];
  const cien = (x: number): string => { if (x === 100) return "cien"; const c = Math.floor(x / 100), r = x % 100; const dr = r < 30 ? U[r] : D[Math.floor(r / 10)] + (r % 10 ? " y " + U[r % 10] : ""); return [C[c], dr].filter(Boolean).join(" "); };
  const mil = (x: number): string => { const m = Math.floor(x / 1000), r = x % 1000; return [m ? (m === 1 ? "mil" : cien(m) + " mil") : "", r ? cien(r) : ""].filter(Boolean).join(" "); };
  n = Math.round(Number(n) || 0); if (!n) return "Cero pesos COP"; if (n === 1) return "Un peso COP";
  const mill = Math.floor(n / 1e6), r = n % 1e6;
  let t = [mill ? (mill === 1 ? "un millón" : mil(mill) + " millones") : "", r ? mil(r) : ""].filter(Boolean).join(" ");
  t += (mill && !r ? " de pesos COP" : " pesos COP");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

const b64 = (u: Uint8Array) => { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
async function contexto(encargoId: string) {
  const { data: e } = await admin.from("encargos").select("*, cliente:clientes(*)").eq("id", encargoId).single();
  if (!e) throw new Error("Encargo no encontrado.");
  const { data: p } = await admin.from("propuestas").select("*").eq("encargo_id", encargoId).maybeSingle();
  return { e, p: p || {}, c: e.cliente || {}, base: e.onedrive_carpeta || `REG/${String(e.nombre).toUpperCase()}` };
}
const docCliente = (c: any, p: any) => [c.tipo_documento, c.documento].filter(Boolean).join(" ") || (p.documento_cliente && p.documento_cliente !== "XXX" ? p.documento_cliente : "");

// ---- Leer lo que dice el Word (para cuando se termina a mano) y armar el PDF desde el Word ----
const desXml = (t: string) => t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const parrafos = (xml: string) => (xml.match(/<w:p[ >][\s\S]*?<\/w:p>/g) || [])
  .map((p) => desXml((p.match(/<w:t(?:\s[^>]*)?>[^<]*<\/w:t>/g) || []).map((t) => t.replace(/<[^>]+>/g, "")).join("")).trim()).filter(Boolean);
function leerCuenta(xml: string) {
  const ps = parrafos(xml);
  // Etiquetas «LA SUMA DE» y «POR CONCEPTO DE» (apiladas en la plantilla nueva: el texto llega como «LA SUMADE»)
  const tras = (et: RegExp) => { const i = ps.findIndex((p) => et.test(p)); return i >= 0 ? ps[i + 1] || "" : ""; };
  const v = tras(/^la suma\s*de:?$/i);
  const valor = Number(((v.match(/\d[\d.]*/) || [""])[0]).replace(/\./g, "")) || null;
  const concepto = tras(/^por concepto\s*de:?$/i);
  return { valor, concepto: concepto && !/^X+$/.test(concepto) && !/\[[^\]]*[A-ZÁÉÍÓÚ]{2}[^\]]*\]/.test(concepto) ? concepto : null };
}
async function pdfDesdeWord(at: string, encargoId: string, carpetaRel: string, base: string, nombre: string) {
  const ruta = `${base}/${carpetaRel}/${nombre}.docx`;
  const r = await G(at, `/me/drive/root:/${enc(ruta)}:/content`); if (!r.ok) throw new Error("No encontré el Word de la cuenta de cobro.");
  const z = unzipSync(new Uint8Array(await r.arrayBuffer()));
  if (restaurarNombres(z)) await subir(at, ruta, zipSync(z));
  const d = await pdfPorDocs(encargoId, `${carpetaRel}/${nombre}.docx`);
  const datos = leerCuenta(strFromU8(z["word/document.xml"]));
  const word = await (await G(at, `/me/drive/root:/${enc(ruta)}?$select=webUrl`)).json();
  return { word, pdf: { webUrl: d.pdf }, fuentes: d.fuentes, ...datos };
}
async function guardarCuenta(encargoId: string, nombre: string, d: Record<string, unknown>) {
  const numero = (nombre.match(/_ ?(\d{1,3})$/) || [])[1] || null;
  await admin.from("cuentas_cobro").upsert({ encargo_id: encargoId, nombre, numero, ...d, actualizado: new Date().toISOString() }, { onConflict: "encargo_id,nombre" });
}
// RUT de regenerativo para la línea «RUT» del bloque DEBE A (lo escribe Andrés en Ajustes)
async function rutRegenerativo() {
  const { data } = await admin.from("datos_regenerativo").select("valor").eq("id", "rut").maybeSingle();
  return String(data?.valor || "").trim() || undefined;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const usuario = createClient(URL_SB, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const b = await req.json();
    const { data: k } = await admin.from("integraciones").select("refresh_token").eq("id", "cron").maybeSingle();
    const conClave = !!k?.refresh_token && b.clave === k.refresh_token;
    const [{ data: esAdmin }, { data: rol }] = await Promise.all([usuario.rpc("es_admin"), usuario.rpc("rol_en_encargo", { p_encargo: String(b.encargo_id || "") })]);
    // Administración y los asociados del encargo (el asociado lleva las cuentas de cobro de SU encargo)
    if (!esAdmin && rol !== "equipo" && !conClave) return json({ error: "Solo administración y los asociados del encargo hacen cuentas de cobro." }, 403);
    const { e, p, c, base } = await contexto(String(b.encargo_id || ""));
    const at = await accesoGraph();
    const carpeta = `${base}/${CARPETA}`;
    // Número siguiente: el mayor de las cuentas que ya hay en la carpeta (REGCC_… _ 01 o «CUENTA DE COBRO 01») más uno
    const ya = (await existentes(at, carpeta)).filter((n) => /REGCC_|CCREG_|CUENTA DE COBRO/i.test(n));
    const nums = ya.map((n) => Number((n.match(/(?:_ ?|COBRO\s*(?:No\.?\s*)?)(\d{1,3})(?=\.\w+$| _)/i) || [])[1] || 0));
    const numero = String(Math.max(0, ...nums) + 1).padStart(2, "0");
    const cod = String(e.codigo || "").replace(/^(REGPE|SCREG)_/i, "");
    if (b.accion === "datos") return json({ numero, pagado: !!e.pagado_total, existentes: ya, honorarios: Number(p.honorarios) || null,
      concepto: conceptoSugerido(corto(e.nombre), cod),
      cliente: { nombre: c.nombre || "", documento: docCliente(c, p), email: c.email || "", telefono: c.telefono || "", direccion: [c.direccion, c.ciudad].filter(Boolean).join(", ") } });
    if (b.accion === "pdf") {
      const nombre = String(b.nombre || "").replace(/\.(docx|pdf)$/i, "");
      if (!/^(\d{6}_)?(REGCC_|CCREG_|CUENTA DE COBRO)[^/\\]+$/i.test(nombre)) return json({ error: "Cuenta de cobro no válida." }, 400);
      const x = await pdfDesdeWord(at, e.id, CARPETA, base, nombre);
      await guardarCuenta(e.id, nombre, { valor: x.valor, ...(x.concepto ? { concepto: x.concepto } : {}), word_web: x.word.webUrl, pdf_web: x.pdf.webUrl });
      return json({ ok: true, nombre, valor: x.valor, concepto: x.concepto, pdf: x.pdf.webUrl, word: x.word.webUrl, fuentes: x.fuentes });
    }
    if (b.accion !== "crear") return json({ error: "Acción no válida." }, 400);
    const manual = !!b.manual;
    if (e.pagado_total) return json({ error: "Este encargo ya está pagado: no lleva más cuentas de cobro." }, 400);
    const valor = Math.round(Number(b.valor) || 0); if (valor <= 0 && !manual) return json({ error: "Escribe el valor a cobrar." }, 400);
    const concepto = String(b.concepto || "").trim(); if (!concepto && !manual) return json({ error: "Escribe el concepto." }, 400);
    const fecha = /^\d{4}-\d{2}-\d{2}$/.test(b.fecha || "") ? b.fecha : new Date().toISOString().slice(0, 10);
    // Datos del cliente: lo que se escribe en el formulario queda guardado en su ficha
    const cl = b.cliente || {};
    if (c.id) { const cambios: Record<string, string> = {}; if (cl.email && cl.email !== c.email) cambios.email = cl.email; if (cl.telefono && cl.telefono !== c.telefono) cambios.telefono = cl.telefono;
      if (cl.direccion && cl.direccion !== [c.direccion, c.ciudad].filter(Boolean).join(", ")) cambios.direccion = cl.direccion;
      if (cl.documento && cl.documento !== docCliente(c, p)) { cambios.documento = cl.documento; cambios.tipo_documento = ""; }
      if (Object.keys(cambios).length) await admin.from("clientes").update(cambios).eq("id", c.id); }
    if (!manual && /\[[^\]]*[A-ZÁÉÍÓÚ]{2}[^\]]*\]/.test(concepto)) return json({ error: "Completa en el concepto lo que sigue entre corchetes (o bórralo)." }, 400);
    const nombre = `${fecha.slice(2).replaceAll("-", "")}_REGCC_${cod}_${corto(e.nombre)}_${numero}`;
    const r0 = await G(at, `/me/drive/root:/${enc(PLANTILLA)}:/content`); if (!r0.ok) throw new Error("No encontré la plantilla de la cuenta de cobro en REG  I  GESTION DOCUMENTAL.");
    const z = unzipSync(new Uint8Array(await r0.arrayBuffer()));
    const textos: Record<string, string> = {}; for (const k of Object.keys(z)) if (/^word\/(document|header\d*|footer\d*)\.xml$/.test(k)) textos[k] = strFromU8(z[k]);
    // Los datos del cliente no son obligatorios: lo vacío sale con «—» (en la cuenta a mano queda el corchete)
    const listo = llenarDocx(textos, resolverComun(datosCuenta(e, c, { numero, fecha, valor: valor || undefined, letras: valor ? enLetras(valor) : undefined,
      concepto: concepto || undefined, documento: cl.documento || docCliente(c, p) || (manual ? "" : "—"), contacto: contacto({ email: cl.email || c.email, telefono: cl.telefono || c.telefono }),
      direccion: cl.direccion || [c.direccion, c.ciudad].filter(Boolean).join(", ") || (manual ? "" : "—"), rut: await rutRegenerativo() })));
    for (const [k, v] of Object.entries(listo)) z[k] = strToU8(v);
    // Campos que no guarda el portal (RUT, cuenta, documento del titular): si siguen en corchetes, la cuenta queda en Word para llenarlos a mano
    const faltan = pendientes(strFromU8(z["word/document.xml"])).filter((x) => CAMPOS_PRIVADOS.includes(x));
    if (b.prueba && conClave) return json({ ok: true, prueba: true, nombre, faltan, docx: b64(zipSync(z)) });   // mantenimiento: no guarda nada
    const word = await subir(at, `${carpeta}/${nombre}.docx`, zipSync(z));
    if (manual || faltan.length) {   // a mano: solo el Word; el PDF se arma solo cuando se termine (revisión de cada hora)
      await guardarCuenta(e.id, nombre, { concepto: concepto || null, valor: valor || null, fecha, manual: true, word_web: word.webUrl, pdf_web: null });
      return json({ ok: true, manual: true, nombre, numero, word: word.webUrl, faltan });
    }
    const pdf = { webUrl: (await pdfPorDocs(e.id, `${CARPETA}/${nombre}.docx`)).pdf };
    await guardarCuenta(e.id, nombre, { concepto, valor, fecha, manual: false, word_web: word.webUrl, pdf_web: pdf.webUrl });
    return json({ ok: true, nombre, numero, word: word.webUrl, pdf: pdf.webUrl });
  } catch (err) { return json({ error: (err as Error).message }, 500); }
});
