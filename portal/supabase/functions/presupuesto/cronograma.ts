// Cronograma de obra del encargo ⇄ Excel de la carpeta PROGRAMACIÓN (plantilla REGCRO_2XXXX_PLANTILLA CRONOGRAMA DE OBRA_v00.xlsx
// en REG  I  GESTION DOCUMENTAL, junto a las demás plantillas de documentos). Lo usa la función presupuesto con la acción 'crono_excel'.
let graph: any, admin: any, enc: any, baseEncargo: any, asegurarCarpeta: any, GESTION = "", PLANTILLAS_CARPETAS: string[] = [];
const CARPETAS_VISOR: Record<string, string[]> = { gantt: ["PROGRAMACIÓN", "PROGRAMACION"] };
export function preparar(h: any) {
  graph = h.graph; admin = h.admin; enc = h.enc; baseEncargo = h.baseEncargo; asegurarCarpeta = h.asegurarCarpeta;
  GESTION = h.GESTION;
  PLANTILLAS_CARPETAS = [`${h.GESTION}/REG_TEM DOCUMENTAL`, "REG/REG  I  GESTION INTEGRAL/REG  I  LIBRERIAS/REG_TEM DOCUMENTAL"];
}
// Plantilla del cronograma (Andrés, 1 ene 2027): en la raíz de REG  I  GESTION DOCUMENTAL con las demás plantillas de documentos;
// REG_TEM DOCUMENTAL es solo la plantilla de carpetas. Si no está allá, se busca donde estaba antes (REG_TEM DOCUMENTAL/PROGRAMACIÓN).
export async function plantillaCrono(at: string, h?: any) {
  if (h) preparar(h);
  const esPl = (x: any) => x.file && /^REGCRO_.*PLANTILLA.*\.xlsx$/i.test(x.name);
  for (const c of [GESTION, ...PLANTILLAS_CARPETAS.map((r) => `${r}/PROGRAMACIÓN`)]) {
    try { const pl = ((await graph(at, `/me/drive/root:/${enc(c)}:/children?$top=200&$select=id,name,file`))?.value || []).find(esPl); if (pl) return pl; } catch (_) { /* siguiente */ }
  }
  return null;
}
// Dos cronogramas por encargo (Andrés, 25 dic 2026): CRONOGRAMA DE DISEÑO y CRONOGRAMA DE OBRA, cada uno con su Excel REGCRO
// en PROGRAMACIÓN y sus actividades en gantt_tareas (columna tipo). El de obra también se reconoce con los nombres de antes.
export type TipoCrono = "obra" | "diseno";
export const tipoCrono = (t: unknown): TipoCrono => (t === "diseno" ? "diseno" : "obra");
const esCronoDiseno = (n: string) => /CRO(NOGRAMA DE)? DISE(Ñ|N)O/i.test(n || "");
const SUF_CRONO = (t: TipoCrono) => (t === "diseno" ? "CRO DISEÑO" : "CRO OBRA");   // Andrés, 31 dic 2026
const MOD_SYNC = (t: TipoCrono) => (t === "diseno" ? "gantt_diseno" : "gantt");
// desde: al pasar el encargo a obra, el CRO OBRA nace copiando las actividades del CRO DISEÑO, con lo planeado
// (actividad, capítulo, responsable, peso, inicio y días) y sin lo real (avance, inicio y fin reales), que es de la obra.
// El de diseño se queda como está. Si la obra ya tiene actividades, no se copia nada.
export async function cronogramaExcel(h: any, encargoId: string, crear: boolean, tipo: TipoCrono = "obra", desde: TipoCrono | null = null) {
  preparar(h);
  if (crear && desde && desde !== tipo && !(await excelCronograma(h.at, encargoId, false, tipo))) {
    const { count } = await admin.from("gantt_tareas").select("id", { count: "exact", head: true }).eq("encargo_id", encargoId).eq("tipo", tipo);
    if (!count) {
      const { data: base } = await admin.from("gantt_tareas").select("orden,nombre,presupuesto_actividad_id,responsable_id,peso_manual,inicio_esperado,dias_esperados,notas,capitulo").eq("encargo_id", encargoId).eq("tipo", desde).order("orden");
      if (base?.length) { const { error } = await admin.from("gantt_tareas").insert(base.map((t: any) => ({ ...t, encargo_id: encargoId, tipo }))); if (error) throw new Error(error.message); }
    }
  }
  return await ganttExcel(h.at, encargoId, crear, tipo);
}
// ---- Detalle de cada actividad: vive solo en el Excel REGCRO (hoja DETALLE) y en la carpeta de PROGRAMACIÓN del Drive ----
// Filas 4 a 18: actividades del cronograma (N°, ACTIVIDAD, CAPÍTULO, OBSERVACIÓN, SOPORTES, ESPACIO; el espacio desde el 1 ene 2027). Se buscan por el nombre de la actividad,
// así que si el orden cambia el detalle sigue a su actividad. Filas 21 a 35: detalle de actividades que ya no están (no se pierde).
// Los soportes son archivos en PROGRAMACIÓN/SOPORTES DE OBRA/<ACTIVIDAD>/ y la columna SOPORTES guarda «NOMBRE | enlace», uno por línea.
const DET0 = 4, DET1 = 18, HUE0 = 21, HUE1 = 35;
const CARPETA_SOP = "SOPORTES DE OBRA";
const limpio = (t: string) => String(t || "").replace(/[\\/:*?"<>|#%]/g, " ").replace(/\s+/g, " ").trim().toUpperCase();
async function hojaDetalle(at: string, itemId: string, h: Record<string, string>, crear: boolean) {
  const hojaD = `/me/drive/items/${itemId}/workbook/worksheets('DETALLE')`;
  try { await graph(at, `${hojaD}?$select=name`, { headers: h }); return hojaD; } catch (_) { if (!crear) return null; }
  await graph(at, `/me/drive/items/${itemId}/workbook/worksheets/add`, { method: "POST", headers: h, body: JSON.stringify({ name: "DETALLE" }) });
  const pon = (dir: string, body: unknown) => graph(at, `${hojaD}/range(address='${dir}')`, { method: "PATCH", headers: h, body: JSON.stringify(body) });
  await pon("B2:G3", { values: [["DETALLE DE LAS ACTIVIDADES  ·  INTERNO DE REGENERATIVO (el cliente no lo ve)", "", "", "", "", ""], ["N°", "ACTIVIDAD", "CAPÍTULO DEL PRESUPUESTO", "OBSERVACIÓN DE OBRA", "SOPORTES (NOMBRE | enlace, uno por línea)", "ESPACIO"]] });
  await pon("B20:G20", { values: [["DETALLE DE ACTIVIDADES QUE YA NO ESTÁN EN EL CRONOGRAMA", "", "", "", "", ""]] });
  await pon("B3:G3", { format: { font: { bold: true, color: "#1E221D", size: 9 }, fill: { color: "#F3EFE6" } } }).catch(() => {});
  await pon("B2", { format: { font: { bold: true, size: 11, color: "#1E221D" } } }).catch(() => {});
  await pon("B20", { format: { font: { bold: true, size: 9, color: "#800000" } } }).catch(() => {});
  await pon(`D${DET0}:G${HUE1}`, { format: { fill: { color: "#FBF8F1" }, wrapText: true, verticalAlignment: "Top" } }).catch(() => {});
  for (const [c, w] of [["A", 12], ["B", 30], ["C", 220], ["D", 200], ["E", 320], ["F", 320], ["G", 140]] as [string, number][]) await pon(`${c}:${c}`, { format: { columnWidth: w } }).catch(() => {});
  return hojaD;
}
type Det = { capitulo: string; observacion: string; soporte: string; espacio?: string; nombre?: string };
const leerDetalle = async (at: string, hojaD: string, h: Record<string, string>) => {
  const v = (await graph(at, `${hojaD}/range(address='C${DET0}:G${HUE1}')?$select=values`, { headers: h }))?.values || [];
  const m = new Map<string, Det & { fila: number }>();
  v.forEach((r: unknown[], i: number) => { const n = String(r[0] ?? "").trim(); if (!n) return;
    const k = n.toLowerCase(); if (!m.has(k)) m.set(k, { fila: DET0 + i, nombre: n, capitulo: String(r[1] ?? "").trim(), observacion: String(r[2] ?? "").trim(), soporte: String(r[3] ?? "").trim(), espacio: String(r[4] ?? "").trim() }); });
  return m;
};
const soportesDeTexto = (t: string) => String(t || "").split(/\s*\n\s*/).filter(Boolean).map((l) => { const u = l.match(/https?:\/\/\S+/)?.[0] || "";
  return { nombre: l.replace(u, "").replace(/\s*\|\s*$/, "").trim() || "Soporte", web: u }; });
export async function detalleCronograma(h: any, encargoId: string, tipo: TipoCrono = "obra") {
  preparar(h);
  const x = await excelCronograma(h.at, encargoId, false, tipo);
  if (!x) return { archivo: null, filas: [] };
  const hojaD = await hojaDetalle(h.at, x.item.id, {}, false);
  const m = hojaD ? await leerDetalle(h.at, hojaD, {}) : new Map();
  return { archivo: { nombre: x.item.name, web: x.item.webUrl, carpeta: x.carpeta }, carpeta_soportes: `${x.fase}/${CARPETA_SOP}`,
    detalle: Object.fromEntries([...m.entries()].map(([k, d]) => [k, { capitulo: d.capitulo, observacion: d.observacion, espacio: d.espacio || "", soportes: soportesDeTexto(d.soporte), quitada: d.fila >= HUE0 }])) };
}
// Guarda capítulo, observación y un soporte (archivo) de una actividad. No pisa lo editado a mano: si el Excel cambió desde que el
// portal lo leyó, devuelve lo que hay en el Excel para decidir.
export async function guardarDetalleCronograma(h: any, encargoId: string, b: any) {
  preparar(h);
  const at = h.at;
  const actividad = String(b.actividad || "").trim();
  if (!actividad) throw new Error("Falta la actividad.");
  const x = await excelCronograma(at, encargoId, false, tipoCrono(b.tipo));
  if (!x) throw new Error("Este encargo todavía no tiene el Excel del cronograma (REGCRO) en PROGRAMACIÓN.");
  // 1. Soporte: el archivo va a PROGRAMACIÓN/SOPORTES DE OBRA/<ACTIVIDAD>/AAMMDD_NOMBRE
  let soporte: { nombre: string; web: string } | null = null;
  if (b.archivo?.base64 && b.archivo?.nombre) {
    const base = await baseEncargo(encargoId);
    const ruta = `${base}/${x.fase}/${CARPETA_SOP}/${limpio(actividad).slice(0, 80)}`;
    await asegurarCarpeta(at, `${base}/${x.fase}/${CARPETA_SOP}`);
    await asegurarCarpeta(at, ruta);
    const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }).slice(2).replaceAll("-", "");
    const nom = `${hoy}_${limpio(String(b.archivo.nombre).replace(/\.[^.]+$/, ""))}${(String(b.archivo.nombre).match(/\.[^.]+$/)?.[0] || "").toLowerCase()}`;
    const bin = Uint8Array.from(atob(String(b.archivo.base64).replace(/^data:[^,]*,/, "")), (c) => c.charCodeAt(0));
    const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${enc(`${ruta}/${nom}`)}:/content?@microsoft.graph.conflictBehavior=rename`, {
      method: "PUT", headers: { Authorization: `Bearer ${at}`, "Content-Type": "application/octet-stream" }, body: bin });
    const d = await r.json(); if (!r.ok) throw new Error(d?.error?.message || "No se pudo subir el soporte al Drive.");
    soporte = { nombre: d.name, web: d.webUrl };
  }
  // 2. Hoja DETALLE del Excel
  const ses = await graph(at, `/me/drive/items/${x.item.id}/workbook/createSession`, { method: "POST", body: JSON.stringify({ persistChanges: true }) });
  const hd = { "workbook-session-id": ses.id };
  try {
    const hojaD = (await hojaDetalle(at, x.item.id, hd, true))!;
    // Los Excel de antes no tenían la columna ESPACIO: se le pone su título
    await graph(at, `${hojaD}/range(address='G3')`, { method: "PATCH", headers: hd, body: JSON.stringify({ values: [["ESPACIO"]] }) }).catch(() => {});
    const m = await leerDetalle(at, hojaD, hd);
    let d = m.get(actividad.toLowerCase());
    let fila = d && d.fila < HUE0 ? d.fila : 0;
    const traer = d && d.fila >= HUE0 ? d : null;   // estaba abajo (se había quitado) y volvió al cronograma
    if (!fila) {
      const g = (await graph(at, `/me/drive/items/${x.item.id}/workbook/worksheets('GANTT')/range(address='B13:C27')?$select=values`, { headers: hd }))?.values || [];
      const i = g.findIndex((r: unknown[]) => String(r[1] ?? "").trim().toLowerCase() === actividad.toLowerCase());
      if (i < 0) throw new Error(`La actividad «${actividad}» no está en la hoja GANTT del Excel. Guarda primero el cronograma.`);
      fila = DET0 + i;
      // Si esa fila tiene el detalle de otra actividad, ese detalle pasa abajo (actividades que ya no están) y no se pierde
      const otra = (await graph(at, `${hojaD}/range(address='C${fila}:G${fila}')?$select=values`, { headers: hd }))?.values?.[0] || [];
      if (String(otra[0] ?? "").trim() && otra.slice(1).some((v: unknown) => String(v ?? "").trim())) {
        const hue = (await graph(at, `${hojaD}/range(address='C${HUE0}:C${HUE1}')?$select=values`, { headers: hd }))?.values || [];
        const j = hue.findIndex((v: unknown[]) => !String(v[0] ?? "").trim());
        if (j >= 0) await graph(at, `${hojaD}/range(address='B${HUE0 + j}:G${HUE0 + j}')`, { method: "PATCH", headers: hd, body: JSON.stringify({ values: [["", ...otra]] }) });
      }
      d = { fila, capitulo: traer?.capitulo || "", observacion: traer?.observacion || "", soporte: traer?.soporte || "", espacio: traer?.espacio || "" };
      await graph(at, `${hojaD}/range(address='B${fila}:G${fila}')`, { method: "PATCH", headers: hd, body: JSON.stringify({ values: [[g[i][0] ?? i + 1, actividad, d.capitulo, d.observacion, d.soporte, d.espacio]] }) });
      if (traer) await graph(at, `${hojaD}/range(address='B${traer.fila}:G${traer.fila}')`, { method: "PATCH", headers: hd, body: JSON.stringify({ values: [["", "", "", "", "", ""]] }) });
    }
    const antes = b.antes || {};
    const cambiaCap = b.capitulo !== undefined && String(b.capitulo || "").trim() !== d!.capitulo;
    const cambiaObs = b.observacion !== undefined && String(b.observacion || "").trim() !== d!.observacion;
    const cambiaEsp = b.espacio !== undefined && String(b.espacio || "").trim() !== (d!.espacio || "");
    if ((cambiaCap && String(antes.capitulo || "").trim() !== d!.capitulo) || (cambiaObs && String(antes.observacion || "").trim() !== d!.observacion))
      return { conflicto: { actividad, excel: { capitulo: d!.capitulo, observacion: d!.observacion } }, soporte };
    const sop = soporte ? [d!.soporte, `${soporte.nombre} | ${soporte.web}`].filter(Boolean).join("\n") : d!.soporte;
    await graph(at, `${hojaD}/range(address='D${fila}:G${fila}')`, { method: "PATCH", headers: hd, body: JSON.stringify({ values: [[
      cambiaCap ? String(b.capitulo || "").trim() : d!.capitulo, cambiaObs ? String(b.observacion || "").trim() : d!.observacion, sop,
      cambiaEsp ? String(b.espacio || "").trim() : d!.espacio || ""]] }) });
    return { ok: true, soporte, archivo: { nombre: x.item.name, web: x.item.webUrl } };
  } finally {
    await graph(at, `/me/drive/items/${x.item.id}/workbook/closeSession`, { method: "POST", headers: hd, body: "{}" }).catch(() => {});
  }
}
// PDF del cronograma (Andrés, 31 dic 2026 y 1 ene 2027): AAMMDD_REGCRO_26015_CRO OBRA_v01.pdf, con la versión del Excel.
// interna (descargado desde la página): PROGRAMACIÓN/FASE …/ZL_PUBLICACION INTERNA · cliente (cargado a su portal): PROGRAMACIÓN/DOC _ CLIENTE
// · enviado (por correo): DOC _ ENV del encargo. La misma versión se guarda encima, salvo lo enviado, que queda como registro.
export async function guardarPdfCronograma(h: any, encargoId: string, tipo: TipoCrono, publicacion: string, base64: string, version = "") {
  preparar(h);
  if (!base64 || base64.length < 100) throw new Error("No llegó el PDF.");
  const x = await excelCronograma(h.at, encargoId, false, tipo);
  if (!x) throw new Error("Este encargo todavía no tiene el Excel del cronograma.");
  const base = await baseEncargo(encargoId), raiz = String(x.fase).split("/")[0];
  const enviado = publicacion === "enviado", cliente = publicacion === "cliente";
  const carpeta = enviado ? `${base}/DOC _ ENV` : cliente ? `${base}/${raiz}/DOC _ CLIENTE` : `${base}/${x.fase}/ZL_PUBLICACION INTERNA`;
  await asegurarCarpeta(h.at, carpeta);
  const { data: e } = await admin.from("encargos").select("codigo").eq("id", encargoId).single();
  const num = String(e?.codigo || "REGPE_2XXXX").replace(/^REG[A-Z]*_?/i, "") || "2XXXX";
  const v = /^v\d{2,3}$/.test(version) ? version : "v01";
  const fecha = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }).slice(2).replaceAll("-", "");
  const nombre = `${fecha}_REGCRO_${num}_${SUF_CRONO(tipo)}_${v}.pdf`;
  const bin = Uint8Array.from(atob(String(base64).replace(/^data:[^,]*,/, "")), (c) => c.charCodeAt(0));
  // Misma versión ya guardada en esa carpeta (otro día): se reemplaza con el nombre de hoy
  const hijos = enviado ? [] : ((await graph(h.at, `/me/drive/root:/${enc(carpeta)}:/children?$top=200&$select=id,name,file`).catch(() => null))?.value || [])
    .filter((f: any) => f.file && new RegExp(`REGCRO_${num}_${SUF_CRONO(tipo)}_${v}\\.pdf$`, "i").test(f.name));
  const misma = hijos[0];
  const destino = misma ? `/me/drive/items/${misma.id}/content` : `/me/drive/root:/${enc(`${carpeta}/${nombre}`)}:/content?@microsoft.graph.conflictBehavior=${enviado ? "rename" : "replace"}`;
  const r = await fetch(`https://graph.microsoft.com/v1.0${destino}`, { method: "PUT", headers: { Authorization: `Bearer ${h.at}`, "Content-Type": "application/pdf" }, body: bin });
  let d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d?.error?.message || "No se pudo guardar el PDF del cronograma.");
  if (misma && misma.name !== nombre) d = await graph(h.at, `/me/drive/items/${misma.id}`, { method: "PATCH", body: JSON.stringify({ name: nombre }) }).catch(() => d);
  return { nombre: d.name || nombre, web: d.webUrl || "", v };
}
async function primeraCarpeta(at: string, base: string, opciones: string[]) {
  for (const c of opciones) {
    try { await graph(at, `/me/drive/root:/${enc(`${base}/${c}`)}?$select=id`); return c; } catch (_) { /* siguiente */ }
  }
  return null;
}
const DIAS_TXT: Record<string, string> = { lv: "Lunes a viernes", ls: "Lunes a sábado", todos: "Todos los días" };
const serial = (f: string | null) => { if (!f) return ""; const [y, m, d] = f.slice(0, 10).split("-").map(Number); return (Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 864e5; };
// Cada fase en su carpeta (Andrés, 30 dic 2026): PROGRAMACIÓN/FASE DISEÑO y PROGRAMACIÓN/FASE OBRA (FASE OBRA nace al pasar a obra).
// carpeta: donde está el Excel (relativa al encargo); fase: la carpeta de la fase. Lo suelto en PROGRAMACIÓN (de antes) se sigue leyendo.
export const FASE_CRONO = (t: TipoCrono) => (t === "diseno" ? "FASE DISEÑO" : "FASE OBRA");
export async function excelCronograma(at: string, encargoId: string, crear: boolean, tipo: TipoCrono = "obra") {
  const base = await baseEncargo(encargoId);
  let raizP = await primeraCarpeta(at, base, CARPETAS_VISOR.gantt);
  if (!raizP) { if (!crear) return null; await asegurarCarpeta(at, base); raizP = "PROGRAMACIÓN"; await asegurarCarpeta(at, `${base}/${raizP}`); }
  const fase = `${raizP}/${FASE_CRONO(tipo)}`;
  const xlsx = async (c: string) => ((await graph(at, `/me/drive/root:/${enc(`${base}/${c}`)}:/children?$top=200&$select=id,name,file,webUrl,lastModifiedDateTime`).catch(() => null))?.value || [])
    .filter((x: any) => x.file && /\.xlsx$/i.test(x.name) && !/^ZL_/i.test(x.name) && (tipo === "diseno" ? esCronoDiseno(x.name) : !esCronoDiseno(x.name)))
    .sort((a: any, b: any) => (b.lastModifiedDateTime > a.lastModifiedDateTime ? 1 : -1));
  const enFase = (await xlsx(fase))[0];
  if (enFase) return { item: enFase, carpeta: fase, fase };
  const suelto = (await xlsx(raizP))[0];
  if (suelto) return { item: suelto, carpeta: raizP, fase };
  const carpeta = fase;
  if (!crear) return null;
  await asegurarCarpeta(at, `${base}/${fase}`);
  const pl: any = await plantillaCrono(at);
  if (!pl) throw new Error("No encontré la plantilla REGCRO del cronograma en REG  I  GESTION DOCUMENTAL.");
  const bin = await fetch(`https://graph.microsoft.com/v1.0/me/drive/items/${pl.id}/content`, { headers: { Authorization: `Bearer ${at}` } });
  if (!bin.ok) throw new Error("No se pudo leer la plantilla del cronograma.");
  const { data: e } = await admin.from("encargos").select("codigo,nombre").eq("id", encargoId).single();
  // Cronograma de obra: código REGCRO + el número del encargo (REGPE_26014 → REGCRO_26014)
  const num = String(e?.codigo || "REGPE_2XXXX").replace(/^REG[A-Z]*_?/i, "") || "2XXXX";
  const nombre = `${new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }).slice(2).replaceAll("-", "")}_REGCRO_${num}_${SUF_CRONO(tipo)}_v01.xlsx`.replace(/[\\/:*?"<>|]/g, " ");
  const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${enc(`${base}/${carpeta}/${nombre}`)}:/content`, {
    method: "PUT", headers: { Authorization: `Bearer ${at}`, "Content-Type": "application/octet-stream" }, body: await bin.arrayBuffer(),
  });
  const d = await r.json(); if (!r.ok) throw new Error(d?.error?.message || "No se pudo crear el Excel del cronograma.");
  return { item: d, carpeta, fase };
}
// Para no pisar: se guarda lo último que el portal escribió en el Excel (excel_sincronia). Al guardar se compara, actividad por
// actividad y dato por dato, el Excel de hoy, esa copia y el portal: lo cambiado a mano en el Excel pasa al portal, lo cambiado
// en el portal pasa al Excel, y si los dos cambiaron el mismo dato distinto se deja el del Excel y se avisa.
const fechaDeSerial = (v: unknown) => typeof v === "number" && v > 1 ? new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 864e5).toISOString().slice(0, 10) : (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : "");
const n4 = (v: unknown) => v === "" || v == null || isNaN(Number(v)) ? "" : String(Math.round(Number(v) * 10000) / 10000);
const CAMPOS_G = ["r", "p", "i", "d", "ir", "fr", "a"] as const;
const NOMBRE_CAMPO: Record<string, string> = { r: "responsable", p: "peso", i: "inicio", d: "días", ir: "inicio real", fr: "fin real", a: "avance" };
async function ganttExcel(at: string, encargoId: string, crear = false, tipo: TipoCrono = "obra") {
  const x = await excelCronograma(at, encargoId, crear, tipo);
  if (!x) return { archivo: null };
  const leerTodo = () => Promise.all([
    admin.from("encargos").select("codigo,nombre,direccion,ciudad,inicio,fin,dias_trabajo,servicios,cliente:clientes(nombre)").eq("id", encargoId).single(),
    admin.from("encargo_responsables").select("id,numero,nombre,cargo").eq("encargo_id", encargoId).order("numero"),
    admin.from("gantt_tareas").select("*").eq("encargo_id", encargoId).eq("tipo", tipo).order("orden"),
  ]);
  let [{ data: e }, { data: resp }, { data: tareas }] = await leerTodo();
  const num = new Map((resp || []).map((r: any) => [r.id, r.numero]));
  const idDeNum = new Map((resp || []).map((r: any) => [String(r.numero), r.id]));
  const ses = await graph(at, `/me/drive/items/${x.item.id}/workbook/createSession`, { method: "POST", body: JSON.stringify({ persistChanges: true }) });
  const h = { "workbook-session-id": ses.id };
  const hojaG = `/me/drive/items/${x.item.id}/workbook/worksheets('GANTT')`;
  // Detalle (hoja DETALLE) antes de reescribir: se reubica por nombre después
  let hojaD: string | null = null, detAntes = new Map<string, Det & { fila: number }>();
  try { hojaD = await hojaDetalle(at, x.item.id, h, false); if (hojaD) detAntes = await leerDetalle(at, hojaD, h); } catch (_) { hojaD = null; }
  const poner = (dir: string, values: unknown[][]) => graph(at, `${hojaG}/range(address='${dir}')`, { method: "PATCH", headers: h, body: JSON.stringify({ values }) });
  const filaDb = (t: any, n: number) => ({ n: String(t.nombre || "").trim(), r: num.has(t.responsable_id) ? String(num.get(t.responsable_id)) : "", p: n4(t.peso_manual != null ? Number(t.peso_manual) : (n ? 1 / n : "")),
    i: (t.inicio_esperado || "").slice(0, 10), d: t.dias_esperados == null ? "" : String(t.dias_esperados), ir: (t.inicio_real || "").slice(0, 10), fr: (t.fin_real || "").slice(0, 10), a: n4(Number(t.avance) || 0) });
  const traidos: string[] = [], conflictos: { actividad: string; campo: string; excel: string; portal: string }[] = [];
  try {
    // 1. Unir lo cambiado a mano en el Excel con lo cambiado en el portal
    const { data: sync } = await admin.from("excel_sincronia").select("valores").eq("encargo_id", encargoId).eq("modulo", MOD_SYNC(tipo)).maybeSingle();
    const snap: any[] = Array.isArray(sync?.valores) ? sync!.valores : [];
    if (snap.length) {
      const vals = (await graph(at, `${hojaG}/range(address='C13:M27')?$select=values`, { headers: h }))?.values || [];
      const ex = vals.map((f: unknown[]) => ({ n: String(f[0] ?? "").trim(), r: f[1] === "" || f[1] == null ? "" : String(Math.round(Number(f[1]))), p: n4(f[3]), i: fechaDeSerial(f[4]), d: f[5] === "" || f[5] == null ? "" : String(Math.round(Number(f[5]))), ir: fechaDeSerial(f[7]), fr: fechaDeSerial(f[8]), a: n4(f[10] === "" ? 0 : f[10]) })).filter((r: any) => r.n);
      const nDb = (tareas || []).length;
      const mapa = (l: any[]) => new Map(l.map((r: any) => [r.n.toLowerCase(), r]));
      const E = mapa(ex), S = mapa(snap), Dm = new Map((tareas || []).map((t: any) => [String(t.nombre || "").trim().toLowerCase(), { t, f: filaDb(t, nDb) }]));
      const aDb = (c: string, v: string) => c === "r" ? { responsable_id: v ? idDeNum.get(v) || null : null } : c === "p" ? { peso_manual: v === "" ? null : Number(v) } : c === "i" ? { inicio_esperado: v || null }
        : c === "d" ? { dias_esperados: v === "" ? null : Number(v) } : c === "ir" ? { inicio_real: v || null } : c === "fr" ? { fin_real: v || null } : { avance: v === "" ? 0 : Number(v) };
      let orden = 0;
      for (const [k, er] of E) {
        orden++;
        const sr = S.get(k), d = Dm.get(k);
        if (d && sr) {
          const cambio: Record<string, unknown> = {};
          for (const c of CAMPOS_G) {
            if (er[c] === sr[c]) continue;                       // en el Excel no se tocó: manda el portal
            if (d.f[c] !== sr[c] && d.f[c] !== er[c]) conflictos.push({ actividad: er.n, campo: NOMBRE_CAMPO[c], excel: er[c], portal: d.f[c] });
            if (d.f[c] !== er[c]) { Object.assign(cambio, aDb(c, er[c])); traidos.push(`${er.n} · ${NOMBRE_CAMPO[c]}`); }
          }
          if (Object.keys(cambio).length) await admin.from("gantt_tareas").update(cambio).eq("id", d.t.id);
        } else if (!d) {
          // Nueva en el Excel (o borrada en el portal pero editada a mano): se agrega al portal
          if (sr && CAMPOS_G.every((c) => er[c] === sr[c])) continue;   // borrada en el portal y sin tocar en el Excel: queda borrada
          if (sr) conflictos.push({ actividad: er.n, campo: "actividad", excel: "editada a mano", portal: "borrada" });
          const fila: Record<string, unknown> = { encargo_id: encargoId, tipo, orden: 900 + orden, nombre: er.n };
          for (const c of CAMPOS_G) Object.assign(fila, aDb(c, er[c]));
          if (!fila.inicio_esperado) continue;
          await admin.from("gantt_tareas").insert(fila);
          traidos.push(`${er.n} · actividad nueva del Excel`);
        } else if (d && !sr) {
          const cambio: Record<string, unknown> = {};
          for (const c of CAMPOS_G) if (d.f[c] !== er[c] && er[c] !== "") Object.assign(cambio, aDb(c, er[c]));
          if (Object.keys(cambio).length) { await admin.from("gantt_tareas").update(cambio).eq("id", d.t.id); traidos.push(`${er.n} · datos del Excel`); }
        }
      }
      // Quitadas a mano del Excel: se quitan del portal si en el portal nadie las cambió
      for (const [k, sr] of S) {
        if (E.has(k)) continue;
        const d = Dm.get(k); if (!d) continue;
        if (CAMPOS_G.every((c) => d.f[c] === sr[c] || c === "p")) { await admin.from("gantt_tareas").delete().eq("id", d.t.id); traidos.push(`${sr.n} · quitada en el Excel`); }
        else conflictos.push({ actividad: sr.n, campo: "actividad", excel: "quitada a mano", portal: "editada" });
      }
      // Orden: el del Excel, y al final las nuevas del portal
      if (traidos.length) {
        const ordenEx = [...E.keys()];
        const { data: t2 } = await admin.from("gantt_tareas").select("id,nombre,orden").eq("encargo_id", encargoId).eq("tipo", tipo).order("orden");
        const lista = [...(t2 || [])].sort((a: any, b: any) => { const ia = ordenEx.indexOf(String(a.nombre).trim().toLowerCase()), ib = ordenEx.indexOf(String(b.nombre).trim().toLowerCase()); return (ia < 0 ? 1e3 + a.orden : ia) - (ib < 0 ? 1e3 + b.orden : ib); });
        for (let q = 0; q < lista.length; q++) if (lista[q].orden !== q + 1) await admin.from("gantt_tareas").update({ orden: q + 1 }).eq("id", lista[q].id);
        ({ data: tareas } = await admin.from("gantt_tareas").select("*").eq("encargo_id", encargoId).eq("tipo", tipo).order("orden"));
      }
    }
    if ((tareas || []).length > 15) throw new Error("El Excel del cronograma tiene 15 filas de actividades; el encargo tiene " + tareas!.length + ".");
    if ((resp || []).length > 10) throw new Error("El Excel del cronograma tiene 10 filas de responsables.");
    // 2. Escribir en el Excel el resultado
    const n = (tareas || []).length;
    const fila = (i: number) => (tareas || [])[i];
    const col = (f: (t: any) => unknown, ancho = 1) => Array.from({ length: 15 }, (_, i) => { const t = fila(i); return t ? ([] as unknown[]).concat(f(t)) : Array(ancho).fill(""); });
    const ubic = [e?.direccion, e?.ciudad].filter(Boolean).join(", ");
    await poner("D4:D7", [[e?.nombre || "XXX"], [e?.codigo || "REGPE_2XXXX"], [(e as any)?.cliente?.nombre || "XXX"], [ubic || "XXX"]]);
    // SERVICIO (J4): los servicios del encargo, separados como en la lista de la hoja («Arquitectura  I  Interiorismo»)
    const serv = (Array.isArray((e as any)?.servicios) ? (e as any).servicios : []).map((x: any) => typeof x === "string" ? x : x?.nombre).filter((x: string) => x && x !== "Otro").join("  I  ");
    await poner("J4:J7", [[serv], [serial(e?.inicio)], [serial(e?.fin)], [DIAS_TXT[e?.dias_trabajo || "ls"] || "Lunes a sábado"]]);
    await poner("C13:D27", col((t) => [t.nombre, num.get(t.responsable_id) ?? ""], 2));
    // El peso queda como fórmula (sus días sobre los de todas) para que el Excel funcione solo, sin el portal (Andrés, 1 ene 2027)
    await poner("G13:H27", col((t) => [serial(t.inicio_esperado), t.dias_esperados ?? ""], 2));
    await graph(at, `${hojaG}/range(address='F13:F27')`, { method: "PATCH", headers: h, body: JSON.stringify({ formulas: Array.from({ length: 15 }, (_, i) => [`=IF(N($H${13 + i})=0,"",$H${13 + i}/SUM($H$13:$H$27))`]) }) });
    await poner("J13:K27", col((t) => [serial(t.inicio_real), serial(t.fin_real)], 2));
    await poner("M13:M27", col((t) => [Number(t.avance) || 0]));
    // Lo que se llena en obra (inicio real, fin real y avance) en el morado claro de la marca (Andrés, 1 ene 2027)
    if (tipo === "obra") for (const dir of ["J11:K11", "M10:M11", "J13:K27", "M13:M27"])
      await graph(at, `${hojaG}/range(address='${dir}')/format/fill`, { method: "PATCH", headers: h, body: JSON.stringify({ color: "#E7DCE3" }) }).catch(() => {});
    if (hojaD) {
      const usados = new Set<string>();
      const filasD = Array.from({ length: 15 }, (_, i) => { const t = fila(i); if (!t) return ["", "", "", "", "", ""];
        const k = String(t.nombre || "").trim().toLowerCase(); usados.add(k); const d = detAntes.get(k);
        return [i + 1, String(t.nombre || "").trim(), d?.capitulo || "", d?.observacion || "", d?.soporte || "", d?.espacio || ""]; });
      const hue = [...detAntes.entries()].filter(([k, d]) => !usados.has(k) && (d.capitulo || d.observacion || d.soporte || d.espacio)).slice(0, HUE1 - HUE0 + 1)
        .map(([, d]) => ["", d.nombre || "", d.capitulo, d.observacion, d.soporte, d.espacio || ""]);
      await graph(at, `${hojaD}/range(address='G3')`, { method: "PATCH", headers: h, body: JSON.stringify({ values: [["ESPACIO"]] }) }).catch(() => {});
      await graph(at, `${hojaD}/range(address='B${DET0}:G${DET1}')`, { method: "PATCH", headers: h, body: JSON.stringify({ values: filasD }) });
      await graph(at, `${hojaD}/range(address='B${HUE0}:G${HUE1}')`, { method: "PATCH", headers: h, body: JSON.stringify({ values: Array.from({ length: HUE1 - HUE0 + 1 }, (_, i) => hue[i] || ["", "", "", "", "", ""]) }) });
    }
    await poner("C35:D44", Array.from({ length: 10 }, (_, i) => { const r = (resp || [])[i]; return r ? [r.nombre, r.cargo || ""] : ["", ""]; }));
    // 3. Copia de lo escrito, para la próxima comparación
    await admin.from("excel_sincronia").upsert({ encargo_id: encargoId, modulo: MOD_SYNC(tipo), valores: (tareas || []).map((t: any) => filaDb(t, n)), actualizado: new Date().toISOString() });
  } finally {
    await graph(at, `/me/drive/items/${x.item.id}/workbook/closeSession`, { method: "POST", headers: h, body: "{}" }).catch(() => {});
  }
  return { archivo: { nombre: x.item.name, web: x.item.webUrl, carpeta: x.carpeta }, traidos, conflictos };
}
