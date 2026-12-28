// Plantillas de regenerativo (REG  I  GESTION DOCUMENTAL): los campos van entre corchetes, p. ej. [NOMBRE DEL ENCARGO].
// Se llenan en el Word (cuerpo, encabezados y pies) aunque Word haya partido el corchete en varios pedazos de texto.
// Lo que no se sabe se deja tal cual, entre corchetes, para terminarlo a mano.
// Copia idéntica en cuenta-cobro, documentos-word y onedrive-conexion (cada función se publica con la suya).
export const GESTION = "REG/REG  I  GESTION INTEGRAL/REG  I  GESTION DOCUMENTAL";
export const PLANTILLAS_REG: Record<string, string> = {
  propuesta: "REGPE_2XXXX_PLANTILLA PROPUESTA.docx",
  cuenta: "REGCC_2XXXX_PLANTILLA CUENTA DE COBRO.docx",
  adenda: "REGAD_2XXXX_PLANTILLA ADENDA.docx",
  acta: "REGAC_2XXXX_PLANTILLA ACTA.docx",
  informe: "REGIN_2XXXX_PLANTILLA INFORME.docx",
  carta: "REGCT_2XXXX_PLANTILLA CARTA.docx",
};

export type Contexto = { parte: "document" | "header" | "footer"; texto: string; previos: string[] };
// null: se deja el corchete · texto: reemplaza el corchete · {todo}: reemplaza todo el párrafo
export type Resolver = (campo: string, ctx: Contexto) => string | { todo: string } | null;

const escXml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const desXml = (t: string) => t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

export function llenarXml(xml: string, parte: Contexto["parte"], resolver: Resolver): string {
  const ts = [...xml.matchAll(/<w:t(\s[^>]*)?>([^<]*)<\/w:t>/g)].map((m) => ({ i: m.index!, len: m[0].length, attr: m[1] || "", txt: m[2] }));
  // Grupos = párrafos (los textos seguidos sin un cambio de párrafo entre ellos; sirve también con cuadros de texto anidados)
  const grupos: number[][] = []; let g: number[] = [];
  for (let k = 0; k < ts.length; k++) {
    if (k > 0 && /<\/w:p>|<w:p[ >]/.test(xml.slice(ts[k - 1].i + ts[k - 1].len, ts[k].i))) { grupos.push(g); g = []; }
    g.push(k);
  }
  if (g.length) grupos.push(g);
  const nuevos = ts.map((t) => t.txt);
  const previos: string[] = [];
  for (const gr of grupos) {
    const raw = gr.map((k) => ts[k].txt).join("");
    const texto = desXml(raw);
    if (raw.includes("[")) {
      const reps: { s: number; e: number; v: string }[] = [];
      let todo: string | null = null;
      for (const m of raw.matchAll(/\[[^\[\]]+\]/g)) {
        const r = resolver(desXml(m[0]), { parte, texto, previos: previos.slice(-4) });
        if (r == null) continue;
        if (typeof r === "object") { todo = r.todo; break; }
        reps.push({ s: m.index!, e: m.index! + m[0].length, v: escXml(r) });
      }
      if (todo != null) {
        const primero = gr.find((k) => ts[k].txt.length) ?? gr[0];
        for (const k of gr) nuevos[k] = k === primero ? escXml(todo) : "";
      } else if (reps.length) {
        let pos = 0, ri = 0;
        for (const k of gr) {
          const t = ts[k].txt; let s = "";
          for (let c = 0; c < t.length; c++) {
            const p = pos + c;
            while (ri < reps.length && reps[ri].e <= p) ri++;
            const r = reps[ri];
            if (r && p >= r.s && p < r.e) { if (p === r.s) s += r.v; } else s += t[c];
          }
          nuevos[k] = s; pos += t.length;
        }
      }
    }
    if (texto.trim()) previos.push(texto.trim());
  }
  let out = "", ult = 0;
  ts.forEach((t, k) => {
    out += xml.slice(ult, t.i);
    if (nuevos[k] === t.txt) out += xml.slice(t.i, t.i + t.len);
    else out += `<w:t${/xml:space=/.test(t.attr) ? t.attr : t.attr + ' xml:space="preserve"'}>${nuevos[k]}</w:t>`;
    ult = t.i + t.len;
  });
  return out + xml.slice(ult);
}

