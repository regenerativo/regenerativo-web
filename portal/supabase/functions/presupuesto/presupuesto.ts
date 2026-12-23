// Presupuesto del encargo ⇄ Excel de la carpeta PRESUPUESTO (plantilla REGPE_2XXXX_PLANTILLA PRESUPUESTO.xlsx de REG  I  GESTION DOCUMENTAL).
// Todo se guarda en el Excel del OneDrive: ítems (código, tipo de espacio, cantidad), datos y condiciones, APU (insumos, cantidades y precios)
// y APU nuevos. El portal solo escribe celdas de entrada; las fórmulas del Excel calculan todo lo demás.
// El Excel es interno (lleva "PRESUPUESTO INTERNO" en el nombre) y no se muestra al cliente; el cliente recibe los PDF de las hojas CLIENTE.

export const PLANTILLA_PPTO = "REGPE_2XXXX_PLANTILLA PRESUPUESTO.xlsx";
export const esInterno = (n: string) => /PRESUPUESTO INTERNO/i.test(n || "");
const FILA0 = 11, FILA1 = 208, NFILAS = FILA1 - FILA0 + 1;
const HOJAS_APU = ["APU REDES ELECTRICAS", "APU OBRA CIVIL", "APU INDIRECTOS"];
const COD = /^\d+(\.\d+)*-\d+$/;
const CAP = /^\d+(\.\d+)+$/;
// Celdas de DATOS que se editan desde el portal
const DATOS_EDITABLES: Record<string, string> = {
  B4: "codigo", B5: "encargo", B6: "servicio", B7: "cliente", B8: "contacto", B9: "ubicacion", B10: "area", B11: "fecha",
  B14: "validez", B15: "tiempo", B16: "plan_pagos", B19: "administracion", B20: "utilidad", B21: "iva",
};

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

// ---- Archivo ----
async function hijosXlsx(h: H, ruta: string) {
  try {
    return ((await h.graph(h.at, `/me/drive/root:/${h.enc(ruta)}:/children?$top=200&$select=id,name,file,webUrl,lastModifiedDateTime`))?.value || [])
      .filter((x: any) => x.file && /\.xlsx$/i.test(x.name));
  } catch (_) { return []; }
}
export async function excelPresupuesto(h: H, encargoId: string, crear: boolean) {
  const base = await h.baseEncargo(encargoId);
  const carpeta = `${base}/PRESUPUESTO`;
  const l = (await hijosXlsx(h, carpeta)).filter((x: any) => esInterno(x.name))
    .sort((a: any, b: any) => (b.lastModifiedDateTime > a.lastModifiedDateTime ? 1 : -1));
  if (l[0]) return { item: l[0], base, nuevo: false };
  if (!crear) return null;
  await h.asegurarCarpeta(h.at, base);   // encargo sin carpeta todavía: se crea la base y su PRESUPUESTO
  await h.asegurarCarpeta(h.at, carpeta);
  const bin = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${h.enc(`${h.GESTION}/${PLANTILLA_PPTO}`)}:/content`, { headers: { Authorization: `Bearer ${h.at}` } });
  if (!bin.ok) throw new Error(`No encontré la plantilla ${PLANTILLA_PPTO} en REG  I  GESTION DOCUMENTAL.`);
  const { data: e } = await h.admin.from("encargos").select("codigo,nombre").eq("id", encargoId).single();
  const nombre = `${e?.codigo || "REGPE_2XXXX"}_${String(e?.nombre || "").replace(/^\d{2}\s+I\s+/i, "").toUpperCase()}_PRESUPUESTO INTERNO.xlsx`.replace(/[\\/:*?"<>|#%]/g, " ").replace(/\s+/g, " ");
  const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${h.enc(`${carpeta}/${nombre}`)}:/content?@microsoft.graph.conflictBehavior=fail`, {
    method: "PUT", headers: { Authorization: `Bearer ${h.at}`, "Content-Type": "application/octet-stream" }, body: await bin.arrayBuffer(),
  });
  const d = await r.json(); if (!r.ok) throw new Error(d?.error?.message || "No se pudo crear el Excel del presupuesto.");
  await llenarDatos(h, d.id, encargoId);
  return { item: d, base, nuevo: true };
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
  await sesion(h, itemId, true, async (g) => { for (const [c, v] of vals) await ponerRango(g, "DATOS", `${c}:${c}`, [[v]]); });
}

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

