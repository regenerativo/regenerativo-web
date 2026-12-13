-- Recurso humano: ficha completa (tipo, nombre corto, datos del RUT) y categoría Proveedores. Solo agrega; no cambia movimientos.
alter table public.rh_personas
  add column nombre_corto text,
  add column tipo text not null default 'empleado' check (tipo in ('empleado','contratista','proveedor')),
  add column tipo_persona text check (tipo_persona in ('natural','juridica')),
  add column nit text,
  add column dv text,
  add column actividad text,
  add column correo text,
  add column telefono text,
  add column direccion text,
  add column ciudad text;
comment on column public.rh_personas.nit is 'NIT o cédula del RUT. Solo Administración y Facturación pueden leer esta tabla (RLS).';
insert into public.fin_categorias (nombre, tipo, icono, orden, activa, subcategorias)
select 'Proveedores', 'gasto', '🚚', 2, true, array['Proveedores']
where not exists (select 1 from public.fin_categorias where lower(nombre) = 'proveedores');
