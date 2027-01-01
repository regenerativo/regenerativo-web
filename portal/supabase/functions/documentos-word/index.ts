// Documentos en Word de regenerativo conectados con el portal (legales y propuestas preliminares).
// Se empiezan en el portal (Word desde la plantilla) y se terminan a mano en el archivo; el PDF se rehace solo.
//   {accion:'plantillas'}                              → plantillas de contrato de REG  I  GESTION DOCUMENTAL/CONTRATOS
//   {accion:'crear', encargo_id, tipo, plantilla}      → contrato o facturación: Word nuevo desde CONTRATOS en su carpeta de LEGALES
//        (contratos internos REGSB, REGPS y REGJV → ADMIN _ ASOCIADOS en la raíz del encargo, que el cliente no ve)
//        (plantilla REGXX_: se llama REGXX_CÓDIGO_NOMBRE, con los datos del encargo, y espera a no tener [CAMPOS] para sacar PDF)
//   {accion:'crear', encargo_id, tipo, asunto?, subtipo?} → adenda, acta, informe o carta: Word desde la plantilla de REG  I  GESTION DOCUMENTAL
//        con sus [CAMPOS] llenos con los datos del encargo (lo que no se sabe queda entre corchetes para terminarlo a mano)
//        adenda → LEGALES/02 ADENDAS (REGAD_CÓDIGO_NOMBRE_NN_v01, también la primera con _01) · acta → COOR _ ADMIN (REGAC_CÓDIGO_NOMBRE_NN_v01)
//        informe → {area:'admin'|'obra'|'tecnica'} COOR _ ADMIN/00 INFORMES ADMIN, COOR _ OBRA/00 INFORMES OBRA o COOR _ TÉCNICA/00 INFORMES TÉCNICOS (REGIN_CÓDIGO_NOMBRE_NN, un solo consecutivo) · carta → COOR _ ADMIN (REGCT_NN_ASUNTO; nunca en DOC _ ENV, que se le manda al cliente)
//   {accion:'pdf', encargo_id, ruta} | {propuesta_id, nombre} → PDF de ese Word ahora
//   {accion:'sincronizar_propuestas', propuesta_id?, forzar?} → el portal toma los datos del Word de cada propuesta que cambió en OneDrive
//        (etiqueta y valor del formato nuevo o «Etiqueta: valor» del anterior; si en la carpeta hay un Word más nuevo del mismo código, pasa a ser el de la propuesta)
//   {accion:'escribir_propuesta', propuesta_id, campos, antes} → lo que cambió en el portal se escribe en el Word (y en su PDF si ya lo tenía):
//        corchetes pendientes, valor debajo de cada etiqueta, plan de pagos y el nombre del encargo, propietario y cliente donde se repiten
//   {accion:'datos_madre', encargo_id?|cliente_id?|propuesta_id?} → datos del cliente y del encargo iguales en el portal y en sus documentos:
//        lo que cambió a mano en un Word vuelve al portal y lo que cambió en el portal se escribe en cada Word donde estaba (ver datos-madre.ts)
//   {accion:'revisar', clave}                          → (cada hora) PDF nuevo de cada Word que cambió en LEGALES, COOR _ ADMIN y las propuestas, y datos de las propuestas
//        (un Word que todavía tiene [CAMPOS] sin llenar no saca PDF solo: así el cliente no ve borradores)
// El PDF se arma desde una copia temporal del Word con Metronic Pro y Stolzl incrustadas: el Word del equipo no se toca.
import { createClient } from "npm:@supabase/supabase-js@2";
import { unzipSync, zipSync, strFromU8, strToU8 } from "npm:fflate@0.8.2";
import { GESTION, PLANTILLAS_REG, llenarDocx, resolverComun, pendientes, datosDocumento, nombreArchivo, hoyBogota, ACTA_SUBTIPOS, datosPropuesta, servicioEncabezado, sinServicioOtro, listaY } from "./plantillas.ts";
import { leerPropuestaXml, escribirPropuestaXml } from "./leer-propuesta.js";
import { plano, registrar, leer, escribir, type Ocu } from "./datos-madre.ts";

const TENANT = "d5bde326-cff3-4067-b8ed-8821209cee21";
const CLIENTE = "5fb20396-2b10-470b-b028-86f4b6e9d9ca";
const PLANTILLAS = `${GESTION}/CONTRATOS`;   // antes REG  I  LEGALES/REG_TEMPLATES (hoy en ZL_OBSOLETOS)
const PROPUESTAS = "REG/REG  I  GESTION INTEGRAL/REG  I  PROPUESTAS";
// Carpeta de LEGALES de cada tipo (la primera que exista; si ninguna existe se crea la primera)
const CARPETAS: Record<string, { nombre: string; carpetas: string[] }> = {
  contrato: { nombre: "CONTRATO", carpetas: ["LEGALES/01 CONTRATOS", "LEGALES/OPS CONTRATOS"] },
  adenda: { nombre: "ADENDA", carpetas: ["LEGALES/02 ADENDAS"] },
  acta: { nombre: "ACTA DE ENTREGA", carpetas: ["LEGALES/03 ACTAS DE ENTREGA", "LEGALES/04 ACTAS DE ENTREGA"] },
  facturacion: { nombre: "FACTURA", carpetas: ["LEGALES/05 FACTURACION"] },
};
// Contratos internos (contratista, prestación de servicios, joint venture): van a ADMIN _ ASOCIADOS, afuera de LEGALES y de todo lo
// que ve el cliente (Andrés, 27 dic 2026). El cliente no la ve ni recibe avisos de ella.
const ADMIN_ASOCIADOS = "ADMIN _ ASOCIADOS";
const INTERNOS = /^REG(SB|PS|JV)$/;
// Documentos con plantilla nueva: carpeta (la primera que exista) y prefijo del nombre
const NUEVOS: Record<string, { carpetas: string[]; prefijo: string }> = {
  adenda: { carpetas: ["LEGALES/02 ADENDAS"], prefijo: "REGAD" },
  // Acta: en COORDINACIÓN ADMINISTRATIVA desde «Otros documentos» (Andrés, 1 ene 2027); las de antes en LEGALES siguen contando para el número
  acta: { carpetas: ["COOR _ ADMIN"], prefijo: "REGAC" },
  informe: { carpetas: ["COOR _ ADMIN/00 INFORMES ADMIN"], prefijo: "REGIN" },
  carta: { carpetas: ["COOR _ ADMIN"], prefijo: "REGCT" },
};
// Informes por coordinación (botón de cada pestaña de Coordinación en el portal)
const INFORMES: Record<string, string[]> = {
  admin: ["COOR _ ADMIN/00 INFORMES ADMIN"],
  obra: ["COOR _ OBRA/00 INFORMES OBRA"],
  tecnica: ["COOR _ TÉCNICA/00 INFORMES TÉCNICOS"],
};
// Documentos hechos con las plantillas nuevas (los únicos que esperan a no tener [CAMPOS] para sacar PDF)
const PLANTILLA_NUEVA = /^(\d{6}_)?(REG(AD|AC|IN|CT|CC|PE|CD|CO|SB|JV|PS|OT|ND)|(AD|AC|IN|CT|CC|SC|CD|CO|CS|JV|PS|OT|ND)REG)_/i;   // REG + acrónimo (y el formato anterior)
const CUENTAS = ["LEGALES/04 CUENTAS DE COBRO", "LEGALES/05 CUENTAS DE COBRO", "LEGALES/CUENTAS DE COBRO"];
const URL_SB = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (c: unknown, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const enc = (p: string) => p.split("/").map(encodeURIComponent).join("/");
const rutaSegura = (r: string) => { if (!r || r.split("/").some((x) => x === ".." || x === "")) throw new Error("Ruta no válida."); return r; };

async function acceso() {
  const { data } = await admin.from("integraciones").select("refresh_token").eq("id", "onedrive").maybeSingle();
  if (!data?.refresh_token) throw new Error("OneDrive no está conectado.");
  const r = await fetch(`https://login.microsoftonline.com/${TENANT}/oauth2/v2.0/token`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CLIENTE, client_secret: Deno.env.get("MS_CLIENT_SECRET") ?? "", scope: "offline_access Files.ReadWrite User.Read", grant_type: "refresh_token", refresh_token: data.refresh_token }),
  });
  const t = await r.json(); if (!r.ok) throw new Error(t.error_description || "Microsoft rechazó la conexión.");
  if (t.refresh_token) await admin.from("integraciones").update({ refresh_token: t.refresh_token, actualizado: new Date().toISOString() }).eq("id", "onedrive");
  return t.access_token as string;
}
const G = (at: string, ruta: string, init: RequestInit = {}) => fetch(`https://graph.microsoft.com/v1.0${ruta}`, { ...init, headers: { Authorization: `Bearer ${at}`, ...(init.headers || {}) } });
const GJ = async (at: string, ruta: string) => { const r = await G(at, ruta); return r.ok ? await r.json() : null; };
async function subir(at: string, ruta: string, datos: Uint8Array, conflicto = "replace") {
  const r = await G(at, `/me/drive/root:/${enc(ruta)}:/content?@microsoft.graph.conflictBehavior=${conflicto}`, { method: "PUT", headers: { "Content-Type": "application/octet-stream" }, body: datos });
  if (!r.ok) throw new Error(`No se pudo guardar ${ruta.split("/").pop()} en OneDrive.`);
  return await r.json();
}
const hijos = async (at: string, ruta: string) => (await GJ(at, `/me/drive/root:/${enc(ruta)}:/children?$top=200&$select=id,name,file,folder,webUrl,lastModifiedDateTime`))?.value as any[] | undefined;
async function asegurarCarpeta(at: string, ruta: string) {
  if (await GJ(at, `/me/drive/root:/${enc(ruta)}?$select=id`)) return;
  const p = ruta.split("/"); const nombre = p.pop()!; await asegurarCarpeta(at, p.join("/"));
  await G(at, `/me/drive/root:/${enc(p.join("/"))}:/children`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: nombre, folder: {}, "@microsoft.graph.conflictBehavior": "fail" }) });
}