const UNIDADES_BASE = [["Un", "Unidad", "Cantidad"], ["Gl", "Global", "Cantidad"], ["Jgo", "Juego", "Cantidad"], ["Paso", "Paso", "Cantidad"],
  ["Ml", "Metro lineal", "Longitud"], ["M2", "Metro cuadrado", "Área"], ["M3", "Metro cúbico", "Volumen"], ["Lt", "Litro", "Volumen"], ["Gal", "Galón", "Volumen"],
  ["Kg", "Kilogramo", "Peso"], ["Vj", "Viaje", "Transporte"], ["Hr", "Hora", "Tiempo"], ["Día", "Día", "Tiempo"], ["Mes", "Mes", "Tiempo"],
  ["OF", "Oficial", "Mano de obra"], ["AY", "Ayudante", "Mano de obra"]].map(([codigo, nombre, clase]) => ({ codigo, nombre, clase }));

// ---- Lectura completa ----
export async function leerPresupuesto(h: H, encargoId: string) {
  const x = await excelPresupuesto(h, encargoId, false);
  if (!x) return { archivo: null };
  return await sesion(h, x.item.id, false, (g) => leerTodo(g, x.item));
}
async function leerTodo(g: any, item: any) {
  const [datos, filas, caps, esps, cierre, unids, ...apus] = await Promise.all([
    leerRango(g, "DATOS", "A4:B21"),
    leerRango(g, "PRESUPUESTO", `A${FILA0}:K${FILA1}`),
    leerRango(g, "LISTAS", "A5:J54"),
    leerRango(g, "LISTAS", "L5:R34"),
    leerRango(g, "LISTAS", "T5:V12"),
    leerRango(g, "LISTAS", "AC5:AE34").catch(() => []),
    ...HOJAS_APU.map((n) => g(`${hoja(n)}/usedRange(valuesOnly=true)?$select=values`).then((r: any) => r?.values || []).catch(() => [])),
  ]);
  const d: Record<string, unknown> = {};
  datos.forEach((r: unknown[], i: number) => { const k = DATOS_EDITABLES[`B${4 + i}`]; if (k) d[k] = r[1]; });
  const items = filas.map((r: unknown[], i: number) => ({
    fila: FILA0 + i, item: txt(r[0]), grupo: txt(r[1]), capitulo: txt(r[2]), espacio: txt(r[3]), descripcion: txt(r[4]), unidad: txt(r[5]),
    cant: r[6] === "" || r[6] == null ? null : numero(r[6]), unitario: numero(r[7]), total: numero(r[8]), contratista: txt(r[9]), obs: txt(r[10]),
  })).filter((r: any) => r.item || r.cant != null);
  const capitulos = caps.filter((r: unknown[]) => txt(r[0])).map((r: unknown[], i: number) => ({ fila: 5 + caps.indexOf(r), codigo: txt(r[0]), nombre: txt(r[1]), titulo: txt(r[2]), grupo: txt(r[3]), items: numero(r[4]), subtotal: numero(r[9]) }));
  const filasLibresCap = caps.map((r: unknown[], i: number) => (txt(r[0]) ? 0 : 5 + i)).filter(Boolean);
  const espacios = esps.filter((r: unknown[]) => txt(r[0])).map((r: unknown[]) => ({ nombre: txt(r[0]), items: numero(r[1]), subtotal: numero(r[6]) }));
  const totales = cierre.filter((r: unknown[]) => txt(r[1])).map((r: unknown[]) => ({ tipo: txt(r[0]), texto: txt(r[1]), valor: numero(r[2]) }));
  // Unidades: lista editable de LISTAS (AC unidad, AD nombre, AE clase); los presupuestos creados antes usan la lista base
  let unidades = (unids || []).filter((r: unknown[]) => txt(r[0])).map((r: unknown[]) => ({ codigo: txt(r[0]), nombre: txt(r[1]), clase: txt(r[2]) || "Otras" }));
  if (!unidades.length) unidades = UNIDADES_BASE;
  const apu = apus.flatMap((f: unknown[][], i: number) => bloquesApu(HOJAS_APU[i], f));
  const val = (t: RegExp) => totales.find((x: any) => t.test(x.texto))?.valor || 0;
  return {
    archivo: { id: item.id, nombre: item.name, web: item.webUrl, fecha: item.lastModifiedDateTime },
    datos: d, items, capitulos, espacios, totales, apu, unidades, filas_libres_capitulo: filasLibresCap,
    resumen: { directos: val(/directos/i), indirectos: val(/indirectos/i), capitulos: val(/^total cap/i), total: val(/total del encargo/i),
      con_cantidad: items.filter((r: any) => (r.cant || 0) > 0).length, libres: NFILAS - filas.filter((r: unknown[]) => txt(r[0])).length },
  };
}

