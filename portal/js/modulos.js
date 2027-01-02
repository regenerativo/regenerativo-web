// Módulos del expediente: Brief, Propuesta, Contrato, Adendas, Presupuesto, Gantt, Informes y Base de precios.
import * as D from './datos.js?v=422';
import { descargarPDF, pdfDeDefinicion } from './pdf.js?v=422';
import { docProgramacion } from './pdf-programacion.js?v=422';
import { btnIco, btnTxt, enlaceFolder } from './iconos.js?v=422';
import { buscarEnPantalla, mostrarEnPagina } from './buscador-local.js?v=422';
import { cop, fecha, fechaCodigo, pct, aFecha, iso, diasDeTrabajo, finDeTrabajo, fechaCorte, ESTADOS_TAREA, DIAS_TRABAJO, esc } from './formato.js?v=422';

const $ = (s, r = document) => r.querySelector(s);
const xxx = v => (v === null || v === undefined || v === '' || v === 'XXX') ? '<span class="xxx">XXX</span>' : esc(v);
const ESTADOS_DOC = { borrador: 'Borrador', enviado: 'Enviado', aprobado: 'Aprobado', firmado: 'Firmado' };
const NOMBRE_DOC = { brief: 'BRIEF', propuesta: 'PROPUESTA', contrato: 'CONTRATO', adenda: 'ADENDA', informe: 'INFORME DE AVANCE' };

// ---------------- Nombres de archivo (regla de regenerativo) ----------------
export function nombreArchivo(e, tipo, doc, ext) {
  const f = fechaCodigo(doc?.fecha || new Date());
  if (tipo === 'propuesta') return `${f} _ ${e.codigo}_${e.nombre}.${ext}`;
  if (tipo === 'contrato') return `${f} _ ${doc?.contenido?.numero || 'REGOPS'} _ ${e.nombre}.${ext}`;
  const n = doc?.numero ? ' ' + String(doc.numero).padStart(2, '0') : '';
  const t = tipo === 'presupuesto' ? `PRESUPUESTO v${String(doc?.version || 1).padStart(2, '0')}` : tipo === 'gantt' ? 'CRONOGRAMA' : NOMBRE_DOC[tipo] + (tipo === 'brief' ? '' : n);
  return `${f} _ REG_${e.nombre} _ ${t}.${ext}`;
}

// ---------------- Impresión con membrete (papel legal) ----------------
const DESCRIPTOR = { brief: 'BRIEF', propuesta: 'PROPUESTA', contrato: 'CONTRATO', adenda: 'ADENDA', informe: 'INFORME', cuenta: 'CUENTA DE COBRO' };
// Membrete único: izquierda servicio + "Servicios" (gris); derecha tipo de documento + fecha (gris)
function membrete(e, tipo, d) {
  const n = d?.numero && ['adenda', 'informe', 'cuenta'].includes(tipo) ? ' ' + String(d.numero).padStart(2, '0') : '';
  const ref = tipo === 'contrato' && d?.contenido?.numero ? d.contenido.numero : tipo === 'propuesta' ? e.codigo : e.nombre;
  return { documento: `${DESCRIPTOR[tipo] || 'DOCUMENTO'}${n} _ ${ref}`, codigo: fechaCodigo(d?.fecha || new Date()) };
}
export async function imprimir(e, codigoFecha, cuerpo, nombre, documento) {
  try {
    document.body.classList.add('generando');
    await descargarPDF({ servicio: e.servicio?.nombre, documento, codigo: codigoFecha, nombre: nombre || `${codigoFecha} _ ${e.nombre}.pdf`, cuerpoHTML: cuerpo });
    return;
  } catch (err) { console.warn('PDF directo no disponible, uso impresión del navegador', err); }
  finally { document.body.classList.remove('generando'); }
  imprimirNavegador(e, codigoFecha, cuerpo, documento);
}
function imprimirNavegador(e, codigoFecha, cuerpo, documento) {
  let cont = $('#impresion');
  if (!cont) { cont = document.createElement('div'); cont.id = 'impresion'; document.body.appendChild(cont); }
  cont.innerHTML = `
    <div class="imp-cabeza"><div><div class="imp-servicio">${esc(((e.servicios?.length ? e.servicios.join(' · ') : e.servicio?.nombre) || 'XXX').toUpperCase())}</div><div class="imp-servicios">Servicios</div></div>
      <div style="text-align:right"><div class="imp-servicio">${esc(documento || '')}</div><div class="imp-servicios">${esc(codigoFecha)}</div></div></div>
    <div class="imp-banda"></div>
    <div class="imp-cuerpo">${cuerpo}</div>
    <div class="imp-pie"><div class="firma"><span class="por">Por</span><span class="linea"></span><span class="reg">regenerativo</span></div>
      <div class="imp-contacto">info@regenerativo.co &nbsp; @_regenerativo_ &nbsp; +57 320 215 0932</div></div>`;
  document.body.classList.add('imprimiendo');
  setTimeout(() => { window.print(); setTimeout(() => document.body.classList.remove('imprimiendo'), 300); }, 120);
}

