-- Última vez que el portal leyó los datos del Word de la propuesta (para tomar solos los cambios hechos en el archivo)
alter table public.propuestas add column if not exists word_leido timestamptz;
