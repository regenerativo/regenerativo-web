// Modo demostración: un cliente de base de datos de mentira, solo en este navegador.
// Sirve las tablas de finanzas, finanzas personales y personas con datos de ejemplo (nada real),
// para poder revisar esas pantallas sin conectarse al servidor. Cualquier otra tabla responde
// como antes: «Este módulo funciona con la base de datos conectada.»

const CLAVE = 'reg-portal-demo-fin-v2';
const NO_DISPONIBLE = 'Este módulo funciona con la base de datos conectada.';
const id = () => Math.random().toString(36).slice(2, 10);
const hoy = new Date();
const dia = (mesAtras, d) => { const f = new Date(hoy.getFullYear(), hoy.getMonth() - mesAtras, Math.min(d, 28)); return f.toISOString().slice(0, 10); };
const mesTxt = mesAtras => dia(mesAtras, 1).slice(0, 7);

function semilla() {
  const cat = (nombre, tipo, icono, orden, presupuesto_mensual = null, subcategorias = []) => ({ id: 'fc' + orden + tipo[0], nombre, tipo, icono, orden, activa: true, presupuesto_mensual, subcategorias });
  const fc = [
    cat('Honorarios de diseño', 'ingreso', 'diseno', 1), cat('Obra', 'ingreso', 'obra', 2),
    cat('Software y licencias', 'gasto', 'software', 3, 600000, ['Revit', 'Adobe']), cat('Transporte', 'gasto', 'transporte', 4, 300000),
    cat('Nómina y honorarios', 'gasto', 'equipo', 5, 4000000), cat('Materiales de ejemplo', 'gasto', 'materiales', 6),
    cat('Reserva', 'ahorro', 'ahorro', 7, 1000000),
  ];
  const rh = [
    { id: 'rh1', nombre: 'Persona de ejemplo uno', nombre_corto: 'Persona uno', activa: true, orden: 1, tipo: 'empleado', tipo_persona: 'natural', nit: '', dv: '', actividad: 'Diseño', correo: '', telefono: '', direccion: '', ciudad: 'Bogotá', creado: dia(6, 1) },
    { id: 'rh2', nombre: 'Persona de ejemplo dos', nombre_corto: 'Persona dos', activa: true, orden: 2, tipo: 'empleado', tipo_persona: 'natural', nit: '', dv: '', actividad: 'Obra', correo: '', telefono: '', direccion: '', ciudad: 'Bogotá', creado: dia(6, 1) },
  ];
  const mov = (mesAtras, d, tipo, valor, categoria_id, extra = {}) => ({ id: id(), fecha: dia(mesAtras, d), hora: '10:00:00', tipo, valor, categoria_id, encargo_id: null, persona_id: null, descripcion: '', medio: 'Transferencia', ejemplo: true, estado: 'confirmado', origen: 'manual', subcategoria: null, ref_correo: null, nota_correo: null, correo_texto: null, creado: dia(mesAtras, d) + 'T10:00:00Z', ...extra });
  const fm = [
    mov(0, 3, 'ingreso', 6000000, 'fc1i', { encargo_id: 'e1', descripcion: 'Primer pago de ejemplo' }),
    mov(0, 6, 'gasto', 450000, 'fc3g', { descripcion: 'Licencia de ejemplo', subcategoria: 'Revit' }),
    mov(0, 9, 'gasto', 120000, 'fc4g', { descripcion: 'Transporte a obra de ejemplo', encargo_id: 'e1', medio: 'Efectivo' }),
    mov(0, 12, 'gasto', 1800000, 'fc5g', { persona_id: 'rh1', descripcion: 'Pago de ejemplo' }),
    mov(0, 14, 'ingreso', 2500000, 'fc2i', { encargo_id: 'e2', descripcion: 'Abono de obra de ejemplo', estado: 'por_confirmar', origen: 'correo', nota_correo: 'Correo de ejemplo del banco' }),
    mov(0, 15, 'gasto', 95000, 'fc6g', { descripcion: 'Compra de ejemplo', estado: 'por_confirmar', origen: 'monai', medio: 'Nequi' }),
    mov(0, 18, 'socio', 500000, null, { descripcion: 'Aporte de socio de ejemplo' }),
    mov(1, 4, 'ingreso', 4200000, 'fc1i', { encargo_id: 'e2', descripcion: 'Pago de ejemplo del mes pasado' }),
    mov(1, 10, 'gasto', 600000, 'fc3g', { descripcion: 'Licencia de ejemplo', subcategoria: 'Adobe' }),
    mov(1, 16, 'gasto', 1800000, 'fc5g', { persona_id: 'rh2', descripcion: 'Pago de ejemplo' }),
    mov(1, 20, 'ahorro', 1000000, 'fc7a', { descripcion: 'Reserva de ejemplo' }),
    mov(2, 8, 'ingreso', 3000000, 'fc1i', { encargo_id: 'e1', descripcion: 'Anticipo de ejemplo' }),
    mov(2, 21, 'gasto', 210000, 'fc4g', { descripcion: 'Transporte de ejemplo' }),
  ];
  const pc = (nombre, tipo, emoji, color, orden, presupuesto_mensual = null) => ({ id: 'pc' + orden, dueno: 'demo', nombre, tipo, emoji, color, orden, activa: true, presupuesto_mensual });
  const per = [
    pc('Salario de ejemplo', 'ingreso', '💼', '#0E7C86', 1), pc('Mercado', 'gasto', '🛒', '#E0D94C', 2, 800000),
    pc('Transporte', 'gasto', '🚌', '#7E6CC4', 3, 250000), pc('Hogar', 'gasto', '🏠', '#C46C6C', 4, 1200000),
    pc('Ocio', 'gasto', '🎈', '#6CC48A', 5, 300000), pc('Ahorro de ejemplo', 'ahorro', '🌱', '#1E221D', 6, 500000),
  ];
  const pmov = (mesAtras, d, tipo, valor, categoria_id, descripcion, extra = {}) => ({ id: id(), dueno: 'demo', fecha: dia(mesAtras, d), hora: '09:00:00', tipo, valor, categoria_id, etiquetas: [], descripcion, medio: 'Tarjeta', origen: 'portal', ref: null, proyecto_id: null, fijo_id: null, revisado: true, creado: dia(mesAtras, d) + 'T09:00:00Z', ...extra });
  const pm = [
    pmov(0, 1, 'ingreso', 5000000, 'pc1', 'Ingreso de ejemplo'), pmov(0, 3, 'gasto', 320000, 'pc2', 'Mercado de ejemplo', { etiquetas: ['casa'] }),
    pmov(0, 5, 'gasto', 90000, 'pc3', 'Transporte de ejemplo'), pmov(0, 7, 'gasto', 1100000, 'pc4', 'Arriendo de ejemplo', { fijo_id: 'pf1' }),
    pmov(0, 11, 'gasto', 140000, 'pc5', 'Salida de ejemplo', { revisado: false, origen: 'monai' }), pmov(0, 12, 'ahorro', 500000, 'pc6', 'Ahorro de ejemplo', { proyecto_id: 'pp1' }),
    pmov(1, 1, 'ingreso', 5000000, 'pc1', 'Ingreso de ejemplo'), pmov(1, 4, 'gasto', 760000, 'pc2', 'Mercado de ejemplo'),
    pmov(1, 7, 'gasto', 1100000, 'pc4', 'Arriendo de ejemplo', { fijo_id: 'pf1' }), pmov(1, 18, 'gasto', 380000, 'pc5', 'Salida de ejemplo'),
    pmov(2, 2, 'ingreso', 5000000, 'pc1', 'Ingreso de ejemplo'), pmov(2, 9, 'gasto', 640000, 'pc2', 'Mercado de ejemplo'),
  ];
  return {
    fin_categorias: fc, fin_movimientos: fm, rh_personas: rh, fin_soportes: [],
    fin_historial: [{ id: id(), creado: dia(0, 6) + 'T11:00:00Z', accion: 'editar', tabla: 'fin_movimientos', registro: fm[1].id, detalle: { descripcion: 'Licencia de ejemplo' }, usuario: 'equipo@demo' }],
    encargo_adicionales: [{ id: id(), encargo_id: 'e1', descripcion: 'Valor de ejemplo del encargo', valor: 12000000, fecha: dia(1, 12), creado: dia(1, 12) }],
    documentos: [],
    // Base de precios de ejemplo (insumos, APU y su composición); el valor del APU = Σ coeficiente × precio, a la centena de arriba
    ...baseDemo(),
    per_categorias: per, per_etiquetas: [{ id: 'pe1', dueno: 'demo', nombre: 'casa' }, { id: 'pe2', dueno: 'demo', nombre: 'viaje' }],
    per_movimientos: pm,
    per_presupuesto: [{ id: id(), dueno: 'demo', categoria_id: 'pc2', mes: null, valor: 800000 }, { id: id(), dueno: 'demo', categoria_id: 'pc5', mes: mesTxt(0), valor: 250000 }],
    per_fijos: [{ id: 'pf1', dueno: 'demo', nombre: 'Arriendo de ejemplo', categoria_id: 'pc4', etiqueta: 'casa', valor: 1100000, dia: 7, activo: true, creado: dia(3, 1) }, { id: 'pf2', dueno: 'demo', nombre: 'Plan de celular de ejemplo', categoria_id: 'pc4', etiqueta: '', valor: 60000, dia: 20, activo: true, creado: dia(3, 1) }],
    per_proyectos: [{ id: 'pp1', dueno: 'demo', nombre: 'Viaje de ejemplo', descripcion: 'Meta de ahorro de ejemplo', fecha_meta: dia(-4, 15), estado: null, creado: dia(2, 1) }],
    per_proyecto_items: [{ id: id(), dueno: 'demo', proyecto_id: 'pp1', categoria_id: 'pc6', concepto: 'Tiquetes de ejemplo', valor: 1800000, orden: 1 }, { id: id(), dueno: 'demo', proyecto_id: 'pp1', categoria_id: 'pc6', concepto: 'Hospedaje de ejemplo', valor: 1200000, orden: 2 }],
    per_notas: [{ id: id(), dueno: 'demo', texto: 'Nota de ejemplo: revisar el presupuesto del mes.', creado: dia(0, 2) + 'T08:00:00Z', actualizado: null }],
    per_ajustes: [{ dueno: 'demo', correo_alertas: 'demo@ejemplo.co', alertas: true, avisar_pct: 80, umbrales: [80, 100] }],
  };
}

