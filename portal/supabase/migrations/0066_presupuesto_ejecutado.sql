-- Presupuestado vs ejecutado en obra (23 dic 2026, idea de Andrés): interno, el cliente nunca lo ve.
-- El estimado sigue viviendo en el Excel interno (PRESUPUESTO); el ejecutado vive aquí, por ítem y espacio,
-- para no tocar las fórmulas del Excel. Clave: encargo + código del ítem + espacio (como en la hoja de ítems).
create table if not exists public.presupuesto_ejecutado (
  id uuid primary key default gen_random_uuid(),
  encargo_id uuid not null references public.encargos(id) on delete cascade,
  item text not null,
  espacio text not null default '',
  cant_ejec numeric,
  valor_unit_ejec numeric,            -- vacío: se usa el valor unitario del presupuesto
  estado text not null default 'sin_registrar'
    check (estado in ('sin_registrar','ok','no_ejecutado','validar_aclaracion','validar_soporte')),
  observacion text,
  soporte text,                       -- enlace a la factura, foto o acta
  actualizado timestamptz not null default now(),
  actualizado_por uuid default auth.uid(),
  unique (encargo_id, item, espacio)
);
alter table public.presupuesto_ejecutado enable row level security;
drop policy if exists ejecutado_interno on public.presupuesto_ejecutado;
create policy ejecutado_interno on public.presupuesto_ejecutado for all
  using (public.es_admin() or public.rol_en_encargo(encargo_id) = 'equipo')
  with check (public.es_admin() or public.rol_en_encargo(encargo_id) = 'equipo');

create or replace function public.presupuesto_ejecutado_tocado() returns trigger language plpgsql as $$
begin new.actualizado := now(); new.actualizado_por := coalesce(auth.uid(), new.actualizado_por); return new; end $$;
drop trigger if exists presupuesto_ejecutado_tocado on public.presupuesto_ejecutado;
create trigger presupuesto_ejecutado_tocado before update on public.presupuesto_ejecutado
  for each row execute function public.presupuesto_ejecutado_tocado();
