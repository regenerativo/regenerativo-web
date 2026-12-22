-- Resultado de la última trazabilidad armada para el encargo: si falló, el panel de Trazabilidad muestra el error
alter table public.encargos add column if not exists trazabilidad_error text;
alter table public.encargos add column if not exists trazabilidad_en timestamptz;
