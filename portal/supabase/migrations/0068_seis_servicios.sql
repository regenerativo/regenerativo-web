-- Seis servicios (25 dic 2026), de mayor a menor escala:
-- Urbanismo, Paisaje, Arquitectura, Interiorismo, Producto, Experiencia (+ Otro).
-- Diseño de Espacios → Interiorismo, Muebles y Objetos → Producto, Conceptualización de Proyectos → Experiencia.
-- «alias» guarda los nombres anteriores: el portal y la lectura de los Word los reconocen y los muestran con el nombre nuevo.

alter table public.servicios add column if not exists alias text[] not null default '{}';

update public.servicios set nombre = 'Interiorismo', alias = array['Diseño de Espacios', 'Diseño de espacios'] where nombre = 'Diseño de Espacios';
update public.servicios set nombre = 'Producto', alias = array['Muebles y Objetos', 'Muebles y objetos'] where nombre = 'Muebles y Objetos';
update public.servicios set nombre = 'Experiencia', alias = array['Conceptualización de Proyectos', 'Conceptualización de proyectos', 'Conceptualización'] where nombre = 'Conceptualización de Proyectos';
insert into public.servicios (nombre, orden) select 'Urbanismo', 1 where not exists (select 1 from public.servicios where nombre = 'Urbanismo');
insert into public.servicios (nombre, orden) select 'Paisaje', 2 where not exists (select 1 from public.servicios where nombre = 'Paisaje');
update public.servicios s set orden = o.orden
from (values ('Urbanismo', 1), ('Paisaje', 2), ('Arquitectura', 3), ('Interiorismo', 4), ('Producto', 5), ('Experiencia', 6), ('Otro', 7)) as o(nombre, orden)
where s.nombre = o.nombre;

-- Nombre nuevo de los servicios que ya tienen encargos y propuestas (renombre de etiqueta; el orden de la lista se conserva)
create or replace function public.servicio_nombre_actual(n text) returns text language sql stable as $$
  select coalesce((select s.nombre from public.servicios s where lower(s.nombre) = lower(trim(n)) or lower(trim(n)) = any (select lower(a) from unnest(s.alias) a) limit 1), trim(n))
$$;
update public.encargos set servicios = (select array_agg(public.servicio_nombre_actual(x) order by i) from unnest(servicios) with ordinality as t(x, i))
  where exists (select 1 from unnest(servicios) x where public.servicio_nombre_actual(x) <> x);
update public.propuestas set servicios = (select array_agg(public.servicio_nombre_actual(x) order by i) from unnest(servicios) with ordinality as t(x, i))
  where exists (select 1 from unnest(servicios) x where public.servicio_nombre_actual(x) <> x);

-- Ideas y plan de marketing que nombraban los servicios anteriores
update public.marketing_ideas set titulo = 'Filtro por los 6 servicios',
  detalle = 'Filtrar los encargos por Urbanismo, Paisaje, Arquitectura, Interiorismo, Producto y Experiencia.'
  where titulo = 'Filtro por los 4 servicios';
update public.marketing_plan set datos = replace(replace(datos::text,
  '\"diseño de espacios en Bogotá\"', '\"interiorismo en Bogotá\"'),
  '\"Regenerativo · Diseño de espacios\"', '\"Regenerativo · Interiorismo\"')::jsonb
  where datos::text like '%iseño de espacios%';