// Llena todas las partes de texto del Word (z = archivos del .docx ya descomprimidos, como texto)
export function llenarDocx(partes: Record<string, string>, resolver: Resolver) {
  const res: Record<string, string> = {};
  for (const [k, v] of Object.entries(partes)) {
    const m = k.match(/^word\/(document|header|footer)\d*\.xml$/); if (!m) continue;
    const y = llenarXml(v, m[1] as Contexto["parte"], resolver);
    if (y !== v) res[k] = y;
  }
  return res;
}

// Campos que aún faltan (entre corchetes, con letras; [30] y similares no cuentan)
export const pendientes = (xml: string) => [...new Set([...desXml((xml.match(/<w:t(?:\s[^>]*)?>[^<]*<\/w:t>/g) || []).map((t) => t.replace(/<[^>]+>/g, "")).join("")).matchAll(/\[[^\[\]]*[A-ZÁÉÍÓÚÑ]{2}[^\[\]]*\]/g)].map((m) => m[0]))];

// ---------- Datos comunes ----------
export const cop = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
export const corto = (n: string) => String(n || "").replace(/^\s*\d{2}\s+I\s+/, "").trim().toUpperCase();
export const hoyBogota = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
export const sinServicioOtro = (l: string[] | null | undefined) => (l || []).filter((s) => s && !/^otro$/i.test(s.trim()));
// Encabezado de servicios: los de la lista oficial; si el único es «Otro», va «OTROS»
export const servicioEncabezado = (l: string[] | null | undefined) => { const s = sinServicioOtro(l); return (s.length ? s : (l || []).some((x) => /^otro$/i.test(String(x).trim())) ? ["Otros"] : []).map((x) => x.toUpperCase()).join("  I  "); };
export const contacto = (c: any) => [c?.email, c?.telefono].map((x) => String(x || "").trim()).filter(Boolean).join("  ·  ");
export const nombreArchivo = (s: string) => s.replace(/[\\/:*?"<>|]/g, " ").replace(/\s+/g, " ").trim();

export type DatosDoc = { encargo?: string; cliente?: string; contacto?: string; codigo?: string; nn?: string; fecha: string; servicio?: string;
  ciudad?: string; asunto?: string; mas?: Resolver };
// Resolver de los campos que comparten todas las plantillas; d.mas atiende los propios de cada documento
export function resolverComun(d: DatosDoc): Resolver {
  const f = d.fecha.replaceAll("-", " "), aammdd = d.fecha.slice(2).replaceAll("-", "");
  const v = (x?: string) => (x && x.trim() ? x.trim() : null);
  return (campo, ctx) => {
    const r = d.mas ? d.mas(campo, ctx) : null; if (r != null) return r;
    switch (campo) {
      case "[NOMBRE DEL ENCARGO]": return v(d.encargo);
      case "[NOMBRE DEL CLIENTE]": return v(d.cliente);
      case "[CORREO · TELÉFONO]": return v(d.contacto);
      case "[CÓDIGO]": return v(d.codigo);
      case "[NN]": return v(d.nn);
      case "[SERVICIO]": return v(d.servicio);
      case "[AAMMDD]": return aammdd;
      case "[ASUNTO DE LA ADENDA]": case "[TEMA DEL INFORME]": case "[ASUNTO DE LA CARTA]": return v(d.asunto?.toUpperCase());
      case "[AAAA MM DD]":   // solo la fecha del documento (encabezado y línea de ciudad y fecha), no las de las tablas
        return ctx.parte !== "document" || /\|/.test(ctx.texto) || /·\s*\[AAAA MM DD\]\s*$/.test(ctx.texto) || /corte al \[AAAA MM DD\]/.test(ctx.texto) ? f : null;
      case "[CIUDAD]": return ctx.parte === "document" && /\[CIUDAD\]\s*·\s*\[AAAA/.test(ctx.texto) ? "Bogotá" : v(d.ciudad);
    }
    return null;
  };
}

// ---------- Propuesta: REGPE_[CÓDIGO] desde la propuesta del portal y la ficha del cliente ----------
export const listaY = (l: string[]) => l.length > 1 ? l.slice(0, -1).join(", ") + " y " + l[l.length - 1] : l[0] || "";
const PLAN: [number, RegExp][] = [[60, /iniciar/i], [30, /etapa 2|anteproyecto/i], [10, /entrega final|documentaci/i]];
export function datosPropuesta(p: any, c: any, fecha = hoyBogota()): DatosDoc {
  const servicios = sinServicioOtro(p.servicios);
  const hon = Number(p.honorarios) || 0;
  const doc = [c?.tipo_documento, c?.documento].filter(Boolean).join(" ") || (p.documento_cliente && !/^x+$/i.test(p.documento_cliente) ? p.documento_cliente : "");
  const ciudad = String(p.ubicacion || "").replace(/^colombia,\s*/i, "").split(/\s+I\s+/)[0].trim();
  const AREAS: [RegExp, string][] = [[/predio/i, "area_predio"], [/licencia/i, "area_licencia"], [/existente/i, "area_existente"], [/intervenida/i, "area_intervenida"]];
  const val = (x: any) => (x == null || !String(x).trim() || /^x+$/i.test(String(x).trim()) ? null : String(x).trim());
  return {
    encargo: String(p.nombre || "").toUpperCase(), cliente: c?.nombre || "", contacto: contacto(c), codigo: String(p.codigo || "").replace(/^(REGPE|SCREG)_/i, ""),
    fecha, servicio: servicioEncabezado(p.servicios), ciudad,
    mas: (campo, ctx) => {
      switch (campo) {
        case "[NOMBRE DEL PROPIETARIO]": return val(p.propietario) ?? { todo: "" };   // sin propietario, el renglón queda vacío
        case "[SERVICIOS]": return servicios.length ? listaY(servicios.map((s) => s.toLowerCase())) : null;
        case "[CIUDAD DEL ENCARGO]": return val(p.ubicacion);
        case "[DIRECCIÓN DEL ENCARGO]": return val(p.direccion);
        case "[CATEGORÍA DE TRABAJO SEGÚN EL DECRETO 2090 DE 1989]": return val(p.categoria_trabajo);
        case "[SERVICIO REGENERATIVO]": return servicioEncabezado(p.servicios) || null;
        case "[TIPO Y NÚMERO DE DOCUMENTO]": return val(doc);
        case "[ÁREA]": {
          const et = ctx.previos[ctx.previos.length - 1] || ""; const k = AREAS.find(([re]) => re.test(et))?.[1]; const v = k ? val(p[k]) : null;
          if (!v) return null;
          return /^\d[\d.,]*$/.test(v) ? v : { todo: v };   // número solo: queda «120 m²»; texto: reemplaza el renglón
        }
        case "[VALOR]": {
          if (!hon) return null;
          const prev = ctx.previos.slice(-2).join(" | ");
          if (/costo total del encargo|total del encargo/i.test(ctx.previos[ctx.previos.length - 1] || "")) return cop(hon);
          const pc = PLAN.find(([n, re]) => new RegExp(`(^|\\| )${n}\\s*%`).test(prev) || re.test(ctx.previos[ctx.previos.length - 1] || ""));
          return pc ? cop(hon * pc[0] / 100) : null;
        }
      }
      return null;
    },
  };
}

// ---------- Cuenta de cobro ----------
// RUT de regenerativo: se guarda una vez en Ajustes · Cuentas de cobro. La cuenta de ahorros y el titular ya van escritos en la plantilla.
// Si alguno sigue entre corchetes, la cuenta queda en Word para llenarla a mano
export const CAMPOS_PRIVADOS = ["[NÚMERO DE RUT]", "[NÚMERO DE CUENTA]", "[CC O NIT DEL TITULAR]"];
export const MOMENTOS: Record<number, string> = { 60: "para iniciar el proyecto", 30: "entrega de la Etapa 2 – Anteproyecto", 10: "entrega final del proyecto – Documentación técnica" };
export function conceptoSugerido(nombre: string, codigo: string, valor?: number, honorarios?: number) {
  const pct = valor && honorarios ? Math.round(valor / honorarios * 100) : 0;
  return `${pct || "[PORCENTAJE]"} % del encargo ${nombre}: ${MOMENTOS[pct] || "[MOMENTO DE PAGO]"}, según la propuesta REGPE_${codigo}.`;
}
export function datosCuenta(e: any, c: any, x: { numero: string; fecha: string; valor?: number; letras?: string; concepto?: string; documento?: string; contacto?: string; direccion?: string; rut?: string }): DatosDoc {
  return {
    encargo: corto(e.nombre), cliente: c?.nombre || "", contacto: x.contacto ?? contacto(c), codigo: String(e.codigo || "").replace(/^(REGPE|SCREG)_/i, ""),
    nn: x.numero, fecha: x.fecha, servicio: servicioEncabezado(e.servicios),
    mas: (campo, ctx) => {
      if (/según la propuesta/.test(ctx.texto) && x.concepto) return { todo: x.concepto };
      switch (campo) {
        case "[NIT O CC Y NÚMERO]": return x.documento || null;
        case "[NÚMERO DE RUT]": return x.rut || null;   // el de regenerativo (Ajustes · Cuentas de cobro); el del cliente no se pide
        case "[DIRECCIÓN, CIUDAD]": return x.direccion || null;
        case "[VALOR]": return x.valor ? cop(x.valor) : null;
        case "[VALOR EN LETRAS]": return x.letras ? x.letras.replace(/\s*pesos COP$/i, "") : null;
      }
      return null;
    },
  };
}

// ---------- Adenda, acta, informe y carta: datos del encargo y del cliente ----------
export const ACTA_SUBTIPOS: Record<string, string> = { INICIO: "el inicio", ENTREGA: "la entrega", "REUNIÓN": "la reunión" };
// p: la propuesta de la que nació el encargo; sus datos llenan lo que el encargo no tiene (propietario, categoría, áreas, valor…)
export function datosDocumento(e: any, c: any, x: { nn: string; fecha: string; asunto?: string; subtipo?: string }, p?: any): DatosDoc {
  const sub = String(x.subtipo || "").toUpperCase();
  const deProp = p ? datosPropuesta(p, c, x.fecha).mas! : null;
  return {
    encargo: corto(e?.nombre), cliente: c?.nombre || "", contacto: contacto(c), codigo: String(e?.codigo || "").replace(/^(REGPE|SCREG)_/i, ""),
    nn: x.nn, fecha: x.fecha, servicio: servicioEncabezado(e?.servicios), asunto: x.asunto, ciudad: e?.ciudad || "",
    mas: (campo, ctx) => {
      if (campo === "[INICIO / ENTREGA / REUNIÓN]") return ACTA_SUBTIPOS[sub] ? sub : null;
      if (campo === "[REUNIÓN O ENTREGA]") return ACTA_SUBTIPOS[sub] || null;
      // Contratos: identificación y datos de contacto del cliente (los del bloque de firma de regenerativo se dejan a mano)
      const v = (x: unknown) => (x == null || !String(x).trim() || /^x+$/i.test(String(x).trim()) ? null : String(x).trim());
      const deRegenerativo = ctx && ctx.previos.slice(-3).some((t) => /C\.C\. \[N[ÚU]MERO\]|TITULAR DE REGENERATIVO/i.test(t));
      switch (campo) {
        case "[TIPO Y NÚMERO DE DOCUMENTO]": return v([c?.tipo_documento, c?.documento].filter(Boolean).join(" "));
        case "[CORREO]": return deRegenerativo ? null : v(c?.email);
        case "[TELÉFONO]": return deRegenerativo ? null : v(c?.telefono);
        case "[DIRECCIÓN]": return deRegenerativo ? null : v(c?.direccion);
        case "[DIRECCIÓN DEL ENCARGO]": return v(e?.direccion);
        case "[CIUDAD Y DIRECCIÓN DEL ENCARGO]": return v([e?.ciudad, e?.direccion].filter((x) => v(x)).join(", "));
      }
      return deProp ? deProp(campo, ctx) : null;
    },
  };
}
