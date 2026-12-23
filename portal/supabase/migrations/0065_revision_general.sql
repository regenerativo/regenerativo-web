-- Revisión general del portal (22 dic 2026, aprobada por Andrés: «Aplícalas todas»)

-- 2. El encargo nace completo: área y duración de la propuesta
alter table public.encargos add column if not exists duracion_dias int;

-- Área de un texto libre: solo cuando hay un único número de m² (no rangos «Entre 200 y 250», no «No aplica»)
create or replace function public.area_de_texto(t text) returns numeric language sql immutable as $$
  select case when t ~* '^\s*[0-9]+([.,][0-9]+)?\s*m' and t !~* 'entre|^\s*[0-9]+([.,][0-9]+)?\s*(-|–|a)\s*[0-9]'
    then replace(substring(t from '^\s*([0-9]+(?:[.,][0-9]+)?)'), ',', '.')::numeric end
$$;

-- Días calendario de una duración en texto: «4 semanas» 28, «1 mes» 30, «3-4 semanas» toma el mayor (28), «A convenir» nada
create or replace function public.dias_de_duracion(t text) returns int language plpgsql immutable as $$
declare m text[]; n int; u text;
begin
  if t is null then return null; end if;
  m := regexp_match(lower(t), '([0-9]+)\s*(?:-|–|a)\s*([0-9]+)\s*(semana|mes|d[ií]a)');
  if m is not null then n := m[2]::int; u := m[3];
  else
    m := regexp_match(lower(t), '([0-9]+)\s*(semana|mes|d[ií]a)');
    if m is null then return null; end if;
    n := m[1]::int; u := m[2];
  end if;
  return n * case when u = 'semana' then 7 when u = 'mes' then 30 else 1 end;
end $$;

-- Al poner la fecha de inicio (con fin vacío), el fin sale de la duración
create or replace function public.encargo_fin_por_duracion() returns trigger language plpgsql as $$
begin
  if new.fin is null and new.inicio is not null and new.duracion_dias is not null
     and (tg_op = 'INSERT' or old.inicio is distinct from new.inicio or old.duracion_dias is distinct from new.duracion_dias) then
    new.fin := new.inicio + new.duracion_dias;
  end if;
  return new;
end $$;
drop trigger if exists encargo_fin_por_duracion on public.encargos;
create trigger encargo_fin_por_duracion before insert or update of inicio, duracion_dias on public.encargos
  for each row execute function public.encargo_fin_por_duracion();

create or replace function public.despegar_propuesta(p_id uuid)
 returns text language plpgsql set search_path to 'public' as $function$
declare p public.propuestas; e_id uuid; limpio text;
begin
  if not public.es_admin() then raise exception 'Solo administración'; end if;
  select * into p from public.propuestas where id = p_id for update;
  if p.id is null then raise exception 'Propuesta no encontrada'; end if;
  if p.encargo_id is not null then return p.codigo; end if;
  limpio := regexp_replace(upper(trim(p.nombre)), '^[0-9]{2}\s+I\s+', '');
  -- La fecha de inicio NO se toma de la propuesta ni del día en que despega: se define en el encargo.
  -- Área intervenida y duración sí pasan al encargo (el fin se calcula al poner el inicio).
  insert into public.encargos (codigo, nombre, cliente_id, servicio_id, servicios, tipo, inicio, direccion, ciudad, area_m2, duracion_dias)
    values (p.codigo, substring(p.codigo from 7 for 2) || '  I  ' || limpio, p.cliente_id, p.servicio_id, coalesce(p.servicios, '{}'), coalesce(p.tipo, 'ambos'), null, p.direccion, p.ubicacion,
            public.area_de_texto(p.area_intervenida), public.dias_de_duracion(p.duracion))
    returning id into e_id;
  update public.propuestas set estado = 'despego', fecha_decision = current_date, encargo_id = e_id where id = p_id;
  return p.codigo;
end $function$;

-- Encargos que ya existen: se completa solo lo que está vacío
update public.encargos e set area_m2 = public.area_de_texto(p.area_intervenida)
  from public.propuestas p where p.encargo_id = e.id and e.area_m2 is null and public.area_de_texto(p.area_intervenida) is not null;
update public.encargos e set duracion_dias = public.dias_de_duracion(p.duracion)
  from public.propuestas p where p.encargo_id = e.id and e.duracion_dias is null and public.dias_de_duracion(p.duracion) is not null;
update public.encargos set fin = inicio + duracion_dias where fin is null and inicio is not null and duracion_dias is not null;

-- 1. Un solo registro por cliente: el documento que traiga la propuesta (Word o portal) llena la ficha si está vacía
create or replace function public.propuesta_llena_cliente() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare d text; m text[];
begin
  d := nullif(trim(coalesce(new.documento_cliente, '')), '');
  if new.cliente_id is null or d is null or d ~* '^(xxx|no aplica|n/?a|na)$' then return new; end if;
  m := regexp_match(d, '^(NIT|CC|C\.C\.?|CE|Pasaporte)\s*:?\s*(.+)$', 'i');
  update public.clientes c set
      tipo_documento = case when m is not null then upper(replace(replace(m[1], 'C.C.', 'CC'), 'C.C', 'CC')) else c.tipo_documento end,
      documento = case when m is not null then trim(m[2]) else d end
    where c.id = new.cliente_id and coalesce(trim(c.documento), '') = '';
  return new;
end $$;
drop trigger if exists propuesta_llena_cliente on public.propuestas;
create trigger propuesta_llena_cliente after insert or update of documento_cliente, cliente_id on public.propuestas
  for each row execute function public.propuesta_llena_cliente();

-- 7. Una sola lista de personas por encargo: el responsable puede llevar su correo (para invitarlo con acceso)
alter table public.encargo_responsables add column if not exists email text;
create or replace function public.guardar_responsables(p_encargo uuid, p_lista jsonb)
 returns void language plpgsql set search_path to 'public' as $function$
begin
  if not public.es_admin() then raise exception 'Solo administración puede editar responsables'; end if;
  delete from public.encargo_responsables where encargo_id = p_encargo
    and id not in (select (x->>'id')::uuid from jsonb_array_elements(p_lista) x where coalesce(x->>'id','') <> '');
  update public.encargo_responsables r set numero = -(x->>'numero')::int
    from jsonb_array_elements(p_lista) x where coalesce(x->>'id','') <> '' and r.id = (x->>'id')::uuid;
  update public.encargo_responsables r set numero = (x->>'numero')::int, nombre = x->>'nombre', cargo = x->>'cargo',
      email = case when x ? 'email' then nullif(lower(trim(x->>'email')), '') else r.email end
    from jsonb_array_elements(p_lista) x where coalesce(x->>'id','') <> '' and r.id = (x->>'id')::uuid;
  insert into public.encargo_responsables (encargo_id, numero, nombre, cargo, email)
    select p_encargo, (x->>'numero')::int, x->>'nombre', x->>'cargo', nullif(lower(trim(x->>'email')), '')
    from jsonb_array_elements(p_lista) x where coalesce(x->>'id','') = '';
end $function$;

-- 5. Un solo resumen: se apaga el correo del portal de lunes y jueves (el comité y el resumen de la mañana siguen)
do $$ begin perform cron.unschedule('resumen-semana'); exception when others then null; end $$;

-- 8. Fecha de envío automática: registro de la última revisión de Enviados
insert into public.integraciones (id, refresh_token, cuenta, actualizado)
  values ('propuesta_enviada', '-', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), now())
  on conflict (id) do nothing;