// ---------------- Fuentes de regenerativo en el PDF ----------------
// Microsoft no acepta Metronic Pro incrustada con su nombre original: en la copia temporal va como «MetronicREG» (misma letra).
const FUENTES_URL = "https://regenerativo.co/portal/assets/docfonts";
const FUENTES_DOC: [string, Record<string, string>][] = [
  ["MetronicREG", { Regular: "rg-r", Bold: "rg-bb", Italic: "rg-ii" }],
  ["MetronicREG SemiBold", { Regular: "rg-sb" }], ["MetronicREG Bold", { Regular: "rg-b" }], ["MetronicREG Italic", { Regular: "rg-i" }],
  ["MetronicREG Light", { Regular: "rg-l" }], ["MetronicREG Light Italic", { Regular: "rg-li" }],
  ["Stolzl Medium", { Regular: "st-m" }], ["Stolzl Light", { Regular: "st-l" }], ["Stolzl Book", { Regular: "st-b" }],
];
const LLAVES: Record<string, string> = { "rg-r": "{996EE876-59BB-475E-8893-E1A14C2BA38D}", "rg-bb": "{E27761BC-CFA2-4638-82A1-735E3BA18C59}", "rg-ii": "{2E8C5BF7-133E-4719-BA25-76DD52366BD6}",
  "rg-b": "{1688DD98-DF92-43A1-A1EF-04930ECF249E}", "rg-i": "{E8973237-A4CB-4900-9B6D-D452F799EA47}", "rg-sb": "{FD859686-2B77-4D9F-B69F-2121387CFF30}",
  "rg-l": "{C859EB41-0AB7-4714-8375-86C96EC8B605}", "rg-li": "{2131C083-B51E-4498-8BD1-930424682B51}",
  "st-m": "{EDCC2940-515B-579A-8722-FC430542FE11}", "st-l": "{6FD71215-F7DA-52FA-9492-3F4ED3D458A3}", "st-b": "{BF43B586-7C5D-5FEE-ADC1-B9250A255B91}" };
const NOMBRE_MP = (n: string) => { const x = n.toUpperCase().replace(/[^A-Z]/g, "");
  return x.includes("SEMIBOLD") ? "MetronicREG SemiBold" : x.includes("LIGHTITALIC") ? "MetronicREG Light Italic" : x.includes("LIGHT") ? "MetronicREG Light"
    : x.includes("BOLD") ? "MetronicREG Bold" : x.includes("ITALIC") ? "MetronicREG Italic" : "MetronicREG"; };
const cache: Record<string, Uint8Array> = {};
// La Metronic ya trae su cursiva y su negrita: si el Word además marca cursiva o negrita, Microsoft la inclina o engruesa de nuevo
const sinSintetico = (t: string) => t.replace(/<w:rPr>([\s\S]*?)<\/w:rPr>/g, (m: string, d: string) => {
  const f = (d.match(/w:ascii="([^"]*)"/) || [])[1] || "";
  if (!/^MetronicREG /.test(f)) return m;
  let x = d;
  if (/Italic/.test(f)) x = x.replace(/<w:i(Cs)?(\s+w:val="(1|true|on)")?\s*\/>/g, "");
  if (/Bold/.test(f)) x = x.replace(/<w:b(Cs)?(\s+w:val="(1|true|on)")?\s*\/>/g, "");
  return `<w:rPr>${x}</w:rPr>`;
});
// Gris de regenerativo en el PDF: textos delgados (Stolzl Light, Metronic Light) en #7A7A7A; gruesos y encabezados de tabla siguen en #BFBFBF
const grisDelgado = (xml: string) => xml.replace(/<w:rPr>[\s\S]*?<\/w:rPr>/g, (rpr) =>
  /w:ascii="[^"]*light[^"]*"/i.test(rpr) ? rpr.replace(/<w:color w:val="(BFBFBF|7F7F7F|808080|A6A6A6|8A8A8A|595959|767171|AEAAAA|6E6E6E)"[^>]*\/>/gi, '<w:color w:val="7A7A7A"/>') : rpr);
