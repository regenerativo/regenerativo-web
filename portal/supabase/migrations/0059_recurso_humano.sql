-- Recurso humano: lista de personas (por ahora solo nombres) que se elige en cada pago de Nómina y honorarios.
-- Solo agrega: una tabla nueva y una columna vacía en fin_movimientos. Los movimientos existentes no cambian (quedan "Sin asignar").
create table public.rh_personas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(btrim(nombre)) > 0),
  activa boolean not null default true,   -- quitar de la lista = activa false; el nombre sigue en los pagos viejos
  orden integer not null default 0,
  creado timestamptz not null default now()
);
alter table public.rh_personas enable row level security;
revoke all on public.rh_personas from anon;
create policy "admin administra personas" on public.rh_personas for all using (es_admin()) with check (es_admin());
create policy "facturacion ve personas" on public.rh_personas for select using (es_facturacion());
create policy requiere_dos_pasos on public.rh_personas as restrictive for all to authenticated using (mfa_ok()) with check (mfa_ok());

alter table public.fin_movimientos add column persona_id uuid references public.rh_personas(id) on delete set null;
create index fin_movimientos_persona_id_idx on public.fin_movimientos(persona_id);

insert into public.rh_personas (nombre, orden) values ('Andrés Pardo', 1);
