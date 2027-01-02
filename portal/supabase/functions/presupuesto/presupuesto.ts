// Presupuesto del encargo ⇄ Excel de la carpeta PRESUPUESTO (plantilla REGPE_2XXXX_PLANTILLA PRESUPUESTO.xlsx de REG  I  GESTION DOCUMENTAL).
// Todo se guarda en el Excel del OneDrive: ítems (código, tipo de espacio, cantidad), datos y condiciones, APU (insumos, cantidades y precios),
// APU nuevos y lo EJECUTADO EN OBRA (columnas P a V de la hoja PRESUPUESTO, en la misma fila de cada ítem).
// El portal solo escribe celdas de entrada; las fórmulas del Excel calculan todo lo demás.
// El Excel es interno (lleva "PRESUPUESTO INTERNO" en el nombre) y no se muestra al cliente; el cliente recibe los PDF de las hojas CLIENTE.

export const PLANTILLA_PPTO = "REGPE_2XXXX_PLANTILLA PRESUPUESTO_v00.xlsx";
// La plantilla lleva versión v00 en el nombre (REGPE_2XXXX_PLANTILLA PRESUPUESTO_v00.xlsx); se busca por patrón para que
// un cambio de versión o de nombre no rompa la creación de presupuestos nuevos.
export async function plantillaPresupuesto(h: H) {
  const l = ((await h.graph(h.at, `/me/drive/root:/${h.enc(h.GESTION)}:/children?$top=200&$select=id,name,file`))?.value || [])
    .filter((x: any) => x.file && /^REGPE_.*PLANTILLA PRESUPUESTO.*\.xlsx$/i.test(x.name));
  return l.find((x: any) => /_v00\.xlsx$/i.test(x.name)) || l[0] || null;
}
// Dos presupuestos por encargo (Andrés, 25 dic 2026): PPTO DISEÑO y PPTO OBRA, cada uno con su Excel interno en PRESUPUESTO.
// El de obra también se reconoce con los nombres de antes (PRESUPUESTO INTERNO, PPTO INTERNO).
export type Tipo = "obra" | "diseno";
export const tipoDe = (t: unknown): Tipo => (t === "diseno" ? "diseno" : "obra");
const esDiseno = (n: string) => /PPTO DISE(Ñ|N)O/i.test(n || "");
const esObraInt = (n: string) => /PRESUPUESTO INTERNO|PPTO INTERNO|PPTO OBRA/i.test(n || "") && !esDiseno(n);
export const esInterno = (n: string, tipo?: Tipo) => /\.xlsx$/i.test(n || "") && (tipo === "diseno" ? esDiseno(n) : tipo === "obra" ? esObraInt(n) : esDiseno(n) || esObraInt(n));
export const SUFIJO = (t: Tipo) => (t === "diseno" ? "PPTO DISEÑO" : "PPTO OBRA");
const FILA0 = 11, FILA1 = 208, NFILAS = FILA1 - FILA0 + 1;
const HOJAS_APU = ["APU REDES ELECTRICAS", "APU OBRA CIVIL", "APU INDIRECTOS"];
const COD = /^\d+(\.\d+)*-\d+$/;
const CAP = /^\d+(\.\d+)+$/;
// Fórmulas de la plantilla en E (descripción), F (unidad) y H (V/ unitario): salen del APU por el código. Un ítem sin APU
// (Andrés, 31 dic 2026) las reemplaza por sus valores; al vaciar o reusar su fila se devuelven las fórmulas.
const HAPU = ["APU REDES ELECTRICAS", "APU OBRA CIVIL", "APU INDIRECTOS"];
const formulaApu = (r: number, col: number, colFin: string, sinDato: string) =>
  `=IF(A${r}="","",` + HAPU.map((hh) => `IFERROR(VLOOKUP(A${r},'${hh}'!$A:$${colFin},${col},0),`).join("") + sinDato + "))))";
const formulasFila = (r: number) => [[formulaApu(r, 2, "D", '""'), formulaApu(r, 4, "D", '""')]];
const formulaPrecio = (r: number) => [[formulaApu(r, 5, "E", "0")]];
// Celdas de DATOS que se editan desde el portal
const DATOS_EDITABLES: Record<string, string> = {
  B4: "codigo", B5: "encargo", B6: "servicio", B7: "cliente", B8: "contacto", B9: "ubicacion", B10: "area", B11: "fecha",
  B14: "validez", B15: "tiempo", B16: "plan_pagos", B19: "administracion", B20: "utilidad", B21: "iva",
};
// Ejecutado en obra: P cantidad, Q valor unitario real (vacío = el del presupuesto), R valor ejecutado (fórmula), S diferencia (fórmula),
// T estado (lista), U observación, V soporte. Se llena desde el portal o a mano en el Excel.
// Costo del contratista (Andrés, 30 dic 2026): W se llena a mano; X y Y se calculan. Solo lo ve el presupuesto interno.
const CO_CAB = ["V/ UNITARIO CONTRATISTA", "COSTO CONTRATISTA", "MARGEN"];
const EJ_CAB = ["CANT EJECUTADA", "V/ UNITARIO REAL", "VALOR EJECUTADO", "DIFERENCIA", "ESTADO DE OBRA", "OBSERVACIÓN DE OBRA", "SOPORTE"];
const EJ_ESTADOS: [string, string][] = [["ok", "OK"], ["validar_aclaracion", "VALIDAR · ACLARACIÓN"], ["validar_soporte", "VALIDAR · SIN SOPORTE"], ["no_ejecutado", "NO EJECUTADO"]];
const estadoDeTexto = (t: string) => {
  const s = t.trim().toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (!s) return "sin_registrar";
  if (s === "OK" || s.startsWith("EJECUTADO")) return "ok";
  if (s.includes("SOPORTE")) return "validar_soporte";
  if (s.includes("ACLARA") || s.startsWith("VALIDAR")) return "validar_aclaracion";
  if (s.startsWith("NO")) return "no_ejecutado";
  return "validar_aclaracion";
};
const textoDeEstado = (k: string) => EJ_ESTADOS.find(([x]) => x === k)?.[1] || "";

type H = {
  at: string;
  graph: (at: string, ruta: string, init?: RequestInit) => Promise<any>;
  enc: (p: string) => string;
  admin: any;
  baseEncargo: (id: string) => Promise<string>;
  asegurarCarpeta: (at: string, ruta: string) => Promise<any>;
  GESTION: string;
};

const hoja = (n: string) => `worksheets('${encodeURIComponent(n.replace(/'/g, "''"))}')`;
const txt = (v: unknown) => (v == null ? "" : String(v)).trim();
const numero = (v: unknown) => { const n = typeof v === "number" ? v : Number(String(v ?? "").replace(/\./g, "").replace(",", ".")); return Number.isFinite(n) ? n : 0; };
const numONulo = (v: unknown) => (v === "" || v == null ? null : numero(v));

