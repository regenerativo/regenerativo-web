// Trazabilidad del cliente en PDF, armada con lo registrado en el portal y con el Word de trazabilidad del equipo como molde
// (mismo membrete, letra, tamaños y tablas). No guarda ningún Word: el PDF queda en LEGALES/02 ADENDAS.
//   POST {encargo_id} → {nombre, base64, web}   (administración o asociado del encargo, cuando lo pide desde el portal)
//   POST {clave, encargo_id, guardar:true} → ya no hace nada (31 dic 2026): antes la base la llamaba sola al cambiar un ingreso
// Molde: la trazabilidad en Word más reciente (…TRAZABILIDAD….docx) en LEGALES/02 ADENDAS de los encargos del cliente.
import { createClient } from "npm:@supabase/supabase-js@2";
import { unzipSync, zipSync, strFromU8, strToU8 } from "npm:fflate@0.8.2";

const TENANT = "d5bde326-cff3-4067-b8ed-8821209cee21";
const CLIENTE = "5fb20396-2b10-470b-b028-86f4b6e9d9ca";
const URL_SB = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (c: unknown, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const enc = (p: string) => p.split("/").map(encodeURIComponent).join("/");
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
async function incrustarFuentes(z: Record<string, Uint8Array>) {
  for (const k of Object.keys(z)) if (/^word\/(document|header\d*|footer\d*|styles|numbering|fontTable|footnotes|endnotes)\.xml$/.test(k)) {
    let t = strFromU8(z[k]); const t0 = t;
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


// ---------------- Armado del documento ----------------
const E = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const des = (t: string) => t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const RE_T = /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g;
const texto = (x: string) => des([...x.matchAll(RE_T)].map((m) => m[1]).join(""));
const cop = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " COP";
const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const fechaTxt = (f: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(f || ""); return m ? `${Number(m[3])} ${MES[Number(m[2]) - 1]} ${m[1]}` : ""; };
// Texto de un párrafo (o celda): un solo run con el formato del primero
function ponerTexto(p: string, t: string) {
  const r = (p.match(/<w:r[ >][\s\S]*?<\/w:r>/) || [""])[0];
  const rpr = (r.match(/<w:rPr>[\s\S]*?<\/w:rPr>/) || [""])[0];
  const limpio = p.replace(/<w:r[ >][\s\S]*?<\/w:r>|<w:proofErr [^>]*\/>|<w:bookmark(Start|End) [^>]*\/>/g, "");
  return limpio.replace(/<\/w:p>$/, `<w:r>${rpr}<w:t xml:space="preserve">${E(t)}</w:t></w:r></w:p>`);
}
// Cambia un texto aunque Word lo haya partido en varios runs
function cambiarEnRuns(xml: string, viejo: string, nuevo: string) {
  return xml.replace(/<w:p[ >][\s\S]*?<\/w:p>/g, (p) => {
    const ts = [...p.matchAll(RE_T)]; const todo = ts.map((m) => des(m[1])).join(""); const i = todo.indexOf(viejo);
    if (i < 0) return p;
    let pos = 0, k = 0;
    return p.replace(RE_T, (m, t) => {
      const s = des(t), ini = pos, fin = pos + s.length; pos = fin; k++;
      if (fin <= i || ini >= i + viejo.length) return m;
      const antes = ini < i ? s.slice(0, i - ini) : "", despues = fin > i + viejo.length ? s.slice(i + viejo.length - ini) : "";
      const dentro = ini <= i ? nuevo : "";
      return `<w:t xml:space="preserve">${E(antes + dentro + despues)}</w:t>`;
    });
  });
}
const celdas = (tr: string) => tr.match(/<w:tc>[\s\S]*?<\/w:tc>/g) || [];
const ponerCeldas = (tr: string, textos: (string | undefined)[]) => { let i = 0; return tr.replace(/<w:tc>[\s\S]*?<\/w:tc>/g, (tc) => { const t = textos[i++]; return t === undefined ? tc : tc.replace(/<w:p[ >][\s\S]*?<\/w:p>/, (p) => ponerTexto(p, t)).replace(/(<\/w:p>)[\s\S]*?(?=<\/w:tc>)/, "$1"); }); };
const sinIds = (x: string) => x.replace(/ w14:(paraId|textId)="[^"]*"/g, "");

type Fila = { fecha: string; txt: string; valor: number };
// Molde nuevo (adenda REGAD): cada tabla lleva su rótulo en una primera columna unida (INGRESOS, COSTOS DE INVERSIÓN, SALDO)
const filasDe = (t: string) => t.match(/<w:tr[ >][\s\S]*?<\/w:tr>/g) || [];
const rotulo = (t: string) => texto(celdas(filasDe(t)[0] || "")[0] || "").trim().toUpperCase();
function armarRotulo(xml: string, d: { ingresos: Fila[]; costos: Fila[]; periodo: string; ajeno?: boolean }, tbls: string[]) {
  const ti = tbls.find((t) => rotulo(t) === "INGRESOS"), tc = tbls.find((t) => /^COSTOS/.test(rotulo(t))), ts = tbls.find((t) => rotulo(t) === "SALDO");
  if (!ti || !tc) return null;
  const fi = filasDe(ti);
  const encI = fi[0], datoI = fi.find((r, i) => i > 0 && celdas(r).length === 4), totI = [...fi].reverse().find((r, i) => i < fi.length - 1 && celdas(r).length === 3);
  if (!encI || !datoI || !totI) throw new Error("No reconocí las filas de la tabla de ingresos.");
  const suma = (l: Fila[]) => l.reduce((s, x) => s + x.valor, 0);
  const datos = fi.filter((r, i) => i > 0 && celdas(r).length === 4).map((r) => celdas(r).map((x) => texto(x).trim()));
  const ult = datos[datos.length - 1] || [];
  const txtIng = d.ajeno ? "" : (ult[2] || "");
  const copAntes = /^COP\s/i.test(ult[3] || "");
  const val = (n: number) => copAntes ? "COP " + cop(n).replace(/ COP$/, "") : cop(n);
  const anios = [...new Set(d.ingresos.map((x) => x.fecha.slice(0, 4)))];
  let fI = "";
  for (const a of anios) {
    const l = d.ingresos.filter((x) => x.fecha.startsWith(a));
    fI += l.map((x) => sinIds(ponerCeldas(datoI, [undefined, fechaTxt(x.fecha), txtIng || x.txt, val(x.valor)]))).join("");
    fI += sinIds(ponerCeldas(totI, [undefined, `Total, ingresos ${a}`, val(suma(l))]));
  }
  if (anios.length > 1) fI += sinIds(ponerCeldas(totI, [undefined, "Total, ingresos", val(suma(d.ingresos))]));
  if (!anios.length) fI += sinIds(ponerCeldas(totI, [undefined, "Sin ingresos registrados", val(0)]));
  const fc = filasDe(tc);
  const encC = fc[0], datoC = fc[1], totC = fc[fc.length - 1];
  if (!encC || !datoC || fc.length < 3) throw new Error("No reconocí las filas de la tabla de costos.");
  const clave = (t: string) => t.toLowerCase().replace(/\s+/g, " ").trim();
  const orden = fc.slice(1, -1).map((r) => clave(texto(celdas(r)[1] || "")));
  const pos = (x: Fila) => { const i = orden.indexOf(clave(x.txt)); return i < 0 ? 1e6 : i; };
  const costos = [...d.costos].sort((a, c) => pos(a) - pos(c));
  const fC = costos.map((x) => sinIds(ponerCeldas(datoC, [undefined, x.txt, val(x.valor)]))).join("") + sinIds(ponerCeldas(totC, [undefined, "Total, proyectos y costos de inversión", val(suma(d.costos))]));
  const saldo = suma(d.costos) - suma(d.ingresos), f = fechaTxt(d.periodo.replaceAll(" ", "-"));
  const txtSaldo = saldo >= 0 ? `Saldo pendiente por pagar a hoy, ${f}` : `Saldo a favor del cliente a hoy, ${f}`;
  let out = xml.replace(ti, () => ti.replace(/<w:tr[ >][\s\S]*<\/w:tr>/, encI + fI));
  if (ts) {
    const fs = filasDe(ts), dS = fs[1] || fs[0];
    out = out.replace(tc, () => tc.replace(/<w:tr[ >][\s\S]*<\/w:tr>/, encC + fC));
    out = out.replace(ts, () => ts.replace(/<w:tr[ >][\s\S]*<\/w:tr>/, (fs[1] ? fs[0] : "") + sinIds(ponerCeldas(dS, [undefined, txtSaldo, val(Math.abs(saldo))]))));
  } else out = out.replace(tc, () => tc.replace(/<w:tr[ >][\s\S]*<\/w:tr>/, encC + fC + sinIds(ponerCeldas(totC, [undefined, txtSaldo, val(Math.abs(saldo))]))));
  return out;
}
function armar(xml: string, d: { ingresos: Fila[]; costos: Fila[]; periodo: string; periodoViejo: string; original: string; ajeno?: boolean; titulo?: string; archivo?: string }) {
  const tbls = xml.match(/<w:tbl>[\s\S]*?<\/w:tbl>/g) || [];
  const nuevo = armarRotulo(xml, d, tbls);
  if (nuevo !== null) return retocar(nuevo, d);
  if (tbls.length < 2) throw new Error("El Word de trazabilidad no tiene las dos tablas (ingresos y costos).");
  // Tabla de ingresos: encabezado, fila de grupo (3 celdas unidas), fila de dato (3 celdas), fila de total (2 celdas)
  const [t1, t2] = tbls;
  const f1 = t1.match(/<w:tr[ >][\s\S]*?<\/w:tr>/g) || [];
  const enc1 = f1[0], grupo = f1.find((r) => celdas(r).length === 1), dato = f1.find((r, i) => i > 0 && celdas(r).length === 3), total1 = [...f1].reverse().find((r) => celdas(r).length === 2);
  if (!enc1 || !dato || !total1) throw new Error("No reconocí las filas de la tabla de ingresos.");
  const anios = [...new Set(d.ingresos.map((x) => x.fecha.slice(0, 4)))];
  const suma = (l: Fila[]) => l.reduce((s, x) => s + x.valor, 0);
  // Como en el Word del equipo: la descripción de los pagos y el formato de los valores («COP 1.500.000») se toman del molde
  const datos1 = f1.filter((r, i) => i > 0 && celdas(r).length === 3).map((r) => celdas(r).map((x) => texto(x).trim()));
  const ult = datos1[datos1.length - 1] || [];
  const txtIng = d.ajeno ? "" : (ult[1] || "");   // con el molde de otro cliente, la descripción de cada pago es la del portal
  const copAntes = /^COP\s/i.test(ult[2] || "");
  const val = (n: number) => copAntes ? "COP " + cop(n).replace(/ COP$/, "") : cop(n);
  let filas1 = "";
  for (const a of anios) {
    const l = d.ingresos.filter((x) => x.fecha.startsWith(a));
    if (grupo) filas1 += sinIds(ponerCeldas(grupo, [`Ingresos ${a}`]));
    filas1 += l.map((x) => sinIds(ponerCeldas(dato, [fechaTxt(x.fecha), txtIng || x.txt, val(x.valor)]))).join("");
    filas1 += sinIds(ponerCeldas(total1, [`Total, ingresos ${a}`, val(suma(l))]));
  }
  if (anios.length > 1) filas1 += sinIds(ponerCeldas(total1, ["Total, ingresos", val(suma(d.ingresos))]));
  if (!anios.length) filas1 += sinIds(ponerCeldas(total1, ["Sin ingresos registrados", val(0)]));
  const n1 = t1.replace(/<w:tr[ >][\s\S]*<\/w:tr>/, enc1 + filas1);
  // Tabla de costos: encabezado, fila de dato (2 celdas), fila de total (2 celdas)
  const f2 = t2.match(/<w:tr[ >][\s\S]*?<\/w:tr>/g) || [];
  const enc2 = f2[0], dato2 = f2[1], total2 = f2[f2.length - 1];
  if (!enc2 || !dato2 || f2.length < 3) throw new Error("No reconocí las filas de la tabla de costos.");
  // Mismo orden del Word del equipo; lo nuevo va al final, por fecha
  const clave = (t: string) => t.toLowerCase().replace(/\s+/g, " ").trim();
  const orden = f2.slice(1, -1).map((r) => clave(texto(celdas(r)[0] || "")));
  const pos = (x: Fila) => { const i = orden.indexOf(clave(x.txt)); return i < 0 ? 1e6 : i; };
  const costos = [...d.costos].sort((a, c) => pos(a) - pos(c));
  const filas2 = costos.map((x) => sinIds(ponerCeldas(dato2, [x.txt, val(x.valor)]))).join("") + sinIds(ponerCeldas(total2, ["Total, proyectos y costos de inversión", val(suma(d.costos))]))
    // Deuda a hoy: costos menos ingresos (si el cliente pagó de más, queda como saldo a favor)
    + (() => { const saldo = suma(d.costos) - suma(d.ingresos), f = fechaTxt(d.periodo.replaceAll(" ", "-"));
        return sinIds(ponerCeldas(total2, [saldo >= 0 ? `Saldo pendiente por pagar a hoy, ${f}` : `Saldo a favor del cliente a hoy, ${f}`, val(Math.abs(saldo))])); })();
  const n2 = t2.replace(/<w:tr[ >][\s\S]*<\/w:tr>/, enc2 + filas2);
  return retocar(xml.replace(t1, () => n1).replace(t2, () => n2), d);
}
// Lo que no son tablas: fecha, título del encargo y línea «Original»
function retocar(out: string, d: { periodo: string; periodoViejo: string; original: string; titulo?: string; archivo?: string }) {
  if (d.periodoViejo) out = cambiarEnRuns(out, d.periodoViejo, d.periodo);
  // En la línea «Periodo» el título se empuja con espacios: unos números más anchos lo harían saltar de renglón
  out = out.replace(/<w:p[ >][\s\S]*?<\/w:p>/g, (p) => /^Periodo:/.test(texto(p).trim()) ? p.replace(/(<w:t xml:space="preserve">)( {12,})(<\/w:t>)/, (_m, a, s, c) => a + s.slice(6) + c) : p);
  out = out.replace(/<w:p[ >][\s\S]*?<\/w:p>/g, (p) => { const t = texto(p).trim(); if (!/^Original:/.test(t)) return p;
    return ponerTexto(p, /^Original:\s*LEGALES/.test(t) && d.archivo ? `Original: LEGALES _ 02 ADENDAS _ ${d.archivo}` : `Original: ${d.original}`); });
  // Molde nuevo: el párrafo antes de «ADENDA · TRAZABILIDAD…» es el nombre del encargo
  if (d.titulo) {
    const ps = [...out.matchAll(/<w:p[ >](?:(?!<w:p[ >])[\s\S])*?<\/w:p>/g)];
    const k = ps.findIndex((m) => /^ADENDA\s*·\s*TRAZABILIDAD/i.test(texto(m[0]).trim()));
    for (let j = k - 1; j >= 0; j--) if (texto(ps[j][0]).trim()) { const p0 = ps[j][0]; out = out.replace(p0, () => ponerTexto(p0, d.titulo!)); break; }
  }
  return out;
}
// Texto en el gris de regenerativo (#7A7A7A), cualquiera que fuera su color en el Word
const enGris = (p: string) => p.replace(/<w:r>(<w:rPr>[\s\S]*?<\/w:rPr>)?/g, (_m, rpr) => {
  const d = (rpr || "").replace(/^<w:rPr>|<\/w:rPr>$/g, "").replace(/<w:color [^>]*\/>/g, ""), c = '<w:color w:val="7A7A7A"/>';
  const i = d.search(/<w:(spacing|w|kern|position|sz|szCs|highlight|u|effect|bdr|shd|fitText|vertAlign|rtl|cs|em|lang|eastAsianLayout|specVanish|oMath)[ />]/);
  return `<w:r><w:rPr>${i < 0 ? d + c : d.slice(0, i) + c + d.slice(i)}</w:rPr>`;
});
const corto = (n: string) => String(n || "").replace(/^\s*\d{2}\s+I\s+/, "").trim();
// Gris de regenerativo: los textos delgados (Stolzl Light, Metronic Light) van en #7A7A7A; los gruesos y los encabezados de tabla siguen en #BFBFBF
const grisDelgado = (xml: string) => xml.replace(/<w:rPr>[\s\S]*?<\/w:rPr>/g, (rpr) =>
  /w:ascii="[^"]*light[^"]*"/i.test(rpr) ? rpr.replace(/<w:color w:val="(BFBFBF|7F7F7F|808080|A6A6A6|999999|8A8A8A)"[^>]*\/>/gi, '<w:color w:val="7A7A7A"/>') : rpr);

// Si falla, el error queda en el encargo para que el panel de Trazabilidad lo muestre (la rehecha automática no tiene a quién avisarle)
async function falla(b: any, encargoId: string, mensaje: string, estado: number) {
  if (encargoId && !b?.prueba) await admin.from("encargos").update({ trazabilidad_error: mensaje, trazabilidad_en: new Date().toISOString() }).eq("id", encargoId).then(() => {}, () => {});
  return json({ error: mensaje }, estado);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  let b: any = {};
  try {
    b = await req.json().catch(() => ({}));
    const { data: k } = await admin.from("integraciones").select("refresh_token").eq("id", "cron").maybeSingle();
    const conClave = !!k?.refresh_token && b.clave === k.refresh_token;
    const encargoId = String(b.encargo_id || "");
    // Andrés, 31 dic 2026: la trazabilidad ya no se arma sola cuando cambia un ingreso o un adicional (la llamada de la base llega
    // con guardar:true y aquí termina, sin tocar el Drive). Solo se arma cuando alguien del equipo la pide desde el portal.
    if (b.guardar) return json({ ok: true, omitido: "La trazabilidad solo se arma cuando se pide desde el portal." });
    if (!conClave) {
      const usuario = createClient(URL_SB, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
      const { data: esAdmin } = await usuario.rpc("es_admin");
      const { data: rol } = esAdmin ? { data: "admin" } : await usuario.rpc("rol_en_encargo", { p_encargo: encargoId });
      if (!esAdmin && rol !== "equipo") return json({ error: "Sin acceso." }, 403);
    }
    const { data: e } = await admin.from("encargos").select("id,nombre,codigo,servicios,cliente_id,onedrive_carpeta,cliente:clientes(nombre),servicio:servicio_id(nombre)").eq("id", encargoId).single();
    if (!e) return json({ error: "Encargo no encontrado." }, 404);
    const { data: encs } = e.cliente_id ? await admin.from("encargos").select("id,nombre,onedrive_carpeta").eq("cliente_id", e.cliente_id) : { data: [e] };
    const ids = (encs || []).map((x: any) => x.id);
    const [{ data: movs }, { data: adics }, { data: props }] = await Promise.all([
      admin.from("fin_movimientos").select("fecha,valor,descripcion,encargo_id").in("encargo_id", ids).eq("tipo", "ingreso").order("fecha"),
      admin.from("encargo_adicionales").select("fecha,valor,descripcion,encargo_id").in("encargo_id", ids),
      admin.from("propuestas").select("codigo,nombre,honorarios,fecha_envio,encargo_id,etiqueta_trazabilidad").in("encargo_id", ids),
    ]);
    // Para el cliente: un pago por fecha (si se registró partido entre encargos se suma) y sin notas internas entre paréntesis
    const limpio = (t: string) => String(t || "Ingreso").replace(/\s*\([^)]*\)/g, "").replace(/\s*·.*$/, "").trim() || "Ingreso";
    const porFecha = new Map<string, Fila>();
    for (const m of movs || []) { const f = porFecha.get(m.fecha); if (f) f.valor += Number(m.valor); else porFecha.set(m.fecha, { fecha: m.fecha, txt: limpio(m.descripcion), valor: Number(m.valor) }); }
    const ingresos: Fila[] = [...porFecha.values()];
    const costos: Fila[] = [
      ...(props || []).filter((p: any) => Number(p.honorarios) > 0).map((p: any) => ({ fecha: p.fecha_envio || "", txt: p.etiqueta_trazabilidad || `${p.nombre || ""} · propuesta ${p.codigo || ""}`.trim(), valor: Number(p.honorarios) })),
      ...(adics || []).map((a: any) => ({ fecha: a.fecha || "", txt: a.descripcion || "Adicional", valor: Number(a.valor) })),
    ].sort((a, c) => (a.fecha || "").localeCompare(c.fecha || ""));
    // Molde: la trazabilidad en Word más reciente de los encargos del cliente. Un cliente nuevo aún no tiene: se toma la
    // más reciente de otro cliente (en su LEGALES / 02 ADENDAS) y se le cambian el nombre del cliente y las descripciones.
    const at = await acceso();
    const baseDe = (x: any) => x.onedrive_carpeta || `REG/${String(x.nombre).toUpperCase()}`;
    let molde: any = null;
    for (const x of encs || []) {
      const base = baseDe(x);
      const l = (await GJ(at, `/me/drive/root:/${enc(`${base}/LEGALES/02 ADENDAS`)}:/children?$top=200&$select=id,name,file,lastModifiedDateTime`))?.value || [];
      for (const f of l) if (f.file && /TRAZABILIDAD.*\.docx$/i.test(f.name) && !f.name.startsWith("~$") && (!molde || f.lastModifiedDateTime > molde.lastModifiedDateTime)) molde = { ...f, carpeta: `${base}/LEGALES/02 ADENDAS` };
    }
    let ajeno = "";   // nombre del otro cliente cuyo Word se usa de molde
    if (!molde) {
      const { data: todos } = await admin.from("encargos").select("nombre,onedrive_carpeta,cliente:clientes(nombre)").neq("cliente_id", e.cliente_id || "00000000-0000-0000-0000-000000000000");
      const r0 = await GJ(at, `/me/drive/root/search(q='TRAZABILIDAD')?$top=200&$select=id,name,file,lastModifiedDateTime,parentReference`);
      for (const f of (r0?.value || []) as any[]) {
        if (!f.file || !/TRAZABILIDAD.*\.docx$/i.test(f.name)) continue;
        let pr = f.parentReference?.path; if (!pr) pr = (await GJ(at, `/me/drive/items/${f.id}?$select=parentReference`))?.parentReference?.path;
        const ruta = decodeURIComponent(String(pr || "")).replace(/^\/drive\/root:\/?/, "").replace(/\/$/, "");
        if (!f.file || !/TRAZABILIDAD.*\.docx$/i.test(f.name) || f.name.startsWith("~$") || !/\/LEGALES\/02 ADENDAS$/i.test(ruta)) continue;
        const dueño = (todos || []).find((x: any) => ruta.toUpperCase() === `${baseDe(x)}/LEGALES/02 ADENDAS`.toUpperCase());
        if (!dueño?.cliente?.nombre) continue;
        if (!molde || f.lastModifiedDateTime > molde.lastModifiedDateTime) { molde = f; ajeno = String(dueño.cliente.nombre); }
      }
    }
    if (!molde) return falla(b, encargoId, "No encontré ninguna trazabilidad en Word (LEGALES / 02 ADENDAS) para usar de molde.", 400);
    // Siempre se guarda en el encargo que se pidió, con el nombre nuevo: AAMMDD_REGAD_<código>_TRAZABILIDAD.pdf
    const base0 = baseDe(e);
    // Es un documento legal (Andrés, 31 dic 2026): queda en LEGALES/02 ADENDAS. Los avisos automáticos al cliente lo saltan;
    // solo le llega si Andrés lo envía desde la ventana del informe.
    const carpeta = `${base0}/LEGALES/02 ADENDAS`;
    const r = await G(at, `/me/drive/items/${molde.id}/content`); if (!r.ok) throw new Error("No se pudo leer el Word de trazabilidad.");
    const z = unzipSync(new Uint8Array(await r.arrayBuffer()));
    const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }), periodo = hoy.replaceAll("-", " ");
    const cod = String((e as any).codigo || "").replace(/^(REGPE|SCREG)_/i, "") || "2XXXX";
    const nombre = `${hoy.slice(2).replaceAll("-", "")}_REGAD_${cod}_TRAZABILIDAD.pdf`;
    const doc = strFromU8(z["word/document.xml"]);
    const periodoViejo = (texto(doc).match(/Periodo:\s*(\d{4} \d{2} \d{2})/) || texto(doc).match(/·\s*(\d{4} \d{2} \d{2})/) || [])[1] || "";
    let armado = armar(doc, { ingresos, costos, periodo, periodoViejo, original: `${String(e.nombre).toUpperCase()} _ ${nombre}`, ajeno: !!ajeno, titulo: corto(String(e.nombre)).toUpperCase(), archivo: nombre });
    const cli = String((e as any).cliente?.nombre || "").trim();
    // El molde puede nombrar al cliente con su sigla (p. ej. «Cliente HPA  ·  Bogotá»): también se cambia
    const alias = ajeno ? ((texto(doc).match(/Cliente\s+(.+?)\s+·/) || [])[1] || "").trim() : "";
    // Molde de otro cliente: su nombre (tal cual y en mayúsculas) pasa a ser el de este cliente, en el cuerpo y los encabezados
    const cambiarCliente = (x: string) => { if (!ajeno || !cli) return x;
      for (const [v, n] of [[ajeno, cli], [ajeno.toUpperCase(), cli.toUpperCase()], ...(alias ? [[alias, cli]] : [])]) for (let i = 0; i < 6; i++) { const y = cambiarEnRuns(x, v, n); if (y === x) break; x = y; }
      return x; };
    armado = cambiarCliente(armado);
    for (const kk of Object.keys(z)) if (/^word\/(header|footer)\d*\.xml$/.test(kk)) z[kk] = strToU8(cambiarCliente(strFromU8(z[kk])));
    z["word/document.xml"] = strToU8(armado);
    // Encabezado estándar de las adendas: a la izquierda el servicio del encargo y «Servicios» (como en la propuesta);
    // a la derecha la dependencia y el código del proyecto. El nombre del archivo va abajo, en «Original».
    const servicio = ((e as any).servicio?.nombre || ((e as any).servicios || []).find((x: string) => x && x !== "Otro") || "").toUpperCase();
    const derecha = `LEGALES | ADENDAS${(e as any).codigo ? ` | ${(e as any).codigo}` : ""}`;
    for (const kk of Object.keys(z)) if (/^word\/header\d*\.xml$/.test(kk)) {
      let h = strFromU8(z[kk]); const t0 = h;
      // solo párrafos sin otros párrafos dentro (el encabezado trae cuadros de texto con párrafos anidados)
      h = h.replace(/<w:p[ >](?:(?!<w:p[ >])[\s\S])*?<\/w:p>/g, (p) => {
        const tx = texto(p).trim();
        if (/^(GESTI[ÓO]N DOCUMENTAL|ARQUITECTURA|DISE[ÑN]O DE ESPACIOS|MUEBLES Y OBJETOS|CONCEPTUALIZACI[ÓO]N DE PROYECTOS)$/i.test(tx) && servicio) return ponerTexto(p, servicio);
        // Molde nuevo: «ADENDA | <código> | AAAA MM DD»
        if (/^ADENDA\s+\|/.test(tx)) return ponerTexto(p, `ADENDA   |   REGAD_${cod}   |   ${periodo}`);
        if (/^Administrativo$/i.test(tx)) return ponerTexto(p, "Servicios");
        if (/_ADENDA_|TRAZABILIDAD _ \d{4}/.test(tx)) return enGris(ponerTexto(p, derecha));
        return p;
      });
      if (h !== t0) z[kk] = strToU8(h);
    }
    for (const kk of Object.keys(z)) if (/^word\/(document|header\d*|footer\d*)\.xml$/.test(kk)) z[kk] = strToU8(grisDelgado(strFromU8(z[kk])));
    await incrustarFuentes(z);
    const tmp = await G(at, `/me/drive/special/approot:/TRAZ_${crypto.randomUUID()}.docx:/content`, { method: "PUT", headers: { "Content-Type": "application/octet-stream" }, body: zipSync(z) });
    if (!tmp.ok) throw new Error("No se pudo preparar el PDF.");
    const t = await tmp.json();
    try {
      const p = await G(at, `/me/drive/items/${t.id}/content?format=pdf`); if (!p.ok) throw new Error("Microsoft no pudo convertir la trazabilidad a PDF.");
      const bytes = new Uint8Array(await p.arrayBuffer());
      let b64 = ""; for (let i = 0; i < bytes.length; i += 0x8000) b64 += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      // Revisión interna (solo con la clave del servidor): deja una copia en la carpeta de la app, que no ve ningún cliente
      if (conClave && b.prueba) { const c = await G(at, `/me/drive/special/approot:/PRUEBA_TRAZABILIDAD.pdf:/content`, { method: "PUT", headers: { "Content-Type": "application/pdf" }, body: bytes }); const cj = await c.json(); return json({ ok: true, prueba: cj.id, drive: cj.parentReference?.driveId }); }
      const g = await G(at, `/me/drive/root:/${enc(`${carpeta}/${nombre}`)}:/content?@microsoft.graph.conflictBehavior=replace`, { method: "PUT", headers: { "Content-Type": "application/pdf" }, body: bytes });
      if (!g.ok) throw new Error("Se armó el PDF pero no se pudo guardar en el Drive.");
      const web = (await g.json()).webUrl;
      await admin.from("encargos").update({ trazabilidad_error: null, trazabilidad_en: new Date().toISOString() }).eq("id", encargoId);
      if (b.guardar) return json({ ok: true, nombre, web, molde: molde.name });
      return json({ ok: true, nombre, web, base64: btoa(b64), molde: molde.name, ingresos: ingresos.length, costos: costos.length });
    } finally { await G(at, `/me/drive/items/${t.id}`, { method: "DELETE" }).catch(() => {}); }
  } catch (err) { return falla(b, String(b?.encargo_id || ""), (err as Error).message, 500); }
});
