-- Recurso humano: tipo «Asociado» (los asociados de regenerativo), junto a empleado, contratista y proveedor. Solo amplía la regla.
alter table public.rh_personas drop constraint rh_personas_tipo_check;
alter table public.rh_personas add constraint rh_personas_tipo_check check (tipo in ('empleado', 'contratista', 'proveedor', 'asociado'));
