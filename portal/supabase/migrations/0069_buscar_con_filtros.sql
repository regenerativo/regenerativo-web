-- Buscador general con filtros (pedido de Andrés, 25 dic 2026: «que solo quede el de colores» y «filtros de búsqueda por proyecto»).
-- p_encargo: solo lo de ese encargo. p_tipo: solo ese tipo de resultado ('Encargo', 'Documento', 'Movimiento', …).
-- Sigue siendo SECURITY INVOKER: cada quien ve solo lo que sus reglas de acceso le dejan ver, igual que antes.
drop function if exists public.buscar(text);
create function public.buscar(q text, p_encargo uuid default null, p_tipo text default null)
returns table(tipo text, titulo text, sub text, encargo_id uuid, encargo_nombre text, modulo text, fecha date)
language sql stable set search_path to ''
as $$
  with p as (select '%' || public.sin_tildes(trim(q)) || '%' as pat,
                    case when p_tipo is null and p_encargo is null then 10 else 40 end as tope)
  (select 'Encargo', e.nombre, concat_ws(' · ', e.codigo, e.ciudad, e.estado), e.id, e.nombre, 'resumen', e.inicio
     from public.encargos e, p
     where (p_tipo is null or p_tipo = 'Encargo') and (p_encargo is null or e.id = p_encargo)
       and public.sin_tildes(concat_ws(' ', e.nombre, e.codigo, e.ciudad, e.direccion)) like p.pat limit (select tope from p))
  union all
  (select 'Cliente', c.nombre, concat_ws(' · ', c.email, c.telefono, c.ciudad), e.id, e.nombre, 'resumen', null::date
     from public.clientes c
     left join lateral (select x.id, x.nombre from public.encargos x where x.cliente_id = c.id and (p_encargo is null or x.id = p_encargo) order by x.creado desc limit 1) e on true, p
     where (p_tipo is null or p_tipo = 'Cliente') and (p_encargo is null or e.id is not null)
       and public.sin_tildes(concat_ws(' ', c.nombre, c.email, c.telefono, c.documento, c.representante)) like p.pat limit (select tope from p))
  union all
  (select 'Propuesta', pr.nombre, concat_ws(' · ', pr.codigo, pr.estado), pr.encargo_id, null, 'propuestas', pr.fecha
     from public.propuestas pr, p
     where (p_tipo is null or p_tipo = 'Propuesta') and (p_encargo is null or pr.encargo_id = p_encargo)
       and public.sin_tildes(concat_ws(' ', pr.nombre, pr.codigo, pr.ubicacion, pr.notas)) like p.pat limit (select tope from p))
  union all
  (select 'Documento', coalesce(d.titulo, d.tipo), concat_ws(' · ', d.tipo, 'v' || d.version, d.estado), d.encargo_id, e.nombre,
          case d.tipo when 'propuesta' then 'legales' when 'contrato' then 'legales' when 'adenda' then 'legales' when 'informe' then 'informes' else 'resumen' end, d.fecha
     from public.documentos d join public.encargos e on e.id = d.encargo_id, p
     where (p_tipo is null or p_tipo = 'Documento') and (p_encargo is null or d.encargo_id = p_encargo)
       and public.sin_tildes(concat_ws(' ', d.titulo, d.tipo)) like p.pat limit (select tope from p))
  union all
  (select 'Movimiento', m.descripcion, concat_ws(' · ', m.tipo, m.valor::bigint || ' COP', m.subcategoria), m.encargo_id, e.nombre, 'finanzas', m.fecha
     from public.fin_movimientos m left join public.encargos e on e.id = m.encargo_id, p
     where (p_tipo is null or p_tipo = 'Movimiento') and (p_encargo is null or m.encargo_id = p_encargo)
       and coalesce(m.estado, 'confirmado') <> 'descartado' and public.sin_tildes(concat_ws(' ', m.descripcion, m.subcategoria, m.medio)) like p.pat
     order by m.fecha desc limit (select tope + 5 from p))
  union all
  (select 'Tarea', g.nombre, concat('Programación · ', coalesce(g.avance, 0), ' %'), g.encargo_id, e.nombre, 'gantt', g.inicio_esperado
     from public.gantt_tareas g join public.encargos e on e.id = g.encargo_id, p
     where (p_tipo is null or p_tipo = 'Tarea') and (p_encargo is null or g.encargo_id = p_encargo)
       and public.sin_tildes(g.nombre) like p.pat limit (select tope from p))
  union all
  (select 'Comentario', left(c.texto, 140), concat_ws(' · ', c.autor_nombre, c.estado), c.encargo_id, e.nombre, 'comentarios', c.creado::date
     from public.comentarios c join public.encargos e on e.id = c.encargo_id, p
     where (p_tipo is null or p_tipo = 'Comentario') and (p_encargo is null or c.encargo_id = p_encargo)
       and public.sin_tildes(concat_ws(' ', c.texto, c.respuesta)) like p.pat order by c.creado desc limit (select tope from p))
  union all
  (select 'Pendiente', left(t.texto, 140), case when t.hecho then 'Hecho' else 'Por hacer' end, t.encargo_id, e.nombre, 'comentarios', t.creado::date
     from public.pendientes t join public.encargos e on e.id = t.encargo_id, p
     where (p_tipo is null or p_tipo = 'Pendiente') and (p_encargo is null or t.encargo_id = p_encargo)
       and public.sin_tildes(t.texto) like p.pat limit (select tope from p))
  union all
  (select 'Correo', c.asunto, concat_ws(' · ', case c.direccion when 'enviado' then 'Enviado' else 'Recibido' end, c.de), c.encargo_id, e.nombre, 'correos', c.fecha::date
     from public.correos_encargo c join public.encargos e on e.id = c.encargo_id, p
     where (p_tipo is null or p_tipo = 'Correo') and (p_encargo is null or c.encargo_id = p_encargo)
       and public.sin_tildes(concat_ws(' ', c.asunto, c.de, c.para)) like p.pat order by c.fecha desc limit (select tope from p))
$$;
revoke all on function public.buscar(text, uuid, text) from public, anon;
grant execute on function public.buscar(text, uuid, text) to authenticated, service_role;
