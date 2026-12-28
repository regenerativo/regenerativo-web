// Marketing: plan de contenido de Instagram (@_regenerativo_). Vive en la tabla marketing_plan (solo administración).
// Pestañas: Resumen (perfil con portadas), Calendario, Cliente y formatos, Tareas, Pauta. Ideas para la web sigue en app.js.
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const miles = n => Math.round(n).toLocaleString('es-CO').replace(/,/g, '.');
const IMG = 'assets/mk/';
export const MK_TABS = [['resumen', 'Resumen'], ['calendario', 'Calendario'], ['cliente', 'Cliente y formatos'], ['tareas', 'Tareas'], ['pauta', 'Pauta y medición'], ['ideas', 'Ideas para la web']];
export const ESTADOS = { publicado: 'Publicado', listo: 'Listo para publicar', yo: 'Lo hace Claude', tu: 'Falta material' };
const COLOR = { a: '#8E5A3E', g: '#A9812F', c: '#4E5E3E', v: '#1e221d', p: '#7A7A7A' };

function portada(p, d, chico) {
  const v = p.portada || {}, bar = `<span class="mkp-bar" style="background:${COLOR[p.obj]}"></span>`;
  if (!v.t) return `<button type="button" class="mkp${p.cd ? ' cd' : ''}" data-ir="${p.n}" aria-label="Post ${p.n}"><img src="${IMG}${esc(v.img)}" alt="" loading="lazy">${p.n > 3 ? bar : ''}</button>`;
  return `<button type="button" class="mkp ${esc(v.modo)}${p.cd ? ' cd' : ''}" data-ir="${p.n}" aria-label="Post ${p.n}">
    ${v.img ? `<img src="${IMG}${esc(v.img)}" alt="" loading="lazy">${v.modo ? '' : '<span class="mkp-sh"></span>'}` : ''}
    <span class="mkp-tx">${esc(v.t)}<small>${esc(v.s)}</small></span>${p.reel ? '<span class="mkp-ic"></span>' : ''}
    ${chico ? '' : `${p.n === 14 ? '' : '<span class="mkp-por">Por __ regenerativo</span>'}${v.prov ? '<span class="mkp-prov">provisional</span>' : ''}<span class="mkp-num">${p.n}</span>`}${bar}</button>`;
}
const chip = p => `<span class="mk-chip" style="--c:${COLOR[p.obj]}">${esc(p.obj === 'p' ? 'Fijado' : ({ a: 'Alcance', g: 'Guardable', c: 'Confianza', v: 'Conversación' })[p.obj])}</span>`;
const estadoSel = p => `<select class="mk-est e-${p.estado}" data-est="${p.n}" aria-label="Estado del post ${p.n}">${Object.entries(ESTADOS).map(([k, t]) => `<option value="${k}"${p.estado === k ? ' selected' : ''}>${t}</option>`).join('')}</select>`;

function perfil(d) {
  const fij = d.posts.filter(p => p.n <= 3), flujo = d.posts.filter(p => p.n > 3).sort((a, b) => b.n - a.n);
  return `<div class="mk-tel"><div class="mk-tel-cab"><b>_regenerativo_</b><span>${esc(d.ciclo)}</span></div><div class="mk-grid">${fij.concat(flujo).map(p => portada(p, d)).join('')}</div>
    <div class="mk-ley">${Object.entries(d.objetivos).map(([k, o]) => `<span style="--c:${COLOR[k]}">${esc(o[0])}</span>`).join('')}</div></div>`;
}