async function incrustarFuentes(z: Record<string, Uint8Array>) {
  for (const k of Object.keys(z)) if (/^word\/(document|header\d*|footer\d*|styles|numbering|fontTable|footnotes|endnotes)\.xml$/.test(k)) {
    let t = strFromU8(z[k]); const t0 = t;
    if (/^word\/(document|header\d*|footer\d*)\.xml$/.test(k)) t = grisDelgado(t);
    t = sinSintetico(t.replace(/"(Metronic ?Pro[^"]*|METRONICPRO[^"]*)"/g, (_m, n) => `"${NOMBRE_MP(n)}"`));
    if (k === "word/fontTable.xml") { const vistos = new Set<string>(); t = t.replace(/<w:font w:name="([^"]*)">[\s\S]*?<\/w:font>/g, (m: string, n: string) => vistos.has(n) ? "" : (vistos.add(n), m)); }
    if (t !== t0) z[k] = strToU8(t);
  }
  if (!z["word/fontTable.xml"]) return z;
  let ft = strFromU8(z["word/fontTable.xml"]);
  if (!/xmlns:r=/.test(ft)) ft = ft.replace("<w:fonts ", '<w:fonts xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ');
  const usadas = new Set<string>(), rels: string[] = [];
  for (const [nombre, tipos] of FUENTES_DOC) {
    const emb = Object.entries(tipos).map(([t, k]) => { usadas.add(k); return `<w:embed${t} r:id="rIdF${k.replace("-", "")}" w:fontKey="${LLAVES[k]}"/>`; }).join("");
    const re = new RegExp(`<w:font w:name="${nombre}">([\\s\\S]*?)</w:font>`);
    if (re.test(ft)) ft = ft.replace(re, (_m: string, d: string) => `<w:font w:name="${nombre}">${d.replace(/<w:embed(Regular|Bold|Italic|BoldItalic) [^>]*\/>/g, "")}${emb}</w:font>`);
    else ft = ft.replace("</w:fonts>", `<w:font w:name="${nombre}"><w:charset w:val="00"/><w:family w:val="auto"/><w:pitch w:val="variable"/>${emb}</w:font></w:fonts>`);
  }
  for (const k of Object.keys(z)) if (/^word\/fonts\/.+\.odttf$/.test(k)) delete z[k];
  for (const k of usadas) {
    if (!cache[k]) { const r = await fetch(`${FUENTES_URL}/${k}.odttf?v=3`); if (!r.ok) throw new Error("No se pudieron cargar las fuentes de regenerativo."); cache[k] = new Uint8Array(await r.arrayBuffer()); }
    z[`word/fonts/${k}.odttf`] = cache[k];
    rels.push(`<Relationship Id="rIdF${k.replace("-", "")}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/font" Target="fonts/${k}.odttf"/>`);
  }
  z["word/fontTable.xml"] = strToU8(ft);
  z["word/_rels/fontTable.xml.rels"] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join("")}</Relationships>`);
  let ct = strFromU8(z["[Content_Types].xml"]);
  if (!/Extension="odttf"/.test(ct)) ct = ct.replace("<Default ", '<Default Extension="odttf" ContentType="application/vnd.openxmlformats-officedocument.obfuscatedFont"/><Default ');
  z["[Content_Types].xml"] = strToU8(ct);
  if (z["word/settings.xml"]) { let st = strFromU8(z["word/settings.xml"]);
    if (!/<w:embedTrueTypeFonts/.test(st)) st = /<w:zoom [^>]*\/>/.test(st) ? st.replace(/(<w:zoom [^>]*\/>)/, "$1<w:embedTrueTypeFonts/>") : st.replace(/(<w:settings [^>]*>)/, "$1<w:embedTrueTypeFonts/>");
    z["word/settings.xml"] = strToU8(st.replace(/<w:saveSubsetFonts\/>/, "")); }
  return z;
}

// Texto de los párrafos (para leer valor y concepto de una cuenta de cobro hecha a mano)
const desXml = (t: string) => t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const parrafos = (xml: string) => (xml.match(/<w:p[ >][\s\S]*?<\/w:p>/g) || [])
  .map((p) => desXml((p.match(/<w:t(?:\s[^>]*)?>[^<]*<\/w:t>/g) || []).map((t) => t.replace(/<[^>]+>/g, "")).join("")).trim()).filter(Boolean);
function leerCuenta(xml: string) {
  const ps = parrafos(xml);
  // Etiquetas «LA SUMA DE» y «POR CONCEPTO DE» (apiladas en la plantilla nueva: el texto llega como «LA SUMADE»)
  const tras = (et: RegExp) => { const i = ps.findIndex((p) => et.test(p)); return i >= 0 ? ps[i + 1] || "" : ""; };
  const valor = Number(((tras(/^la suma\s*de:?$/i).match(/\d[\d.]*/) || [""])[0]).replace(/\./g, "")) || null;
  const concepto = tras(/^por concepto\s*de:?$/i);
  return { valor, concepto: concepto && !/^X+$/.test(concepto) && !/\[[^\]]*[A-ZÁÉÍÓÚ]{2}[^\]]*\]/.test(concepto) ? concepto : null };
}

// PDF de un Word (mismo nombre, misma carpeta) armado desde una copia temporal con las fuentes incrustadas
async function pdfDeWord(at: string, ruta: string, soloTerminado = false) {
  const r = await G(at, `/me/drive/root:/${enc(ruta)}:/content`); if (!r.ok) throw new Error("No encontré el Word.");
  const z = unzipSync(new Uint8Array(await r.arrayBuffer()));
  const xml = z["word/document.xml"] ? strFromU8(z["word/document.xml"]) : "";
  if (soloTerminado && pendientes(xml).length) return null;   // borrador con [CAMPOS] sin llenar: sin PDF por ahora
  await incrustarFuentes(z);
  const tmp = await G(at, `/me/drive/special/approot:/PDF_${crypto.randomUUID()}.docx:/content`, { method: "PUT", headers: { "Content-Type": "application/octet-stream" }, body: zipSync(z) });
  if (!tmp.ok) throw new Error("No se pudo preparar el PDF.");
  const t = await tmp.json();
  try {
    // Microsoft a veces no convierte un Word recién subido: se reintenta hasta 4 veces con espera creciente
    let p = await G(at, `/me/drive/items/${t.id}/content?format=pdf`);
    for (let i = 1; !p.ok && i < 4; i++) { console.log(`PDF intento ${i}: ${p.status} ${(await p.text().catch(() => "")).slice(0, 200)}`); await new Promise((ok) => setTimeout(ok, 2500 * i)); p = await G(at, `/me/drive/items/${t.id}/content?format=pdf`); }
    if (!p.ok) { console.log(`PDF falló: ${p.status} ${(await p.text().catch(() => "")).slice(0, 300)}`); throw new Error(`Microsoft no pudo convertir el Word a PDF (código ${p.status}).`); }
    const bytes = new Uint8Array(await p.arrayBuffer());
    const pdf = await subir(at, ruta.replace(/\.docx$/i, ".pdf"), bytes);
    const word = await GJ(at, `/me/drive/root:/${enc(ruta)}?$select=webUrl`);
    // Fuentes que quedaron en el PDF (para comprobar que no salió con Calibri)
    let txt = ""; for (let i = 0; i < bytes.length; i += 0x8000) txt += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    const fuentes = [...new Set([...txt.matchAll(/\/FontName\/(?:[A-Z]{6}\+)?([^/\s]+)\/Flags \d+[\s\S]{0,160}?\/FontWeight (\d+)/g)].map((m) => `${m[1]}:${m[2]}`))];
    return { pdf, word, xml, fuentes };
  } finally { await G(at, `/me/drive/items/${t.id}`, { method: "DELETE" }).catch(() => {}); }
}
async function despuesDelPdf(encargoId: string | null, ruta: string, x: { pdf: any; word: any; xml: string }) {
  if (!encargoId || !CUENTAS.some((c) => ruta.includes(`/${c}/`))) return null;
  const nombre = ruta.split("/").pop()!.replace(/\.docx$/i, "");
  if (!/^(\d{6}_)?(REGCC_|CCREG_|CUENTA DE COBRO)/i.test(nombre)) return null;
  const d = leerCuenta(x.xml);
  const numero = (nombre.match(/_ ?(\d{1,3})$/) || [])[1] || null;
  await admin.from("cuentas_cobro").upsert({ encargo_id: encargoId, nombre, numero, valor: d.valor, ...(d.concepto ? { concepto: d.concepto } : {}),
    word_web: x.word?.webUrl, pdf_web: x.pdf.webUrl, actualizado: new Date().toISOString() }, { onConflict: "encargo_id,nombre" });
  return d;
}

// Cada Word que cambió (2 min más nuevo que su PDF) y lleva 10 minutos sin tocarse
async function recorrer(at: string, ruta: string, prof: number, out: { ruta: string; mod: number; pdf: number }[]) {
  const l = await hijos(at, ruta); if (!l) return;
  for (const w of l.filter((x) => x.file && /\.docx$/i.test(x.name) && !x.name.startsWith("~$") && !/XXXX/.test(x.name))) {
    const pdf = l.find((x) => x.file && x.name.toLowerCase() === w.name.replace(/\.docx$/i, ".pdf").toLowerCase());
    out.push({ ruta: `${ruta}/${w.name}`, mod: new Date(w.lastModifiedDateTime).getTime(), pdf: pdf ? new Date(pdf.lastModifiedDateTime).getTime() : 0 });
  }
  if (prof > 0) for (const c of l.filter((x) => x.folder && !/^ZL_|OBSOLETO/i.test(x.name))) await recorrer(at, `${ruta}/${c.name}`, prof - 1, out);
}
async function revisar() {
  const at = await acceso();
  const res: any[] = [];
  const procesar = async (encargoId: string | null, quien: string, base: string, prof: number) => {
    const ws: { ruta: string; mod: number; pdf: number }[] = []; await recorrer(at, base, prof, ws);
    for (const w of ws) {
      if (w.mod - w.pdf < 120e3 || Date.now() - w.mod < 10 * 60e3) continue;
      try { const x = await pdfDeWord(at, w.ruta, PLANTILLA_NUEVA.test(w.ruta.split("/").pop()!)); if (!x) continue; const c = await despuesDelPdf(encargoId, w.ruta, x); res.push({ de: quien, word: w.ruta.split("/").pop(), ...(c ? { valor: c.valor } : {}) }); }
      catch (err) { res.push({ de: quien, word: w.ruta.split("/").pop(), error: (err as Error).message }); }
    }
  };
  const { data: encs } = await admin.from("encargos").select("id,nombre,onedrive_carpeta").not("onedrive_carpeta", "is", null);
  for (const e of encs || []) { await procesar(e.id, e.nombre, `${e.onedrive_carpeta}/LEGALES`, 2); await procesar(e.id, e.nombre, `${e.onedrive_carpeta}/COOR _ ADMIN`, 2); await procesar(e.id, e.nombre, `${e.onedrive_carpeta}/${ADMIN_ASOCIADOS}`, 1); await procesar(e.id, e.nombre, `${e.onedrive_carpeta}/COOR _ OBRA/00 INFORMES OBRA`, 1); await procesar(e.id, e.nombre, `${e.onedrive_carpeta}/COOR _ TÉCNICA/00 INFORMES TÉCNICOS`, 1); }
  // Propuestas preliminares que todavía no despegan (su carpeta en REG  I  PROPUESTAS)
  const { data: props } = await admin.from("propuestas").select("codigo,nombre,archivo_ruta,encargo_id").not("archivo_ruta", "is", null);
  for (const p of props || []) { const c = String(p.archivo_ruta).split("/").slice(0, -1).join("/"); if (c.startsWith(PROPUESTAS + "/")) await procesar(p.encargo_id, p.codigo, c, 1); }
  let propuestas: any[] = []; try { propuestas = await sincronizarPropuestas(at); } catch (err) { propuestas = [{ error: (err as Error).message }]; }
  let datos: any[] = []; try { datos = await sincronizarDatosMadre(at, null); } catch (err) { datos = [{ error: (err as Error).message }]; }
  return { actualizados: res, propuestas, datos };
}


// ---------------- Datos madre: el cliente y el encargo iguales en el portal y en todos sus documentos ----------------
// Documentos del encargo hechos con las plantillas de regenerativo (no la propuesta, que tiene su propia lectura)
const DOCS_ENCARGO: [string, number][] = [["LEGALES", 2], ["COOR _ ADMIN", 2], [ADMIN_ASOCIADOS, 1], ["COOR _ OBRA/00 INFORMES OBRA", 1], ["COOR _ TÉCNICA/00 INFORMES TÉCNICOS", 1]];
const esDocEncargo = (n: string) => /\.docx$/i.test(n) && !n.startsWith("~$") && !/XXXX/i.test(n) && !/(^|_)REGPE_|^SCREG_/i.test(n) && (PLANTILLA_NUEVA.test(n) || /CUENTA DE COBRO/i.test(n));
async function wordsDe(at: string, ruta: string, prof: number, out: { id: string; ruta: string; mod: string }[]) {
  const l = await hijos(at, ruta); if (!l) return;
  for (const w of l.filter((x) => x.file && esDocEncargo(x.name))) out.push({ id: w.id, ruta: `${ruta}/${w.name}`, mod: w.lastModifiedDateTime });
  if (prof > 0) for (const c of l.filter((x) => x.folder && !/^ZL_|OBSOLETO/i.test(x.name))) await wordsDe(at, `${ruta}/${c.name}`, prof - 1, out);
}
const TIPOS_DOC = /^(NIT|CC|CE|TI|PA|PEP|PPT|PASAPORTE|C\.C\.?|C\.E\.?)\.?\s+(.+)$/i;
// Cada dato con su lugar en el portal (el nombre del cliente también se busca en mayúsculas, como va en los títulos)
const LEER_NO = new Set<string>();
function valoresDe(e: any, p: any): Record<string, string> {
  const c = e.cliente || {}; const s = (x: unknown) => String(x ?? "").trim();
  const doc = [s(c.tipo_documento), s(c.documento)].filter(Boolean).join(" ");
  const v: Record<string, string> = {
    "cliente.nombre": s(c.nombre), "cliente.documento": doc, "cliente.email": s(c.email), "cliente.telefono": s(c.telefono), "cliente.direccion": s(c.direccion),
    "encargo.direccion": s(e.direccion), "propuesta.propietario": p ? s(p.propietario) : "", "propuesta.categoria_trabajo": p ? s(p.categoria_trabajo) : "",
  };
  if (s(c.documento) && s(c.documento) !== doc) v["cliente.documento_num"] = s(c.documento);
  if (v["cliente.nombre"] && v["cliente.nombre"].toUpperCase() !== v["cliente.nombre"]) v["cliente.nombre_mayus"] = v["cliente.nombre"].toUpperCase();
  if (v["encargo.direccion"] && v["encargo.direccion"] === v["cliente.direccion"]) delete v["encargo.direccion"];   // un mismo texto no puede ser de dos datos
  return v;
}
// Lo que cambió en el Word se guarda en el portal (vacío = se borra, salvo el nombre del cliente)
async function guardarEnPortal(e: any, p: any, campo: string, w: string) {
  const v = w.trim() || null; const c = e.cliente || {};
  if (campo === "cliente.nombre") { if (v) await admin.from("clientes").update({ nombre: v }).eq("id", c.id); return !!v; }
  if (campo === "cliente.nombre_mayus") { if (!v || v.toUpperCase() === String(c.nombre || "").toUpperCase()) return false; await admin.from("clientes").update({ nombre: v }).eq("id", c.id); return true; }
  if (campo === "cliente.documento") { const m = v ? v.match(TIPOS_DOC) : null;
    await admin.from("clientes").update(m ? { tipo_documento: m[1].toUpperCase().replace(/\./g, "").replace(/^C$/, "CC"), documento: m[2].trim() } : { documento: v }).eq("id", c.id); return true; }
  const col: Record<string, [string, string, string]> = {
    "cliente.documento_num": ["clientes", "documento", c.id], "cliente.email": ["clientes", "email", c.id], "cliente.telefono": ["clientes", "telefono", c.id], "cliente.direccion": ["clientes", "direccion", c.id],
    "encargo.direccion": ["encargos", "direccion", e.id], "propuesta.propietario": ["propuestas", "propietario", p?.id], "propuesta.categoria_trabajo": ["propuestas", "categoria_trabajo", p?.id],
  };
  const x = col[campo]; if (!x || !x[2]) return false;
  await admin.from(x[0]).update({ [x[1]]: v }).eq("id", x[2]); return true;
}
// desdePortal: lo pidió un cambio que se acaba de guardar en el portal (si los dos lados cambiaron el mismo dato, gana el portal)
async function sincronizarDatosMadre(at: string, encargoIds: string[] | null, desdePortal = false) {
  let q = admin.from("encargos").select("id,nombre,direccion,onedrive_carpeta,cliente_id,cliente:clientes(*)").not("onedrive_carpeta", "is", null);
  if (encargoIds) q = q.in("id", encargoIds.length ? encargoIds : ["00000000-0000-0000-0000-000000000000"]);
  const { data: encs } = await q; if (!encs?.length) return [];
  const ids = encs.map((e: any) => e.id);
  const [{ data: props }, { data: regs }] = await Promise.all([
    admin.from("propuestas").select("id,encargo_id,propietario,categoria_trabajo").in("encargo_id", ids),
    admin.from("documentos_datos").select("*").in("encargo_id", ids),
  ]);
  const propDe = (id: string) => (props || []).find((p: any) => p.encargo_id === id) || null;
  const reg = new Map<string, any>((regs || []).map((r: any) => [r.item_id, r]));
  const res: any[] = [];
  // 1) Leer: los Word que cambiaron desde la última vez
  const docs: { e: any; w: { id: string; ruta: string; mod: string }; z?: Record<string, Uint8Array>; t?: Record<string, string>; vals?: Record<string, string> }[] = [];
  const cambiosWord: { e: any; campo: string; valor: string; mod: string; doc: string }[] = [];
  for (const e of encs as any[]) {
    const ws: { id: string; ruta: string; mod: string }[] = [];
    for (const [c, prof] of DOCS_ENCARGO) await wordsDe(at, `${e.onedrive_carpeta}/${c}`, prof, ws).catch(() => {});
    for (const w of ws) {
      const d: any = { e, w }; docs.push(d);
      const r = reg.get(w.id);
      if (r && r.leido && new Date(w.mod).getTime() <= new Date(r.leido).getTime() + 1000) continue;
      const rr = await G(at, `/me/drive/items/${w.id}/content`); if (!rr.ok) continue;
      d.z = unzipSync(new Uint8Array(await rr.arrayBuffer())); d.t = textosDocx(d.z);
      if (!r) continue;   // primera vez: se registra abajo con los datos del portal
      const pl = plano(d.t); const leidos = leer(pl, r.ocus || []);
      (r.ocus as Ocu[]).forEach((o, n) => {
        if (LEER_NO.has(o.campo) || !leidos[n]) return;
        const antes = String(r.valores?.[o.campo] ?? "");
        const nuevo = leidos[n]!.find((x) => x !== antes);
        if (nuevo != null) cambiosWord.push({ e, campo: o.campo, valor: nuevo, mod: w.mod, doc: w.ruta.split("/").pop()! });
      });
    }
  }
  // 2) Lo del Word al portal (si dos Word cambiaron el mismo dato, gana el más reciente)
  const porCampo = new Map<string, typeof cambiosWord[number]>();
  for (const c of cambiosWord) {
    const llave = `${c.campo.startsWith("cliente.") ? c.e.cliente_id : c.e.id}|${c.campo}`;
    const y = porCampo.get(llave); if (!y || c.mod > y.mod) porCampo.set(llave, c);
  }
  for (const c of porCampo.values()) {
    const p = propDe(c.e.id); const actual = valoresDe(c.e, p)[c.campo] ?? "";
    const rd = (regs || []).find((r: any) => r.encargo_id === c.e.id && r.valores && c.campo in r.valores);
    if (desdePortal && rd && actual !== String(rd.valores[c.campo] ?? "")) continue;   // el portal también cambió ese dato ahora: gana el portal
    if (await guardarEnPortal(c.e, p, c.campo, c.valor)) res.push({ portal: c.campo, desde: c.doc });
  }
  // 3) Del portal a cada Word: los datos de hoy donde el Word todavía tiene los de antes
  const { data: encs2 } = await admin.from("encargos").select("id,direccion,cliente:clientes(*)").in("id", ids);
  const { data: props2 } = await admin.from("propuestas").select("id,encargo_id,propietario,categoria_trabajo").in("encargo_id", ids);
  for (const d of docs) {
    const e2: any = (encs2 || []).find((x: any) => x.id === d.e.id) || d.e;
    const P = valoresDe(e2, (props2 || []).find((p: any) => p.encargo_id === d.e.id) || null);
    const r = reg.get(d.w.id);
    const cambia = r ? Object.keys({ ...P, ...(r.valores || {}) }).filter((k) => (P[k] ?? "") !== String(r.valores?.[k] ?? "") && (r.ocus || []).some((o: Ocu) => o.campo === k)) : [];
    if (r && !cambia.length && !d.t) continue;
    try {
      if (!d.t) { const rr = await G(at, `/me/drive/items/${d.w.id}/content`); if (!rr.ok) continue; d.z = unzipSync(new Uint8Array(await rr.arrayBuffer())); d.t = textosDocx(d.z); }
      let t = d.t!; let mod = d.w.mod;
      if (r && cambia.length) {
        const nuevos: Record<string, string> = {}; for (const k of cambia) nuevos[k] = P[k] ?? "";
        const partes = escribir(t, plano(t), r.ocus || [], nuevos);
        if (Object.keys(partes).length) {
          for (const [k, v] of Object.entries(partes)) { d.z![k] = strToU8(v); t[k] = v; }
          const up = await G(at, `/me/drive/items/${d.w.id}/content`, { method: "PUT", headers: { "Content-Type": "application/octet-stream" }, body: zipSync(d.z!) });
          if (!up.ok) { res.push({ word: d.w.ruta.split("/").pop(), error: up.status === 423 ? "El Word está abierto; se escribe en la próxima revisión." : "No se pudo guardar el Word." }); continue; }
          mod = (await up.json()).lastModifiedDateTime || new Date().toISOString();
          res.push({ word: d.w.ruta.split("/").pop(), campos: cambia });
        }
      }
      // Lugares de hoy: donde el Word tiene los datos del portal (y los que quedaron vacíos, para poder volver a llenarlos)
      const pl = plano(t);
      const nuevos = registrar(pl, P, new Set(["cliente.nombre_mayus"]));
      const vacios = ((r?.ocus || []) as Ocu[]).filter((o) => !(P[o.campo] ?? "").trim() && (leer(pl, [o])[0] || []).some((x) => x === ""));
      await admin.from("documentos_datos").upsert({ item_id: d.w.id, encargo_id: d.e.id, ruta: d.w.ruta, valores: P, ocus: [...nuevos, ...vacios], leido: mod, actualizado: new Date().toISOString() });
    } catch (err) { res.push({ word: d.w.ruta.split("/").pop(), error: (err as Error).message }); }
  }
  return res;
}
// Encargos que comparten cliente con estos (un cambio del cliente llega a todos sus documentos)
async function encargosDelCliente(b: any) {
  let cli = b.cliente_id ? String(b.cliente_id) : "";
  if (!cli && b.encargo_id) cli = (await admin.from("encargos").select("cliente_id").eq("id", String(b.encargo_id)).maybeSingle()).data?.cliente_id || "";
  if (!cli && b.propuesta_id) { const { data: p } = await admin.from("propuestas").select("encargo_id").eq("id", String(b.propuesta_id)).maybeSingle(); if (p?.encargo_id) b.encargo_id = p.encargo_id;
    cli = b.encargo_id ? (await admin.from("encargos").select("cliente_id").eq("id", String(b.encargo_id)).maybeSingle()).data?.cliente_id || "" : ""; }
  const { data } = cli ? await admin.from("encargos").select("id").eq("cliente_id", cli) : { data: [] as any[] };
  return [...new Set([...(data || []).map((x: any) => x.id), ...(b.encargo_id ? [String(b.encargo_id)] : [])])];
}

// ---------------- Propuestas: el Word y el portal con los mismos datos ----------------
const CAMPOS_PROP = ["propietario", "ubicacion_propietario", "documento_cliente", "ubicacion", "direccion", "area_predio", "area_licencia", "area_existente", "area_intervenida", "categoria_trabajo", "duracion"];
const textosDocx = (z: Record<string, Uint8Array>) => { const t: Record<string, string> = {}; for (const k of Object.keys(z)) if (/^word\/(document|header\d*|footer\d*)\.xml$/.test(k)) t[k] = strFromU8(z[k]); return t; };
const encabezados = (t: Record<string, string>) => Object.entries(t).filter(([k]) => /header/.test(k)).map(([, v]) => v).join("");
// Word de la propuesta: el más nuevo de su carpeta con su código en el nombre (o el que ya tenía)
async function wordDePropuesta(at: string, p: any) {
  const carpeta = String(p.archivo_ruta).split("/").slice(0, -1).join("/");
  const l = (await GJ(at, `/me/drive/root:/${enc(carpeta)}:/children?$top=200&$select=id,name,file,webUrl,lastModifiedDateTime`))?.value as any[] | undefined;
  if (!l) return null;
  const ws = l.filter((x) => x.file && /\.docx$/i.test(x.name) && !x.name.startsWith("~$") && !/XXXX/i.test(x.name));
  const cod = String(p.codigo || "").toUpperCase();
  const delCodigo = ws.filter((x) => cod && x.name.toUpperCase().includes(cod)).sort((a, b) => b.lastModifiedDateTime.localeCompare(a.lastModifiedDateTime));
  const w = delCodigo[0] || ws.find((x) => `${carpeta}/${x.name}` === p.archivo_ruta);
  return w ? { carpeta, w } : null;
}
const sinTilde = (s: string) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
async function sincronizarPropuesta(at: string, p: any, servicios: string[], forzar = false) {
  const x = await wordDePropuesta(at, p); if (!x) return null;
  const mod = x.w.lastModifiedDateTime as string;
  const ruta = `${x.carpeta}/${x.w.name}`;
  if (!forzar && p.word_leido && new Date(p.word_leido).getTime() >= new Date(mod).getTime() && ruta === p.archivo_ruta) return null;
  const r = await G(at, `/me/drive/items/${x.w.id}/content`); if (!r.ok) return null;
  const t = textosDocx(unzipSync(new Uint8Array(await r.arrayBuffer())));
  const d: any = leerPropuestaXml(t["word/document.xml"] || "", encabezados(t));
  const cambios: Record<string, unknown> = {};
  for (const k of CAMPOS_PROP) {
    if (d[k] && d[k] !== (p[k] || "")) cambios[k] = d[k];
    else if (!d[k] && (d.vacios || []).includes(k) && p[k]) cambios[k] = null;   // borrado en el Word = borrado en el portal
  }
  if (d.honorarios && Number(d.honorarios) !== Number(p.honorarios || 0)) cambios.honorarios = d.honorarios;
  // Fecha de envío: la del encabezado que cambió (si una página quedó distinta, esa es la nueva)
  const fNueva = (d.fechas || []).find((f: string) => f !== p.fecha_envio);
  if (fNueva) cambios.fecha_envio = fNueva;
  // Nombre del proyecto (introducción)
  if (d.encargo && d.encargo.trim().toUpperCase() !== String(p.nombre || "").trim().toUpperCase() && !/\[/.test(d.encargo)) cambios.nombre = d.encargo.trim().toUpperCase();
  if (d.servicios) {
    const txt = sinTilde(d.servicios);
    const l = servicios.filter((s) => /^otro$/i.test(s) ? /\botros?\b/.test(txt) : txt.includes(sinTilde(s)));
    const actual = [...(p.servicios || [])].sort().join("|");
    if (l.length && [...l].sort().join("|") !== actual) cambios.servicios = l;
  }
  if (ruta !== p.archivo_ruta) Object.assign(cambios, { archivo_ruta: ruta, archivo_nombre: x.w.name, archivo_web: x.w.webUrl });
  // Cliente: si la propuesta no tiene, el del Word cuando ya existe con ese nombre; su ficha toma correo, teléfono y documento si no los tiene
  let clienteId = p.cliente_id;
  // Cliente: el del Word cuando ya existe en el portal con ese nombre (también si cambió en el Word)
  if (d.cliente && !/\[/.test(d.cliente)) { const { data: c } = await admin.from("clientes").select("id").ilike("nombre", d.cliente.trim()).limit(1).maybeSingle(); if (c && c.id !== clienteId) clienteId = cambios.cliente_id = c.id; }
  const camposCli: string[] = [];
  if (clienteId) {
    const { data: c } = await admin.from("clientes").select("email,telefono,documento").eq("id", clienteId).maybeSingle();
    const up: Record<string, string> = {};
    if (c && !c.email && d.correo) up.email = d.correo;
    if (c && !c.telefono && d.telefono) up.telefono = d.telefono;
    const doc = d.documento_cliente && !/^(no aplica|n\/a|na)$/i.test(d.documento_cliente) ? d.documento_cliente : "";
    if (c && !c.documento && doc) { const m = doc.match(/^(NIT|CC|C\.C\.?|CE|Pasaporte)\s*:?\s*(.+)$/i); Object.assign(up, m ? { tipo_documento: m[1].toUpperCase().replace(/C\.C\.?/, "CC"), documento: m[2].trim() } : { documento: doc }); }
    if (Object.keys(up).length) { await admin.from("clientes").update(up).eq("id", clienteId); camposCli.push(...Object.keys(up)); }
  }
  const campos = Object.keys(cambios);
  await admin.from("propuestas").update({ ...cambios, word_leido: mod }).eq("id", p.id);
  return { codigo: p.codigo, campos, cliente: camposCli };
}
async function sincronizarPropuestas(at: string, id?: string, forzar = false) {
  let q = admin.from("propuestas").select("*").not("archivo_ruta", "is", null);
  if (id) q = q.eq("id", id); else q = q.is("encargo_id", null).not("estado", "in", "(despego,no_despego)");
  const { data: props } = await q;
  const { data: sv } = await admin.from("servicios").select("nombre");
  const servicios = (sv || []).map((s: any) => s.nombre);
  const out: any[] = [];
  for (const p of props || []) { try { const r = await sincronizarPropuesta(at, p, servicios, forzar); if (r && (r.campos.length || r.cliente.length)) out.push(r); } catch (err) { out.push({ codigo: p.codigo, error: (err as Error).message }); } }
  return out;
}
// Lo que cambió en el portal se escribe en el Word de la propuesta (y su PDF, si ya existía)
async function escribirPropuesta(at: string, b: any) {
  const { data: p } = await admin.from("propuestas").select("*, cliente:clientes(*)").eq("id", String(b.propuesta_id || "")).single();
  if (!p?.archivo_ruta) throw new Error("La propuesta no tiene Word en OneDrive.");
  const r = await G(at, `/me/drive/root:/${enc(p.archivo_ruta)}:/content`); if (!r.ok) throw new Error("No encontré el Word de la propuesta en OneDrive.");
  const z = unzipSync(new Uint8Array(await r.arrayBuffer()));
  const t = textosDocx(z);
  // 1) Corchetes que sigan pendientes (lo ya escrito no se toca)
  const llenos = llenarDocx(t, resolverComun(datosPropuesta(p, p.cliente || {})));
  Object.assign(t, llenos);
  // 2) Valores que cambiaron: debajo de su etiqueta, plan de pagos y donde se repiten nombre, propietario y cliente
  const campos: string[] = Array.isArray(b.campos) ? b.campos : [];
  const valores: Record<string, unknown> = {};
  for (const k of campos) {
    if (CAMPOS_PROP.includes(k) || k === "propietario") valores[k] = p[k] ?? "";   // vacío en el portal = vacío en el Word
    if (k === "honorarios" && Number(p.honorarios) > 0) valores.honorarios = Number(p.honorarios);
    if (k === "nombre") valores.encargo = String(p.nombre || "").toUpperCase();
    if (k === "cliente_id" && p.cliente?.nombre) valores.cliente = p.cliente.nombre;
    if (k === "servicios") { const s = servicioEncabezado(p.servicios); if (s) valores.servicios_txt = s; }
  }
  // La fecha de envío del portal queda en el encabezado de todas las páginas (al guardar manda el portal)
  if (p.fecha_envio) valores.fecha = String(p.fecha_envio).replaceAll("-", " ");
  // La introducción siempre queda con los servicios, el cliente y el nombre del portal («servicios solicitados por» si solo es «Otro»)
  valores.intro = { servicios: listaY(sinServicioOtro(p.servicios).map((s: string) => s.toLowerCase())), cliente: p.cliente?.nombre || "", encargo: String(p.nombre || "").toUpperCase() };
  const antes = b.antes || {};
  let cambios = Object.keys(llenos).length;
  for (const k of Object.keys(t)) {
    const parte = /header/.test(k) ? "header" : /footer/.test(k) ? "footer" : "document";
    const e = escribirPropuestaXml(t[k], valores, { encargo: antes.nombre, propietario: antes.propietario, cliente: antes.cliente, ubicacion: antes.ubicacion }, parte);
    if (e.cambios) { t[k] = e.xml; cambios += e.cambios; }
  }
  if (!cambios) return { ok: true, cambios: 0 };
  for (const [k, v] of Object.entries(t)) z[k] = strToU8(v);
  const w = await subir(at, p.archivo_ruta, zipSync(z));
  await admin.from("propuestas").update({ word_leido: w.lastModifiedDateTime }).eq("id", p.id);
  // PDF: solo si la propuesta ya tenía PDF y el Word no tiene [CAMPOS] sin llenar
  let pdf = null;
  const carpeta = p.archivo_ruta.split("/").slice(0, -1).join("/");
  const ya = ((await hijos(at, carpeta)) || []).some((x) => x.file && x.name.toLowerCase() === p.archivo_ruta.split("/").pop()!.replace(/\.docx$/i, ".pdf").toLowerCase());
  const faltan = pendientes(t["word/document.xml"] || "");
  if (ya && !faltan.length) { try { const x = await pdfDeWord(at, p.archivo_ruta); pdf = x?.pdf?.webUrl || null; } catch (_) { /* la revisión de cada hora lo vuelve a intentar */ } }
  return { ok: true, cambios, web: w.webUrl, pdf, faltan };
}

async function baseEncargo(encargoId: string) {
  const { data: e } = await admin.from("encargos").select("id,codigo,nombre,onedrive_carpeta").eq("id", encargoId).single();
  if (!e) throw new Error("Encargo no encontrado.");
  return { e, base: e.onedrive_carpeta || `REG/${String(e.nombre).toUpperCase()}` };
}
const corto = (n: string) => String(n || "").replace(/^\s*\d{2}\s+I\s+/, "").trim().toUpperCase();

// Adenda, acta, informe o carta desde su plantilla de REG  I  GESTION DOCUMENTAL, con los datos del encargo
async function crearNuevo(at: string, b: any) {
  const tipo = String(b.tipo); const t = NUEVOS[tipo];
  const { data: e } = await admin.from("encargos").select("*, cliente:clientes(*)").eq("id", String(b.encargo_id || "")).single();
  if (!e) throw new Error("Encargo no encontrado.");
  const base = e.onedrive_carpeta || `REG/${String(e.nombre).toUpperCase()}`;
  const asunto = nombreArchivo(String(b.asunto || "")).toUpperCase();
  const subtipo = String(b.subtipo || "").toUpperCase();
  if (tipo === "carta" && !asunto) throw new Error("Escribe el asunto de la carta.");
  if (tipo === "acta" && subtipo && !ACTA_SUBTIPOS[subtipo]) throw new Error("Tipo de acta no válido.");
  // Informe: va a la coordinación que se pida (administrativa, de obra o técnica); el número sigue uno solo para las tres
  const area = tipo === "informe" ? (INFORMES[String(b.area || "admin")] ? String(b.area || "admin") : "admin") : "";
  const opciones = area ? INFORMES[area] : t.carpetas;
  let carpeta = opciones[0];
  for (const c of opciones) if (await GJ(at, `/me/drive/root:/${enc(`${base}/${c}`)}?$select=id`)) { carpeta = c; break; }
  const cod = String(e.codigo || "2XXXX").replace(/^(REGPE|SCREG)_/i, "");
  const nom = corto(e.nombre);
  // Número siguiente: el mayor de los que ya hay con ese prefijo, más uno (cartas: en todo OneDrive, son consecutivas de regenerativo)
  let nums: number[];
  if (tipo === "carta") {
    const r = await GJ(at, `/me/drive/root/search(q='REGCT')?$select=name&$top=500`);
    nums = ((r?.value || []) as any[]).map((x) => String(x.name)).filter((n) => /^(\d{6}_)?(REGCT|CTREG)_\d{1,3}_/i.test(n) && !/2XXXX/i.test(n)).map((n) => Number(n.match(/(?:REGCT|CTREG)_(\d{1,3})_/i)![1]));
  } else {
    // Cuenta también los del formato anterior (ADREG_, ACREG_…) y deja fuera la trazabilidad, que vive en la misma carpeta
    const viejo = t.prefijo.replace(/^REG(..)$/, "$1REG");
    const donde = area ? Object.values(INFORMES).map((l) => l[0]) : tipo === "acta" ? [carpeta, ...CARPETAS.acta.carpetas] : [carpeta];
    const ya = (await Promise.all(donde.map((c) => hijos(at, `${base}/${c}`).catch(() => [])))).flat().filter(Boolean).map((x: any) => x.name.toUpperCase()).filter((n) => (n.includes(`${t.prefijo}_${cod}_`) || n.includes(`${viejo}_${cod}_`)) && !/TRAZABILIDAD/.test(n));
    nums = ya.map((n) => Number((n.replace(/\.\w+$/, "").replace(/_V\d{2}$/, "").match(/_(\d{1,3})$/) || [])[1] || 1));
  }
  const nn = String(Math.max(0, ...nums) + 1).padStart(2, "0");
  const nombre = nombreArchivo(`${new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }).slice(2).replaceAll("-", "")}_` + (tipo === "carta" ? `REGCT_${nn}_${asunto}` : `${t.prefijo}_${cod}_${nom}_${nn}`) + (tipo === "informe" ? "" : "_v01"));   // acta, adenda y carta: versión v01 (Andrés, 1 ene 2027)
  const r = await G(at, `/me/drive/root:/${enc(`${GESTION}/${PLANTILLAS_REG[tipo]}`)}:/content`);
  if (!r.ok) throw new Error(`No encontré la plantilla ${PLANTILLAS_REG[tipo]} en REG  I  GESTION DOCUMENTAL.`);
  const z = unzipSync(new Uint8Array(await r.arrayBuffer()));
  const textos: Record<string, string> = {}; for (const k of Object.keys(z)) if (/^word\/(document|header\d*|footer\d*)\.xml$/.test(k)) textos[k] = strFromU8(z[k]);
  const { data: propE } = await admin.from("propuestas").select("*").eq("encargo_id", e.id).limit(1).maybeSingle();   // datos madre de la propuesta
  for (const [k, v] of Object.entries(llenarDocx(textos, resolverComun(datosDocumento(e, e.cliente || {}, { nn, fecha: hoyBogota(), asunto: asunto || undefined, subtipo }, propE || undefined))))) z[k] = strToU8(v);
  const faltan = pendientes(strFromU8(z["word/document.xml"]));
  if (b.prueba && b.conClave) return { ok: true, prueba: true, nombre, carpeta, faltan, docx: b64(zipSync(z)) };   // mantenimiento: no guarda nada
  await asegurarCarpeta(at, `${base}/${carpeta}`);
  const w = await subir(at, `${base}/${carpeta}/${nombre}.docx`, zipSync(z), "fail");
  return { ok: true, nombre: `${nombre}.docx`, carpeta, web: w.webUrl, faltan };
}
const b64 = (u: Uint8Array) => { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const b = await req.json().catch(() => ({}));
    const { data: k } = await admin.from("integraciones").select("refresh_token").eq("id", "cron").maybeSingle();
    const conClave = !!k?.refresh_token && b.clave === k.refresh_token;
    if (b.accion === "revisar") { if (!conClave) return json({ error: "Sin acceso." }, 403); return json(await revisar()); }
    const usuario = createClient(URL_SB, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: esAdmin } = await usuario.rpc("es_admin");
    if (!esAdmin && !conClave) return json({ error: "Solo administración." }, 403);
    const at = await acceso();
    if (b.accion === "plantillas") {
      const l = (await hijos(at, PLANTILLAS)) || [];
      return json({ plantillas: l.filter((x) => x.file && /\.docx$/i.test(x.name) && !x.name.startsWith("~$")).map((x) => x.name).sort((a, c) => a.localeCompare(c, "es")) });
    }
    if (b.accion === "sincronizar_propuestas") return json({ ok: true, propuestas: await sincronizarPropuestas(at, b.propuesta_id ? String(b.propuesta_id) : undefined, !!b.forzar) });
    if (b.accion === "escribir_propuesta") return json(await escribirPropuesta(at, b));
    if (b.accion === "datos_madre") return json({ ok: true, cambios: await sincronizarDatosMadre(at, await encargosDelCliente(b), true) });
    if (b.accion === "crear" && NUEVOS[b.tipo]) return json(await crearNuevo(at, { ...b, conClave }));
    if (b.accion === "crear") {
      const t = CARPETAS[b.tipo]; if (!t) return json({ error: "Tipo de documento no válido." }, 400);
      const plantilla = String(b.plantilla || ""); if (!plantilla || plantilla.includes("/")) return json({ error: "Elige una plantilla." }, 400);
      const { e, base } = await baseEncargo(b.encargo_id);
      const interno = INTERNOS.test((plantilla.match(/^(REG[A-Z]{2})_/i) || [])[1]?.toUpperCase() || "");
      let carpeta = interno ? ADMIN_ASOCIADOS : t.carpetas[0];
      if (!interno) for (const c of t.carpetas) if (await GJ(at, `/me/drive/root:/${enc(`${base}/${c}`)}?$select=id`)) { carpeta = c; break; }
      await asegurarCarpeta(at, `${base}/${carpeta}`);
      const ya = ((await hijos(at, `${base}/${carpeta}`)) || []).map((x) => x.name.toUpperCase());
      const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }).slice(2).replaceAll("-", "");
      const r = await G(at, `/me/drive/root:/${enc(`${PLANTILLAS}/${plantilla}`)}:/content`); if (!r.ok) throw new Error("No encontré la plantilla en OneDrive.");
      const z = unzipSync(new Uint8Array(await r.arrayBuffer()));
      // Plantilla nueva (REGCD_, REGCO_, …): REGXX_CÓDIGO_NOMBRE con los datos del encargo; lo que falte queda entre corchetes
      // ([CIUDAD] del domicilio, la firma y la conciliación no se adivina: se deja para llenarlo a mano)
      const pre = (plantilla.match(/^(REG[A-Z]{2})_/i) || [])[1]?.toUpperCase();
      if (pre) {
        const codN = String(e.codigo || "2XXXX").replace(/^(REGPE|SCREG)_/i, ""), nom = corto(e.nombre);
        const raiz = nombreArchivo(`${pre}_${codN}_${nom}`).toUpperCase();
        const sin = (n: string) => n.replace(/\.\w+$/, "").replace(/^\d{6}_/, "");   // sin extensión ni fecha AAMMDD_ de los enviados
        const nums = ya.filter((n) => sin(n).startsWith(raiz)).map((n) => Number((sin(n).slice(raiz.length).match(/^_(\d{1,3})$/) || [, 1])[1]));
        const nn = String(Math.max(0, ...nums) + 1).padStart(2, "0");
        const nombre = `${raiz}_${nn}.docx`;   // siempre con su número, también el primero (_01)
        const { data: ec } = await admin.from("encargos").select("*, cliente:clientes(*)").eq("id", e.id).single();
        const textos: Record<string, string> = {}; for (const k of Object.keys(z)) if (/^word\/(document|header\d*|footer\d*)\.xml$/.test(k)) textos[k] = strFromU8(z[k]);
        const { data: propE } = await admin.from("propuestas").select("*").eq("encargo_id", e.id).limit(1).maybeSingle();
        for (const [k, v] of Object.entries(llenarDocx(textos, resolverComun({ ...datosDocumento(ec || e, ec?.cliente || {}, { nn, fecha: hoyBogota() }, propE || undefined), ciudad: "" })))) z[k] = strToU8(v);
        const faltan = pendientes(strFromU8(z["word/document.xml"]));
        const w = await subir(at, `${base}/${carpeta}/${nombre}`, zipSync(z), "fail");
        return json({ ok: true, nombre, carpeta, web: w.webUrl, faltan });
      }
      const re = new RegExp(`_ ?${t.nombre} (\\d{1,3}) _`);
      const numero = String(Math.max(0, ...ya.map((n) => Number((n.match(re) || [])[1] || 0))) + 1).padStart(2, "0");
      const nombre = `${hoy}_${t.nombre} ${numero} _ ${corto(e.nombre)}.docx`.replace(/[\\/:*?"<>|]/g, " ");
      // Código del documento en el encabezado de la plantilla (si lo tiene)
      const cod = `REGPE_${String(e.codigo || "2XXXX").replace(/^(REGPE|SCREG)_/i, "")}_${corto(e.nombre)} _ ${hoy}`;
      for (const kk of Object.keys(z)) if (/^word\/(header\d*|footer\d*|document)\.xml$/.test(kk)) {
        const x = strFromU8(z[kk]); const y = x.replace(/(REGPE|SCREG)_2XXXX_XXX _ XXXX XX XX/g, cod); if (y !== x) z[kk] = strToU8(y); }
      const w = await subir(at, `${base}/${carpeta}/${nombre}`, zipSync(z), "fail");
      return json({ ok: true, nombre, carpeta, web: w.webUrl });
    }
    if (b.accion === "pdf") {
      let ruta: string, encargoId: string | null = null;
      if (b.propuesta_id) {
        const { data: p } = await admin.from("propuestas").select("archivo_ruta,encargo_id").eq("id", b.propuesta_id).single();
        if (!p?.archivo_ruta) return json({ error: "La propuesta no tiene Word." }, 400);
        const nombre = String(b.nombre || p.archivo_ruta.split("/").pop()); if (nombre.includes("/")) return json({ error: "Archivo no válido." }, 400);
        ruta = `${p.archivo_ruta.split("/").slice(0, -1).join("/")}/${nombre}`; encargoId = p.encargo_id;
      } else {
        const { base } = await baseEncargo(b.encargo_id); const rel = rutaSegura(String(b.ruta || ""));
        if (!/^(LEGALES|COOR _ ADMIN|COOR _ OBRA|COOR _ TÉCNICA)\//.test(rel)) return json({ error: "Solo documentos de LEGALES o de Coordinación." }, 400);
        ruta = `${base}/${rel}`; encargoId = b.encargo_id;
      }
      if (!/\.docx$/i.test(ruta)) return json({ error: "Solo documentos Word (.docx)." }, 400);
      const x = (await pdfDeWord(at, ruta))!; await despuesDelPdf(encargoId, ruta, x);
      return json({ ok: true, pdf: x.pdf.webUrl, nombre: x.pdf.name, fuentes: x.fuentes });
    }
    return json({ error: "Acción no válida." }, 400);
  } catch (err) { return json({ error: (err as Error).message }, 500); }
});
