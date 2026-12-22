-- Datos propios de regenerativo que van en los documentos (p. ej. el RUT en las cuentas de cobro). Solo administración.
create table if not exists public.datos_regenerativo (id text primary key, valor text, actualizado timestamptz default now());
alter table public.datos_regenerativo enable row level security;
create policy "admin lee datos_regenerativo" on public.datos_regenerativo for select using (public.es_admin());
create policy "admin escribe datos_regenerativo" on public.datos_regenerativo for insert with check (public.es_admin());
create policy "admin cambia datos_regenerativo" on public.datos_regenerativo for update using (public.es_admin()) with check (public.es_admin());