function resumen(d) {
  const nuevos = d.posts.filter(p => p.n >= 7), pub = nuevos.filter(p => p.estado === 'publicado').length;
  const prox = nuevos.find(p => p.estado !== 'publicado');
  const falta = nuevos.filter(p => p.estado === 'tu').length;
  const conv = d.metas[0];
  const k = (et, va, su, barra) => `<div class="kpi"><div class="et">${et}</div><div class="va">${va}</div><div class="su">${su}</div>${barra !== undefined ? `<div class="barra"><i style="width:${Math.round(Math.min(1, barra) * 100)}%"></i></div>` : ''}</div>`;
  return `<div class="kpis kpis-enc mk-kpis" style="--kpi-col:4">
      ${k('Próximo post', prox ? prox.n : '—', prox ? `${esc(prox.fecha)} · ${esc(prox.titulo)}` : 'Ciclo completo')}
      ${k('Publicados del ciclo', `${pub}/${nuevos.length}`, 'Del post 7 al 24', pub / nuevos.length)}
      ${k('Falta material', falta, falta ? 'Posts que esperan tus fotos o clips' : 'Todo el material está')}
      ${k('Conversaciones', `${conv[2]}/${conv[1]}`, 'Mensajes con LUGAR, meta del ciclo', conv[2] / conv[1])}
    </div>
    <div class="mk-res"><div>
      <section class="panel mk-res-txt"><h3>La idea del ciclo</h3><p>${esc(d.objetivo)}</p><p class="sub">${esc(d.ritmo)}</p>
        <ul class="mk-obj">${Object.entries(d.objetivos).filter(([k]) => k !== 'p').map(([k, o]) => `<li style="--c:${COLOR[k]}"><b>${esc(o[0])}</b><span>${esc(o[1])}</span><em>Mide: ${esc(o[2])}</em></li>`).join('')}</ul>
        </section>
      <section class="panel mk-res-prox"><h3>Lo que sigue</h3><ul class="mk-prox">${nuevos.filter(p => p.estado !== 'publicado').slice(0, 4).map(p => `<li>${portada(p, d, true)}<div><div class="mk-meta"><b>${p.n}</b><span>${esc(p.fecha)}</span><span>${esc(p.formato)}</span></div><p>${esc(p.titulo)}</p><p class="sub">${ESTADOS[p.estado]}${p.estado === 'tu' ? ' · ' + esc(p.nota) : ''}</p></div></li>`).join('')}</ul>
        <p class="sub mk-nota-perfil">Así se verá el perfil al final del ciclo, el post más nuevo arriba. Ciento dos (borde ocre) sigue en diagonal. Toca una portada para ver el post en el calendario.</p></section></div>
      ${perfil(d)}
    </div>`;
}

function calendario(d) {
  const filas = d.posts.filter(p => p.n >= 7).map(p => `
    <li class="mk-fila" id="mk-p${p.n}">
      <div class="mk-mini">${portada(p, d, true)}</div>
      <div class="mk-cuerpo"><div class="mk-meta"><b>${p.n}</b><span>${esc(p.fecha)}</span><span>${esc(p.formato)}</span>${chip(p)}</div>
        <p class="mk-tema">${esc(p.tema)}</p><p class="sub"><b>Llamado:</b> ${esc(p.cta)}</p>${p.nota ? `<p class="sub"><b>Material:</b> ${esc(p.nota)}</p>` : ''}</div>
      <div class="mk-lado">${estadoSel(p)}</div></li>`).join('');
  return `<section class="panel"><h3>Calendario, post por post</h3><p class="sub">Gancho = la primera frase que se lee en la portada y en el texto. Cambia el estado de cada post cuando avance.</p><ul class="mk-cal">${filas}</ul></section>
    <section class="panel"><h3>Reels de prueba</h3><p class="sub">Los miércoles. Instagram los muestra primero a no seguidores y no entran a la grilla; si uno funciona, se comparte al perfil.</p>
      <ul class="mk-lista">${d.pruebas.map(t => `<li><span class="mk-f">${esc(t.fecha)}</span><span>${esc(t.txt)}</span><span class="sub">${esc(t.mat)}</span></li>`).join('')}</ul></section>`;
}

function cliente(d) {
  const c = d.cliente;
  return `<section class="panel"><h3>Para quién contamos</h3><p>${esc(c.intro)}</p>
      <div class="mk-cols">${c.tipos.map(t => `<div class="mk-card"><b>${esc(t[0])}</b><p class="sub">${esc(t[1])}</p></div>`).join('')}
        <div class="mk-card"><b>Lo que se muestra siempre</b><ul>${c.siempre.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></div>
      <p class="sub">${esc(c.nota)}</p></section>
    <section class="panel"><h3>Cómo contamos: seis formatos propios</h3><p class="sub">Cada formato se repite para que la gente lo reconozca y espere el siguiente.</p>
      <div class="mk-cols mk-cols3">${d.formatos.map((f, i) => `<div class="mk-card"><b>${i + 1}. ${esc(f.t)}</b><p class="sub">${esc(f.d)}</p><span class="mk-f">${esc(f.f)}</span></div>`).join('')}</div></section>
    <section class="panel"><h3>Las reglas de cada publicación</h3><ol class="mk-reglas">${d.reglas.map(r => `<li><b>${esc(r.t)}</b><span class="sub">${esc(r.d)}</span></li>`).join('')}</ol></section>`;
}