function baseDemo() {
  const ins = [['in1', '1001', 'Cemento gris de ejemplo', 'material', 'bulto', 32000], ['in2', '1002', 'Arena lavada de ejemplo', 'material', 'm3', 95000],
    ['in3', '1003', 'Pintura tipo 1 de ejemplo', 'material', 'galón', 68000], ['in4', '1004', 'Lija y masilla de ejemplo', 'material', 'und', 12000],
    ['in5', '2001', 'Oficial de ejemplo', 'mano_obra', 'día', 120000], ['in6', '2002', 'Ayudante de ejemplo', 'mano_obra', 'día', 80000]]
    .map(([id, codigo, nombre, tipo, unidad, precio]) => ({ id, codigo, nombre, tipo, unidad, precio, fecha_precio: null, revisar: null }));
  const comp = { ap1: [['in1', 0.25], ['in2', 0.04], ['in5', 0.08], ['in6', 0.08]], ap2: [['in3', 0.08], ['in4', 0.2], ['in5', 0.05]], ap3: [['in5', 1], ['in6', 1]] };
  const precio = id => ins.find(i => i.id === id).precio, tipo = id => ins.find(i => i.id === id).tipo;
  const apu = (id, codigo, descripcion, actividad, unidad) => {
    const c = comp[id], mat = c.filter(([i]) => tipo(i) === 'material').reduce((t, [i, k]) => t + k * precio(i), 0), mo = c.filter(([i]) => tipo(i) === 'mano_obra').reduce((t, [i, k]) => t + k * precio(i), 0);
    return { id, codigo, descripcion, actividad, unidad, materiales: mat, mano_obra: mo, valor: Math.ceil((mat + mo) / 100) * 100, valor_manual: null };
  };
  return {
    insumos: ins,
    v_apus: [apu('ap1', '1.01', 'Pañete liso de ejemplo', 'Obra negra', 'm2'), apu('ap2', '2.01', 'Pintura en muro de ejemplo', 'Acabados', 'm2'), apu('ap3', '9.01', 'Cuadrilla por día de ejemplo', 'Mano de obra', 'día')],
    apu_insumos: Object.entries(comp).flatMap(([apu_id, l]) => l.map(([insumo_id, coeficiente], i) => ({ id: apu_id + '-' + i, apu_id, insumo_id, coeficiente, orden: i + 1 }))),
  };
}

