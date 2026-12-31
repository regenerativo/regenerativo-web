// Correos del portal: una sola plantilla y un armador por cada correo. Las funciones (correo-cliente, avisos-cliente,
// invitar, aviso-comentario, enlace-onedrive, subir-cliente…) solo reúnen los datos y llaman al armador; la lámina de muestra
// usa estos mismos armadores, así lo que se aprueba es exactamente lo que llega.
//
// Nitidez: todo es texto, también «PORTAL DE ENCARGOS» y la firma «Por ___ regenerativo»; la única imagen es la franja del membrete (una foto).
// Gmail y Outlook no cargan Stolzl: lo que va en Stolzl sale ahí en Arial; en Apple Mail y el iPhone sale en Stolzl.
export const PORTAL = "https://regenerativo.co/portal/";
export const CORREO_PROYECTOS = "proyectos@regenerativo.co";
const ASSETS = "https://regenerativo.co/portal/assets";
export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" } as any)[x]);
export const escH = esc;
const TINTA = "#1D1D1B", GR = "#7A7A7A", PUNTOS = "1px dotted #CFCFCF";
const TEXTO = `font-family:'Metronic Pro',Arial,sans-serif;color:${TINTA}`;
const STOLZL = "font-family:Stolzl,Arial,sans-serif;font-weight:500";

// ---------- Piezas ----------
// Encabezado: «PORTAL DE ENCARGOS» como texto y debajo la franja del membrete (la foto de la plantilla, a 5,8x de su tamaño en el correo)
const encabezado = `<p style="margin:10px 0 0;${STOLZL};font-size:12px;line-height:1;letter-spacing:.02em;color:${TINTA}">PORTAL DE ENCARGOS</p>`
  + `<img src="${ASSETS}/membrete-franja.png" width="440" height="4" alt="" style="display:block;width:440px;max-width:100%;height:4px;border:0;border-radius:2px;margin:20px 0 0">`;
const pie = `<table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr><td style="width:35px;height:0;border-top:2px solid #00758F;font-size:0;line-height:0">&nbsp;</td></tr></table>`
  + `<p style="margin:12px 0 0;${STOLZL};font-size:16px;line-height:1.2;color:${TINTA}">Área de Proyectos</p>`
  // Firma de marca como texto (nítida en cualquier pantalla): «Por» en Stolzl Light, la línea dibujada como línea y «regenerativo» en Stolzl Medium
  + `<p style="margin:10px 0 8px;font-size:14px;line-height:1.2;color:${TINTA};white-space:nowrap"><span style="font-family:'Stolzl Light',Stolzl,Arial,sans-serif;font-weight:300">Por</span>`
  + `<span style="display:inline-block;width:22px;height:0;border-top:1.4px solid ${TINTA};margin:0 5px;vertical-align:baseline;font-size:0;line-height:0">&nbsp;</span>`
  + `<span style="${STOLZL}">regenerativo</span></p>`
  + `<p style="margin:0;font-size:12px;line-height:1.6;color:${GR}"><a href="https://www.regenerativo.co" style="color:${GR};text-decoration:none">www.regenerativo.co</a><br>`
  + `<a href="https://www.instagram.com/_regenerativo_" style="color:${GR};text-decoration:none">@_regenerativo_</a>&nbsp;&nbsp;&nbsp;<a href="tel:+573202150932" style="color:${GR};text-decoration:none">+57 320 215 0932</a></p>`;
