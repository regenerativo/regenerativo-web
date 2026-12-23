-- Presupuesto y Programación se activan por encargo (23 dic 2026, Andrés): al activar se crean la carpeta y el archivo
-- desde la plantilla de REG I GESTION DOCUMENTAL; desactivado, el módulo no aparece en el portal (los archivos se quedan).
-- Encargos existentes: vacío = como antes (no se esconde nada de lo que ya se usa). Encargos nuevos: apagados hasta activarlos.
alter table public.encargos add column if not exists modulo_presupuesto boolean;
alter table public.encargos add column if not exists modulo_programacion boolean;
alter table public.encargos alter column modulo_presupuesto set default false;
alter table public.encargos alter column modulo_programacion set default false;
update public.encargos set modulo_presupuesto = true, modulo_programacion = true where codigo = 'REGPE_99002';