// ---- Archivo ----
async function hijosXlsx(h: H, ruta: string) {
  try {
    return ((await h.graph(h.at, `/me/drive/root:/${h.enc(ruta)}:/children?$top=200&$select=id,name,file,webUrl,lastModifiedDateTime`))?.value || [])
      .filter((x: any) => x.file && /\.xlsx$/i.test(x.name));
  } catch (_) { return []; }
}
// desde: al pasar el encargo a obra, el PPTO OBRA nace como copia del PPTO DISEÑO (el de diseño se queda como está)
// Cada fase en su carpeta (Andrés, 30 dic 2026): PRESUPUESTO/FASE DISEÑO y PRESUPUESTO/FASE OBRA, con su Excel, sus PDF y su
// carpeta interna ZL_PUBLICACION INTERNA. FASE OBRA se crea solo al crear el PPTO OBRA. Lo suelto en PRESUPUESTO (de antes) se sigue leyendo.
export const FASE = (t: Tipo) => (t === "diseno" ? "FASE DISEÑO" : "FASE OBRA");
export const carpetaFase = (base: string, t: Tipo) => `${base}/PRESUPUESTO/${FASE(t)}`;
async function excelDeFase(h: H, base: string, t: Tipo) {
  const orden = (l: any[]) => l.filter((x: any) => esInterno(x.name, t)).sort((a: any, b: any) => (b.lastModifiedDateTime > a.lastModifiedDateTime ? 1 : -1));
  const enFase = orden(await hijosXlsx(h, carpetaFase(base, t)))[0];
  if (enFase) return { item: enFase, carpeta: carpetaFase(base, t) };
  const suelto = orden(await hijosXlsx(h, `${base}/PRESUPUESTO`))[0];
  return suelto ? { item: suelto, carpeta: `${base}/PRESUPUESTO` } : null;
}
export async function excelPresupuesto(h: H, encargoId: string, crear: boolean, tipo: Tipo = "obra", desde: Tipo | null = null) {
  const base = await h.baseEncargo(encargoId);
  const hay = await excelDeFase(h, base, tipo);
  if (hay) return { item: hay.item, base, carpeta: hay.carpeta, fase: carpetaFase(base, tipo), nuevo: false };
  if (!crear) return null;
  await h.asegurarCarpeta(h.at, base);   // encargo sin carpeta todavía: se crea la base, su PRESUPUESTO y la carpeta de la fase
  await h.asegurarCarpeta(h.at, `${base}/PRESUPUESTO`);
  const carpeta = carpetaFase(base, tipo);
  await h.asegurarCarpeta(h.at, carpeta);
  const origen = desde && desde !== tipo ? (await excelDeFase(h, base, desde))?.item || null : null;
  const pl = origen || await plantillaPresupuesto(h);
  if (!pl) throw new Error(`No encontré la plantilla ${PLANTILLA_PPTO} en REG  I  GESTION DOCUMENTAL.`);
  const bin = await fetch(`https://graph.microsoft.com/v1.0/me/drive/items/${pl.id}/content`, { headers: { Authorization: `Bearer ${h.at}` } });
  if (!bin.ok) throw new Error(`No se pudo leer ${origen ? "el " + SUFIJO(desde!) : "la plantilla " + pl.name}.`);
  const { data: e } = await h.admin.from("encargos").select("codigo,nombre").eq("id", encargoId).single();
  // Todo lo que genera el portal empieza con la fecha AAMMDD_ (Andrés, 31 dic 2026), también el Excel de trabajo.
  // Nombre: AAMMDD_REGPE_26018_PPTO DISEÑO_v01.xlsx, sin el nombre del proyecto (el código ya lo dice)
  const nombre = `${new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }).slice(2).replaceAll("-", "")}_${e?.codigo || "REGPE_2XXXX"}_${SUFIJO(tipo)}_v01.xlsx`.replace(/[\\/:*?"<>|#%]/g, " ").replace(/\s+/g, " ");
  const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${h.enc(`${carpeta}/${nombre}`)}:/content?@microsoft.graph.conflictBehavior=fail`, {
    method: "PUT", headers: { Authorization: `Bearer ${h.at}`, "Content-Type": "application/octet-stream" }, body: await bin.arrayBuffer(),
  });
  const d = await r.json(); if (!r.ok) throw new Error(d?.error?.message || "No se pudo crear el Excel del presupuesto.");
  if (!origen) await llenarDatos(h, d.id, encargoId);   // la copia del de diseño ya trae los datos del encargo
  // PPTO OBRA nace del de diseño con el estimado igual y lo real en blanco para llenarlo en obra (Andrés, 28 dic 2026):
  // se borran cantidad y valor real, estado, observación y soporte (P, Q, T, U, V); R y S son fórmulas y quedan
  else await sesion(h, d.id, true, async (g) => {
    await asegurarEjecutado(g);
    for (const cols of ["P", "Q", "T", "U", "V"]) await g(`${hoja("PRESUPUESTO")}/range(address='${cols}${FILA0}:${cols}${FILA1}')/clear`, { method: "POST", body: JSON.stringify({ applyTo: "Contents" }) });
  });
  return { item: d, base, carpeta, fase: carpeta, nuevo: true, copia: !!origen };
}

async function sesion<T>(h: H, itemId: string, persistir: boolean, fn: (g: (ruta: string, init?: RequestInit) => Promise<any>) => Promise<T>) {
  let ses: any = null;
  for (let i = 0; i < 4 && !ses; i++) {
    try { ses = await h.graph(h.at, `/me/drive/items/${itemId}/workbook/createSession`, { method: "POST", body: JSON.stringify({ persistChanges: persistir }) }); }
    catch (err) { if (i === 3) throw err; await new Promise((r) => setTimeout(r, 1500 * (i + 1))); }   // un Excel recién subido tarda unos segundos en abrir
  }
  const hd = { "workbook-session-id": ses.id };
  const g = (ruta: string, init: RequestInit = {}) => h.graph(h.at, `/me/drive/items/${itemId}/workbook/${ruta}`, { ...init, headers: { ...hd, ...(init.headers || {}) } });
  try { return await fn(g); }
  finally { await h.graph(h.at, `/me/drive/items/${itemId}/workbook/closeSession`, { method: "POST", headers: hd, body: "{}" }).catch(() => {}); }
}
const leerRango = async (g: any, nh: string, dir: string, campo = "values") => (await g(`${hoja(nh)}/range(address='${dir}')?$select=${campo}`))?.[campo] || [];
const ponerRango = (g: any, nh: string, dir: string, values: unknown[][]) => g(`${hoja(nh)}/range(address='${dir}')`, { method: "PATCH", body: JSON.stringify({ values }) });

// Datos del encargo en la hoja DATOS (al crear el Excel): lo que tenga el portal; lo demás queda como en la plantilla
async function llenarDatos(h: H, itemId: string, encargoId: string) {
  const { data: e } = await h.admin.from("encargos").select("codigo,nombre,ciudad,direccion,area_m2,duracion_dias,servicios,cliente:clientes(nombre,email,telefono)").eq("id", encargoId).single();
  const cli = (e as any)?.cliente || {};
  const serv = Array.isArray(e?.servicios) ? e.servicios.map((s: any) => typeof s === "string" ? s : s?.nombre).filter(Boolean).join(" · ") : txt(e?.servicios);
  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }).replaceAll("-", " ");
  const contacto = [cli.email, cli.telefono].filter(Boolean).join(" · ");
  const vals: [string, unknown][] = [
    ["B4", e?.codigo || "REGPE_2XXXX"], ["B5", e?.nombre || ""], ["B7", cli.nombre || ""], ["B11", hoy],
  ];
  if (serv) vals.push(["B6", serv]);
  if (contacto) vals.push(["B8", contacto]);
  if (e?.ciudad || e?.direccion) vals.push(["B9", e?.ciudad || e?.direccion]);
  if (e?.area_m2) vals.push(["B10", Number(e.area_m2)]);
  if (e?.duracion_dias) vals.push(["B15", Number(e.duracion_dias)]);
  await sesion(h, itemId, true, async (g) => { for (const [c, v] of vals) await ponerRango(g, "DATOS", `${c}:${c}`, [[v]]); await asegurarEjecutado(g); });
}

// ---- Columnas de ejecutado (P a V) en la hoja PRESUPUESTO: se agregan solas a los Excel que no las tienen ----
async function asegurarEjecutado(g: any) {
  const cab = await leerRango(g, "PRESUPUESTO", "P10:V10");
  if (txt(cab[0]?.[0]).toUpperCase() === EJ_CAB[0]) return await asegurarContratista(g);
  const N = "PRESUPUESTO";
  await ponerRango(g, N, "P3:P3", [["EJECUTADO EN OBRA · se llena en el portal o aquí mismo (solo cantidad, valor real, estado, observación y soporte)"]]);
  await ponerRango(g, N, "P10:V10", [EJ_CAB]);
  const fR = (r: number) => `=IF(AND(P${r}="",T${r}<>"NO EJECUTADO"),"",IF(T${r}="NO EJECUTADO",0,N(P${r}))*IF(Q${r}="",N(H${r}),Q${r}))`;
  const fS = (r: number) => `=IF(R${r}="","",R${r}-N(I${r}))`;
  const filas = Array.from({ length: NFILAS }, (_, i) => FILA0 + i);
  await g(`${hoja(N)}/range(address='R${FILA0}:S${FILA1}')`, { method: "PATCH", body: JSON.stringify({ formulas: filas.map((r) => [fR(r), fS(r)]) }) });
  await g(`${hoja(N)}/range(address='P4:Q7')`, { method: "PATCH", body: JSON.stringify({ formulas: [
    ["Total ejecutado (directo)", `=SUM(R${FILA0}:R${FILA1})`],
    ["Diferencia en lo registrado", `=SUM(S${FILA0}:S${FILA1})`],
    ["Actividades registradas", `=SUMPRODUCT(ISNUMBER(G${FILA0}:G${FILA1})*(G${FILA0}:G${FILA1}>0)*(R${FILA0}:R${FILA1}<>""))`],
    ["Por validar", `=COUNTIF(T${FILA0}:T${FILA1},"VALIDAR*")`],
  ] }) });
  // Formato: encabezado como el de la tabla, cifras en pesos y anchos legibles
  const fondo = await g(`${hoja(N)}/range(address='K10')/format/fill`).catch(() => null);
  const letra = await g(`${hoja(N)}/range(address='K10')/format/font`).catch(() => null);
  if (fondo?.color) await g(`${hoja(N)}/range(address='P10:V10')/format/fill`, { method: "PATCH", body: JSON.stringify({ color: fondo.color }) }).catch(() => {});
  await g(`${hoja(N)}/range(address='P10:V10')/format/font`, { method: "PATCH", body: JSON.stringify({ bold: true, ...(letra?.color ? { color: letra.color } : {}), ...(letra?.name ? { name: letra.name } : {}) }) }).catch(() => {});
  await g(`${hoja(N)}/range(address='P3:P7')/format/font`, { method: "PATCH", body: JSON.stringify({ bold: true }) }).catch(() => {});
  await g(`${hoja(N)}/range(address='Q4:Q5')`, { method: "PATCH", body: JSON.stringify({ numberFormat: [["#,##0"], ["#,##0"]] }) }).catch(() => {});
  await g(`${hoja(N)}/range(address='Q${FILA0}:S${FILA1}')`, { method: "PATCH", body: JSON.stringify({ numberFormat: filas.map(() => ["#,##0", "#,##0", "#,##0"]) }) }).catch(() => {});
  for (const [c, w] of [["P", 80], ["Q", 95], ["R", 100], ["S", 95], ["T", 140], ["U", 220], ["V", 220]] as [string, number][])
    await g(`${hoja(N)}/range(address='${c}:${c}')/format`, { method: "PATCH", body: JSON.stringify({ columnWidth: w }) }).catch(() => {});
  // Lista de estados en T (si Excel la acepta por este medio; si no, el portal igual escribe uno de los cuatro textos)
  await g(`${hoja(N)}/range(address='T${FILA0}:T${FILA1}')/dataValidation`, { method: "PATCH", body: JSON.stringify({
    rule: { list: { inCellDropDown: true, source: EJ_ESTADOS.map(([, t]) => t).join(",") } }, ignoreBlanks: true }) }).catch(() => {});
  await asegurarContratista(g);
  return true;
}

// ---- Costo del contratista (W a Y) en la hoja PRESUPUESTO: se agrega solo a los Excel y a la plantilla que no lo tienen ----
async function asegurarContratista(g: any) {
  const cab = await leerRango(g, "PRESUPUESTO", "W10:W10");
  if (txt(cab[0]?.[0]).toUpperCase() === CO_CAB[0]) return false;
  const N = "PRESUPUESTO";
  await ponerRango(g, N, "W3:W3", [["COSTO DEL CONTRATISTA · el valor unitario que cobra el contratista; costo y margen se calculan solos. El cliente no lo ve."]]);
  await ponerRango(g, N, "W10:Y10", [CO_CAB]);
  const filas = Array.from({ length: NFILAS }, (_, i) => FILA0 + i);
  await g(`${hoja(N)}/range(address='X${FILA0}:Y${FILA1}')`, { method: "PATCH", body: JSON.stringify({ formulas: filas.map((r) => [
    `=IF(W${r}="","",N(G${r})*W${r})`, `=IF(X${r}="","",N(I${r})-X${r})`]) }) });
  await g(`${hoja(N)}/range(address='W4:X5')`, { method: "PATCH", body: JSON.stringify({ formulas: [
    ["Costo de contratistas", `=SUM(X${FILA0}:X${FILA1})`],
    ["Margen sobre contratistas", `=SUM(Y${FILA0}:Y${FILA1})`],
  ] }) });
  const fondo = await g(`${hoja(N)}/range(address='K10')/format/fill`).catch(() => null);
  const letra = await g(`${hoja(N)}/range(address='K10')/format/font`).catch(() => null);
  if (fondo?.color) await g(`${hoja(N)}/range(address='W10:Y10')/format/fill`, { method: "PATCH", body: JSON.stringify({ color: fondo.color }) }).catch(() => {});
  await g(`${hoja(N)}/range(address='W10:Y10')/format/font`, { method: "PATCH", body: JSON.stringify({ bold: true, ...(letra?.color ? { color: letra.color } : {}), ...(letra?.name ? { name: letra.name } : {}) }) }).catch(() => {});
  await g(`${hoja(N)}/range(address='W4:W5')/format/font`, { method: "PATCH", body: JSON.stringify({ bold: true }) }).catch(() => {});
  await g(`${hoja(N)}/range(address='X4:X5')`, { method: "PATCH", body: JSON.stringify({ numberFormat: [["#,##0"], ["#,##0"]] }) }).catch(() => {});
  await g(`${hoja(N)}/range(address='W${FILA0}:Y${FILA1}')`, { method: "PATCH", body: JSON.stringify({ numberFormat: filas.map(() => ["#,##0", "#,##0", "#,##0"]) }) }).catch(() => {});
  for (const [c, w] of [["W", 120], ["X", 110], ["Y", 100]] as [string, number][])
    await g(`${hoja(N)}/range(address='${c}:${c}')/format`, { method: "PATCH", body: JSON.stringify({ columnWidth: w }) }).catch(() => {});
  return true;
}
const ejDeFila = (r: unknown[]) => {
  // r = columnas P..V de una fila
  const vacio = [0, 1, 4, 5, 6].every((i) => txt(r[i]) === "");
  if (vacio) return null;
  return { cant_ejec: numONulo(r[0]), valor_unit_ejec: numONulo(r[1]), valor_ejec: numONulo(r[2]), estado: estadoDeTexto(txt(r[4])), observacion: txt(r[5]), soporte: txt(r[6]) };
};
const firmaEj = (x: any) => !x ? "" : [x.cant_ejec ?? "", x.valor_unit_ejec ?? "", x.estado && x.estado !== "sin_registrar" ? x.estado : "", txt(x.observacion), txt(x.soporte)]
  .map((v) => typeof v === "number" ? String(Math.round(v * 1000) / 1000) : String(v)).join("|");

// ---- APU: cada bloque empieza en la fila con el código (A) y trae insumos de materia prima y mano de obra ----
function bloquesApu(nh: string, filas: unknown[][], formulas?: unknown[][]) {
  const out: any[] = [];
  let capitulo = "";
  for (let i = 0; i < filas.length; i++) {
    const a = txt(filas[i][0]);
    if (CAP.test(a) && txt(filas[i][1])) { capitulo = `${a} ${txt(filas[i][1])}`; continue; }
    if (!COD.test(a)) continue;
    const b: any = { hoja: nh, fila: i + 1, codigo: a, descripcion: txt(filas[i][1]), unidad: txt(filas[i][3]), costo: numero(filas[i][4]), capitulo, mp: [], mo: [] };
    let modo = "";
    for (let j = i + 1; j < filas.length; j++) {
      const x = txt(filas[j][0]);
      if (COD.test(x) || (CAP.test(x) && txt(filas[j][1]))) break;
      if (/^materia prima/i.test(x)) { modo = "mp"; continue; }
      if (/^mano de obra/i.test(x)) { modo = "mo"; continue; }
      if (/^costo total materia/i.test(x)) { b.total_mp = numero(filas[j][5]); b.fila_tmp = j + 1; modo = ""; continue; }
      if (/^costo total mano/i.test(x)) { b.total_mo = numero(filas[j][5]); b.fila_tmo = j + 1; modo = ""; continue; }
      if (/^ajuste/i.test(x)) { b.ajuste = numero(filas[j][5]); b.fila_fin = j + 1; continue; }
      if (modo && /^[a-z]\.$/i.test(x)) {
        b[modo].push({ fila: j + 1, letra: x, insumo: txt(filas[j][1]), unidad: txt(filas[j][2]) === "x" ? "" : txt(filas[j][2]), coef: numero(filas[j][3]), precio: numero(filas[j][4]), total: numero(filas[j][5]) });
      }
    }
    if (formulas) b.costo_formula = txt(formulas[i]?.[4]);
    out.push(b);
  }
  return out;
}

const COND_LIBRES = [18, 19, 20, 26, 27, 28];
const HOJAS_CLIENTE = ["CLIENTE CAPITULOS", "CLIENTE ESPACIOS"];
const UNIDADES_BASE = [["Un", "Unidad", "Cantidad"], ["Gl", "Global", "Cantidad"], ["Jgo", "Juego", "Cantidad"], ["Paso", "Paso", "Cantidad"],
  ["Ml", "Metro lineal", "Longitud"], ["M2", "Metro cuadrado", "Área"], ["M3", "Metro cúbico", "Volumen"], ["Lt", "Litro", "Volumen"], ["Gal", "Galón", "Volumen"],
  ["Kg", "Kilogramo", "Peso"], ["Vj", "Viaje", "Transporte"], ["Hr", "Hora", "Tiempo"], ["Día", "Día", "Tiempo"], ["Mes", "Mes", "Tiempo"],
  ["OF", "Oficial", "Mano de obra"], ["AY", "Ayudante", "Mano de obra"]].map(([codigo, nombre, clase]) => ({ codigo, nombre, clase }));

// ---- Lectura completa ----
let plantillaLista = false;
export async function leerPresupuesto(h: H, encargoId: string, tipo: Tipo = "obra") {
  const x = await excelPresupuesto(h, encargoId, false, tipo);
  if (!x) return { archivo: null };
  let P = await sesion(h, x.item.id, false, (g) => leerTodo(g, x.item));
  if (!P.ejecutado_columnas) {
    // Excel de antes: se le agregan las columnas de ejecutado y se pasa allí lo que estaba guardado en la base del portal
    const { data: viejos } = await h.admin.from("presupuesto_ejecutado").select("*").eq("encargo_id", encargoId);
    P = await sesion(h, x.item.id, true, async (g) => {
      await asegurarEjecutado(g);
      if (viejos?.length) {
        const ad = await leerRango(g, "PRESUPUESTO", `A${FILA0}:D${FILA1}`);
        const PQ: unknown[][] = ad.map(() => ["", ""]), TV: unknown[][] = ad.map(() => ["", "", ""]);
        const usados = new Set<number>();
        for (const v of viejos) {
          let i = ad.findIndex((r: unknown[], k: number) => !usados.has(k) && txt(r[0]) === txt(v.item) && txt(r[3]) === txt(v.espacio));
          if (i < 0) i = ad.findIndex((r: unknown[], k: number) => !usados.has(k) && txt(r[0]) === txt(v.item) && !txt(v.espacio));
          if (i < 0) continue;
          usados.add(i);
          PQ[i] = [v.cant_ejec ?? (v.estado === "no_ejecutado" ? 0 : ""), v.valor_unit_ejec ?? ""];
          TV[i] = [textoDeEstado(v.estado), v.observacion || "", v.soporte || ""];
        }
        await ponerRango(g, "PRESUPUESTO", `P${FILA0}:Q${FILA1}`, PQ);
        await ponerRango(g, "PRESUPUESTO", `T${FILA0}:V${FILA1}`, TV);
      }
      return await leerTodo(g, x.item);
    });
    if (viejos?.length && P.ejecutado_columnas) await h.admin.from("presupuesto_ejecutado").delete().eq("encargo_id", encargoId);
  }
  // Excel con ejecutado pero sin el costo del contratista: se le agregan W a Y
  if (P.ejecutado_columnas && !P.contratista_columnas) P = await sesion(h, x.item.id, true, async (g) => { await asegurarContratista(g); return await leerTodo(g, x.item); });
  // La plantilla de REG  I  GESTION DOCUMENTAL también lleva las columnas, para los presupuestos nuevos
  if (!plantillaLista) {
    try {
      const pl = await plantillaPresupuesto(h);
      if (pl?.id) await sesion(h, pl.id, true, (g) => asegurarEjecutado(g));
      plantillaLista = true;
    } catch (_) { /* se intenta en la próxima lectura */ }
  }
  if (P?.archivo) P.archivo.ruta = `${x.carpeta.slice(x.base.length + 1)}/${x.item.name}`;   // dentro de la carpeta del encargo (PRESUPUESTO/FASE …/)
  return P;
}
async function leerTodo(g: any, item: any) {
  const [datos, filas, caps, esps, cierre, unids, cabEj, conds, ...apus] = await Promise.all([
    leerRango(g, "DATOS", "A4:B21"),
    leerRango(g, "PRESUPUESTO", `A${FILA0}:Y${FILA1}`),
    leerRango(g, "LISTAS", "A5:J54"),
    leerRango(g, "LISTAS", "L5:R34"),
    leerRango(g, "LISTAS", "T5:V12"),
    leerRango(g, "LISTAS", "AC5:AE34").catch(() => []),
    leerRango(g, "PRESUPUESTO", "P10:W10").catch(() => []),
    leerRango(g, "CLIENTE CAPITULOS", "C18:C28").catch(() => []),
    ...HOJAS_APU.map((n) => g(`${hoja(n)}/usedRange(valuesOnly=true)?$select=values`).then((r: any) => r?.values || []).catch(() => [])),
  ]);
  const ejecutado_columnas = txt(cabEj[0]?.[0]).toUpperCase() === EJ_CAB[0];
  const contratista_columnas = txt(cabEj[0]?.[7]).toUpperCase() === CO_CAB[0];
  const d: Record<string, unknown> = {};
  datos.forEach((r: unknown[], i: number) => { const k = DATOS_EDITABLES[`B${4 + i}`]; if (k) d[k] = r[1]; });
  const items = filas.map((r: unknown[], i: number) => ({
    fila: FILA0 + i, item: txt(r[0]), grupo: txt(r[1]), capitulo: txt(r[2]), espacio: txt(r[3]), descripcion: txt(r[4]), unidad: txt(r[5]),
    cant: r[6] === "" || r[6] == null ? null : numero(r[6]), unitario: numero(r[7]), total: numero(r[8]), contratista: txt(r[9]), obs: txt(r[10]),
    ej: ejecutado_columnas ? ejDeFila(r.slice(15, 22)) : null,
    costo_unit: contratista_columnas ? numONulo(r[22]) : null,
  })).filter((r: any) => r.item || r.cant != null);
  const capitulos = caps.filter((r: unknown[]) => txt(r[0])).map((r: unknown[]) => ({ fila: 5 + caps.indexOf(r), codigo: txt(r[0]), nombre: txt(r[1]), titulo: txt(r[2]), grupo: txt(r[3]), items: numero(r[4]), subtotal: numero(r[9]) }));
  const filasLibresCap = caps.map((r: unknown[], i: number) => (txt(r[0]) ? 0 : 5 + i)).filter(Boolean);
  const espacios = esps.filter((r: unknown[]) => txt(r[0])).map((r: unknown[]) => ({ nombre: txt(r[0]), items: numero(r[1]), subtotal: numero(r[6]) }));
  const totales = cierre.filter((r: unknown[]) => txt(r[1])).map((r: unknown[]) => ({ tipo: txt(r[0]), texto: txt(r[1]), valor: numero(r[2]) }));
  // Unidades: lista editable de LISTAS (AC unidad, AD nombre, AE clase); los presupuestos creados antes usan la lista base
  let unidades = (unids || []).filter((r: unknown[]) => txt(r[0])).map((r: unknown[]) => ({ codigo: txt(r[0]), nombre: txt(r[1]), clase: txt(r[2]) || "Otras" }));
  if (!unidades.length) unidades = UNIDADES_BASE;
  const apu = apus.flatMap((f: unknown[][], i: number) => bloquesApu(HOJAS_APU[i], f));
  const val = (t: RegExp) => totales.find((x: any) => t.test(x.texto))?.valor || 0;
  // Condiciones del documento (hojas CLIENTE): técnicas C18:C20 y comerciales C23:C28. Validez, tiempo y plan de pagos (C23:C25)
  // salen de DATOS y se cambian en esos datos; las demás líneas se escriben aquí.
  const cond = (f: number) => ({ fila: f, texto: txt(conds[f - 18]?.[0]), editable: COND_LIBRES.includes(f) });
  const condiciones = { tecnicas: [18, 19, 20].map(cond), comerciales: [23, 24, 25, 26, 27, 28].map(cond) };
  return {
    archivo: { id: item.id, nombre: item.name, web: item.webUrl, fecha: item.lastModifiedDateTime },
    datos: d, items, capitulos, espacios, totales, apu, unidades, condiciones, filas_libres_capitulo: filasLibresCap, ejecutado_columnas, contratista_columnas,
    resumen: { directos: val(/directos/i), indirectos: val(/indirectos/i), capitulos: val(/^total cap/i), total: val(/total del encargo/i),
      con_cantidad: items.filter((r: any) => (r.cant || 0) > 0).length, libres: NFILAS - filas.filter((r: unknown[]) => txt(r[0])).length },
  };
}

// ---- Guardar: ítems (en su misma fila), datos, APU editados, APU y capítulos nuevos, ejecutado de un ítem ----
export async function guardarPresupuesto(h: H, encargoId: string, b: any) {
  const x = await excelPresupuesto(h, encargoId, false, tipoDe(b?.tipo));
  if (!x) throw new Error("Este encargo todavía no tiene presupuesto.");
  return await sesion(h, x.item.id, true, async (g) => {
    const conEj = txt((await leerRango(g, "PRESUPUESTO", "P10:P10"))[0]?.[0]).toUpperCase() === EJ_CAB[0];
    // 1. Ítems: el portal manda la fila de cada ítem (las nuevas sin fila van a las primeras filas libres)
    if (Array.isArray(b.items)) {
      const actual = await leerRango(g, "PRESUPUESTO", `A${FILA0}:G${FILA1}`);
      const A = actual.map((r: unknown[]) => [r[0] ?? ""]), D = actual.map((r: unknown[]) => [r[3] ?? ""]), G = actual.map((r: unknown[]) => [r[6] ?? ""]);
      const nuevos: any[] = [], sinApu: any[] = [], limpiar: number[] = [];
      for (const it of b.items) {
        const f = Number(it.fila);
        if (f >= FILA0 && f <= FILA1) {
          const i = f - FILA0;
          if (it.antes != null && txt(A[i][0]) !== txt(it.antes)) throw new Error(`El ítem ${it.antes} ya no está en la fila ${f} del Excel (lo movieron a mano). Vuelve a cargar el presupuesto.`);
          if (it.borrar) { A[i] = [""]; D[i] = [""]; G[i] = [""]; limpiar.push(i); continue; }
          A[i] = [txt(it.item)]; D[i] = [txt(it.espacio)]; G[i] = [it.cant === "" || it.cant == null ? "" : numero(it.cant)];
        } else if (!it.borrar && it.sin_apu) sinApu.push(it);
        else if (!it.borrar && txt(it.item)) nuevos.push(it);
      }
      for (const it of nuevos) {
        const i = A.findIndex((r: unknown[]) => !txt(r[0]));
        if (i < 0) throw new Error(`La hoja PRESUPUESTO tiene ${NFILAS} filas y ya están todas ocupadas.`);
        A[i] = [txt(it.item)]; D[i] = [txt(it.espacio)]; G[i] = [it.cant === "" || it.cant == null ? "" : numero(it.cant)]; limpiar.push(i);
      }
      // Ítems sin APU: van a las últimas filas libres (al final del Excel), con código «capítulo-S1», «capítulo-S2»…
      const conValores: { i: number; it: any }[] = [];
      for (const it of sinApu) {
        if (!CAP.test(txt(it.cap)) || !txt(it.descripcion) || !(numero(it.unitario) > 0)) throw new Error("El ítem sin APU necesita capítulo, descripción y valor unitario.");
        let i = -1; for (let k = A.length - 1; k >= 0; k--) if (!txt(A[k][0])) { i = k; break; }
        if (i < 0) throw new Error(`La hoja PRESUPUESTO tiene ${NFILAS} filas y ya están todas ocupadas.`);
        const pre = `${txt(it.cap)}-S`, usados = A.map((r: unknown[]) => txt(r[0])).filter((c: string) => c.startsWith(pre)).map((c: string) => Number(c.slice(pre.length)) || 0);
        A[i] = [`${pre}${Math.max(0, ...usados) + 1}`]; D[i] = [txt(it.espacio)]; G[i] = [it.cant === "" || it.cant == null ? "" : numero(it.cant)];
        limpiar.push(i); conValores.push({ i, it });
      }
      await ponerRango(g, "PRESUPUESTO", `A${FILA0}:A${FILA1}`, A);
      await ponerRango(g, "PRESUPUESTO", `D${FILA0}:D${FILA1}`, D);
      await ponerRango(g, "PRESUPUESTO", `G${FILA0}:G${FILA1}`, G);
      // Filas vaciadas o reusadas: vuelven las fórmulas de la plantilla; las de ítems sin APU llevan sus valores
      const propias = new Set(conValores.map((x) => x.i));
      for (const i of limpiar) if (!propias.has(i)) { const r = FILA0 + i; await ponerRango(g, "PRESUPUESTO", `E${r}:F${r}`, formulasFila(r)); await ponerRango(g, "PRESUPUESTO", `H${r}:H${r}`, formulaPrecio(r)); }
      for (const { i, it } of conValores) { const r = FILA0 + i; await ponerRango(g, "PRESUPUESTO", `E${r}:F${r}`, [[txt(it.descripcion), txt(it.unidad)]]); await ponerRango(g, "PRESUPUESTO", `H${r}:H${r}`, [[numero(it.unitario)]]); }
      // Una fila que se vacía o se reusa para un ítem nuevo no se queda con el ejecutado del ítem anterior
      if (conEj) for (const i of limpiar) { const r = FILA0 + i; await ponerRango(g, "PRESUPUESTO", `P${r}:Q${r}`, [["", ""]]); await ponerRango(g, "PRESUPUESTO", `T${r}:V${r}`, [["", "", ""]]); 
      const conCo = txt((await leerRango(g, "PRESUPUESTO", "W10:W10"))[0]?.[0]).toUpperCase() === CO_CAB[0];
      if (conCo) for (const i of limpiar) { const r = FILA0 + i; await ponerRango(g, "PRESUPUESTO", `W${r}:W${r}`, [[""]]); }
    }
    }
    // 2. Datos y condiciones
    if (b.datos && typeof b.datos === "object") {
      const inv = Object.fromEntries(Object.entries(DATOS_EDITABLES).map(([c, k]) => [k, c]));
      for (const [k, v] of Object.entries(b.datos)) {
        const c = inv[k]; if (!c) continue;
        const pct = ["administracion", "utilidad", "iva"].includes(k);
        const valor = pct ? numero(v) / (numero(v) > 1 ? 100 : 1) : ["area", "validez", "tiempo"].includes(k) && txt(v) !== "" && Number.isFinite(numero(v)) ? numero(v) : txt(v);
        await ponerRango(g, "DATOS", `${c}:${c}`, [[valor]]);
      }
    }
    // 3. Capítulo nuevo en una fila libre de LISTAS (código, nombre y grupo; lo demás se calcula)
    if (b.capitulo_nuevo) {
      const c = b.capitulo_nuevo;
      if (!CAP.test(txt(c.codigo)) || !txt(c.nombre)) throw new Error("El capítulo necesita un código como 2.15 y un nombre.");
      const caps = await leerRango(g, "LISTAS", "A5:D54");
      if (caps.some((r: unknown[]) => txt(r[0]) === txt(c.codigo))) throw new Error(`Ya existe el capítulo ${c.codigo}.`);
      const i = caps.findIndex((r: unknown[]) => !txt(r[0]));
      if (i < 0) throw new Error("La lista de capítulos (50 filas) está llena.");
      await ponerRango(g, "LISTAS", `A${5 + i}:B${5 + i}`, [[txt(c.codigo), txt(c.nombre)]]);
      await ponerRango(g, "LISTAS", `D${5 + i}:D${5 + i}`, [[txt(c.grupo) || "OBRA CIVIL"]]);
    }
    // 4. APU editados: encabezado (descripción y unidad) e insumos (insumo, unidad, cantidad, precio). Las fórmulas no se tocan.
    for (const a of Array.isArray(b.apu) ? b.apu : []) {
      if (!HOJAS_APU.includes(a.hoja)) continue;
      const fila = Number(a.fila);
      const cab = await leerRango(g, a.hoja, `A${fila}:A${fila}`);
      if (txt(cab[0]?.[0]) !== txt(a.codigo)) throw new Error(`El APU ${a.codigo} cambió de lugar en el Excel; vuelve a cargar el presupuesto.`);
      if (a.descripcion != null) await ponerRango(g, a.hoja, `B${fila}:B${fila}`, [[txt(a.descripcion)]]);
      if (a.unidad != null) await ponerRango(g, a.hoja, `D${fila}:D${fila}`, [[txt(a.unidad)]]);
      for (const s of [...(a.mp || []), ...(a.mo || [])]) {
        const f = Number(s.fila); if (!(f > fila && f < fila + 40)) continue;
        await ponerRango(g, a.hoja, `B${f}:E${f}`, [[txt(s.insumo), txt(s.unidad) || "x", numero(s.coef), numero(s.precio)]]);
      }
    }
    // 5. APU nuevo: bloque completo al final de su hoja, con las mismas fórmulas de la plantilla
    if (b.apu_nuevo) await apuNuevo(g, b.apu_nuevo);
    // 7. Edición completa desde el portal (lo que antes solo se hacía en el Excel)
    await edicionCompleta(g, b);
    // 6. Ejecutado de un ítem: solo sus celdas P, Q, T, U y V. Si en el Excel alguien cambió ese ítem desde que el portal lo leyó,
    //    no se escribe encima: se devuelve lo que hay en el Excel para que la persona decida.
    let conflicto: any = null;
    if (b.ejecutado) {
      const e = b.ejecutado;
      if (!conEj) await asegurarEjecutado(g);
      let f = Number(e.fila);
      const fila0 = f >= FILA0 && f <= FILA1 ? (await leerRango(g, "PRESUPUESTO", `A${f}:D${f}`))[0] || [] : [];
      if (!(txt(fila0[0]) === txt(e.item) && txt(fila0[3]) === txt(e.espacio))) {
        const ad = await leerRango(g, "PRESUPUESTO", `A${FILA0}:D${FILA1}`);
        const i = ad.findIndex((r: unknown[]) => txt(r[0]) === txt(e.item) && txt(r[3]) === txt(e.espacio));
        if (i < 0) throw new Error(`No encontré el ítem ${e.item} (${e.espacio || "sin espacio"}) en el Excel; vuelve a cargar el presupuesto.`);
        f = FILA0 + i;
      }
      const ahora = ejDeFila((await leerRango(g, "PRESUPUESTO", `P${f}:V${f}`))[0] || []);
      if (firmaEj(ahora) !== firmaEj(e.antes)) conflicto = { item: e.item, espacio: e.espacio, excel: ahora, fila: f };
      else {
        const n = e.nuevo || {};
        const est = n.estado && n.estado !== "sin_registrar" ? textoDeEstado(n.estado) : "";
        await ponerRango(g, "PRESUPUESTO", `P${f}:Q${f}`, [[n.cant_ejec == null || n.cant_ejec === "" ? "" : numero(n.cant_ejec), n.valor_unit_ejec == null || n.valor_unit_ejec === "" ? "" : numero(n.valor_unit_ejec)]]);
        await ponerRango(g, "PRESUPUESTO", `T${f}:V${f}`, [[est, txt(n.observacion), txt(n.soporte)]]);
      }
    }
    const L: any = await leerTodo(g, x.item);
    if (conflicto) L.conflicto = conflicto;
    return L;
  });
}

// ---- Edición completa desde el portal: condiciones, capítulos, espacios, unidades y APU (borrar, agregar y quitar insumos) ----
async function edicionCompleta(g: any, b: any) {
  // Condiciones técnicas y comerciales del documento: se escriben igual en las dos hojas CLIENTE
  for (const c of Array.isArray(b.condiciones) ? b.condiciones : []) {
    const f = Number(c.fila); if (!COND_LIBRES.includes(f)) continue;
    for (const n of HOJAS_CLIENTE) await ponerRango(g, n, `C${f}:C${f}`, [[txt(c.texto)]]);
  }
  const items = () => leerRango(g, "PRESUPUESTO", `A${FILA0}:D${FILA1}`);
  // Capítulo: renombrar o borrar (solo si no tiene ítems ni APU)
  if (b.capitulo_editar) {
    const c = b.capitulo_editar, f = Number(c.fila);
    if (!(f >= 5 && f <= 54)) throw new Error("Capítulo no válido.");
    const r = (await leerRango(g, "LISTAS", `A${f}:A${f}`))[0] || [];
    if (txt(r[0]) !== txt(c.codigo)) throw new Error("La lista de capítulos cambió en el Excel; vuelve a cargar el presupuesto.");
    if (c.borrar) {
      if ((await items()).some((x: unknown[]) => txt(x[0]).startsWith(txt(c.codigo) + "-"))) throw new Error(`El capítulo ${c.codigo} tiene ítems en el presupuesto; quítalos primero.`);
      const usados = await Promise.all(HOJAS_APU.map((n) => g(`${hoja(n)}/usedRange(valuesOnly=true)?$select=values`).then((u: any) => u?.values || []).catch(() => [])));
      if (usados.some((v: unknown[][]) => v.some((x) => txt(x[0]).startsWith(txt(c.codigo) + "-")))) throw new Error(`El capítulo ${c.codigo} tiene APU; bórralos primero.`);
      await ponerRango(g, "LISTAS", `A${f}:B${f}`, [["", ""]]);
      await ponerRango(g, "LISTAS", `D${f}:D${f}`, [[""]]);
    } else {
      if (!txt(c.nombre)) throw new Error("El capítulo necesita un nombre.");
      await ponerRango(g, "LISTAS", `B${f}:B${f}`, [[txt(c.nombre)]]);
      if (c.grupo) await ponerRango(g, "LISTAS", `D${f}:D${f}`, [[txt(c.grupo)]]);
    }
  }
  // Tipo de espacio (LISTAS L5:L34): nuevo, renombrar (también en los ítems que lo usan) o borrar si nadie lo usa
  if (b.espacio) {
    const e = b.espacio, l = await leerRango(g, "LISTAS", "L5:L34");
    const nombres = l.map((r: unknown[]) => txt(r[0]));
    if (e.nuevo) {
      if (nombres.some((x: string) => x.toLowerCase() === txt(e.nombre).toLowerCase())) throw new Error(`Ya existe el espacio ${e.nombre}.`);
      const i = nombres.findIndex((x: string) => !x); if (i < 0) throw new Error("La lista de espacios (30 filas) está llena.");
      await ponerRango(g, "LISTAS", `L${5 + i}:L${5 + i}`, [[txt(e.nombre)]]);
    } else {
      const i = nombres.indexOf(txt(e.antes)); if (i < 0) throw new Error("La lista de espacios cambió en el Excel; vuelve a cargar el presupuesto.");
      const it = await items();
      const usan = it.map((r: unknown[], k: number) => txt(r[3]) === txt(e.antes) ? k : -1).filter((k: number) => k >= 0);
      if (e.borrar) {
        if (usan.length) throw new Error(`El espacio ${e.antes} lo usan ${usan.length} ítem(s); cámbialos primero.`);
        await ponerRango(g, "LISTAS", `L${5 + i}:L${5 + i}`, [[""]]);
      } else {
        if (!txt(e.nombre)) throw new Error("El espacio necesita un nombre.");
        await ponerRango(g, "LISTAS", `L${5 + i}:L${5 + i}`, [[txt(e.nombre)]]);
        for (const k of usan) await ponerRango(g, "PRESUPUESTO", `D${FILA0 + k}:D${FILA0 + k}`, [[txt(e.nombre)]]);
      }
    }
  }
  // Unidad (LISTAS AC5:AE34): nueva, cambiar nombre y clase, o borrar si ningún APU la usa
  if (b.unidad) {
    const u = b.unidad, l = await leerRango(g, "LISTAS", "AC5:AE34");
    const cods = l.map((r: unknown[]) => txt(r[0]));
    if (u.nuevo) {
      if (!txt(u.codigo)) throw new Error("La unidad necesita una abreviatura.");
      if (cods.some((x: string) => x.toLowerCase() === txt(u.codigo).toLowerCase())) throw new Error(`Ya existe la unidad ${u.codigo}.`);
      const i = cods.findIndex((x: string) => !x); if (i < 0) throw new Error("La lista de unidades (30 filas) está llena.");
      await ponerRango(g, "LISTAS", `AC${5 + i}:AE${5 + i}`, [[txt(u.codigo), txt(u.nombre), txt(u.clase) || "Otras"]]);
    } else {
      const i = cods.indexOf(txt(u.codigo)); if (i < 0) throw new Error("La lista de unidades cambió en el Excel; vuelve a cargar el presupuesto.");
      if (u.borrar) {
        const usados = await Promise.all(HOJAS_APU.map((n) => g(`${hoja(n)}/usedRange(valuesOnly=true)?$select=values`).then((x: any) => x?.values || []).catch(() => [])));
        if (usados.some((v: unknown[][]) => v.some((x) => txt(x[3]) === txt(u.codigo) || txt(x[2]) === txt(u.codigo)))) throw new Error(`La unidad ${u.codigo} se usa en algún APU; cámbiala primero.`);
        await ponerRango(g, "LISTAS", `AC${5 + i}:AE${5 + i}`, [["", "", ""]]);
      } else await ponerRango(g, "LISTAS", `AD${5 + i}:AE${5 + i}`, [[txt(u.nombre), txt(u.clase) || "Otras"]]);
    }
  }
  // APU: borrar (si ningún ítem lo usa) o agregar y quitar líneas de insumos, sin tope
  if (b.apu_op) {
    const o = b.apu_op;
    if (!HOJAS_APU.includes(o.hoja)) throw new Error("APU no válido.");
    const v = await g(`${hoja(o.hoja)}/usedRange(valuesOnly=true)?$select=values`).then((x: any) => x?.values || []);
    const blq = bloquesApu(o.hoja, v).find((x: any) => x.codigo === txt(o.codigo));
    if (!blq) throw new Error(`No encontré el APU ${o.codigo}; vuelve a cargar el presupuesto.`);
    const fila = (r: number) => `${hoja(o.hoja)}/range(address='${r}:${r}')`;
    if (o.accion === "borrar") {
      if ((await items()).some((x: unknown[]) => txt(x[0]) === blq.codigo)) throw new Error(`El APU ${blq.codigo} lo usa un ítem del presupuesto; quítalo primero.`);
      const fin = blq.fila_fin || blq.fila_tmo || blq.fila;
      const blanca = !txt(v[fin]?.[0]) && !txt(v[fin]?.[1]);   // la fila en blanco que separa los bloques también se va
      await g(`${hoja(o.hoja)}/range(address='${blq.fila}:${fin + (blanca ? 1 : 0)}')/delete`, { method: "POST", body: JSON.stringify({ shift: "Up" }) });
    } else if (o.accion === "agregar" || o.accion === "quitar") {
      const lineas = o.tipo === "mo" ? blq.mo : blq.mp;
      if (!lineas.length) throw new Error("Este APU no tiene líneas de ese tipo.");
      if (o.accion === "agregar") {
        // Se inserta dentro del rango de la suma (antes de la última línea), así el total la incluye solo
        if (lineas.length >= 26) throw new Error("Este APU ya tiene 26 líneas de ese tipo.");
        const ult = lineas[lineas.length - 1].fila;
        await g(`${fila(ult)}/insert`, { method: "POST", body: JSON.stringify({ shift: "Down" }) });
        const ins = o.insumo || {};
        await g(`${hoja(o.hoja)}/range(address='A${ult}:F${ult}')`, { method: "PATCH", body: JSON.stringify({ formulas: [["x.", txt(ins.insumo), txt(ins.unidad) || "x", numero(ins.coef), numero(ins.precio), `=(D${ult}*E${ult})`]] }) });
      } else {
        const f = Number(o.fila_insumo); if (!lineas.some((x: any) => x.fila === f)) throw new Error("Esa línea ya no está; vuelve a cargar el presupuesto.");
        if (lineas.length > 1) await g(`${fila(f)}/delete`, { method: "POST", body: JSON.stringify({ shift: "Up" }) });
        else await ponerRango(g, o.hoja, `B${f}:E${f}`, [["", "x", 0, 0]]);
      }
      // Letras a., b., c.… en orden después del cambio
      const v2 = await g(`${hoja(o.hoja)}/usedRange(valuesOnly=true)?$select=values`).then((x: any) => x?.values || []);
      const b2 = bloquesApu(o.hoja, v2).find((x: any) => x.codigo === blq.codigo);
      const l2 = (o.tipo === "mo" ? b2?.mo : b2?.mp) || [];
      for (let k = 0; k < l2.length; k++) {
        const letra = String.fromCharCode(97 + Math.min(k, 25)) + ".";
        if (l2[k].letra !== letra) await ponerRango(g, o.hoja, `A${l2[k].fila}:A${l2[k].fila}`, [[letra]]);
      }
    }
  }
}

async function apuNuevo(g: any, a: any) {
  const cap = txt(a.capitulo);
  if (!CAP.test(cap)) throw new Error("Elige el capítulo del APU nuevo.");
  if (!txt(a.descripcion)) throw new Error("El APU nuevo necesita una descripción.");
  // El capítulo tiene que existir en LISTAS (la única lista de capítulos): así el ítem siempre sale en el presupuesto por capítulos
  const caps = await leerRango(g, "LISTAS", "A5:D54");
  const grupo = txt(caps.find((r: unknown[]) => txt(r[0]) === cap)?.[3]).toUpperCase();
  if (!grupo) throw new Error(`El capítulo ${cap} no está en LISTAS. Créalo con «+ Capítulo nuevo…» al hacer el APU.`);
  // Hoja: la que ya tiene APU de ese capítulo; si no, por el grupo del capítulo
  const usados = await Promise.all(HOJAS_APU.map((n) => g(`${hoja(n)}/usedRange(valuesOnly=false)?$select=values,address,rowCount,rowIndex`).catch(() => null)));
  let k = usados.findIndex((u: any) => (u?.values || []).some((r: unknown[]) => txt(r[0]).startsWith(cap + "-")));
  if (k < 0) k = grupo.includes("ELECTR") ? 0 : grupo.includes("INDIREC") ? 2 : 1;
  const nh = HOJAS_APU[k], u = usados[k];
  const sufijos = HOJAS_APU.flatMap((_, j) => (usados[j]?.values || []).map((r: unknown[]) => txt(r[0])).filter((c: string) => c.startsWith(cap + "-")).map((c: string) => Number(c.split("-")[1]) || 0));
  const codigo = `${cap}-${(sufijos.length ? Math.max(...sufijos) : 0) + 1}`;
  const r = (u ? (u.rowIndex || 0) + (u.rowCount || 0) : 1) + 2;   // deja una fila en blanco después del último bloque
  const ins = (l: any[], i: number) => { const s = l?.[i] || {}; return [txt(s.insumo) || null, txt(s.unidad) || "x", numero(s.coef), numero(s.precio)]; };
  const letras = ["a.", "b.", "c.", "d.", "e."];
  const filas: unknown[][] = [
    [codigo, txt(a.descripcion), null, txt(a.unidad) || "Un", `=(F${r + 8}+F${r + 16}+F${r + 17})`, null],
    ["Materia Prima", null, null, null, null, null],
    ["Insumo", null, "Unidad", "Coeficiente", "$ Unitario", "$ Total"],
    ...letras.map((l, i) => { const v = ins(a.mp, i); return [l, v[0], v[1], v[2], v[3], `=(D${r + 3 + i}*E${r + 3 + i})`]; }),
    ["Costo Total Materia Prima", null, null, null, null, `=SUM(F${r + 3}:F${r + 7})`],
    ["Mano de Obra", null, null, null, null, null],
    ["Insumo", null, "Unidad", "Coeficiente", "$ Unitario", "$ Total"],
    ...letras.map((l, i) => { const v = ins(a.mo, i); return [l, v[0], v[1], v[2], v[3], `=(D${r + 11 + i}*E${r + 11 + i})`]; }),
    ["Costo Total Mano de Obra", null, null, null, null, `=SUM(F${r + 11}:F${r + 15})`],
    ["Ajuste a la Centena", null, null, null, null, `=((ROUNDUP((F${r + 8}+F${r + 16}),-2))-(F${r + 8}+F${r + 16}))`],
  ];
  await g(`${hoja(nh)}/range(address='A${r}:F${r + filas.length - 1}')`, { method: "PATCH", body: JSON.stringify({ formulas: filas.map((f) => f.map((v) => v ?? "")) }) });
  // Formato como los demás bloques: código en negrilla, títulos en negrilla y valores en pesos
  await g(`${hoja(nh)}/range(address='A${r}:F${r}')/format/font`, { method: "PATCH", body: JSON.stringify({ bold: true }) }).catch(() => {});
  for (const f of [r + 1, r + 9, r + 8, r + 16, r + 17]) await g(`${hoja(nh)}/range(address='A${f}:F${f}')/format/font`, { method: "PATCH", body: JSON.stringify({ bold: true }) }).catch(() => {});
  await g(`${hoja(nh)}/range(address='E${r}:F${r + filas.length - 1}')`, { method: "PATCH", body: JSON.stringify({ numberFormat: filas.map(() => ["#,##0", "#,##0"]) }) }).catch(() => {});
  return codigo;
}

// ---- Documentos visuales del presupuesto, armados en el portal (la hoja del portal con el membrete de regenerativo) ----
// publicacion 'cliente': PRESUPUESTO/FASE …/ (lo ve el cliente). 'interna': PRESUPUESTO/FASE …/ZL_PUBLICACION INTERNA/ (oculto al cliente).
// Cada una lleva fecha del día y versión siguiente (v01, v02…) por vista y por tipo de presupuesto.
const verDe = (n: string) => { const m = String(n || "").match(/_v(\d{1,3})(?:_INTERNO|_PUBLICACION (?:CLIENTE|INTERNA))?\.pdf$/i); return m ? Number(m[1]) : 0; };
const esInternoPdf = (n: string) => /(_INTERNO|_PUBLICACION INTERNA)\.pdf$/i.test(n || "");
const INTERNA = "ZL_PUBLICACION INTERNA";
const DOC_CLIENTE = "DOC _ CLIENTE";   // lo único de PRESUPUESTO que ve el cliente
// publicacion 'pdf_cliente' (Publicar cliente › Generar PDF): en ZL_PUBLICACION INTERNA de la fase, guardado pero sin cargarlo al portal.
// version: la del Excel guardado en el Drive (v01, v02…); con ella el PDF se guarda encima si ya existe esa versión.
export async function guardarPdfPresupuesto(h: H, encargoId: string, vista: string, tipo: Tipo, publicacion: string, base64: string, version = "") {
  const x = await excelPresupuesto(h, encargoId, false, tipo);
  if (!x) throw new Error("Este encargo todavía no tiene presupuesto.");
  if (!base64 || base64.length < 100) throw new Error("No llegó el PDF.");
  const interna = publicacion === "interna", enviado = publicacion === "enviado", oculto = interna || publicacion === "pdf_cliente";
  // Cliente cargado al portal: PRESUPUESTO/DOC _ CLIENTE. Enviado por correo: DOC _ ENV del encargo (Andrés, 31 dic 2026).
  // Interno y PDF del cliente sin cargar: ZL_PUBLICACION INTERNA de la fase.
  const carpeta = oculto ? `${x.fase}/${INTERNA}` : enviado ? `${x.base}/DOC _ ENV` : `${x.base}/PRESUPUESTO/${DOC_CLIENTE}`;
  await h.asegurarCarpeta(h.at, carpeta);
  const SUF = interna ? "_INTERNO" : "";
  const VISTA = vista === "espacios" ? "ESPACIOS" : "CAPITULOS";
  const { data: e } = await h.admin.from("encargos").select("codigo").eq("id", encargoId).single();
  // Sin el nombre del proyecto: AAMMDD_REGPE_26018_PPTO DISEÑO POR CAPITULOS_v01(_INTERNO).pdf
  const raiz = `${e?.codigo || "REGPE_2XXXX"}_${SUFIJO(tipo)} POR ${VISTA}`.replace(/[\\/:*?"<>|]/g, " ");
  const hijos = ((await h.graph(h.at, `/me/drive/root:/${h.enc(carpeta)}:/children?$top=200&$select=id,name,file`))?.value || [])
    .filter((f: any) => f.file && /\.pdf$/i.test(f.name) && f.name.toUpperCase().includes(`${SUFIJO(tipo)} POR ${VISTA}`) && (interna ? esInternoPdf(f.name) : !esInternoPdf(f.name)));
  const v = /^v\d{2,3}$/.test(version) ? version : `v${String(Math.max(0, ...hijos.map((f: any) => verDe(f.name))) + 1).padStart(2, "0")}`;
  const fecha = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }).slice(2).replaceAll("-", "");
  const nombre = `${fecha}_${raiz}_${v}${SUF}.pdf`;
  // La misma versión ya guardada (otro día u otra hora): se guarda encima, con el nombre de hoy, para que quede una sola por versión
  const misma = version && !enviado ? hijos.find((f: any) => verDe(f.name) === Number(v.slice(1))) : null;
  const bin = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const destino = misma ? `/me/drive/items/${misma.id}/content` : `/me/drive/root:/${h.enc(`${carpeta}/${nombre}`)}:/content?@microsoft.graph.conflictBehavior=rename`;
  const r = await fetch(`https://graph.microsoft.com/v1.0${destino}`, {
    method: "PUT", headers: { Authorization: `Bearer ${h.at}`, "Content-Type": "application/pdf" }, body: bin,
  });
  let d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d?.error?.message || "No se pudo guardar el PDF.");
  if (misma && misma.name !== nombre) d = await h.graph(h.at, `/me/drive/items/${misma.id}`, { method: "PATCH", body: JSON.stringify({ name: nombre }) }).catch(() => d);
  return { nombre: d.name || nombre, v, web: d.webUrl || "", publicacion: interna ? "interna" : enviado ? "enviado" : publicacion === "pdf_cliente" ? "pdf_cliente" : "cliente" };
}
// Lo publicado de este presupuesto, para verlo y descargarlo desde el portal (lo interno y lo del cliente)
export async function publicacionesPresupuesto(h: H, encargoId: string, tipo: Tipo) {
  const x = await excelPresupuesto(h, encargoId, false, tipo);
  if (!x) return { documentos: [] };
  const lee = async (c: string, pub: string) => ((await h.graph(h.at, `/me/drive/root:/${h.enc(c)}:/children?$top=200&$select=id,name,file,webUrl,lastModifiedDateTime`).catch(() => null))?.value || [])
    .filter((f: any) => f.file && /\.pdf$/i.test(f.name) && f.name.toUpperCase().includes(`${SUFIJO(tipo)} POR`))
    .map((f: any) => ({ id: f.id, nombre: f.name, web: f.webUrl, fecha: f.lastModifiedDateTime, publicacion: pub, vista: /ESPACIOS/i.test(f.name) ? "espacios" : "capitulos" }));
  const internas = (await lee(`${x.fase}/${INTERNA}`, "interna")).filter((f: any) => esInternoPdf(f.nombre));
  const documentos = [...internas, ...await lee(`${x.base}/PRESUPUESTO/${DOC_CLIENTE}`, "cliente"), ...await lee(x.fase, "cliente"), ...await lee(`${x.base}/PRESUPUESTO`, "cliente")]
    .sort((a: any, b: any) => (a.fecha < b.fecha ? 1 : -1));
  return { documentos };
}

