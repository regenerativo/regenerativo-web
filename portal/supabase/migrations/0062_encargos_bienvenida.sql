-- Bienvenida al cliente al despegar el encargo (correo-cliente, accion 'bienvenida'): se manda una sola vez
alter table public.encargos add column if not exists bienvenida_enviada timestamptz;
-- encargos que ya existían el 2026-12-22: no se les manda bienvenida
update public.encargos set bienvenida_enviada = now() where bienvenida_enviada is null and id <> '876277a3-3822-42a5-b985-15193fe62767';