// ---- Guardar: ítems (en su misma fila), datos, APU editados, APU y capítulos nuevos ----
export async function guardarPresupuesto(h: H, encargoId: string, b: any) {
  const x = await excelPresupuesto(h, encargoId, false);
  if (!x) throw new Error("Este encargo todavía no tiene presupuesto.");
  return await sesion(h, x.item.id, true, async (g) => {
    // 1. Ítems: el portal manda la fila de cada ítem (las nuevas sin fila van a las primeras filas libres)
    if (Array.isArray(b.items)) {
      const actual = await leerRango(g, "PRESUPUESTO", `A${FILA0}:G${FILA1}`);
      const A = actual.map((r: unknown[]) => [r[0] ?? ""]), D = actual.map((r: unknown[]) => [r[3] ?? ""]), G = actual.map((r: unknown[]) => [r[6] ?? ""]);
      const nuevos: any[] = [];
      for (const it of b.items) {
        const f = Number(it.fila);
        if (f >= FILA0 && f <= FILA1) {
          const i = f - FILA0;
          if (it.borrar) { A[i] = [""]; D[i] = [""]; G[i] = [""]; continue; }
          A[i] = [txt(it.item)]; D[i] = [txt(it.espacio)]; G[i] = [it.cant === "" || it.cant == null ? "" : numero(it.cant)];
        } else if (!it.borrar && txt(it.item)) nuevos.push(it);
      }
      for (const it of nuevos) {
        const i = A.findIndex((r: unknown[]) => !txt(r[0]));
        if (i < 0) throw new Error(`La hoja PRESUPUESTO tiene ${NFILAS} filas y ya están todas ocupadas.`);
        A[i] = [txt(it.item)]; D[i] = [txt(it.espacio)]; G[i] = [it.cant === "" || it.cant == null ? "" : numero(it.cant)];
      }
      await ponerRango(g, "PRESUPUESTO", `A${FILA0}:A${FILA1}`, A);
      await ponerRango(g, "PRESUPUESTO", `D${FILA0}:D${FILA1}`, D);
      await ponerRango(g, "PRESUPUESTO", `G${FILA0}:G${FILA1}`, G);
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
    return await leerTodo(g, x.item);
  });
}

async function apuNuevo(g: any, a: any) {
  const cap = txt(a.capitulo);
  if (!CAP.test(cap)) throw new Error("Elige el capítulo del APU nuevo.");
  if (!txt(a.descripcion)) throw new Error("El APU nuevo necesita una descripción.");
  // Hoja: la que ya tiene APU de ese capítulo; si no, por el grupo del capítulo
  const usados = await Promise.all(HOJAS_APU.map((n) => g(`${hoja(n)}/usedRange(valuesOnly=false)?$select=values,address,rowCount,rowIndex`).catch(() => null)));
  let k = usados.findIndex((u: any) => (u?.values || []).some((r: unknown[]) => txt(r[0]).startsWith(cap + "-")));
  if (k < 0) {
    const caps = await leerRango(g, "LISTAS", "A5:D54");
    const grupo = txt(caps.find((r: unknown[]) => txt(r[0]) === cap)?.[3]).toUpperCase();
    if (!grupo) throw new Error(`El capítulo ${cap} no está en la lista de capítulos.`);
    k = grupo.includes("ELECTR") ? 0 : grupo.includes("INDIREC") ? 2 : 1;
  }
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

// ---- PDF del cliente: la hoja CLIENTE CAPITULOS o CLIENTE ESPACIOS, sola ----
export async function pdfPresupuesto(h: H, encargoId: string, vista: string, publicar: boolean) {
  const x = await excelPresupuesto(h, encargoId, false);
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
    const { data: e } = await h.admin.from("encargos").select("codigo,nombre").eq("id", encargoId).single();
    const fecha = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }).slice(2).replaceAll("-", "");
    const nombre = `${fecha}_${e?.codigo || "REGPE_2XXXX"}_${String(e?.nombre || "").replace(/^\d{2}\s+I\s+/i, "").toUpperCase()}_PRESUPUESTO POR ${vista === "espacios" ? "ESPACIOS" : "CAPITULOS"}.pdf`.replace(/[\\/:*?"<>|#%]/g, " ").replace(/\s+/g, " ");
    let web = "";
    if (publicar) {
      const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${h.enc(`${x.base}/PRESUPUESTO/${nombre}`)}:/content?@microsoft.graph.conflictBehavior=replace`, {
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