// ---- PDF del cliente: la hoja CLIENTE CAPITULOS o CLIENTE ESPACIOS, sola ----
export async function pdfPresupuesto(h: H, encargoId: string, vista: string, publicar: boolean, tipo: Tipo = "obra") {
  const x = await excelPresupuesto(h, encargoId, false, tipo);
  if (!x) throw new Error("Este encargo todavía no tiene presupuesto.");
  const nh = vista === "espacios" ? "CLIENTE ESPACIOS" : "CLIENTE CAPITULOS";
  // Copia temporal (oculta para el cliente por el prefijo ZL_) con solo esa hoja visible; se convierte a PDF y se borra
  const src = await fetch(`https://graph.microsoft.com/v1.0/me/drive/items/${x.item.id}/content`, { headers: { Authorization: `Bearer ${h.at}` } });
  if (!src.ok) throw new Error("No se pudo leer el Excel del presupuesto.");
  const tmpNombre = `ZL_TMP_PDF_${crypto.randomUUID().slice(0, 8)}.xlsx`;
  const up = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${h.enc(`${x.base}/PRESUPUESTO/${tmpNombre}`)}:/content`, {
    method: "PUT", headers: { Authorization: `Bearer ${h.at}`, "Content-Type": "application/octet-stream" }, body: await src.arrayBuffer(),
  });
  const tmp = await up.json(); if (!up.ok) throw new Error(tmp?.error?.message || "No se pudo preparar el PDF.");
  try {
    await sesion(h, tmp.id, true, async (g) => {
      const hs = (await g("worksheets?$select=name,visibility"))?.value || [];
      await g(`${hoja(nh)}`, { method: "PATCH", body: JSON.stringify({ visibility: "Visible" }) });
      await g(`${hoja(nh)}/activate`, { method: "POST", body: "{}" }).catch(() => {});
      for (const s of hs) if (s.name !== nh && s.visibility === "Visible") await g(`${hoja(s.name)}`, { method: "PATCH", body: JSON.stringify({ visibility: "Hidden" }) });
    });
    await new Promise((ok) => setTimeout(ok, 1500));   // que OneDrive tome la copia con solo la hoja del cliente visible
    let pdf: ArrayBuffer | null = null;
    for (let i = 0; i < 4 && !pdf; i++) {
      const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/items/${tmp.id}/content?format=pdf`, { headers: { Authorization: `Bearer ${h.at}` } });
      if (r.ok) pdf = await r.arrayBuffer(); else await new Promise((ok) => setTimeout(ok, 2000 * (i + 1)));
    }
    if (!pdf) throw new Error("Microsoft no pudo convertir el presupuesto a PDF. Intenta de nuevo en un minuto.");
    const { data: e } = await h.admin.from("encargos").select("codigo").eq("id", encargoId).single();
    const fecha = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }).slice(2).replaceAll("-", "");
    const nombre = `${fecha}_${e?.codigo || "REGPE_2XXXX"}_${SUFIJO(tipo)} POR ${vista === "espacios" ? "ESPACIOS" : "CAPITULOS"}.pdf`.replace(/[\\/:*?"<>|#%]/g, " ").replace(/\s+/g, " ");
    let web = "";
    if (publicar) {
      await h.asegurarCarpeta(h.at, `${x.base}/PRESUPUESTO/${DOC_CLIENTE}`);
      const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${h.enc(`${x.base}/PRESUPUESTO/${DOC_CLIENTE}/${nombre}`)}:/content?@microsoft.graph.conflictBehavior=replace`, {
        method: "PUT", headers: { Authorization: `Bearer ${h.at}`, "Content-Type": "application/pdf" }, body: pdf,
      });
      const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d?.error?.message || "No se pudo guardar el PDF en PRESUPUESTO.");
      web = d.webUrl || "";
    }
    const u = new Uint8Array(pdf); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
    return { nombre, base64: btoa(s), publicado: publicar, web };
  } finally {
    await h.graph(h.at, `/me/drive/items/${tmp.id}`, { method: "DELETE" }).catch(() => {});
  }
}

// ---- Versiones del Excel en el Drive (Publicar cliente / Publicar interno, Andrés 30 dic 2026) ----
// Las copias de cada versión del Excel quedan en <fase>/ZL_PUBLICACION INTERNA (oculta al cliente). Publicar ya no crea versiones:
// la versión solo cambia cuando se elige «Guardar como nueva versión» (Andrés, 1 ene 2027).
const VERSIONES = "ZL_PUBLICACION INTERNA";   // las copias del Excel van con lo interno de la fase
const tallo = (n: string) => String(n || "").replace(/\.xlsx$/i, "").replace(/^\d{6}_/, "").replace(/[_\s-]v\d{1,3}$/i, "").trim();
const verXlsx = (n: string) => { const m = String(n || "").match(/_v(\d{1,3})\.xlsx$/i); return m ? Number(m[1]) : 0; };
const vTxt = (k: number) => `v${String(k).padStart(2, "0")}`;
// Clase del Excel: PPTO DISEÑO, PPTO OBRA, CRO DISEÑO o CRO OBRA (con los nombres de antes también)
const claseXlsx = (n: string) => /CRO(NOGRAMA DE)? DISE(Ñ|N)O/i.test(n) ? "CRO DISEÑO" : /REGCRO|CRONOGRAMA|CRO OBRA/i.test(n) ? "CRO OBRA"
  : esDiseno(n) ? "PPTO DISEÑO" : esObraInt(n) ? "PPTO OBRA" : tallo(n).toUpperCase();
// Nombre del Excel de trabajo (Andrés, 31 dic 2026): AAMMDD_REGPE_26018_PPTO DISEÑO_v01.xlsx / AAMMDD_REGCRO_26015_CRO OBRA_v01.xlsx
const nombreXlsx = (n: string, fecha: string, v: string) => {
  const c = claseXlsx(n), cod = (tallo(n).match(/^(REG[A-Z]*_[0-9X]+)/i) || [])[1];
  return cod && /^(PPTO|CRO) /.test(c) ? `${fecha}_${cod.toUpperCase()}_${c}_${v}.xlsx` : `${fecha}_${tallo(n)}_${v}.xlsx`;
};
async function copiasExcel(h: H, carpeta: string, item: any) {
  const t = claseXlsx(item.name);
  return ((await h.graph(h.at, `/me/drive/root:/${h.enc(`${carpeta}/${VERSIONES}`)}:/children?$top=200&$select=id,name,file,webUrl,lastModifiedDateTime`).catch(() => null))?.value || [])
    .filter((f: any) => f.file && /\.xlsx$/i.test(f.name) && claseXlsx(f.name) === t)
    .sort((a: any, b: any) => verXlsx(b.name) - verXlsx(a.name));
}
export async function versionExcel(h: H, carpeta: string, item: any) {
  const c = await copiasExcel(h, carpeta, item);
  // Sin copias guardadas, la versión es la del nombre del Excel de trabajo
  return c[0] ? { v: vTxt(verXlsx(c[0].name)), nombre: c[0].name, fecha: c[0].lastModifiedDateTime } : { v: vTxt(verXlsx(item.name) || 1), nombre: item.name, fecha: item.lastModifiedDateTime || null };
}
const huella = async (b: ArrayBuffer) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", b))).map((x) => x.toString(16).padStart(2, "0")).join("");
// Guardar (Andrés, 1 ene 2027): «cuando le dé guardar debería decirme, guardar como una siguiente versión o en la misma».
// modo "misma": la copia de la versión vigente se sobrescribe con el Excel de hoy. modo "nueva": se crea la siguiente versión y la
// copia anterior pasa a <fase>/ZL_OBSOLETOS (no se borra nada). El Excel de trabajo lleva en su nombre la versión vigente.
export async function guardarVersionExcel(h: H, carpeta: string, item: any, modo: "misma" | "nueva" = "misma") {
  const leer = async (id: string) => { const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/items/${id}/content`, { headers: { Authorization: `Bearer ${h.at}` } });
    if (!r.ok) throw new Error("No se pudo leer el Excel del Drive."); return await r.arrayBuffer(); };
  await h.asegurarCarpeta(h.at, `${carpeta}/${VERSIONES}`);
  const bin = await leer(item.id);
  const ult = (await copiasExcel(h, carpeta, item))[0];
  const vigente = ult ? verXlsx(ult.name) : (verXlsx(item.name) || 1);
  const k = modo === "nueva" ? vigente + 1 : vigente;
  const fecha = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }).slice(2).replaceAll("-", "");
  const nombre = nombreXlsx(item.name, fecha, vTxt(k));
  if (item.name !== nombre) await h.graph(h.at, `/me/drive/items/${item.id}`, { method: "PATCH", body: JSON.stringify({ name: nombre }) }).catch(() => null);
  if (ult && modo === "nueva") {
    // La copia anterior va a obsoletos de la fase
    const obs = await h.asegurarCarpeta(h.at, `${carpeta}/ZL_OBSOLETOS`);
    const dest = obs?.id || (await h.graph(h.at, `/me/drive/root:/${h.enc(`${carpeta}/ZL_OBSOLETOS`)}`).catch(() => null))?.id;
    if (dest) await h.graph(h.at, `/me/drive/items/${ult.id}?@microsoft.graph.conflictBehavior=rename`, { method: "PATCH", body: JSON.stringify({ parentReference: { id: dest } }) }).catch(() => null);
  }
  let d: any;
  if (ult && modo === "misma") {
    // Misma versión: se sobrescribe su copia (con la fecha de hoy en el nombre)
    if (ult.name !== nombre) await h.graph(h.at, `/me/drive/items/${ult.id}`, { method: "PATCH", body: JSON.stringify({ name: nombre }) }).catch(() => null);
    const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/items/${ult.id}/content`, { method: "PUT", headers: { Authorization: `Bearer ${h.at}`, "Content-Type": "application/octet-stream" }, body: bin });
    d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d?.error?.message || "No se pudo guardar la versión en el Drive.");
  } else {
    const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${h.enc(`${carpeta}/${VERSIONES}/${nombre}`)}:/content?@microsoft.graph.conflictBehavior=replace`, {
      method: "PUT", headers: { Authorization: `Bearer ${h.at}`, "Content-Type": "application/octet-stream" }, body: bin });
    d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d?.error?.message || "No se pudo guardar la versión en el Drive.");
  }
  return { v: vTxt(k), nombre, nueva: modo === "nueva", web: d?.webUrl || "", fecha };
}