/** Descarga Word (.doc) o Excel (.xls) a partir de HTML: Word y Excel lo abren y se guarda como .docx/.xlsx. */
export function descargar(nombre, html, tipo) {
  const estilos = `<style>body{font-family:'Metronic Pro',Arial;font-size:11pt;color:#1E221D}h1,h2,h3{font-family:'Stolzl',Arial;font-weight:400}
    table{border-collapse:collapse;width:100%}th{background:#D9D9D9;text-align:left;padding:4pt;font-size:9pt}td{padding:4pt;border-top:1px dotted #999;font-size:10pt}.num{text-align:right}.xxx{color:#800000}</style>`;
  const doc = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8">${estilos}</head><body>${html}</body></html>`;
  const blob = new Blob(['﻿' + doc], { type: tipo === 'xls' ? 'application/vnd.ms-excel' : 'application/msword' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ---------------- Barra común de documentos ----------------
function barraDoc(ctx, d, tipo) {
  const b = [];
  if (ctx.admin && d.estado === 'borrador') b.push(btnIco('enviar', 'Marcar enviado', 'data-doc="enviar"'));
  if (ctx.admin && tipo === 'contrato' && d.estado !== 'firmado') b.push(btnTxt('firmar', 'Firmar', 'Marcar firmado', 'data-doc="firmar"'));
  if (d.estado === 'enviado' && ctx.admin && tipo !== 'informe') b.push(btnTxt('check', 'Aprobar', 'Aprobar', 'data-doc="aprobar"', 'ok'));
  if (!(ctx.esCliente && ['presupuesto', 'gantt'].includes(tipo))) b.push(btnIco('descargar', 'Descargar PDF', 'data-doc="pdf"'));
  if (!ctx.esCliente) b.push(btnIco('archivo', 'Descargar Word', 'data-doc="word"'));
  return `<div class="barra-doc">
    <div><span class="etiqueta ${d.estado}">${ESTADOS_DOC[d.estado]}</span>
      <span class="sub"> &nbsp;${esc(d.titulo || '')} · versión ${d.version} · ${fecha(d.fecha)}</span>
      ${d.aprobado_por ? `<div class="sub">Aprobado por ${esc(d.aprobado_por)} · ${esc(d.aprobado_doc)} · registrado el ${fecha(d.aprobado_en?.slice(0, 10))}</div>` : ''}</div>
    <div class="barra-acc">${b.join('')}</div></div>`;
}

function montarBarra(ctx, d, tipo, cuerpoImpresion) {
  document.querySelectorAll(`[data-doc]`).forEach(btn => btn.onclick = async () => {
    const acc = btn.dataset.doc;
    try {
      if (acc === 'enviar') { await D.actualizarDocumento(d.id, { estado: 'enviado' }); return ctx.recargar(); }
      if (acc === 'firmar') { await D.actualizarDocumento(d.id, { estado: 'firmado' }); return ctx.recargar(); }
      if (acc === 'aprobar') {
        const nombre = await preguntar('¿Quién aprobó por parte del cliente?\n\nNombre completo.', { ok: 'Siguiente' }); if (!nombre) return;
        const cedula = await preguntar('¿Cómo lo aprobó?\n\nPor ejemplo: correo del 10/11, firma o reunión.', { ok: 'Aprobar' }); if (!cedula) return;
        await D.aprobarDocumento(d.id, nombre, cedula); return ctx.recargar();
      }
      const cuerpo = cuerpoImpresion();
      const m = membrete(ctx.e, tipo, d);
      if (acc === 'pdf') imprimir(ctx.e, m.codigo, cuerpo, nombreArchivo(ctx.e, tipo, d, 'pdf'), m.documento);
      if (acc === 'word') descargar(nombreArchivo(ctx.e, tipo, d, 'doc'), cuerpo, 'doc');
    } catch (err) { alert(err.message); }
  });
}

const vacioDoc = (ctx, tipo) => `<div class="vacio">${ctx.esCliente ? 'Todavía no hay documentos enviados en este módulo.' : `No hay ${tipo} en este encargo todavía.`}</div>`;


// Vista del cliente para documentos legales: solo tarjeta de descarga (PDF), sin texto en pantalla
const NOMBRE_TARJETA = { propuesta: 'la propuesta económica', contrato: 'el contrato', adenda: 'la adenda' };
function tarjetaDescarga(ctx, d, tipo, i) {
  const titulo = tipo === 'adenda' ? `Adenda ${String(d.numero).padStart(2, '0')}` : tipo === 'contrato' ? 'Contrato' : 'Propuesta económica';
  return `<div class="tarjeta-doc">
    <div class="td-txt"><b>${titulo}</b><span>A continuación encuentras el documento de ${NOMBRE_TARJETA[tipo]}.</span>
      <span class="sub">Versión ${d.version} · ${fecha(d.fecha)}${d.estado === 'aprobado' || d.estado === 'firmado' ? ' · ' + ESTADOS_DOC[d.estado] : ''}</span></div>
    ${btnIco('descargar', 'Descargar PDF', `data-dl="${i}"`)}</div>`;
}
function vistaClienteDocs(ctx, items) {
  return {
    html: items.map((x, i) => tarjetaDescarga(ctx, x.d, x.tipo, i)).join(''),
    montar: () => document.querySelectorAll('[data-dl]').forEach(b => b.onclick = () => {
      const x = items[Number(b.dataset.dl)];
      const m = membrete(ctx.e, x.tipo, x.d);
      imprimir(ctx.e, m.codigo, x.cuerpo(), nombreArchivo(ctx.e, x.tipo, x.d, 'pdf'), m.documento);
    }),
  };
}

// ---------------- Brief ----------------
async function brief(ctx) {
  const d = (await D.documentos(ctx.e.id, 'brief')).at(-1);
  if (!d) return { html: vacioDoc(ctx, 'brief') };
  const c = d.contenido;
  const cuerpo = () => `
    <h1 class="doc-titulo">Brief del encargo</h1><p class="doc-sub">${esc(ctx.e.nombre)}</p>
    <h3>Necesidades</h3><p>${esc(c.necesidades)}</p>
    <h3>Usuarios</h3><p>${esc(c.usuarios)}</p>
    <h3>Espacios</h3>
    <table><thead><tr><th>Espacio</th><th>Área</th><th>Requerimientos</th></tr></thead>
    <tbody>${(c.espacios || []).map(x => `<tr><td>${esc(x.nombre)}</td><td>${esc(x.area)}</td><td>${esc(x.requerimientos)}</td></tr>`).join('')}</tbody></table>
    <h3>Referentes</h3><ul>${(c.referentes || []).map(r => `<li>${esc(r)}</li>`).join('')}</ul>
    <h3>Presupuesto objetivo y tiempos</h3><p>${cop(c.presupuesto_objetivo)} · fecha deseada ${fecha(c.fecha_deseada)}</p>
    ${c.notas ? `<h3>Notas</h3><p>${esc(c.notas)}</p>` : ''}`;
  return { html: barraDoc(ctx, d, 'brief') + `<article class="hoja">${cuerpo()}</article>`, montar: () => montarBarra(ctx, d, 'brief', cuerpo) };
}

// ---------------- Propuesta ----------------
async function propuesta(ctx) {
  const d = (await D.documentos(ctx.e.id, 'propuesta')).at(-1);
  if (!d) return { html: vacioDoc(ctx, 'propuesta') };
  const c = d.contenido;
  const cuerpo = () => `
    <h1 class="doc-titulo">Propuesta económica</h1><p class="doc-sub">${esc(ctx.e.codigo)} · ${esc(ctx.e.nombre)} · ${xxx(ctx.e.cliente?.nombre)}</p>
    <p>${esc(c.introduccion)}</p>
    <h3>Alcance por etapas</h3>
    <table><thead><tr><th style="width:40px">Etapa</th><th>Nombre</th><th>Duración</th><th>Entregables</th></tr></thead>
    <tbody>${(c.etapas || []).map(x => `<tr><td>${esc(x.letra)}</td><td>${esc(x.nombre)}</td><td>${esc(x.duracion)}</td><td>${(x.entregables || []).map(esc).join('<br>')}</td></tr>`).join('')}</tbody></table>
    <h3>Honorarios</h3><p class="cifra">${cop(c.honorarios)}</p>
    <h3>Plan de pagos</h3>
    <table><thead><tr><th>%</th><th>Momento</th><th class="num">Valor</th></tr></thead>
    <tbody>${(c.pagos || []).map(x => `<tr><td>${pct(x.pct)}</td><td>${esc(x.momento)}</td><td class="num">${cop(x.pct * c.honorarios)}</td></tr>`).join('')}</tbody></table>
    <h3>Condiciones</h3>${(c.condiciones || []).map(x => `<p><b>${esc(x.titulo)}.</b> ${esc(x.texto)}</p>`).join('')}
    <p class="sub">Vigencia de la propuesta: ${esc(c.vigencia_dias)} días calendario.</p>
    <div class="cierre">Cordialmente,<br><br>Área de Proyectos<br><b>REGENERATIVO</b></div>`;
  if (ctx.esCliente) return vistaClienteDocs(ctx, [{ d, tipo: 'propuesta', cuerpo }]);
  return { html: barraDoc(ctx, d, 'propuesta') + `<article class="hoja">${cuerpo()}</article>`, montar: () => montarBarra(ctx, d, 'propuesta', cuerpo) };
}

// ---------------- Contrato ----------------
function variables(texto, ctx, prop) {
  const v = {
    'encargo.nombre': ctx.e.nombre, 'encargo.codigo': ctx.e.nombre, 'propuesta.codigo': ctx.e.codigo, 'encargo.direccion': ctx.e.direccion,
    'encargo.inicio': ctx.e.inicio ? fecha(ctx.e.inicio) : '', 'encargo.fin': ctx.e.fin ? fecha(ctx.e.fin) : '',
    'cliente.nombre': ctx.e.cliente?.nombre, 'propuesta.honorarios': prop?.contenido?.honorarios ? cop(prop.contenido.honorarios) : '',
  };
  return esc(texto).replace(/\{\{([\w.]+)\}\}/g, (_, k) => v[k] ? `<span class="var">${esc(v[k])}</span>` : '<span class="xxx">XXX</span>');
}
const romano = n => ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV','XVI','XVII','XVIII','XIX','XX'][n - 1] || n;

async function contrato(ctx) {
  const [docs, props, adendas] = await Promise.all([D.documentos(ctx.e.id, 'contrato'), D.documentos(ctx.e.id, 'propuesta'), D.documentos(ctx.e.id, 'adenda')]);
  const d = docs.at(-1); if (!d) return { html: vacioDoc(ctx, 'contrato') };
  const prop = props.at(-1), c = d.contenido;
  const inicial = prop?.contenido?.honorarios || 0;
  const sumaAdendas = adendas.filter(a => ['aprobado', 'firmado'].includes(a.estado)).reduce((s, a) => s + (a.contenido.valor || 0), 0);
  const cuerpo = () => `
    <h1 class="doc-titulo">Contrato de prestación de servicios</h1>
    <p class="doc-sub">No. ${esc(c.numero)} ${fechaCodigo(d.fecha)} celebrado entre ${xxx(ctx.e.cliente?.nombre)} y REGENERATIVO</p>
    <p>Entre <b>${xxx(ctx.e.cliente?.nombre)}</b>, identificado con ${xxx(ctx.e.cliente?.documento)}, quien en adelante se denomina EL CONTRATANTE, y <b>Andrés Fernando Correa Pardo</b>, quien actúa bajo la marca REGENERATIVO y en adelante se denomina EL CONTRATISTA, se celebra el presente contrato, previas las siguientes consideraciones:</p>
    <h3>Considerandos</h3><ol>${(c.considerandos || []).map(t => `<li>${variables(t, ctx, prop)}</li>`).join('')}</ol>
    <h3>Cláusulas</h3>
    ${(c.clausulas || []).map((x, i) => `<p><b>CLÁUSULA ${romano(i + 1)}. ${esc(x.titulo.toUpperCase())}.</b> ${variables(x.texto, ctx, prop)}</p>`).join('')}
    <p class="sub">Anexo 1: Propuesta económica ${esc(ctx.e.codigo)}.</p>
    <div class="firmas"><div>EL CONTRATANTE<br><br><br>${xxx(ctx.e.cliente?.representante || ctx.e.cliente?.nombre)}</div><div>EL CONTRATISTA<br><br><br>Andrés Fernando Correa Pardo<br>REGENERATIVO</div></div>`;
  const resumen = `<div class="kpis kpis-3">
    <div class="kpi"><div class="et">Valor inicial</div><div class="va">${cop(inicial)}</div><div class="su">Propuesta aprobada (Anexo 1)</div></div>
    <div class="kpi"><div class="et">Adendas aprobadas</div><div class="va">${cop(sumaAdendas)}</div><div class="su">${adendas.length} adenda(s) en total</div></div>
    <div class="kpi"><div class="et">Valor total del contrato</div><div class="va">${cop(inicial + sumaAdendas)}</div><div class="su">Se calcula solo</div></div></div>`;
  if (ctx.esCliente) return vistaClienteDocs(ctx, [{ d, tipo: 'contrato', cuerpo }, ...adendas.map(a => ({ d: a, tipo: 'adenda', cuerpo: () => cuerpoAdenda(ctx, a) }))]);
  return { html: barraDoc(ctx, d, 'contrato') + resumen + `<article class="hoja">${cuerpo()}</article>`, montar: () => montarBarra(ctx, d, 'contrato', cuerpo) };
}

// ---------------- Adendas ----------------
function cuerpoAdenda(ctx, a) {
  const c = a.contenido;
  return `
    <h1 class="doc-titulo">Adenda ${String(a.numero).padStart(2, '0')}</h1><p class="doc-sub">${esc(ctx.e.nombre)}</p>
    <p><b>Tipo:</b> ${esc(c.tipo)}</p><p>${esc(c.descripcion)}</p>
    <p><b>Valor:</b> ${cop(c.valor)} · <b>Plazo adicional:</b> ${esc(c.plazo_dias)} días</p>
    <table><thead><tr><th>%</th><th>Momento</th><th class="num">Valor</th></tr></thead>
    <tbody>${(c.pagos || []).map(x => `<tr><td>${pct(x.pct)}</td><td>${esc(x.momento)}</td><td class="num">${cop(x.pct * c.valor)}</td></tr>`).join('')}</tbody></table>`;
}
async function adendas(ctx) {
  const lista = await D.documentos(ctx.e.id, 'adenda');
  if (!lista.length) return { html: vacioDoc(ctx, 'adendas') };
  const sel = ctx.sub ? lista.find(a => String(a.numero) === ctx.sub) || lista.at(-1) : lista.at(-1);
  if (ctx.esCliente) return vistaClienteDocs(ctx, lista.map(a => ({ d: a, tipo: 'adenda', cuerpo: () => cuerpoAdenda(ctx, a) })));
  const cuerpo = () => cuerpoAdenda(ctx, sel);
  const tabs = lista.length > 1 ? `<div class="filtros">${lista.map(a => `<a class="btn ${a.id === sel.id ? '' : 'sec'} mini" href="${ctx.base}/adendas/${a.numero}">Adenda ${String(a.numero).padStart(2, '0')}</a>`).join('')}</div>` : '';
  return { html: tabs + barraDoc(ctx, sel, 'adenda') + `<article class="hoja">${cuerpo()}</article>`, montar: () => montarBarra(ctx, sel, 'adenda', cuerpo) };
}

// ---------------- Presupuesto ----------------
function totales(p, filas, area) {
  const directos = filas.filter(f => !f.indirecto).reduce((s, f) => s + Number(f.total), 0);
  const indirectos = filas.filter(f => f.indirecto).reduce((s, f) => s + Number(f.total), 0);
  const base = directos + indirectos;
  const admin = base * p.pct_admin, util = base * p.pct_utilidad, iva = util * p.pct_iva;
  const total = base + admin + util + iva;
  return { directos, indirectos, base, admin, util, iva, total, m2sin: area ? base / area : null, m2con: area ? total / area : null };
}

function cierreHTML(p, t, area) {
  return `<table class="cierre-tabla"><tbody>
    <tr><td>Subtotal costos directos</td><td class="num">${cop(t.directos)}</td></tr>
    <tr><td>Subtotal costos indirectos</td><td class="num">${cop(t.indirectos)}</td></tr>
    <tr><td><b>Total de capítulos</b></td><td class="num"><b>${cop(t.base)}</b></td></tr>
    <tr><td>Administración e imprevistos (${pct(p.pct_admin)})</td><td class="num">${cop(t.admin)}</td></tr>
    <tr><td>Utilidad (${pct(p.pct_utilidad)})</td><td class="num">${cop(t.util)}</td></tr>
    <tr><td>IVA sobre la utilidad (${pct(p.pct_iva)})</td><td class="num">${cop(t.iva)}</td></tr>
    <tr class="total"><td>TOTAL</td><td class="num">${cop(t.total)}</td></tr>
    ${area ? `<tr><td class="sub">Valor m² sin AIU (${area} m²)</td><td class="num sub">${cop(t.m2sin)}</td></tr><tr><td class="sub">Valor m² con AIU</td><td class="num sub">${cop(t.m2con)}</td></tr>` : ''}
  </tbody></table>`;
}

async function presupuesto(ctx) {
  const area = Number(ctx.e.area_m2) || null;
  if (ctx.esCliente) {
    const p = await D.presupuestoResumen(ctx.e.id);
    if (!p) return { html: vacioDoc(ctx, 'presupuesto') };
    const t = totales(p, p.resumen, area);
    const caps = [...new Map(p.resumen.map(r => [r.capitulo_orden, r])).values()];
    const cuerpo = () => `<h1 class="doc-titulo">Presupuesto de obra</h1><p class="doc-sub">${esc(ctx.e.nombre)} · versión ${p.version}</p>
      <table><thead><tr><th style="width:60px">N°</th><th>Tipo de actividad</th><th class="num">Valor</th></tr></thead><tbody>
      ${caps.map(c => `<tr class="fila-cap"><td>${c.capitulo_orden}.</td><td>${esc(c.capitulo)}</td><td class="num">${cop(p.resumen.filter(r => r.capitulo_orden === c.capitulo_orden).reduce((s, r) => s + Number(r.total), 0))}</td></tr>
        ${p.resumen.filter(r => r.capitulo_orden === c.capitulo_orden).map(r => `<tr><td class="sub">${r.capitulo_orden}.${r.actividad_orden}</td><td>${esc(r.actividad)}</td><td class="num">${cop(r.total)}</td></tr>`).join('')}`).join('')}
      </tbody></table>${cierreHTML(p, t, area)}`;
    const d = { ...p, titulo: 'Presupuesto de obra' };
    return { html: barraDoc(ctx, d, 'presupuesto') + kpisPres(t) + `<article class="hoja">${cuerpo()}</article>`, montar: () => montarBarra(ctx, d, 'presupuesto', cuerpo) };
  }
  const p = await D.presupuestoCompleto(ctx.e.id);
  if (!p) return { html: vacioDoc(ctx, 'presupuesto') };
  const filas = p.capitulos.flatMap(c => c.actividades.map(a => ({ indirecto: c.indirecto, total: a.items.reduce((s, i) => s + i.cantidad * i.valor_unitario, 0) })));
  const t = totales(p, filas, area);
  const editable = ctx.admin && p.estado === 'borrador';
  const tabla = (conControles) => `<table class="tabla-pres"><thead><tr><th style="width:70px">Ítem</th><th>Descripción</th><th class="col-opc">APU</th><th>Und</th><th class="num">Cant.</th><th class="num">V. unitario</th><th class="num">Total</th><th class="col-opc">Contratista</th></tr></thead><tbody>
    ${p.capitulos.map(c => {
      const totC = c.actividades.reduce((s, a) => s + a.items.reduce((x, i) => x + i.cantidad * i.valor_unitario, 0), 0);
      return `<tr class="fila-cap"><td>${c.orden}.</td><td colspan="5">${esc(c.nombre.toUpperCase())}${c.indirecto ? ' <span class="sub">(indirectos)</span>' : ''}</td><td class="num">${cop(totC)}</td><td class="col-opc"></td></tr>` +
        c.actividades.map(a => {
          const totA = a.items.reduce((x, i) => x + i.cantidad * i.valor_unitario, 0);
          return `<tr class="fila-act"><td>${c.orden}.${a.orden}</td><td colspan="5">${esc(a.nombre)}</td><td class="num">${cop(totA)}</td><td class="col-opc"></td></tr>` +
            a.items.map(i => `<tr><td class="sub">${c.orden}.${a.orden}-${i.orden}</td><td>${esc(i.descripcion)}</td>
              <td class="col-opc">${i.apu ? `<a href="#" data-apu="${i.apu_id}" class="sub">${esc(i.apu.codigo)}</a>` : '<span class="sub">manual</span>'}</td>
              <td>${esc(i.unidad)}</td>
              <td class="num">${conControles && editable ? `<input class="cant" data-item="${i.id}" value="${i.cantidad}" inputmode="decimal">` : Number(i.cantidad).toLocaleString('es-CO')}</td>
              <td class="num">${cop(i.valor_unitario)}</td><td class="num">${cop(i.cantidad * i.valor_unitario)}</td><td class="col-opc sub">${esc(i.contratista || '')}</td></tr>`).join('');
        }).join('');
    }).join('')}</tbody></table>`;
  const cuerpo = () => `<h1 class="doc-titulo">Presupuesto de obra</h1><p class="doc-sub">${esc(ctx.e.nombre)} · versión ${p.version}</p>${tabla(false)}${cierreHTML(p, t, area)}`;
  const d = { ...p, titulo: 'Presupuesto de obra' };
  const html = barraDoc(ctx, d, 'presupuesto') + `<div class="barra-doc" style="margin-top:-8px"><div class="sub">${editable ? 'Borrador: puedes cambiar cantidades; los totales se recalculan solos.' : `Versión ${ESTADOS_DOC[p.estado].toLowerCase()}: los valores están congelados.`} El cliente solo ve los totales por tipo de actividad.</div>
    <div class="barra-acc">${btnIco('excel', 'Descargar Excel', 'id="xls"')}${ctx.admin && p.estado !== 'borrador' ? btnIco('reabrir', 'Volver a borrador', 'id="reabrir-p"') : ''}</div></div>` +
    kpisPres(t) + `<div class="tabla-cont">${tabla(true)}</div><div class="dos" style="margin-top:20px"><div></div><section class="panel">${cierreHTML(p, t, area)}</section></div>`;
  return { html, montar: () => {
    montarBarra(ctx, d, 'presupuesto', cuerpo);
    $('#xls').onclick = () => descargar(nombreArchivo(ctx.e, 'presupuesto', p, 'xls'), cuerpo(), 'xls');
    const r = $('#reabrir-p'); if (r) r.onclick = async () => { await D.actualizarPresupuesto(p.id, { estado: 'borrador' }); ctx.recargar(); };
    document.querySelectorAll('input.cant').forEach(inp => inp.onchange = async () => {
      const v = Number(inp.value.replace(',', '.')); if (isNaN(v)) return;
      await D.actualizarItem(inp.dataset.item, { cantidad: v }); ctx.recargar();
    });
    document.querySelectorAll('[data-apu]').forEach(a => a.onclick = ev => { ev.preventDefault(); modalApu(a.dataset.apu); });
  } };
}

function kpisPres(t) {
  return `<div class="kpis">
    <div class="kpi"><div class="et">Costos directos</div><div class="va">${cop(t.directos)}</div></div>
    <div class="kpi"><div class="et">Costos indirectos</div><div class="va">${cop(t.indirectos)}</div></div>
    <div class="kpi"><div class="et">AIU + IVA utilidad</div><div class="va">${cop(t.admin + t.util + t.iva)}</div></div>
    <div class="kpi"><div class="et">Total</div><div class="va">${cop(t.total)}</div><div class="su">${t.m2con ? cop(t.m2con) + ' por m²' : ''}</div></div></div>`;
}

export async function modalApu(apuId) {
  const [lista, lineas] = await Promise.all([D.apus(), D.apuDetalle(apuId)]);
  const a = lista.find(x => x.id === apuId);
  const sec = (tipo, nombre) => {
    const l = lineas.filter(x => x.insumo.tipo === tipo);
    const tot = l.reduce((s, x) => s + x.coeficiente * x.insumo.precio, 0);
    return `<h3 style="margin:16px 0 8px">${nombre}</h3><div class="tabla-cont"><table><thead><tr><th>Insumo</th><th>Und</th><th class="num">Coef.</th><th class="num">Precio</th><th class="num">Total</th></tr></thead><tbody>
      ${l.map(x => `<tr><td>${esc(x.insumo.nombre)}${x.insumo.revisar ? ' <span class="xxx" title="' + esc(x.insumo.revisar) + '">●</span>' : ''}</td><td>${esc(x.insumo.unidad)}</td><td class="num">${x.coeficiente}</td><td class="num">${cop(x.insumo.precio)}</td><td class="num">${cop(x.coeficiente * x.insumo.precio)}</td></tr>`).join('') || '<tr><td colspan="5" class="sub">Sin insumos</td></tr>'}
      <tr class="fila-act"><td colspan="4">Costo total ${nombre.toLowerCase()}</td><td class="num">${cop(tot)}</td></tr></tbody></table></div>`;
  };
  const suma = Number(a.materiales) + Number(a.mano_obra);
  const fondo = document.createElement('div'); fondo.className = 'modal-fondo';
  fondo.innerHTML = `<div class="modal ancho">
    <div class="sub">APU ${esc(a.codigo)} · ${esc(a.actividad || '')}</div><h2>${esc(a.descripcion)}</h2>
    <p class="sub">Unidad: ${esc(a.unidad)}</p>
    ${sec('material', 'Materia prima')}${sec('mano_obra', 'Mano de obra')}
    <table class="cierre-tabla" style="margin-top:16px"><tbody>
      <tr><td>Materia prima + mano de obra</td><td class="num">${cop(suma)}</td></tr>
      ${a.valor_manual ? `<tr><td>Valor fijado a mano (no sale de los insumos)</td><td class="num">${cop(a.valor_manual)}</td></tr>` : `<tr><td>Ajuste a la centena</td><td class="num">${cop(a.valor - suma)}</td></tr>`}
      <tr class="total"><td>VALOR UNITARIO</td><td class="num">${cop(a.valor)}</td></tr></tbody></table>
    <div class="pie-modal"><button class="btn" id="cerrar">Cerrar</button></div></div>`;
  document.body.appendChild(fondo);
  $('#cerrar', fondo).onclick = () => fondo.remove();
  fondo.onclick = ev => { if (ev.target === fondo) fondo.remove(); };
}

// ---------------- Gantt ----------------
const tipoG = ctx => (ctx.ganttTipo === 'diseno' ? 'diseno' : 'obra');   // CRONOGRAMA DE DISEÑO o CRONOGRAMA DE OBRA
export async function datosGantt(ctx) {
  // El cliente ve la versión que el equipo publicó (con su fecha de corte); el equipo ve las tareas vivas
  const T = ctx.ganttTipo === 'diseno' ? 'diseno' : 'obra';   // CRONOGRAMA DE DISEÑO o CRONOGRAMA DE OBRA
  const pub = ctx.esCliente ? await D.ganttPublicado(ctx.e.id, T).catch(() => null) : null;
  const tareas = ctx.esCliente ? pub?.tareas || [] : await D.ganttTareas(ctx.e.id, T);
  const corte = fechaCorte(pub ? pub.corte : ctx.e.fecha_corte), modo = pub?.dias_trabajo || ctx.e.dias_trabajo, fest = ctx.fest;
  // Peso de cada actividad por sus días (Andrés, 31 dic 2026): sus días sobre los días de todas; entre todas suman 100 %
  const sumaDias = tareas.reduce((s, t) => s + (Number(t.dias_esperados) || 0), 0);
  const filas = tareas.map(t => {
    const finEsp = finDeTrabajo(t.inicio_esperado, t.dias_esperados, modo, fest);
    const ini = aFecha(t.inicio_esperado);
    const hasta = finEsp && corte > finEsp ? finEsp : corte;
    const antes = ini ? new Date(ini.getTime() - 86400000) : null;
    const fr = aFecha(t.fin_real), ir = aFecha(t.inicio_real);
    // El día en que una actividad debe arrancar todavía no se le exige avance (antes salía «retrasada · −20 %» el primer día)
    const hoyArranca = !ir && !fr && ini && +corte === +ini;
    const esperado = hoyArranca ? 0 : t.dias_esperados && ini ? Math.min(1, Math.max(0, (diasDeTrabajo(ini, hasta, modo, fest)) / t.dias_esperados)) : 0;
    let estado;
    if (fr) estado = fr < finEsp ? 'fin_antes' : (+fr === +finEsp ? 'fin_tiempo' : 'fin_retraso');
    else if (ir) estado = (Number(t.avance) >= esperado - 1e-9 && corte <= finEsp) ? 'en_curso' : 'en_curso_retraso';
    else estado = corte <= ini ? 'sin_iniciar' : 'retrasada';
    const peso = pub ? (Number(t.peso) || 1 / tareas.length) : sumaDias ? (Number(t.dias_esperados) || 0) / sumaDias : 1 / tareas.length;
    const resp = ctx.e.responsables.find(r => r.id === t.responsable_id);
    return { ...t, finEsp, esperado, estado, peso, resp, antes };
  });
  const esperadoTotal = filas.reduce((s, f) => s + f.peso * f.esperado, 0);
  const realTotal = filas.reduce((s, f) => s + f.peso * Number(f.avance), 0);
  return { filas, corte, esperadoTotal, realTotal, pub };
}
/** Publica al cliente la foto del cronograma de hoy (sin notas ni observaciones). Devuelve la fila guardada. */
export async function publicarGanttCliente(ctx) {
  const g = await datosGantt({ ...ctx, esCliente: false });
  const T = ctx.ganttTipo === 'diseno' ? 'diseno' : 'obra';
  const prev = await D.ganttPublicado(ctx.e.id, T).catch(() => null);
  const tareas = g.filas.map(f => ({ id: f.id, orden: f.orden, nombre: f.nombre, inicio_esperado: f.inicio_esperado, dias_esperados: f.dias_esperados,
    inicio_real: f.inicio_real, fin_real: f.fin_real, avance: Number(f.avance) || 0, peso: f.peso, responsable_id: f.responsable_id || null }));
  return D.publicarGantt({ encargo_id: ctx.e.id, tipo: T, version: (prev?.version || 0) + 1, corte: iso(g.corte), dias_trabajo: ctx.e.dias_trabajo, tareas, publicado_en: new Date().toISOString() });
}

// Detalle de las actividades (capítulo, observación, soportes) desde el Excel REGCRO del Drive; se une por el nombre de la actividad
const detCache = new Map();
export async function conDetalle(ctx, g, fresco = false) {
  const T = ctx.ganttTipo === 'diseno' ? 'diseno' : 'obra', k = `${ctx.e.id}:${T}`;
  if (fresco || !detCache.has(k)) detCache.set(k, D.ganttDetalle(ctx.e.id, T));
  let r; try { r = await detCache.get(k); } catch (err) { detCache.delete(k); throw err; }
  const m = r?.detalle || {};
  (g?.filas || []).forEach(f => { const d = m[String(f.nombre || '').trim().toLowerCase()]; f.det = d || {}; if (d?.capitulo) f.capitulo = d.capitulo; else if (!r?.demo) f.capitulo = null; });
  return r;
}
// Cronograma de obra con la construcción del referente TOTTO: KPIs, lista de actividades a la izquierda (se toca una y se abre su
// detalle: planeado vs real, observación de obra, soportes, informes de obra y los ítems del presupuesto de su capítulo) y el
// cronograma a la derecha (tocar una barra abre su actividad; abrir una actividad la resalta en el cronograma).
const COLOR_T = { sin_iniciar: '#E7DCE3', retrasada: '#800000', en_curso: '#00758F', en_curso_retraso: '#DFDF3F', fin_antes: '#1E221D', fin_tiempo: '#00A3CB', fin_retraso: '#B36666' };
const DESC_T = { sin_iniciar: 'Programada; todavía no le toca empezar', retrasada: 'Debía haber empezado y no ha empezado', en_curso: 'En obra y al día con lo esperado',
  en_curso_retraso: 'En obra, por debajo de lo esperado o pasada de su fin', fin_antes: 'Terminó antes de su fin planeado', fin_tiempo: 'Terminó el día planeado', fin_retraso: 'Terminó después de su fin planeado' };
const crEstado = { sel: null, enc: null, f: { resp: '', est: '', cap: '' } };   // se conserva al guardar y volver a pintar
const presCache = new Map();
const capCodigo = c => String(c || '').match(/^\d+(\.\d+)*/)?.[0] || '';
async function gantt(ctx) {
  const g = await datosGantt(ctx);
  if (crEstado.enc !== ctx.e.id) { crEstado.enc = ctx.e.id; crEstado.sel = null; crEstado.f = { resp: '', est: '', cap: '' }; }
  // En teléfono el cronograma es solo para ver; se edita en iPad o computador (o en el Excel)
  const telefono = matchMedia('(max-width: 700px)').matches;
  const todo = !!ctx.editarTodo && !telefono, editable = (ctx.admin || ctx.rol === 'equipo') && !telefono;
  const interno = !ctx.esCliente && (ctx.admin || ctx.rol === 'equipo');   // el cliente no ve observaciones, soportes ni el detalle por actividad
  const nuevaTel = !!ctx.editarTodo && telefono;
  const nueva = todo || nuevaTel ? `<button class="btn ${g.filas.length ? 'sec ' : ''}mini" id="g-nueva"${g.filas.length >= 15 ? ' disabled title="El Excel tiene 15 filas de actividades"' : ''}>+ Actividad</button>` : '';
  const estadoGuardar = '<span class="sub" id="g-guarda" aria-live="polite"></span>';
  if (!g.filas.length) return { html: todo || nuevaTel ? `<div class="vacio">Todavía no hay actividades en el cronograma ${tipoG(ctx) === "diseno" ? "de diseño" : "de obra"}.<div style="margin-top:12px">${nueva}</div>${estadoGuardar}</div>` : vacioDoc(ctx, 'cronograma'), montar: () => montarGantt(ctx, g, telefono) };
  const { filas, corte } = g;
  // CRO DISEÑO es solo lo planeado (Andrés, 28 dic 2026): sin inicio y fin reales, avance ni estados. Lo real va en CRO OBRA.
  const PLAN = tipoG(ctx) === 'diseno';
  let detOk = true;
  const det = interno ? await conDetalle(ctx, g).catch(() => { detOk = false; }) : null;
  filas.forEach((f, i) => { f.n = i + 1; f.det = f.det || {}; f.dif = Number(f.avance) - f.esperado; });
  // ---- Cronograma (barras) ----
  const fechas = filas.flatMap(f => [aFecha(f.inicio_esperado), f.finEsp, aFecha(f.inicio_real), aFecha(f.fin_real)]).filter(Boolean);
  const min = new Date(Math.min(...fechas, corte)); min.setDate(min.getDate() - 1);
  const max = new Date(Math.max(...fechas, corte)); max.setDate(max.getDate() + 2);
  const dias = Math.round((max - min) / 86400000) + 1;
  // El cronograma ocupa todo el ancho de su tarjeta (días en %), como el referente TOTTO: se ve la obra completa de un vistazo.
  // Solo si son muchos días (o en teléfono) aparece el desplazamiento horizontal (mínimo 9 px por día).
  const NW = telefono ? 132 : interno ? 200 : 230, DMIN = telefono ? 6 : 7, pd = 100 / dias, x = d => Math.round((aFecha(d) - min) / 86400000) * pd;
  const lineas = Array.from({ length: dias }, (_, i) => { const d = new Date(min); d.setDate(d.getDate() + i); return d; });
  const cadaLunes = dias > 120 ? 2 : 1; let nl = 0;
  const grafico = `<div class="gantt-cont"><div class="gantt g-pct" style="min-width:${dias * DMIN + NW}px;--gn:${NW}px">
    <div class="g-cab" style="margin-left:${NW}px">${lineas.map(d => { const lu = d.getDay() === 1 && (nl++ % cadaLunes === 0); return `<div class="g-dia${d.getDay() === 1 ? ' lunes' : ''}" style="width:${pd}%">${lu ? `<span>${fecha(d).slice(0, 5)}</span>` : ''}</div>`; }).join('')}</div>
    <div class="g-cuerpo">
      <div class="g-rejilla" style="left:${NW}px">${lineas.map((d, i) => { const libre = d.getDay() === 0 || d.getDay() === 6 || ctx.fest.has(iso(d)); return libre || d.getDay() === 1 ? `<i style="left:${i * pd}%;${libre ? `width:${pd}%` : ''}" class="${libre ? 'libre' : 'lu'}"></i>` : ''; }).join('')}
        <b class="g-hoy" style="left:${x(corte) + pd / 2}%"></b></div>
      ${filas.map(f => {
        const finReal = f.fin_real ? aFecha(f.fin_real) : (f.inicio_real ? corte : null);
        return `<div class="g-fila" data-est="${f.estado}" data-id="${f.id}"${interno ? ' role="button" tabindex="-1"' : ''}><div class="g-nombre" style="width:${NW}px" title="${esc(f.nombre)}">${f.n}. ${esc(f.nombre)}</div>
          <div class="g-barras" style="left:${NW}px">
            <span class="g-esp" style="left:calc(${x(f.inicio_esperado)}% + 2px);width:calc(${x(f.finEsp) - x(f.inicio_esperado) + pd}% - 4px)"></span>
            ${f.inicio_real && !PLAN ? `<span class="g-real t-${f.estado}" style="left:calc(${x(f.inicio_real)}% + 1px);width:max(8px, calc(${Math.max(pd, x(finReal) - x(f.inicio_real) + pd)}% - 2px))"></span>` : ''}
          </div></div>`;
      }).join('')}
    </div></div></div>
    <div class="g-leyenda"><span><i class="l-esp"></i>Planeado</span>${PLAN ? '' : '<span><i class="l-real"></i>Real (color según estado)</span>'}<span><i class="l-hoy"></i>Corte ${fecha(corte)}</span></div>`;
  // ---- KPIs ----
  const cuentaT = Object.fromEntries(Object.keys(ESTADOS_TAREA).map(k => [k, filas.filter(f => f.estado === k).length]));
  const porResolver = cuentaT.retrasada + cuentaT.en_curso_retraso;
  const iniPlan = filas.map(f => aFecha(f.inicio_esperado)).filter(Boolean).sort((a, b) => a - b)[0], finPlan = filas.map(f => f.finEsp).filter(Boolean).sort((a, b) => b - a)[0];
  const kp = PLAN ? `<div class="kpis cr-kpis cr-k4">
    <div class="kpi"><div class="et">Inicio planeado</div><div class="va" data-no-cuenta>${fecha(iniPlan)}</div></div>
    <div class="kpi"><div class="et">Fin planeado</div><div class="va" data-no-cuenta>${fecha(finPlan)}</div></div>
    <div class="kpi"><div class="et">Duración</div><div class="va">${iniPlan && finPlan ? diasDeTrabajo(iniPlan, finPlan, ctx.e.dias_trabajo, ctx.fest) : 0} días</div><div class="su">de trabajo</div></div>
    <div class="kpi"><div class="et">Actividades</div><div class="va">${filas.length}</div></div></div>` : `<div class="kpis cr-kpis${ctx.esCliente ? ' cr-k4' : ''}">
    <div class="kpi"><div class="et">Fecha de corte</div><div class="va" data-no-cuenta>${fecha(corte)}</div><div class="su">${g.pub ? `Versión v${String(g.pub.version).padStart(2, '0')} publicada` : ctx.e.fecha_corte ? 'Fijada en ajustes' : 'Hoy'} · ${DIAS_TRABAJO[g.pub?.dias_trabajo || ctx.e.dias_trabajo]}</div></div>
    <div class="kpi"><div class="et">Esperado al corte</div><div class="va">${pct(g.esperadoTotal)}</div><div class="barra"><i style="width:${g.esperadoTotal * 100}%;background:var(--esperado)"></i></div></div>
    <div class="kpi"><div class="et">Avance real</div><div class="va">${pct(g.realTotal)}</div><div class="barra"><i style="width:${g.realTotal * 100}%;background:var(--t-cur)"></i></div></div>
    <div class="kpi"><div class="et">Estado de la obra</div><div class="va cr-est ${g.realTotal + 0.005 >= g.esperadoTotal ? 'ok' : 'mal'}">${g.realTotal + 0.005 >= g.esperadoTotal ? 'A tiempo' : 'Con retraso'}</div><div class="su">${pct(g.realTotal - g.esperadoTotal)} frente a lo esperado</div></div>
    ${ctx.esCliente ? '' : `<div class="kpi"><div class="et">Por resolver</div><div class="va cr-res${porResolver ? '' : ' cero'}"><b>${porResolver}</b> actividad${porResolver === 1 ? '' : 'es'}</div><div class="su">${cuentaT.retrasada} sin empezar a tiempo · ${cuentaT.en_curso_retraso} en curso con retraso</div></div>`}</div>`;
  // ---- Lista de actividades (izquierda) ----
  const chipT = k => `<span class="chip-t t-${k}"><i></i>${ESTADOS_TAREA[k]}</span>`;
  // Celular (propuesta de Figma, 27 dic 2026): en la visita se cambia el avance de cada actividad desde la lista; el resto, en iPad o computador
  const avTel = telefono && (ctx.admin || ctx.rol === 'equipo') && !ctx.esCliente;
  const resps = [...new Map(filas.filter(f => f.resp).map(f => [f.resp.id, f.resp])).values()];
  const caps = [...new Set(filas.map(f => f.capitulo).filter(Boolean))];
  const filtro = (k, et, ops) => `<label class="cr-pill"><span>${et}</span><select data-cr-f="${k}"><option value="">Todos</option>${ops.map(([v, t]) => `<option value="${esc(v)}"${crEstado.f[k] === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  const filaAct = f => { const d = Math.round(f.dif * 100);
    return `<div class="cr-fila" data-id="${f.id}" data-est="${f.estado}"${interno ? ' role="button" tabindex="0"' : ''}>
      <span class="cr-n">${f.n}</span>
      <span class="cr-nom">${esc(f.nombre)}<small>${[`fin ${fecha(f.finEsp).slice(0, 5)}`, f.capitulo ? esc(f.capitulo) : '', f.det?.espacio ? esc(f.det.espacio) : '', f.resp ? esc(f.resp.nombre) : ''].filter(Boolean).join(' · ')}${interno && f.det.observacion ? ' · <em>con observación</em>' : ''}</small></span>
      <span class="cr-av">${PLAN ? fecha(f.inicio_esperado).slice(0, 5) : avTel ? `<label class="cr-av-ed"><span class="vh">Avance de ${esc(f.nombre)}</span><input type="number" inputmode="numeric" min="0" max="100" step="5" data-av="${f.id}" value="${Math.round(f.avance * 100)}"><i>%</i></label>` : `<b>${pct(f.avance)}</b>`}${PLAN ? '' : `<small>de ${pct(f.esperado)}${d ? ` · <span class="cr-dif ${d < 0 ? 'mal' : 'bien'}">${d > 0 ? '+' : ''}${d} pts</span>` : ''}</small>`}</span>
      <span class="cr-st">${PLAN ? fecha(f.finEsp).slice(0, 5) : chipT(f.estado)}</span></div>`; };
  const lista = `<div class="cr-cab"><b>Actividades</b><span class="sub">${interno ? 'toca una actividad para ver su detalle · en el cronograma se resalta' : 'avance de cada actividad al corte'}</span></div>
    <div class="cr-filtros">${PLAN ? '' : filtro('est', 'Estado', Object.entries(ESTADOS_TAREA).filter(([k]) => cuentaT[k]).map(([k, t]) => [k, t]))}
      ${resps.length > 1 ? filtro('resp', 'Responsable', resps.map(r => [r.id, r.nombre])) : ''}${caps.length ? filtro('cap', 'Capítulo', caps.map(c => [c, c])) : ''}<span class="cr-cuenta"></span></div>
    <div class="cr-tabla"><div class="cr-thead"><span>N°</span><span>Actividad</span><span>${PLAN ? 'Inicio' : 'Avance'}</span><span>${PLAN ? 'Fin' : 'Estado'}</span></div>
      <div class="cr-cuerpo">${filas.map(filaAct).join('')}</div></div>`;
  // ---- Planeado vs real y estado de las actividades (abajo) ----
  const orden = [...filas].sort((a, b) => a.dif - b.dif);
  const totT = filas.length;
  const avanceSec = `
    <section class="pr-card"><header><b>Avance planeado y real por actividad</b><span class="sub">primero las más atrasadas · al corte ${fecha(corte)}</span><span class="pr-ley"><i class="e"></i>Planeado <i class="x"></i>Real</span></header>
      ${orden.map(f => { const d = Math.round(f.dif * 100); return `<div class="pr-act" data-est="${f.estado}" data-id="${f.id}"${interno ? ' role="button" tabindex="0"' : ''}><span class="nm">${esc(f.nombre)}<small>${ESTADOS_TAREA[f.estado]}${f.resp ? ' · ' + esc(f.resp.nombre) : ''}</small></span>
        <span class="br"><i class="e" style="width:${f.esperado * 100}%"></i><i class="x" style="width:${Number(f.avance) * 100}%;background:${COLOR_T[f.estado]}"></i></span>
        <span class="vl">${pct(f.avance)}<small class="${d < 0 ? 'mal' : d > 0 ? 'bien' : ''}">${d > 0 ? '+' : ''}${d} pts</small></span></div>`; }).join('')}
    </section>`;
  const estadosSec = `
    <section class="pr-card cr-estados"><header><b>Estado de las actividades</b><span class="sub">${filas.filter(f => f.fin_real).length} de ${totT} terminadas</span></header>
      <div class="cr-apilada" aria-hidden="true">${Object.keys(ESTADOS_TAREA).filter(k => cuentaT[k]).map(k => `<i style="flex:${cuentaT[k]};background:${COLOR_T[k]}" title="${ESTADOS_TAREA[k]}: ${cuentaT[k]}"></i>`).join('')}</div>
      <ul class="cr-est-l">${Object.entries(ESTADOS_TAREA).map(([k]) => `<li><button type="button" data-filtro-t="${k}"${cuentaT[k] ? '' : ' disabled'}>${chipT(k)}<span class="d">${DESC_T[k]}</span><b>${cuentaT[k]}</b></button></li>`).join('')}</ul>
      <p class="sub pr-nota">Toca un estado para ver solo esas actividades.</p>
    </section>`;
  const pr = `<div class="pr-graficos">${avanceSec}${estadosSec}</div>`;
  // ---- Tabla de edición (fechas, avance, responsables): la de siempre, debajo ----
  const resp = ctx.e.responsables || [];
  const selResp = f => !resp.length ? `<a class="btn mini sec" href="${ctx.base}/ajustes" title="El encargo todavía no tiene responsables: agrégalos en los ajustes del encargo">Agregar</a>` : `<select data-t="${f.id}" data-k="responsable_id"><option value="">—</option>${resp.map(r => `<option value="${r.id}"${r.id === f.responsable_id ? ' selected' : ''}>${r.numero}. ${esc(r.nombre)}</option>`).join('')}</select>`;
  const ed = todo ? '' : 'col-opc';
  const tabla = `<div class="tabla-cont"><table class="tabla-gantt"><thead><tr><th>N°</th><th>Actividad</th><th class="${ed}">Resp.</th><th class="num">Peso</th>
    <th class="${ed}">Inicio esp.</th><th class="num ${ed}">Días</th><th class="col-opc">Fin esp.</th>${PLAN ? '' : '<th class="g-llenar">Inicio real</th><th class="g-llenar">Fin real</th><th class="num g-llenar">Avance</th><th class="num col-opc">Esperado</th><th>Estado</th>'}${todo ? '<th></th>' : ''}</tr></thead><tbody>
    ${filas.map(f => `<tr data-est="${f.estado}" data-id="${f.id}"><td>${f.n}</td>
      <td>${todo ? `<input class="g-nom" data-t="${f.id}" data-k="nombre" value="${esc(f.nombre)}">` : esc(f.nombre)}</td>
      <td class="${ed}">${todo ? selResp(f) : (f.resp ? `${f.resp.numero}. ${esc(f.resp.nombre)}` : '—')}</td>
      <td class="num" title="Sus días sobre los días de todas las actividades">${(Math.round(f.peso * 1000) / 10).toLocaleString('es-CO')} %</td>
      <td class="${ed}">${todo ? `<input type="date" data-t="${f.id}" data-k="inicio_esperado" value="${f.inicio_esperado || ''}">` : fecha(f.inicio_esperado)}</td>
      <td class="num ${ed}">${todo ? `<input class="cant" data-t="${f.id}" data-k="dias_esperados" value="${f.dias_esperados || ''}" inputmode="numeric">` : f.dias_esperados}</td><td class="col-opc">${fecha(f.finEsp)}</td>
      ${PLAN ? '' : `<td class="g-llenar">${editable ? `<input type="date" data-t="${f.id}" data-k="inicio_real" value="${f.inicio_real || ''}">` : fecha(f.inicio_real)}</td>
      <td class="g-llenar">${editable ? `<input type="date" data-t="${f.id}" data-k="fin_real" value="${f.fin_real || ''}">` : fecha(f.fin_real)}</td>
      <td class="num g-llenar">${editable ? `<input class="cant" data-t="${f.id}" data-k="avance" value="${Math.round(f.avance * 100)}" inputmode="numeric">%` : pct(f.avance)}</td>
      <td class="num col-opc">${pct(f.esperado)}</td><td><span class="etiqueta t-${f.estado}">${ESTADOS_TAREA[f.estado]}</span></td>`}
      ${todo ? `<td><button class="g-borrar" data-borrar="${f.id}" title="Quitar actividad" aria-label="Quitar ${esc(f.nombre)}">×</button></td>` : ''}</tr>`).join('')}
    </tbody></table></div>`;
  const cuerpoXls = () => `<h1>Cronograma ${esc(ctx.e.nombre)}</h1>${tabla.replace(/<select[\s\S]*?<\/select>/g, '').replace(/<a class="btn mini sec"[^>]*>Agregar<\/a>/g, '—').replace(/<button[^>]*>×<\/button>/g, '').replace(/<input[^>]*value="([^"]*)"[^>]*>%?/g, '$1')}`;
  const ayuda = telefono && (ctx.admin || ctx.rol === 'equipo') ? 'En el celular cambias el avance de cada actividad en la lista de arriba; fechas y responsables se editan en iPad o computador.' : todo ? 'Edita aquí cualquier dato; se guarda también en el Excel del encargo.' : editable ? 'Escribe aquí las fechas reales y el avance; el estado, el peso y los totales se calculan solos.' : '';
  const edicion = interno ? `<section class="cr-edicion"><div class="barra-doc"><div><b class="cr-sec">Datos del cronograma</b><div class="sub">${ayuda} ${estadoGuardar}</div></div><div class="barra-acc">${nueva}${ctx.esCliente || ctx.alGuardar ? '' : btnIco('excel', 'Descargar Excel', 'id="xls-g"')}</div></div>${tabla}</section>` : '';
  // Como el referente TOTTO: el cronograma a todo el ancho (se ve la obra completa), debajo la lista de actividades junto al estado
  // de las actividades, y al final el avance planeado y real de cada una
  const crono = `<section class="cr-card cr-crono cr-ancho"><div class="cr-cab"><b>Cronograma</b><span class="sub">${interno ? 'toca una barra para abrir su actividad' : 'planeado y real de cada actividad'}</span>${interno ? btnIco('descargar', 'Descargar el PDF de la programación', 'id="cr-pdf"') : ''}</div>${grafico}</section>`;
  const obra = PLAN
    ? `${crono}<div class="cr-obra cr-obra2"><section class="cr-card cr-act" id="cr-act">${lista}</section></div>`
    : interno
    ? `${crono}<div class="cr-obra cr-obra2"><section class="cr-card cr-act" id="cr-act">${lista}</section><div class="cr-lado2">${estadosSec}</div></div><div class="pr-graficos pr-uno">${avanceSec}</div>`
    : `${crono}${pr}`;
  // CRO OBRA: «Inicio de obra» arriba. Al cambiarlo, todas las actividades se corren los mismos días de trabajo y conservan su duración;
  // inicio y fin reales siguen en blanco para llenarlos en obra (Andrés, 28 dic 2026)
  const inicioObra = !PLAN && todo && iniPlan ? `<div class="cr-inicio"><label class="cr-pill"><span>Inicio de obra</span><input type="date" id="cr-inicio" value="${iso(iniPlan)}"></label>
    <span class="sub">Si la obra arranca en otra fecha, cámbiala aquí: todo el cronograma se corre con ella y cada actividad conserva sus días.</span></div>` : '';
  return { html: inicioObra + kp + obra + edicion,
    montar: () => {
      const ci = $('#cr-inicio'); if (ci) ci.onchange = () => {
        const nuevo = aFecha(ci.value), modo = ctx.e.dias_trabajo, fest = ctx.fest;
        if (!nuevo || +nuevo === +iniPlan) return;
        const cambios = filas.map(f => { const a = aFecha(f.inicio_esperado); if (!a) return null;
          const desfase = a > iniPlan ? diasDeTrabajo(iniPlan, a, modo, fest) - 1 : 0;   // días de trabajo desde el inicio de la obra hasta el inicio de la actividad
          return [f.id, iso(finDeTrabajo(nuevo, desfase + 1, modo, fest))]; }).filter(Boolean);
        guardarGantt(ctx, async () => { for (const [id, v] of cambios) await D.actualizarTarea(id, { inicio_esperado: v }); });
      }; const b = $('#xls-g'); if (b) b.onclick = () => descargar(nombreArchivo(ctx.e, 'gantt', { fecha: iso(new Date()) }, 'xls'), cuerpoXls(), 'xls'); montarGantt(ctx, g, telefono);
      // PDF de la programación (1 ene 2027): guarda el Excel con su versión, deja el PDF en ZL_PUBLICACION INTERNA de la fase y lo descarga
      const bp = $('#cr-pdf'); if (bp) bp.onclick = async () => {
        bp.disabled = true;
        try {
          const ver = D.MODO_DEMO ? null : await D.presupuesto('version_guardar', { encargo_id: ctx.e.id, modulo: 'gantt', tipo: tipoG(ctx) });
          const r = await pdfCrono(ctx, ver?.v || 'v01');
          const gu = D.MODO_DEMO ? null : await D.presupuesto('crono_pdf_guardar', { encargo_id: ctx.e.id, tipo: tipoG(ctx), publicacion: 'interna', base64: r.base64, version: ver?.v || '' }).catch(() => null);
          bajarPdf(r.base64, gu?.nombre || r.nombre);
        } catch (err) { alert('No se pudo armar el PDF: ' + (err.message || err)); }
        bp.disabled = false;
      };
      // El cronograma se abre mostrando la fecha de corte
      const gc = $('.gantt-cont'); if (gc && gc.scrollWidth > gc.clientWidth + 4) { const ancho = gc.scrollWidth - NW; gc.scrollLeft = Math.max(0, NW + ancho * x(corte) / 100 - gc.clientWidth / 2); }
      let filtroT = '';
      const aplicar = () => {
        let n = 0;
        document.querySelectorAll('.cr-fila[data-id]').forEach(r => { const f = filas.find(y => y.id === r.dataset.id);
          const vis = (!crEstado.f.est || f.estado === crEstado.f.est) && (!filtroT || f.estado === filtroT) && (!crEstado.f.resp || f.responsable_id === crEstado.f.resp) && (!crEstado.f.cap || f.capitulo === crEstado.f.cap);
          r.hidden = !vis; if (vis) n++; });
        document.querySelectorAll('.tabla-gantt tr[data-est], .g-fila[data-est], .pr-act[data-est]').forEach(r => { r.hidden = !!filtroT && r.dataset.est !== filtroT; });
        const c = $('.cr-cuenta'); if (c) c.textContent = `${n} de ${filas.length}`;
      };
      document.querySelectorAll('[data-cr-f]').forEach(s => s.onchange = () => { crEstado.f[s.dataset.crF] = s.value; aplicar(); });
      document.querySelectorAll('[data-filtro-t]').forEach(bt => bt.onclick = () => {
        filtroT = filtroT === bt.dataset.filtroT ? '' : bt.dataset.filtroT;
        document.querySelectorAll('[data-filtro-t]').forEach(x2 => x2.classList.toggle('activo', x2.dataset.filtroT === filtroT));
        aplicar();
      });
      aplicar();
      // El buscador de colores encuentra las actividades: quita los filtros, la muestra y (equipo) abre su detalle
      let irAct = id => mostrarEnPagina(document.querySelector(`.cr-fila[data-id="${id}"]`));
      buscarEnPantalla('la programación', () => filas.map(f => ({ titulo: `${f.n}. ${f.nombre}`, sub: [f.capitulo, f.resp?.nombre, ESTADOS_TAREA[f.estado]].filter(Boolean).join(' · '),
        texto: interno ? f.det.observacion || '' : '', ir: () => {
          crEstado.f = { resp: '', est: '', cap: '' }; filtroT = '';
          document.querySelectorAll('[data-cr-f]').forEach(s => { s.value = ''; }); document.querySelectorAll('[data-filtro-t]').forEach(x2 => x2.classList.remove('activo'));
          aplicar(); irAct(f.id); } })));
      if (!interno) return;
      const abrir = id => { crEstado.sel = id; detalleActividad(ctx, g, filas.find(f => f.id === id), { editable, detOk, cerrar: () => { crEstado.sel = null; $('#cr-act').innerHTML = lista; montarLista(); resaltar(null); }, resaltar }); };
      const resaltar = id => { document.querySelector('.gantt')?.classList.toggle('cr-aislar', !!id); document.querySelectorAll('.g-fila[data-id]').forEach(r => r.classList.toggle('sel', r.dataset.id === id));
        const r = id && document.querySelector(`.g-fila[data-id="${id}"] .g-real, .g-fila[data-id="${id}"] .g-esp`); if (r && gc) gc.scrollTo({ left: Math.max(0, r.offsetLeft - 40), behavior: 'smooth' }); };
      const conToque = (sel, fn) => document.querySelectorAll(sel).forEach(r => { r.onclick = () => fn(r.dataset.id); r.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); fn(r.dataset.id); } }; });
      const montarLista = () => { conToque('.cr-fila[data-id]', abrir);
        document.querySelectorAll('[data-cr-f]').forEach(s => s.onchange = () => { crEstado.f[s.dataset.crF] = s.value; aplicar(); });
        aplicar(); };
      montarLista();
      const irDetalle = id => { abrir(id); $('#cr-act')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
      irAct = irDetalle;
      conToque('.g-fila[data-id]', irDetalle); conToque('.pr-act[data-id]', irDetalle);
      if (crEstado.sel && filas.some(f => f.id === crEstado.sel)) abrir(crEstado.sel);
    } };
}
// Detalle de una actividad (interno), en el lugar de la lista, como la memoria de cálculo del referente TOTTO
function detalleActividad(ctx, g, f, { editable, detOk = true, cerrar, resaltar }) {
  const caja = $('#cr-act'); if (!caja || !f) return;
  const modo = ctx.e.dias_trabajo, fest = ctx.fest, corte = g.corte;
  const ini = aFecha(f.inicio_esperado), ir = aFecha(f.inicio_real), fr = aFecha(f.fin_real);
  const dEj = ir ? diasDeTrabajo(ir, fr || corte, modo, fest) : 0;
  const d = Math.round(f.dif * 100), PLAN = tipoG(ctx) === 'diseno';   // CRO DISEÑO: solo lo planeado
  // Qué cambió frente a lo planeado, en palabras
  let cambio = '';
  if (fr && f.finEsp && +fr !== +f.finEsp) { const n = fr > f.finEsp ? diasDeTrabajo(new Date(f.finEsp.getTime() + 864e5), fr, modo, fest) : diasDeTrabajo(new Date(fr.getTime() + 864e5), f.finEsp, modo, fest); cambio = `Terminó el ${fecha(fr)}: ${n} día${n === 1 ? '' : 's'} de trabajo ${fr > f.finEsp ? 'después' : 'antes'} de lo planeado (${fecha(f.finEsp)}).`; }
  else if (!fr && ir && f.finEsp && corte > f.finEsp) { const n = diasDeTrabajo(new Date(f.finEsp.getTime() + 864e5), corte, modo, fest); cambio = `Sigue en obra ${n} día${n === 1 ? '' : 's'} de trabajo después de su fin planeado (${fecha(f.finEsp)}), con ${pct(f.avance)} de avance.`; }
  else if (!ir && ini && corte > ini) { const n = diasDeTrabajo(ini, corte, modo, fest); cambio = `Debía empezar el ${fecha(ini)} y lleva ${n} día${n === 1 ? '' : 's'} de trabajo sin empezar.`; }
  else if (ir && ini && +ir !== +ini) cambio = `Empezó el ${fecha(ir)} (planeado el ${fecha(ini)}).`;
  if (PLAN) cambio = '';
  const obs = f.det.observacion || '', capAntes = f.capitulo || '', espAntes = f.det.espacio || '';
  const enlaces = (f.det.soportes || []).map(s => s.web ? `<li><a href="${esc(s.web)}" target="_blank" rel="noopener">${esc(s.nombre)}</a></li>` : `<li>${esc(s.nombre)}</li>`).join('');
  caja.innerHTML = `<div class="cr-det">
    <div class="cr-det-cab"><div><div class="cr-miga">${[f.capitulo ? 'Capítulo ' + esc(f.capitulo) : 'Sin capítulo del presupuesto', f.resp ? esc(f.resp.nombre) : ''].filter(Boolean).join(' · ')}</div>
      <h3><span>${f.n}</span> ${esc(f.nombre)}</h3>
      <div class="cr-chips">${PLAN ? '' : `<span class="chip-t t-${f.estado}"><i></i>${ESTADOS_TAREA[f.estado]}</span>`}<span class="cr-peso">Peso ${pct(f.peso)}</span></div></div>
      <button type="button" class="cr-x" aria-label="Cerrar el detalle y volver a la lista">×</button></div>
    <div class="cr-mini">
      <div><span class="et">Planeado</span><b>${fecha(f.inicio_esperado).slice(0, 5)} → ${fecha(f.finEsp).slice(0, 5)}</b><small>${f.dias_esperados} día${f.dias_esperados == 1 ? '' : 's'} de trabajo</small></div>
      ${PLAN ? '' : `<div><span class="et">Real</span><b>${ir ? `${fecha(ir).slice(0, 5)} → ${fr ? fecha(fr).slice(0, 5) : 'en obra'}` : 'Sin empezar'}</b><small>${ir ? `${dEj} día${dEj === 1 ? '' : 's'} de trabajo${fr ? '' : ' al corte'}` : '—'}</small></div>
      <div><span class="et">Avance</span><b>${pct(f.avance)} <small class="${d < 0 ? 'mal' : d > 0 ? 'bien' : ''}">${d ? (d > 0 ? '+' : '') + d + ' pts' : 'al día'}</small></b><small>esperado ${pct(f.esperado)} al ${fecha(corte).slice(0, 5)}</small></div>`}</div>
    ${cambio ? `<div class="cr-cambio"><span class="et">Frente a lo planeado</span>${esc(cambio)}</div>` : ''}
    <div class="cr-bloque cr-obs"><span class="et">Observaciones <small class="sub">salen en el PDF, junto a la ruta crítica</small></span>
      ${editable && !detOk ? '<p class="sub">No se pudo leer el Excel del cronograma (REGCRO) en este momento; vuelve a abrir Programación para editar.</p>' : editable ? `<textarea rows="3" id="cr-obs" placeholder="Ej.: 05/02: se reprogramó por la entrega del enchape; falta acta del contratista">${esc(obs)}</textarea>
      <div class="cr-nota"><label class="cr-pill"><span>Desde</span><input type="date" id="cr-n1" value="${iso(corte)}"></label><label class="cr-pill"><span>Hasta</span><input type="date" id="cr-n2"></label>
        <input type="text" id="cr-nt" placeholder="Nota de ese día o esos días" aria-label="Nota con fecha"><button type="button" class="btn sec mini" id="cr-na">Agregar nota</button></div>` : `<p>${obs ? esc(obs).replace(/\n/g, '<br>') : '<span class="sub">Sin observación.</span>'}</p>`}</div>
    <div class="cr-bloque"><span class="et">Soportes <small class="sub">en el Drive · PROGRAMACIÓN / SOPORTES DE OBRA</small></span>${enlaces ? `<ul class="cr-sop">${enlaces}</ul>` : '<p class="sub">Sin soportes.</p>'}
      ${editable && detOk ? `<label class="cr-arch"><input type="file" id="cr-arch" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"><span>+ Subir soporte</span><em id="cr-arch-n"></em></label>` : ''}</div>
    ${editable ? `<div class="cr-guardar"><label class="cr-pill"><span>Capítulo</span><select id="cr-cap"><option value="">${f.capitulo ? esc(f.capitulo) : 'Cargando capítulos…'}</option></select></label>
      <label class="cr-pill"><span>Espacio</span><select id="cr-esp"><option value="${esc(espAntes)}">${espAntes ? esc(espAntes) : 'Cargando espacios…'}</option></select></label><button type="button" class="btn mini" id="cr-g">Guardar</button><span class="sub" id="cr-av" aria-live="polite"></span></div>` : f.det.espacio ? `<div class="cr-bloque"><span class="et">Espacio</span><p>${esc(f.det.espacio)}</p></div>` : ''}
    <div class="cr-sec-t"><b>Informes de obra</b><span class="sub">desde que empezó la actividad</span></div><div id="cr-inf"><p class="sub">Buscando informes…</p></div>
    ${ctx.e.modulo_presupuesto === true ? `<div class="cr-sec-t"><b>Presupuesto del capítulo</b><span class="sub">${f.capitulo ? 'estimado y ejecutado de sus ítems' : 'elige el capítulo para cruzarlo'}</span></div><div id="cr-pres">${f.capitulo ? '<p class="sub">Leyendo el presupuesto…</p>' : ''}</div>` : ''}
  </div>`;
  resaltar(f.id);
  caja.querySelector('.cr-x').onclick = cerrar;
  // Informes REGIN de COOR _ OBRA, desde el inicio de la actividad
  D.onedrive('explorar', { encargo_id: ctx.e.id, ruta: 'COOR _ OBRA/00 INFORMES OBRA' }).catch(() => D.onedrive('explorar', { encargo_id: ctx.e.id, ruta: 'COOR _ OBRA' })).then(r => {
    const el = $('#cr-inf'); if (!el) return;
    const desde = ir || ini;
    const fNom = n => { const m = String(n).match(/^(\d{2})(\d{2})(\d{2})_/); return m ? new Date(2000 + +m[1], +m[2] - 1, +m[3]) : null; };
    const l = (r?.items || []).filter(a => !a.carpeta && /REGIN|INFORME/i.test(a.nombre)).map(a => ({ ...a, f: fNom(a.nombre) || (a.fecha ? new Date(a.fecha) : null) }))
      .filter(a => !desde || !a.f || a.f >= desde).sort((a, b) => (b.f || 0) - (a.f || 0));
    el.innerHTML = l.length ? `<ul class="cr-docs">${l.map(a => `<li><span>${esc(a.nombre.replace(/\.[^.]+$/, ''))}<small>${a.f ? fecha(a.f) : ''}</small></span>${enlaceFolder(esc(a.web), 'Abrir en OneDrive')}</li>`).join('')}</ul>`
      : '<p class="sub">No hay informes de obra en COOR _ OBRA desde que empezó esta actividad.</p>';
  }).catch(() => { const el = $('#cr-inf'); if (el) el.innerHTML = '<p class="sub">No se pudieron leer los informes en este momento.</p>'; });
  // Presupuesto: capítulos para el cruce e ítems del capítulo (lectura del Excel interno, una vez por encargo)
  // Espacios: los del presupuesto de la fase, más «General»
  const pintarEsp = P => { const se = $('#cr-esp'); if (!se) return;
    const l = [...new Set(['General', ...(P?.espacios || []).map(x => x.nombre), ...(P?.items || []).map(i => i.espacio)].filter(Boolean))];
    if (espAntes && !l.includes(espAntes)) l.push(espAntes);
    se.innerHTML = `<option value="">Sin espacio</option>${l.map(x => `<option${x === espAntes ? ' selected' : ''}>${esc(x)}</option>`).join('')}`; };
  const pintarPres = P => {
    pintarEsp(P);
    const sel = $('#cr-cap');
    if (sel && P) { const capsP = [...new Map((P.items || []).filter(i => i.capitulo).map(i => [i.capitulo, i.capitulo])).keys()];
      sel.innerHTML = `<option value="">Sin capítulo</option>${capsP.map(c => `<option${c === f.capitulo ? ' selected' : ''}>${esc(c)}</option>`).join('')}${f.capitulo && !capsP.includes(f.capitulo) ? `<option selected>${esc(f.capitulo)}</option>` : ''}`; }
    const el = $('#cr-pres'); if (!el || !P || !f.capitulo) return;
    const items = (P.items || []).filter(i => i.capitulo === f.capitulo || (capCodigo(f.capitulo) && capCodigo(i.capitulo) === capCodigo(f.capitulo)));
    if (!items.length) { el.innerHTML = '<p class="sub">Ese capítulo no tiene ítems en el presupuesto.</p>'; return; }
    const est = items.reduce((s, i) => s + (Number(i.total) || 0), 0), regEj = i => i.ej && i.ej.estado && i.ej.estado !== 'sin_registrar', ejs = items.filter(i => regEj(i) && i.ej.valor_ejec != null), ej = ejs.reduce((s, i) => s + Number(i.ej.valor_ejec), 0);
    const ESTA = { ok: 'OK', validar_aclaracion: 'Validar · aclaración', validar_soporte: 'Validar · sin soporte', no_ejecutado: 'No ejecutado', sin_registrar: 'Sin registrar' };
    el.innerHTML = `<div class="cr-ptab"><div class="cr-pth"><span>Ítem</span><span>Estimado</span><span>Ejecutado</span><span>Estado</span></div>
      ${items.map(i => `<div class="cr-ptr"><span><b>${esc(i.item)}</b> ${esc(i.descripcion || '')}<small>${esc(i.espacio || 'General')} · ${esc(String(i.cant ?? ''))} ${esc(i.unidad || '')}</small></span><span>${cop(i.total)}</span><span>${regEj(i) && i.ej.valor_ejec != null ? cop(i.ej.valor_ejec) : '—'}</span><span class="sub">${i.ej?.estado ? ESTA[i.ej.estado] || i.ej.estado : 'Sin registrar'}</span></div>`).join('')}
      <div class="cr-ptr cr-ptot"><span>${items.length} ítem${items.length === 1 ? '' : 's'} · ${ejs.length} registrados</span><span>${cop(est)}</span><span>${ejs.length ? cop(ej) : '—'}</span><span></span></div></div>`;
  };
  if (editable && ctx.e.modulo_presupuesto !== true) pintarEsp(null);
  if (ctx.e.modulo_presupuesto === true && (editable || f.capitulo)) {
    const k = `${ctx.e.id}:${tipoG(ctx)}`;   // el cronograma de diseño se cruza con el PPTO DISEÑO, el de obra con el PPTO OBRA
    if (!presCache.has(k)) presCache.set(k, D.presupuesto('pres_leer', { encargo_id: ctx.e.id, tipo: tipoG(ctx) }).catch(() => null));
    presCache.get(k).then(P => { if (!$('.cr-det') || crEstado.sel !== f.id) return; if (!P) { const el = $('#cr-pres'); if (el) el.innerHTML = '<p class="sub">No se pudo leer el presupuesto en este momento.</p>'; const s = $('#cr-cap'); if (s && !f.capitulo) s.innerHTML = '<option value="">Sin presupuesto</option>'; return; } pintarPres(P); });
  }
  // Nota con fecha: «05/02: …» o «05/02 a 08/02: …», al final de las observaciones; se guarda con Guardar
  const na = $('#cr-na'); if (na) na.onclick = () => {
    const t = $('#cr-nt').value.trim(), d1 = aFecha($('#cr-n1').value), d2 = aFecha($('#cr-n2').value);
    if (!t || !d1) { $('#cr-av').textContent = 'Escribe la nota y su fecha.'; return; }
    const dm = d => fecha(d).slice(0, 5), ta = $('#cr-obs');
    ta.value = [ta.value.trim(), `${dm(d1)}${d2 && +d2 !== +d1 ? ` a ${dm(d2)}` : ''}: ${t}`].filter(Boolean).join('\n');
    $('#cr-nt').value = ''; $('#cr-av').textContent = 'Nota agregada: toca Guardar para dejarla en el Excel.';
  };
  const arch = $('#cr-arch');
  if (arch) arch.onchange = () => { const a = arch.files[0]; $('#cr-arch-n').textContent = a ? `${a.name} · se sube al guardar` : ''; };
  const bg = $('#cr-g');
  if (bg) bg.onclick = async () => {
    const o = $('#cr-obs') ? $('#cr-obs').value.trim() : obs, c = $('#cr-cap').value, a = arch?.files?.[0], es = $('#cr-esp')?.value ?? espAntes;
    const cambiaCap = c !== capAntes && !/^Cargando|^Sin presupuesto/.test($('#cr-cap').selectedOptions[0]?.textContent || '');
    const cambiaEsp = es !== espAntes && !/^Cargando/.test($('#cr-esp')?.selectedOptions[0]?.textContent || '');
    if (o === obs && !cambiaCap && !cambiaEsp && !a) { $('#cr-av').textContent = 'Sin cambios.'; return; }
    if (a && a.size > 6 * 1024 * 1024) { $('#cr-av').textContent = 'El soporte pesa más de 6 MB: súbelo directo a la carpeta del Drive.'; return; }
    bg.disabled = true; $('#cr-av').textContent = a ? 'Subiendo el soporte al Drive y guardando en el Excel…' : 'Guardando en el Excel…';
    try {
      const archivo = a ? { nombre: a.name, base64: await new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = mal; r.readAsDataURL(a); }) } : undefined;
      const r = await D.guardarDetalleCrono(ctx.e.id, { tipo: tipoG(ctx), actividad: f.nombre, antes: { capitulo: capAntes, observacion: obs }, ...(o !== obs ? { observacion: o } : {}), ...(cambiaCap ? { capitulo: c } : {}), ...(cambiaEsp ? { espacio: es } : {}), archivo });
      if (r?.conflicto) { bg.disabled = false; $('#cr-av').textContent = `En el Excel alguien cambió esta actividad mientras la tenías abierta (capítulo «${r.conflicto.excel.capitulo || '—'}», observación «${r.conflicto.excel.observacion || '—'}»). No guardé encima${r.soporte ? '; el soporte sí quedó en el Drive' : ''}. Vuelve a abrir Programación.`; return; }
      detCache.delete(`${ctx.e.id}:${tipoG(ctx)}`); ctx.recargar();
    } catch (err) { bg.disabled = false; $('#cr-av').textContent = 'No se pudo guardar: ' + (err.message || err); }
  };
}
// Guardar un cambio del Gantt: portal primero, luego el Excel (si hay), y se vuelve a pintar
// Cada cambio entra en una cola: mientras se guarda se puede seguir escribiendo en la tabla. El Excel se escribe una sola vez al
// final de la tanda y la página se vuelve a pintar cuando el cursor sale de la tabla (así no se borra lo que se está escribiendo).
let colaGantt = Promise.resolve(), pendGantt = 0;
function guardarGantt(ctx, accion) {
  pendGantt++;
  colaGantt = colaGantt.then(() => guardarGantt0(ctx, accion), () => guardarGantt0(ctx, accion));
  return colaGantt;
}
function recargarCuandoLibre(ctx) { setTimeout(() => recargarCuandoLibre0(ctx), 150); }   // espera a que el foco llegue a la casilla siguiente
function recargarCuandoLibre0(ctx) {
  const t = document.querySelector('.tabla-gantt'), enTabla = () => !!t && t.contains(document.activeElement);
  if (!t) { if ($('#g-guarda')?.isConnected) ctx.recargar(); return; }   // cronograma que estaba vacío: aún no hay tabla, se vuelve a pintar con las actividades nuevas
  if (!t.isConnected) return;
  if (!enTabla()) return ctx.recargar();
  const f = ev => { if (t.contains(ev.relatedTarget)) return; t.removeEventListener('focusout', f); setTimeout(() => { if (!enTabla() && !pendGantt) ctx.recargar(); }, 60); };
  t.addEventListener('focusout', f);
}
async function guardarGantt0(ctx, accion) {
  const aviso = $('#g-guarda');
  document.querySelectorAll('.tabla-gantt button, #g-nueva').forEach(x => { x.disabled = true; });
  if (aviso) aviso.textContent = ctx.alGuardar ? 'Guardando en el portal y en el Excel…' : 'Guardando…';
  try { await accion(); } catch (err) { pendGantt = Math.max(0, pendGantt - 1); alert('No se pudo guardar: ' + (err.message || err)); ctx.recargar(); return; }
  pendGantt = Math.max(0, pendGantt - 1);
  if (pendGantt) return;
  if (ctx.alGuardar) { try { await ctx.alGuardar(); } catch (err) { alert('Se guardó en el portal, pero no se pudo pasar al Excel: ' + (err.message || err)); } }
  if (aviso && aviso.isConnected) aviso.textContent = 'Guardado';
  document.querySelectorAll('.tabla-gantt button, #g-nueva').forEach(x => { x.disabled = false; });
  recargarCuandoLibre(ctx);
}
function montarGantt(ctx, g, telefono = false) {
  // Avance desde la lista en el celular: se guarda al salir del campo, igual que en la tabla de edición
  document.querySelectorAll('.cr-av-ed input[data-av]').forEach(inp => {
    inp.onclick = ev => ev.stopPropagation(); inp.onkeydown = ev => ev.stopPropagation();
    inp.onchange = () => { const v = Math.min(1, Math.max(0, (Number(inp.value) || 0) / 100)); const f0 = g.filas.find(f => f.id === inp.dataset.av); if (!f0 || Math.round(v * 1e4) === Math.round(Number(f0.avance) * 1e4)) return; inp.value = Math.round(v * 100); guardarGantt(ctx, () => D.actualizarTarea(inp.dataset.av, { avance: v })); };
  });
  document.querySelectorAll('.tabla-gantt [data-t]').forEach(inp => inp.onchange = () => {
    const k = inp.dataset.k; let v = inp.value;
    if (k === 'avance') v = Math.min(1, Math.max(0, Number(v) / 100));
    else if (k === 'peso_manual') v = v === '' ? null : Math.min(1, Math.max(0, Number(String(v).replace(',', '.')) / 100));
    else if (k === 'dias_esperados') v = Math.max(1, Math.round(Number(v) || 1));
    else if (k === 'nombre') { v = v.trim(); if (!v) { inp.value = g.filas.find(f => f.id === inp.dataset.t)?.nombre || ''; return; } }
    else v = v || null;
    if (k === 'inicio_esperado' && !v) { inp.value = g.filas.find(f => f.id === inp.dataset.t)?.inicio_esperado || ''; return; }
    const f0 = g.filas.find(f => f.id === inp.dataset.t) || {};
    const igual = (a, b) => (a == null || a === '' ? null : String(typeof a === 'number' || !isNaN(a) && a !== '' && !/^\d{4}-/.test(a) ? Math.round(Number(a) * 1e4) : a)) === (b == null || b === '' ? null : String(typeof b === 'number' || !isNaN(b) && b !== '' && !/^\d{4}-/.test(b) ? Math.round(Number(b) * 1e4) : b));
    if (igual(v, k === 'peso_manual' ? f0.peso_manual : f0[k])) return;
    guardarGantt(ctx, () => D.actualizarTarea(inp.dataset.t, { [k]: v }));
  });
  document.querySelectorAll('[data-borrar]').forEach(b => b.onclick = () => {
    const f = g.filas.find(x => x.id === b.dataset.borrar);
    if (b.dataset.seguro !== '1') { b.dataset.seguro = '1'; b.textContent = 'Quitar'; b.classList.add('seguro'); setTimeout(() => { if (b.isConnected) { b.dataset.seguro = ''; b.textContent = '×'; b.classList.remove('seguro'); } }, 3500); return; }
    guardarGantt(ctx, () => D.borrarTarea(f.id));
  });
  const n = $('#g-nueva');
  if (n) n.onclick = () => {
    const ult = g.filas.at(-1);
    const ini = ult?.finEsp ? iso(new Date(ult.finEsp.getTime() + 86400000)) : (ctx.e.inicio || iso(new Date()));
    const crear = (nombre, inicio, dias) => guardarGantt(ctx, () => D.crearTarea({ encargo_id: ctx.e.id, tipo: tipoG(ctx), orden: (ult?.orden || 0) + 1, nombre, inicio_esperado: inicio, dias_esperados: dias, avance: 0 }));
    // Cronograma nuevo: arranca con los capítulos del presupuesto (uno tras otro, 5 días de trabajo cada uno, peso según su valor)
    // y desde hoy si el inicio del encargo ya pasó, para que ninguna actividad nazca atrasada
    if (!g.filas.length && !telefono && ctx.e.modulo_presupuesto === true) {
      n.disabled = true; n.textContent = 'Leyendo el presupuesto…';
      return D.presupuesto('pres_leer', { encargo_id: ctx.e.id, tipo: tipoG(ctx) }).catch(() => null).then(P => {
        const caps = [...(P?.items || []).filter(i => i.capitulo && Number(i.total) > 0).reduce((m, i) => m.set(i.capitulo, (m.get(i.capitulo) || 0) + Number(i.total)), new Map())].slice(0, 15);
        const hoy = iso(new Date()), ini0 = ctx.e.inicio && ctx.e.inicio > hoy ? ctx.e.inicio : hoy;
        if (!caps.length) return crear('Nueva actividad', ini0, 1);
        const tot = caps.reduce((a, [, v]) => a + v, 0) || 1;
        return guardarGantt(ctx, async () => {
          let d = ini0;
          for (const [k, [nombre, v]] of caps.entries()) {
            await D.crearTarea({ encargo_id: ctx.e.id, tipo: tipoG(ctx), orden: k + 1, nombre, inicio_esperado: d, dias_esperados: 5, avance: 0, peso_manual: Math.round(v / tot * 1e4) / 1e4 });
            const fin = finDeTrabajo(d, 5, ctx.e.dias_trabajo, ctx.fest); d = iso(new Date(fin.getTime() + 86400000));
          }
        });
      });
    }
    if (!telefono) return crear('Nueva actividad', ini, 1);
    // Teléfono: formulario corto con nombre, inicio y días de trabajo
    const f0 = document.createElement('div'); f0.className = 'modal-fondo';
    f0.innerHTML = `<form class="modal" id="g-form"><h2>${g.filas.length ? 'Nueva actividad' : tipoG(ctx) === 'diseno' ? 'Iniciar cronograma de diseño' : 'Iniciar cronograma de obra'}</h2>
      <p class="sub">${g.filas.length ? 'Se agrega al final del cronograma.' : 'Escribe la primera actividad; el Excel del cronograma se crea solo en la carpeta PROGRAMACIÓN del encargo.'}</p>
      <div class="grilla-form"><div class="ancho"><label>Actividad</label><input name="nombre" required placeholder="Preliminares y demoliciones"></div>
      <div><label>Inicio</label><input name="inicio" type="date" required value="${ini}"></div>
      <div><label>Días de trabajo</label><input name="dias" type="number" min="1" required value="1" inputmode="numeric"></div></div>
      <div class="pie-modal"><button type="button" class="btn sec" id="g-form-c">Cancelar</button><button class="btn">Guardar</button></div></form>`;
    document.body.appendChild(f0);
    f0.querySelector('#g-form-c').onclick = () => f0.remove();
    f0.querySelector('#g-form').onsubmit = ev => { ev.preventDefault(); const f = ev.target; f0.remove(); crear(f.nombre.value.trim(), f.inicio.value, Math.max(1, Math.round(Number(f.dias.value) || 1))); };
  };
}

// ---------------- Informes ----------------
async function informes(ctx) {
  const lista = await D.documentos(ctx.e.id, 'informe');
  if (!lista.length) return { html: vacioDoc(ctx, 'informes') };
  const d = lista.at(-1);
  const g = await datosGantt({ ...ctx, e: { ...ctx.e, fecha_corte: d.contenido.corte || ctx.e.fecha_corte } });
  const conteo = k => g.filas.filter(f => f.estado === k).length;
  const resp = ctx.e.responsables.map(r => {
    const t = g.filas.filter(f => f.responsable_id === r.id);
    return { r, n: t.length, peso: t.reduce((s, f) => s + f.peso, 0), avance: t.reduce((s, f) => s + f.peso * f.avance, 0) / (t.reduce((s, f) => s + f.peso, 0) || 1) };
  });
  const cuerpo = () => `
    <h1 class="doc-titulo">Informe de avance de obra ${String(d.numero).padStart(2, '0')}</h1><p class="doc-sub">Corte al ${fecha(g.corte)}</p>
    <h3>Detalles técnicos del encargo</h3>
    <dl class="datos det">
      <dt>Encargo</dt><dd>${esc(ctx.e.nombre)}</dd><dt>Cliente</dt><dd>${xxx(ctx.e.cliente?.nombre)}</dd>
      <dt>Ubicación</dt><dd>${ctx.e.direccion && ctx.e.direccion !== 'XXX' ? esc(ctx.e.direccion) + (ctx.e.ciudad ? ', ' + esc(ctx.e.ciudad) : '') : (ctx.e.ciudad ? esc(ctx.e.ciudad) : '—')}</dd><dt>Inicio · Fin</dt><dd>${fecha(ctx.e.inicio)} · ${fecha(ctx.e.fin)}</dd><dt>Días de trabajo</dt><dd>${DIAS_TRABAJO[ctx.e.dias_trabajo]}</dd></dl>
    <h3>Resumen del avance</h3>
    <table><tbody><tr><td>Esperado al corte</td><td class="num">${pct(g.esperadoTotal)}</td></tr><tr><td>Avance real</td><td class="num">${pct(g.realTotal)}</td></tr>
      <tr><td>Estado de la obra</td><td class="num">${g.realTotal + 0.005 >= g.esperadoTotal ? 'A tiempo' : 'Con retraso'}</td></tr></tbody></table>
    <p class="sub">${conteo('fin_antes') + conteo('fin_tiempo') + conteo('fin_retraso')} finalizadas · ${conteo('en_curso') + conteo('en_curso_retraso')} en curso · ${conteo('sin_iniciar')} sin iniciar · ${conteo('retrasada')} retrasadas</p>
    <h3>Actividades</h3>
    <table><thead><tr><th>N°</th><th>Actividad</th><th class="num">Peso</th><th>Fin esp.</th><th class="num">Avance</th><th>Estado</th></tr></thead><tbody>
    ${g.filas.map((f, i) => `<tr><td>${i + 1}</td><td>${esc(f.nombre)}</td><td class="num">${pct(f.peso)}</td><td>${fecha(f.finEsp)}</td><td class="num">${pct(f.avance)}</td><td>${ESTADOS_TAREA[f.estado]}</td></tr>`).join('')}</tbody></table>
    <h3>Responsables</h3>
    <table><thead><tr><th>N°</th><th>Responsable</th><th class="num">Actividades</th><th class="num">Peso</th><th class="num">Avance</th></tr></thead><tbody>
    ${resp.map(x => `<tr><td>${x.r.numero}</td><td>${esc(x.r.nombre)}</td><td class="num">${x.n}</td><td class="num">${pct(x.peso)}</td><td class="num">${pct(x.avance)}</td></tr>`).join('')}</tbody></table>
    <h3>Observaciones</h3><p>${esc(d.contenido.observaciones || '')}</p>
    <div class="cierre">Cordialmente,<br><br>Área de Proyectos<br><b>REGENERATIVO</b></div>`;
  return { html: barraDoc(ctx, d, 'informe') + `<article class="hoja">${cuerpo()}</article>`, montar: () => montarBarra(ctx, d, 'informe', cuerpo) };
}

// ---- PDF de la programación (1 ene 2027): el mismo documento de las muestras aprobadas (CRO DISEÑO y CRO OBRA v07) ----
// Agrupa por capítulo (el de la hoja DETALLE); cada actividad lleva su espacio, responsable, días de trabajo, peso por días,
// lo esperado al corte, lo real y sus observaciones.
export async function pdfCrono(ctx, version = 'v01', destino = 'interna') {
  const g = await datosGantt({ ...ctx, esCliente: false });
  await conDetalle(ctx, g).catch(() => null);
  const T = tipoG(ctx), e = ctx.e;
  const grupos = new Map();
  g.filas.forEach(f => { const k = f.capitulo || (T === 'diseno' ? 'ACTIVIDADES DE DISEÑO' : 'ACTIVIDADES DE OBRA'); if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push({ nombre: f.nombre, inicio: f.inicio_esperado, fin: iso(f.finEsp), dias: Number(f.dias_esperados) || 0, avance: Number(f.avance) || 0, esperado: f.esperado,
      estado: f.estado, inicio_real: f.inicio_real || null, fin_real: f.fin_real || null, espacio: f.det?.espacio || '', responsable: f.resp?.nombre || '', observacion: f.det?.observacion || '' }); });
  if (!grupos.size) throw new Error('El cronograma todavía no tiene actividades.');
  const num = String(e.codigo || 'REGPE_2XXXX').replace(/^REG[A-Z]*_?/i, '') || '2XXXX';
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
  const nombre = `${hoy.slice(2).replaceAll('-', '')}_REGCRO_${num}_${T === 'diseno' ? 'CRO DISEÑO' : 'CRO OBRA'}_${version}.pdf`;
  const def = docProgramacion({ capitulos: [...grupos].map(([nombre, actividades]) => ({ nombre: String(nombre).toUpperCase(), actividades })) }, {
    encargo: e.nombre, codigo: `REGCRO_${num}`, codigoEncargo: e.codigo, cliente: e.cliente?.nombre || '', contacto: e.contacto || e.cliente?.representante || '',
    version, fecha: hoy.replaceAll('-', ' '), nombre, fase: T, corte: iso(g.corte), autor: await D.autorPdf(), generado: D.momentoPdf(),
    ruta: [D.carpetaEncargo(e), ...(destino === 'enviado' ? ['DOC _ ENV'] : destino === 'cliente' ? ['PROGRAMACIÓN', 'DOC _ CLIENTE'] : ['PROGRAMACIÓN', T === 'diseno' ? 'FASE DISEÑO' : 'FASE OBRA', 'ZL_PUBLICACION INTERNA'])].join(' _ ') });
  return { base64: await pdfDeDefinicion(def), nombre };
}
function bajarPdf(base64, nombre) {
  const a = document.createElement('a'); a.href = `data:application/pdf;base64,${base64}`; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
}
export const VISTAS = { brief, propuesta, contrato, adendas, presupuesto, gantt, informes };

// ---------------- Base de precios (portal) ----------------
export async function vistaBase(admin, pestaña = 'apu') {
  if (pestaña === 'insumos') {
    const l = await D.insumos();
    const conflictos = l.filter(i => i.revisar).length;
    return { html: `${tabs('insumos')}<p class="sub">${l.length} insumos únicos. ${conflictos ? `<span class="xxx">${conflictos} venían con precios distintos en el Excel</span>; quedó el más usado. Revísalos.` : ''}</p>
      <div class="tabla-cont"><table><thead><tr><th>Cód.</th><th>Insumo</th><th>Tipo</th><th>Und</th><th class="num">Precio</th><th class="col-opc">Nota</th></tr></thead><tbody id="filas">
      ${l.map(i => `<tr data-ins-fila="${i.id}"><td class="sub">${i.codigo}</td><td>${esc(i.nombre)}</td><td>${i.tipo === 'material' ? 'Material' : 'Mano de obra'}</td><td>${esc(i.unidad)}</td>
        <td class="num">${admin ? `<input class="cant ancho-p" data-ins="${i.id}" value="${Math.round(i.precio)}" inputmode="numeric">` : cop(i.precio)}</td><td class="col-opc sub ${i.revisar ? 'xxx' : ''}">${esc(i.revisar || '')}</td></tr>`).join('')}</tbody></table></div>`,
      montar: (recargar) => {
        buscarEnPantalla('los insumos', () => l.map(i => ({ titulo: i.nombre, sub: [i.codigo, i.tipo === 'material' ? 'Material' : 'Mano de obra', i.unidad, cop(i.precio)].filter(Boolean).join(' · '),
          ir: () => mostrarEnPagina(document.querySelector(`#filas tr[data-ins-fila="${i.id}"]`)) })));
        document.querySelectorAll('[data-ins]').forEach(inp => inp.onchange = async () => { await D.actualizarInsumo(inp.dataset.ins, { precio: Number(inp.value.replace(/\D/g, '')), fecha_precio: iso(new Date()), revisar: null }); recargar(); });
      } };
  }
  const l = await D.apus();
  return { html: `${tabs('apu')}<p class="sub">${l.length} APU. El valor unitario = Σ (coeficiente × precio del insumo), redondeado hacia arriba a la centena. Si cambias el precio de un insumo, todos los APU que lo usan se actualizan.</p>
    <div class="tabla-cont"><table><thead><tr><th>Código</th><th>Descripción</th><th class="col-opc">Actividad</th><th>Und</th><th class="num">Valor</th></tr></thead><tbody id="filas">
    ${l.map(a => `<tr class="clic" data-apu="${a.id}"><td class="sub">${esc(a.codigo)}</td><td>${esc(a.descripcion)}${a.valor_manual ? ' <span class="sub">(valor fijo)</span>' : ''}</td><td class="col-opc sub">${esc(a.actividad || '')}</td><td>${esc(a.unidad)}</td><td class="num">${cop(a.valor)}</td></tr>`).join('')}</tbody></table></div>`,
    montar: () => {
      document.querySelectorAll('[data-apu]').forEach(tr => tr.onclick = () => modalApu(tr.dataset.apu));
      buscarEnPantalla('los APU', () => l.map(a => ({ titulo: `${a.codigo} ${a.descripcion || ''}`, sub: [a.actividad, a.unidad].filter(Boolean).join(' · '), ir: () => modalApu(a.id) })));
    } };
}
const tabs = act => `<nav class="lv-seg seg-enlaces" aria-label="Base de precios"><a href="#/base-precios" class="${act === 'apu' ? 'activo' : ''}">APU</a><a href="#/base-precios/insumos" class="${act === 'insumos' ? 'activo' : ''}">Insumos</a></nav>`;

