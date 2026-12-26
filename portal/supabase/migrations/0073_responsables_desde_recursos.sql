-- Responsables del encargo: solo personas de Recursos (Andrés, 26 dic 2026: «que sean los que aparecen en recursos, no los que yo ponga ahí»)
alter table public.encargo_responsables add column if not exists persona_id uuid references public.rh_personas(id) on delete set null;

create or replace function public.guardar_responsables(p_encargo uuid, p_lista jsonb)
 returns void language plpgsql set search_path to 'public' as $function$
begin
  if not public.es_admin() then raise exception 'Solo administración puede editar responsables'; end if;
  if exists (select 1 from jsonb_array_elements(p_lista) x
             where not exists (select 1 from public.rh_personas p where p.id::text = coalesce(x->>'persona_id', ''))) then
    raise exception 'Cada responsable debe ser una persona de Recursos';
  end if;
  delete from public.encargo_responsables where encargo_id = p_encargo
    and id not in (select (x->>'id')::uuid from jsonb_array_elements(p_lista) x where coalesce(x->>'id','') <> '');
  update public.encargo_responsables r set numero = -(x->>'numero')::int
    from jsonb_array_elements(p_lista) x where coalesce(x->>'id','') <> '' and r.id = (x->>'id')::uuid;
  -- El nombre sale siempre de Recursos; el cargo es el rol en este encargo
  update public.encargo_responsables r set numero = (x->>'numero')::int, persona_id = p.id, nombre = p.nombre, cargo = x->>'cargo',
      email = coalesce(nullif(lower(trim(x->>'email')), ''), lower(p.correo))
    from jsonb_array_elements(p_lista) x join public.rh_personas p on p.id = (x->>'persona_id')::uuid
    where coalesce(x->>'id','') <> '' and r.id = (x->>'id')::uuid;
  insert into public.encargo_responsables (encargo_id, numero, persona_id, nombre, cargo, email)
    select p_encargo, (x->>'numero')::int, p.id, p.nombre, x->>'cargo', coalesce(nullif(lower(trim(x->>'email')), ''), lower(p.correo))
    from jsonb_array_elements(p_lista) x join public.rh_personas p on p.id = (x->>'persona_id')::uuid
    where coalesce(x->>'id','') = '';
end $function$;

-- Encargos de 2026: el responsable es Andrés (su ficha de Recursos), se conserva el cargo de cada encargo
update public.encargo_responsables r set persona_id = p.id, nombre = p.nombre
  from public.encargos e, public.rh_personas p
  where r.encargo_id = e.id and e.nombre like '26 %' and p.nombre = 'Andrés Pardo' and p.tipo = 'empleado';