function leer() { try { const d = JSON.parse(localStorage.getItem(CLAVE)); if (d && d.fin_movimientos) return d; } catch (e) {} return semilla(); }
function guardar(d) { try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch (e) {} }

// Relaciones que piden las consultas: alias:tabla(columnas) se une por alias_id
function unir(fila, sel, otras) {
  const out = { ...fila };
  for (const m of (sel || '').matchAll(/(\w+):(\w+)\(([^)]*)\)/g)) {
    const [, alias, tabla, cols] = m; const fk = fila[alias + '_id'];
    const t = otras(tabla) || []; const x = fk == null ? null : t.find(y => y.id === fk);
    out[alias] = x ? (cols.trim() === '*' ? { ...x } : Object.fromEntries(cols.split(',').map(c => [c.trim(), x[c.trim()]]))) : null;
  }
  return out;
}

export function clienteDemo(extra = {}) {
  // extra: tablas que ya viven en la demo principal (encargos, propuestas), solo lectura
  const tablaDe = n => n in extra ? extra[n]() : leer()[n];
  const err = msg => ({ data: null, error: new Error(msg) });
  function from(t) {
    const st = { t, f: [], ord: [], rango: null, uno: null, op: 'select', fila: null, sel: '*' };
    const b = {
      select(s = '*') { if (st.op === 'select') st.sel = s; return b; },
      eq(c, v) { st.f.push(x => x[c] === v); return b; }, neq(c, v) { st.f.push(x => x[c] !== v); return b; },
      in(c, l) { st.f.push(x => l.includes(x[c])); return b; },
      is(c, v) { st.f.push(x => (x[c] ?? null) === v); return b; },
      not(c, o, v) { st.f.push(x => !(o === 'is' ? (x[c] ?? null) === v : x[c] === v)); return b; },
      gte(c, v) { st.f.push(x => x[c] >= v); return b; }, lte(c, v) { st.f.push(x => x[c] <= v); return b; },
      order(c, o = {}) { st.ord.push([c, o.ascending !== false]); return b; },
      range(a, z) { st.rango = [a, z]; return b; }, limit(n) { st.rango = [0, n - 1]; return b; },
      single() { st.uno = 'single'; return b; }, maybeSingle() { st.uno = 'maybe'; return b; },
      insert(f) { st.op = 'insert'; st.fila = f; return b; }, update(f) { st.op = 'update'; st.fila = f; return b; },
      upsert(f) { st.op = 'upsert'; st.fila = f; return b; }, delete() { st.op = 'delete'; return b; },
      then(ok, mal) { return Promise.resolve(correr()).then(ok, mal); },
    };
    function correr() {
      if (tablaDe(t) === undefined && !(t in extra)) {   // tabla nueva que una demo guardada antes no trae: se toma de los datos de ejemplo (o vacía, las cuotas)
        const base = semilla()[t]; if (base === undefined && t !== 'encargo_cuotas') return err(NO_DISPONIBLE);
        const d0 = leer(); d0[t] = base || []; guardar(d0);
      }
      if (t in extra && st.op !== 'select') return err(NO_DISPONIBLE);
      const d = leer(); const lista = t in extra ? tablaDe(t) : (d[t] = d[t] || []);
      const pasa = x => st.f.every(f => f(x));
      if (st.op === 'insert' || st.op === 'upsert') {
        const filas = (Array.isArray(st.fila) ? st.fila : [st.fila]).map(f => {
          const ya = st.op === 'upsert' && (f.id ? lista.find(x => x.id === f.id) : lista[0]);
          if (ya) return Object.assign(ya, f);
          const n = { id: id(), creado: new Date().toISOString(), dueno: 'demo', ...f }; lista.push(n); return n; });
        guardar(d); return { data: st.uno ? filas[0] : filas, error: null };
      }
      if (st.op === 'update') { const l = lista.filter(pasa); l.forEach(x => Object.assign(x, st.fila)); guardar(d); return { data: st.uno ? l[0] || null : l, error: null }; }
      if (st.op === 'delete') { d[t] = lista.filter(x => !pasa(x)); guardar(d); return { data: null, error: null }; }
      let l = lista.filter(pasa).map(x => unir(x, st.sel, tablaDe));
      for (const [c, asc] of [...st.ord].reverse()) l.sort((a, z) => (a[c] > z[c] ? 1 : a[c] < z[c] ? -1 : 0) * (asc ? 1 : -1));
      if (st.rango) l = l.slice(st.rango[0], st.rango[1] + 1);
      if (st.uno) return l.length || st.uno === 'maybe' ? { data: l[0] || null, error: null } : err('No se encontró la fila.');
      return { data: l, error: null };
    }
    return b;
  }
  return {
    from,
    // Pagos que ve el cliente: los mismos ingresos confirmados del encargo que ve el equipo (igual que la función del servidor)
    rpc: async (nombre, args = {}) => nombre !== 'pagos_de_mi_encargo' ? err(NO_DISPONIBLE)
      : { data: (await from('fin_movimientos').select('fecha,valor,tipo,estado,encargo_id').eq('encargo_id', args.p_encargo)).data
          .filter(m => m.tipo === 'ingreso' && (m.estado || 'confirmado') === 'confirmado').map(({ fecha, valor }) => ({ fecha, valor })), error: null },
    storage: { from: () => ({ upload: async () => err('En la demostración no se suben archivos.'), createSignedUrl: async () => err('En la demostración no hay archivos.'), remove: async () => ({ data: null, error: null }) }) },
    functions: { invoke: async () => err('En la demostración no se conecta con el servidor.') },
    auth: { getUser: async () => ({ data: { user: { id: 'demo', email: 'equipo@demo' } }, error: null }), getSession: async () => ({ data: { session: null }, error: null }) },
    channel: () => ({ on() { return this; }, subscribe() { return this; } }), removeChannel() {},
  };
}