function tareas(d) {
  const t = d.tareas;
  const check = (grupo, x, i) => `<li class="mk-check${x.hecho ? ' hecho' : ''}"><label><input type="checkbox" data-chk="${grupo}:${i}"${x.hecho ? ' checked' : ''}><span>${x.fecha ? `<b>${esc(x.fecha)}:</b> ` : ''}${esc(x.txt)}</span></label></li>`;
  return `<div class="mk-cols">
    <section class="panel"><h3>Material para Claude</h3><p class="sub">Márcalo cuando lo envíes.</p><ul class="mk-checks">${t.material.map((x, i) => check('material', x, i)).join('')}</ul></section>
    <section class="panel"><h3>Una vez</h3><ul class="mk-checks">${t.unaVez.map((x, i) => check('unaVez', x, i)).join('')}</ul></section>
    <section class="panel"><h3>Cada semana</h3><ol class="mk-reglas">${t.semana.map(x => `<li><span>${esc(x)}</span></li>`).join('')}</ol></section></div>`;
}

function pauta(d) {
  const p = d.pauta, total = p.items.reduce((s, x) => s + x[1] * x[2], 0);
  return `<div class="mk-cols">
    <section class="panel"><h3>Pauta</h3><p class="sub">Solo se promociona lo que ya funcionó gratis. Objetivo: ${esc(p.objetivo)}.</p>
      <ul class="mk-lista">${p.items.map(x => `<li><span>${esc(x[0])}</span><span class="sub">${miles(x[1])} COP al día × ${x[2]} días</span><b>${miles(x[1] * x[2])} COP</b></li>`).join('')}</ul>
      <div class="mk-total"><span>Total del ciclo</span><b>${miles(total)} COP</b></div><p class="sub">${esc(p.publico)}</p>
      <label class="mk-check${p.aprobada ? ' hecho' : ''} mk-aprobar"><input type="checkbox" id="mk-pauta"${p.aprobada ? ' checked' : ''}><span>Pauta aprobada</span></label></section>
    <section class="panel"><h3>Metas del ciclo</h3><p class="sub">Súmale cada vez que pase. Se ajustan con los números reales a las 2 semanas.</p>
      <ul class="mk-metas">${d.metas.map((m, i) => `<li><span>${esc(m[0])}</span><div class="mk-cont"><button type="button" class="mk-mas" data-meta="${i}:-1" aria-label="Restar">−</button><b>${m[2]}<small>/${m[1]}</small></b><button type="button" class="mk-mas" data-meta="${i}:1" aria-label="Sumar">+</button></div><div class="barra"><i style="width:${Math.round(Math.min(1, m[2] / m[1]) * 100)}%"></i></div></li>`).join('')}</ul>
      <h4>Qué mirar cada lunes</h4><ul class="mk-puntos">${d.metricas.map(x => `<li>${esc(x)}</li>`).join('')}</ul></section></div>
    <section class="panel"><h3>La competencia ya está pagando por este cliente</h3><p class="sub">${esc(d.competencia.intro)}</p>
      <div class="tabla-cont"><table class="mk-tabla"><thead><tr><th></th><th>Su anuncio</th><th>El de regenerativo</th></tr></thead><tbody>${d.competencia.filas.map(f => `<tr><td><b>${esc(f[0])}</b></td><td>${esc(f[1])}</td><td>${esc(f[2])}</td></tr>`).join('')}</tbody></table></div></section>
    <section class="panel"><h3>Decisiones pendientes</h3><ul class="mk-puntos">${d.decisiones.map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>`;
}

export function planHTML(d, tab) {
  return ({ resumen, calendario, cliente, tareas, pauta })[tab](d);
}

// Conecta los controles; guardar(d) escribe en la base y repintar(tab) vuelve a dibujar
export function enlazarPlan(d, guardar, repintar) {
  const $$ = s => document.querySelectorAll(s);
  $$('[data-ir]').forEach(b => b.onclick = () => { if (Number(b.dataset.ir) < 7) return; location.hash = '#/marketing/calendario'; setTimeout(() => { const el = document.getElementById('mk-p' + b.dataset.ir); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('mk-foco'); setTimeout(() => el.classList.remove('mk-foco'), 1800); } }, 120); });
  $$('[data-est]').forEach(s => s.onchange = async () => { const p = d.posts.find(x => x.n === Number(s.dataset.est)); p.estado = s.value; s.className = 'mk-est e-' + s.value; await guardar(d); });
  $$('[data-chk]').forEach(c => c.onchange = async () => { const [g, i] = c.dataset.chk.split(':'); d.tareas[g][i].hecho = c.checked; c.closest('.mk-check').classList.toggle('hecho', c.checked); await guardar(d); });
  $$('[data-meta]').forEach(b => b.onclick = async () => { const [i, s] = b.dataset.meta.split(':').map(Number); d.metas[i][2] = Math.max(0, d.metas[i][2] + s); await guardar(d); repintar(); });
  const pa = document.getElementById('mk-pauta'); if (pa) pa.onchange = async () => { d.pauta.aprobada = pa.checked; pa.closest('.mk-check').classList.toggle('hecho', pa.checked); await guardar(d); };
}