export const membrete = (contenido: string) => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>
@font-face{font-family:"Metronic Pro";src:url(${ASSETS}/fonts/metronic-regular.woff) format("woff")}
@font-face{font-family:"Stolzl";font-weight:500;src:url(${ASSETS}/fonts/stolzl-medium.woff) format("woff")}
@font-face{font-family:"Stolzl Light";font-weight:300;src:url(${ASSETS}/fonts/stolzl-light.woff) format("woff")}</style></head>
<body style="margin:0;padding:0;background:#ffffff"><table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;background:#ffffff;border-collapse:collapse;margin:0">
<tr><td style="padding:32px 32px 0">${encabezado}</td></tr>
<tr><td style="padding:30px 32px 8px;${TEXTO};font-size:15px;line-height:1.55">${contenido}</td></tr>
<tr><td style="padding:34px 32px 32px;${TEXTO}">${pie}</td></tr>
</table></body></html>`;
export const CEJA = (t: string) => `<p style="margin:0 0 6px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:${GR}">${esc(t)}</p>`;
// Nombre del encargo en Stolzl y debajo el cliente (en todos los correos)
export const TITULO = (encargo: string, cliente = "", m = 18) => `<h2 style="margin:0 0 4px;${STOLZL};font-size:20px;line-height:1.3;letter-spacing:.01em;color:${TINTA}">${esc(encargo)}</h2>`
  + `<p style="margin:0 0 ${m}px;color:${GR};font-size:14px">${cliente ? esc(String(cliente).toUpperCase()) + " · CLIENTE" : "&nbsp;"}</p>`;
export const BOTON = (texto = "Ver en el portal", url = PORTAL) => `<p style="margin:24px 0"><a href="${esc(url)}" style="display:inline-block;background:${TINTA};color:#ffffff;text-decoration:none;border-radius:999px;padding:11px 22px;font-size:14px">${esc(texto)}</a></p>`;
export const P = (t: string, m = 12) => `<p style="font-size:15px;line-height:1.55;margin:0 0 ${m}px">${t}</p>`;
export const CAJA = (t: string) => `<p style="font-size:16px;line-height:1.5;border-top:${PUNTOS};border-bottom:${PUNTOS};padding:12px 0;margin:0">${esc(t).replace(/\n/g, "<br>")}</p>`;
export const GRIS_P = (t: string, m = 6) => `<p style="color:${GR};margin:0 0 ${m}px">${t}</p>`;
export const GRIS = GRIS_P;
const ETIQ = (t: string) => `<p style="font-size:15px;line-height:1.5;margin:0 0 8px;font-weight:700;letter-spacing:.04em">${esc(t)}</p>`;
export const LISTA = (titulo: string, items: string[]) => ETIQ(titulo)
  + `<ul style="list-style:none;margin:0 0 22px;padding:0;font-size:15px;line-height:1.5;max-width:520px;border-top:${PUNTOS}">${items.map((c) => `<li style="padding:9px 0;border-bottom:${PUNTOS}">${esc(c)}</li>`).join("")}</ul>`;
const TABLA2 = (filas: [string, string][]) => `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;max-width:520px;border-collapse:collapse;margin:0 0 22px;font-size:15px;border-top:${PUNTOS}">`
  + filas.map(([a, b]) => `<tr><td style="padding:9px 0;border-bottom:${PUNTOS}">${esc(a)}</td><td style="padding:9px 0;border-bottom:${PUNTOS};color:${GR};text-align:right">${esc(b)}</td></tr>`).join("") + `</table>`;
const NOTA = (t: string) => `<p style="margin:0;color:${GR};font-size:12px">${t}</p>`;
export const NOTA_CLIENTE = (correos: string[]) => NOTA(`Entra en regenerativo.co/portal, pestaña Clientes, con tu correo ${esc(correos[0] || "")}. Cada vez que inicies sesión te llega a ese correo un código de 6 dígitos para entrar.`);
export const asuntoREG = (encargo: string, texto: string) => `REG  I  ${String(encargo || "").replace(/^\s*\d{2}\s+I\s+/, "").trim()}  I  ${texto}`;
const hora = (d?: string | Date) => new Date(d || Date.now()).toLocaleString("es-CO", { timeZone: "America/Bogota" });
// Primer nombre para saludar (si el cliente es una empresa, el nombre completo)
export const saludo = (nombre: string) => { const t = String(nombre || "").trim(); if (!t) return ""; if (/\b(S\.?A\.?S?|LTDA|S\.A\.|INC|GROUP|CONSTRUCTORA|INVERSIONES)\b/i.test(t) || t.split(/\s+/).length > 4) return t; const w = t.split(/\s+/)[0]; return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); };
const conNombre = (cliente: string, resto: string, inicio: string) => saludo(cliente) ? `${esc(saludo(cliente))}, ${resto}` : inicio;

// ---------- Al cliente ----------
type Cli = { encargo: string; cliente?: string; correos: string[] };
export const plantillaCliente = (o: Cli & { ceja: string; cuerpo: string; boton?: boolean }) =>
  membrete(`${CEJA(o.ceja)}${TITULO(o.encargo, o.cliente)}${o.cuerpo}${o.boton === false ? "" : BOTON() + NOTA_CLIENTE(o.correos)}`);
export const correoBienvenidaCliente = (o: Cli) => plantillaCliente({ ...o, ceja: "Bienvenida",
  cuerpo: P(conNombre(o.cliente || "", "te damos la bienvenida al portal de encargos de regenerativo. Tu encargo ya está ahí.", "Te damos la bienvenida al portal de encargos de regenerativo. Tu encargo ya está ahí."))
    + P("Vas a encontrar los documentos que te enviemos, los pagos, el cronograma y un espacio para escribirnos tus dudas. Cada vez que haya algo nuevo te llega un aviso a este correo.", 0) });
export const correoPausaCliente = (o: Cli) => plantillaCliente({ ...o, ceja: "Avisos en pausa", boton: false,
  cuerpo: P(conNombre(o.cliente || "", "por ahora dejamos en pausa los avisos de este encargo en el portal de regenerativo, así que no te van a llegar correos de documentos ni de actualizaciones.", "Por ahora dejamos en pausa los avisos de este encargo en el portal de regenerativo, así que no te van a llegar correos de documentos ni de actualizaciones."))
    + P("Si tienes una duda, escríbenos a proyectos@regenerativo.co.", 0) });
// grupos: carpeta → archivos o subcarpetas nuevas; extra: párrafos ya armados (p. ej. el cronograma de obra)
export const correoActualizacionCliente = (o: Cli & { grupos: { titulo: string; items: string[] }[]; extra?: string }) => plantillaCliente({ ...o, ceja: "Actualización",
  cuerpo: P(conNombre(o.cliente || "", "hay novedades en tu encargo.", "Hay novedades en tu encargo.") + (o.grupos.length ? " Revisa los archivos nuevos en:" : ""), 14)
    + o.grupos.map((g) => LISTA(g.titulo.toUpperCase(), g.items)).join("") + (o.extra || "") });
