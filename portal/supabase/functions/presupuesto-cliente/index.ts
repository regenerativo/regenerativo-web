// Presupuesto para el CLIENTE del encargo (solo lectura). POST {encargo_id}.
// Devuelve solo lo presupuestado por capítulo y por espacio (sin APU, sin precios unitarios, sin ejecutado ni observaciones),
// leído del Excel interno de PRESUPUESTO. Solo responde cuando regenerativo ya publicó un PDF del presupuesto en esa carpeta
// (…PRESUPUESTO POR CAPITULOS.pdf o …POR ESPACIOS.pdf): así el cliente nunca ve un borrador. Acceso: quien tenga rol en el encargo.
// {tipo:'obra'|'diseno'}: PPTO OBRA (por defecto; también los PDF y el Excel con los nombres de antes) o PPTO DISEÑO.
// Devuelve también la versión (nombre y fecha) del presupuesto publicado y del Excel REGCRO de la programación. {solo_version} no lee el Excel.
import { createClient } from "npm:@supabase/supabase-js@2";

const TENANT = "d5bde326-cff3-4067-b8ed-8821209cee21";
const CLIENTE = "5fb20396-2b10-470b-b028-86f4b6e9d9ca";
const ALCANCE = "offline_access Files.ReadWrite Mail.Read User.Read";
const RAIZ = "REG";
const FILA0 = 11, FILA1 = 208;
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (c: unknown, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const URL_SB = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const enc = (p: string) => p.split("/").map(encodeURIComponent).join("/");
const txt = (v: unknown) => (v == null ? "" : String(v)).trim();
const numero = (v: unknown) => { const n = typeof v === "number" ? v : Number(String(v ?? "").replace(/\./g, "").replace(",", ".")); return Number.isFinite(n) ? n : 0; };
// Versiones como las maneja Andrés: v01, v02, v03… tomadas del nombre del archivo
const verDe = (n: string) => { const m = String(n || "").replace(/\.[a-z0-9]+$/i, "").match(/(?:^|[_\s-])v(\d{1,3})$/i) || String(n || "").match(/(?:^|[_\s-])v(\d{1,3})(?=[_\s.-])/i); return m ? Number(m[1]) : 0; };
const vTxt = (k: number) => `v${String(k).padStart(2, "0")}`;
const hoja = (n: string) => `worksheets('${encodeURIComponent(n.replace(/'/g, "''"))}')`;

async function accesoGraph() {
  const { data } = await admin.from("integraciones").select("refresh_token").eq("id", "onedrive").maybeSingle();
  if (!data?.refresh_token) throw new Error("OneDrive no está conectado.");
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
  if (!r.ok) throw new Error(d?.error?.message || `Graph ${r.status}`);
  return d;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const b = await req.json().catch(() => ({}));
    if (!b.encargo_id) return json({ error: "Falta el encargo." }, 400);
    const usuario = createClient(URL_SB, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const [{ data: esAdmin }, { data: rol }] = await Promise.all([usuario.rpc("es_admin"), usuario.rpc("rol_en_encargo", { p_encargo: b.encargo_id })]);
    if (!esAdmin && !rol) return json({ error: "Sin acceso." }, 403);
    const { data: e } = await admin.from("encargos").select("nombre,onedrive_carpeta,modulo_presupuesto").eq("id", b.encargo_id).single();
    if (!e) return json({ error: "Encargo no encontrado." }, 404);
    const at = await accesoGraph();
    const base = e.onedrive_carpeta || `${RAIZ}/${String(e.nombre).toUpperCase()}`;
    const hijosDe = async (ruta: string) => { try { return (await graph(at, `/me/drive/root:/${enc(ruta)}:/children?$top=200&$select=id,name,file,lastModifiedDateTime`))?.value || []; } catch (_) { return []; } };
    // Versión de la programación: el Excel REGCRO de PROGRAMACIÓN (solo su nombre y fecha; el cliente no recibe el archivo)
    let programacion: any = null;
    for (const c of ["PROGRAMACIÓN/FASE OBRA", "PROGRAMACIÓN", "PROGRAMACION"]) {   // cada fase en su carpeta (30 dic 2026); lo suelto de antes también
      const x = (await hijosDe(`${base}/${c}`)).filter((f: any) => f.file && /\.xlsx$/i.test(f.name) && (/^(\d{6}_)?REGCRO_/i.test(f.name) || /CRONOGRAMA DE OBRA/i.test(f.name)) && !/CRONOGRAMA DE DISE(Ñ|N)O/i.test(f.name))
        .sort((p1: any, p2: any) => (p2.lastModifiedDateTime > p1.lastModifiedDateTime ? 1 : -1))[0];
      if (x) { programacion = { nombre: x.name.replace(/\.xlsx$/i, ""), fecha: x.lastModifiedDateTime, v: vTxt(verDe(x.name) || 1) }; break; }
    }
    if (e.modulo_presupuesto === false) return json({ publicado: false, programacion });
    // PPTO DISEÑO o PPTO OBRA: sus PDF publicados y su Excel interno (el de obra también con los nombres de antes)
    const diseno = b.tipo === "diseno";
    const esDis = (n: string) => /PPTO DISE(Ñ|N)O/i.test(n);
    const pdfDelTipo = (n: string) => /\.pdf$/i.test(n) && !/^ZL_/i.test(n) && (diseno ? esDis(n) : !esDis(n));
    const xlsDelTipo = (n: string) => /\.xlsx$/i.test(n) && (diseno ? esDis(n) : /PRESUPUESTO INTERNO|PPTO INTERNO|PPTO OBRA/i.test(n) && !esDis(n));
    // Cada fase en su carpeta (Andrés, 30 dic 2026): PRESUPUESTO/FASE DISEÑO y PRESUPUESTO/FASE OBRA; lo suelto en PRESUPUESTO (de antes) también cuenta
    const FASE = `${base}/PRESUPUESTO/${diseno ? "FASE DISEÑO" : "FASE OBRA"}`;
    // Cada archivo lleva su ruta dentro del encargo, para que el cliente baje el presupuesto detallado desde su portal
    const conRuta = (l: any[], r: string) => l.map((f: any) => ({ ...f, ruta: `${r}/${f.name}` }));
    // Lo publicado al cliente va en PRESUPUESTO/DOC _ CLIENTE (31 dic 2026); lo de antes, en la fase o suelto, también cuenta
    const deAmbas = async () => [...conRuta(await hijosDe(`${base}/PRESUPUESTO/DOC _ CLIENTE`), "PRESUPUESTO/DOC _ CLIENTE"), ...conRuta(await hijosDe(FASE), FASE.slice(base.length + 1)), ...conRuta(await hijosDe(`${base}/PRESUPUESTO`), "PRESUPUESTO")];
    if (b.accion === "pres_versionar") {
      // Recién publicado desde el portal: al PDF sin versión en el nombre se le pone la siguiente (…_v02.pdf)
      if (!esAdmin && rol !== "equipo") return json({ error: "Sin acceso." }, 403);
      const vista = b.vista === "espacios" ? /POR ESPACIOS/i : /POR CAPITULOS/i;
      const l = (await deAmbas()).filter((f: any) => f.file && pdfDelTipo(f.name) && vista.test(f.name));
      const sinV = l.filter((f: any) => !verDe(f.name)).sort((p1: any, p2: any) => (p2.lastModifiedDateTime > p1.lastModifiedDateTime ? 1 : -1))[0];
      if (!sinV) return json({ ok: true });
      const sig = Math.max(0, ...l.map((f: any) => verDe(f.name))) + 1;
      const nuevo = sinV.name.replace(/\.pdf$/i, `_${vTxt(sig)}.pdf`);
      await graph(at, `/me/drive/items/${sinV.id}?@microsoft.graph.conflictBehavior=rename`, { method: "PATCH", body: JSON.stringify({ name: nuevo }) });
      return json({ ok: true, nombre: nuevo, v: vTxt(sig) });
    }
    const hijos = await deAmbas();
    const pdfs = hijos.filter((f: any) => f.file && pdfDelTipo(f.name) && /(PRESUPUESTO|PPTO OBRA|PPTO DISE(Ñ|N)O) POR (CAPITULOS|ESPACIOS)([_\s-]v\d{1,3})?\.pdf$/i.test(f.name))
      .sort((p1: any, p2: any) => (p2.lastModifiedDateTime > p1.lastModifiedDateTime ? 1 : -1));
    const xls = hijos.filter((f: any) => f.file && xlsDelTipo(f.name))
      .sort((p1: any, p2: any) => (p2.lastModifiedDateTime > p1.lastModifiedDateTime ? 1 : -1))[0];
    if (!pdfs.length || !xls) return json({ publicado: false, programacion });
    // La versión que ve el cliente es el último PDF publicado. Sus cifras se guardan (ZL_PRESUPUESTO INTERNO_VERSION CLIENTE.json, oculto al cliente)
    // la primera vez que se leen sin que el Excel haya cambiado después de publicar; si el Excel cambia después, el cliente sigue
    // viendo las cifras de la versión publicada hasta que se publique otra.
    const ultimo = pdfs[0];
    const mismaVista = pdfs.filter((f: any) => /ESPACIOS/i.test(f.name) === /ESPACIOS/i.test(ultimo.name)).reverse();   // de la más vieja a la más nueva
    const version = { nombre: ultimo.name.replace(/\.pdf$/i, ""), ruta: ultimo.ruta, fecha: ultimo.lastModifiedDateTime, v: vTxt(verDe(ultimo.name) || (mismaVista.findIndex((f: any) => f.id === ultimo.id) + 1)) };
    const documentos = pdfs.map((f: any) => ({ nombre: f.name, fecha: f.lastModifiedDateTime, vista: /ESPACIOS/i.test(f.name) ? "espacios" : "capitulos" }));
    const excelCambio = new Date(xls.lastModifiedDateTime).getTime() > new Date(ultimo.lastModifiedDateTime).getTime() + 120000;
    // Las cifras de la versión publicada van con lo interno de la fase; si no están ahí, se leen donde quedaron antes (suelto en PRESUPUESTO)
    const NSNAP = diseno ? "ZL_PPTO DISEÑO_VERSION CLIENTE.json" : "ZL_PRESUPUESTO INTERNO_VERSION CLIENTE.json";
    const SNAP = `${FASE}/ZL_PUBLICACION INTERNA/${NSNAP}`;
    let snap: any = null;
    for (const ruta of [SNAP, `${base}/PRESUPUESTO/${NSNAP}`]) {
      try { const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${enc(ruta)}:/content`, { headers: { Authorization: `Bearer ${at}` } }); if (r.ok) { snap = await r.json(); break; } } catch (_) { snap = null; }
    }
    if (b.solo_version) return json({ publicado: true, version, programacion, documentos, excel_cambio: excelCambio, excel_fecha: xls.lastModifiedDateTime });
    if (excelCambio && snap?.version?.nombre === version.nombre && snap?.datos) return json({ publicado: true, version, programacion, documentos, excel_cambio: true, ...snap.datos });
    // Lectura sin guardar cambios (sesión que no persiste)
    const ses = await graph(at, `/me/drive/items/${xls.id}/workbook/createSession`, { method: "POST", body: JSON.stringify({ persistChanges: false }) });
    const hd = { "workbook-session-id": ses.id };
    const rango = async (nh: string, dir: string) => (await graph(at, `/me/drive/items/${xls.id}/workbook/${hoja(nh)}/range(address='${dir}')?$select=values`, { headers: hd }))?.values || [];
    let datos: unknown[][], filas: unknown[][], caps: unknown[][], esps: unknown[][], cierre: unknown[][];
    try {
      [datos, filas, caps, esps, cierre] = await Promise.all([rango("DATOS", "A10:B10"), rango("PRESUPUESTO", `A${FILA0}:I${FILA1}`), rango("LISTAS", "A5:J54"), rango("LISTAS", "L5:R34"), rango("LISTAS", "T5:V12")]);
    } finally {
      await graph(at, `/me/drive/items/${xls.id}/workbook/closeSession`, { method: "POST", headers: hd, body: "{}" }).catch(() => {});
    }
    const totales = cierre.filter((r) => txt(r[1])).map((r) => ({ texto: txt(r[1]), valor: numero(r[2]) }));
    const val = (t: RegExp) => totales.find((x) => t.test(x.texto))?.valor || 0;
    const cuerpo = {
      capitulos: caps.filter((r) => txt(r[0]) && numero(r[9]) > 0).map((r) => ({ titulo: txt(r[2]), grupo: txt(r[3]), subtotal: numero(r[9]) })),
      espacios: esps.filter((r) => txt(r[0]) && numero(r[6]) > 0).map((r) => ({ nombre: txt(r[0]), subtotal: numero(r[6]) })),
      items: filas.filter((r) => txt(r[0]) && numero(r[6]) > 0 && numero(r[8]) > 0)
        .map((r) => ({ capitulo: txt(r[2]), espacio: txt(r[3]) || "General", descripcion: txt(r[4]), unidad: txt(r[5]), cant: numero(r[6]), total: numero(r[8]) })),
      resumen: { capitulos: val(/^total cap/i), total: val(/total del encargo/i) },
      area: numero(datos[0]?.[1]),
    };
    // Guarda las cifras de esta versión cuando el Excel no ha cambiado después de publicar
    if (!excelCambio && snap?.version?.nombre !== version.nombre) {
      await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${enc(SNAP)}:/content?@microsoft.graph.conflictBehavior=replace`, {
        method: "PUT", headers: { Authorization: `Bearer ${at}`, "Content-Type": "application/json" }, body: JSON.stringify({ version, guardado: new Date().toISOString(), datos: cuerpo }),
      }).catch(() => {});
    }
    return json({ publicado: true, version, programacion, documentos, excel_cambio: excelCambio, ...cuerpo });
  } catch (err) {
    return json({ error: (err as Error).message }, 500);
  }
});
