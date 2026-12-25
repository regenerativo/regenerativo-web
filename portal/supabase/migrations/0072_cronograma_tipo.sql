-- Dos cronogramas por encargo (Andrés, 25 dic 2026): CRONOGRAMA DE DISEÑO y CRONOGRAMA DE OBRA, igual que PPTO DISEÑO y PPTO OBRA.
-- Cada actividad y cada versión publicada al cliente dicen de cuál cronograma son. Lo que ya existe queda como obra.
-- La copia de sincronía con el Excel usa el módulo 'gantt' (obra) y 'gantt_diseno' (diseño), sin cambios de estructura.
alter table public.gantt_tareas add column if not exists tipo text not null default 'obra';
alter table public.gantt_tareas drop constraint if exists gantt_tareas_tipo_check;
alter table public.gantt_tareas add constraint gantt_tareas_tipo_check check (tipo in ('obra', 'diseno'));
create index if not exists gantt_tareas_encargo_tipo_orden on public.gantt_tareas (encargo_id, tipo, orden);

alter table public.gantt_publicado add column if not exists tipo text not null default 'obra';
alter table public.gantt_publicado drop constraint if exists gantt_publicado_tipo_check;
alter table public.gantt_publicado add constraint gantt_publicado_tipo_check check (tipo in ('obra', 'diseno'));
alter table public.gantt_publicado drop constraint if exists gantt_publicado_pkey;
alter table public.gantt_publicado add primary key (encargo_id, tipo);