// Resumen semanal (Andrés, 31 dic 2026): los domingos en la noche, lo que se cargó esa semana en su portal, sin adjuntos
export const correoResumenSemanalCliente = (o: Cli & { grupos: { titulo: string; items: string[] }[] }) => plantillaCliente({ ...o, ceja: "Resumen semanal",
  cuerpo: P(conNombre(o.cliente || "", "esta semana se cargaron estos documentos en tu portal.", "Esta semana se cargaron estos documentos en tu portal."), 14)
    + o.grupos.map((g) => LISTA(g.titulo.toUpperCase(), g.items)).join("") });
export const correoMensajeCliente = (o: Cli & { mensaje: string; pregunta?: string }) => plantillaCliente({ ...o, ceja: "Mensaje de regenerativo",
  cuerpo: o.pregunta
    ? P(conNombre(o.cliente || "", "te respondimos en el portal.", "Te respondimos en el portal."), 16) + GRIS_P("Tu mensaje") + P(esc(o.pregunta).replace(/\n/g, "<br>"), 16) + GRIS_P("Respuesta") + CAJA(o.mensaje)
    : CAJA(o.mensaje) + `<p style="color:${GR};font-size:13px;margin:14px 0 0">Si tienes una duda, escríbela en el portal en «¿Tienes una duda?».</p>` });

// ---------- Al asociado ----------
export const PUEDE_ASOCIADO = ["Datos del encargo y documentos", "Cuentas de cobro y plan de pagos", "Presupuesto y APU", "Programación y cronograma de obra", "Comentarios y mensajes al cliente"];
export const NO_PUEDE_ASOCIADO = ["Configuración del encargo: activarlo para el cliente, accesos y responsables", "Eliminar el encargo"];
export const correoBienvenidaAsociado = (o: { encargo: string; cliente?: string; nombre: string; codigo?: string; correo: string; responsables: { nombre: string; rol?: string }[]; enlace?: string }) =>
  membrete(CEJA("Bienvenida") + TITULO(o.encargo, o.cliente)
    + P(`Hola${o.nombre ? ", " + esc(String(o.nombre).split(/\s+/)[0]) : ""}. Te damos la bienvenida al portal de encargos de regenerativo.`)
    + P(`Desde ahora eres uno de los responsables de este encargo${o.codigo ? " (" + esc(o.codigo) + ")" : ""}.`, 14)
    + ETIQ("RESPONSABLES DEL ENCARGO") + TABLA2(o.responsables.map((r) => [r.nombre, r.rol || "Responsable"]))
    + LISTA("PUEDES EDITAR", PUEDE_ASOCIADO) + LISTA("NO PUEDES EDITAR", NO_PUEDE_ASOCIADO)
    + P(`Cada cambio que hagas le llega como aviso a ${CORREO_PROYECTOS}, y cuando alguien más del equipo cambie algo del encargo, el aviso te llega a ti.`)
    + (o.enlace
      ? P("Para entrar la primera vez, crea tu contraseña con este botón. El enlace sirve por 24 horas.", 0) + BOTON("Crear mi contraseña", o.enlace)
        + NOTA(`Después entras en regenerativo.co/portal, pestaña «Equipo regenerativo», con tu correo ${esc(o.correo)} y tu contraseña.`)
      : BOTON() + NOTA(`Entras en regenerativo.co/portal, pestaña «Equipo regenerativo», con tu correo ${esc(o.correo)} y tu contraseña.`)));

// ---------- A proyectos@ ----------
type Eq = { encargo: string; cliente?: string; cuando?: string | Date };
export const correoCambiosAsociado = (o: Eq & { quien: string; cambios: string[] }) =>
  membrete(CEJA("Cambios en el encargo") + TITULO(o.encargo, o.cliente, 6) + GRIS_P(`${esc(o.quien)} · ${hora(o.cuando)}`, 18) + LISTA("CAMBIOS", o.cambios) + BOTON());
export const correoDudaCliente = (o: Eq & { tipo: "Duda" | "Comentario"; quien?: string; texto: string }) =>
  membrete(CEJA(`${o.tipo} de cliente`) + TITULO(o.encargo, o.cliente, 6) + GRIS_P(`${esc(o.quien || "Cliente")} · ${hora(o.cuando)}`, 18) + CAJA(o.texto) + BOTON("Responder en el portal", PORTAL + "#/encargos"));
export const correoArchivoCliente = (o: Eq & { accion: "compartió" | "descargó"; archivo: string; carpeta?: string; url?: string }) =>
  membrete(CEJA(`El cliente ${o.accion} un documento`) + TITULO(o.encargo, o.cliente, 6) + GRIS_P(`${hora(o.cuando)}${o.carpeta ? " · " + esc(o.carpeta) : ""}`, 18) + CAJA(o.archivo) + (o.url ? BOTON("Abrir en OneDrive", o.url) : ""));
