-- Panel de Ajustes (solo administración): estado de cada área, actividad reciente, correos enviados
-- y el último ingreso y estado (activa o apagada) de cada cuenta. Solo lee; no devuelve tokens ni claves.
create or replace function public.panel_ajustes() returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
declare r jsonb;
begin
  if not public.es_admin() then raise exception 'Solo administración'; end if;
  select jsonb_build_object(
    'cuentas', (select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'ultimo', u.last_sign_in_at,
        'apagada', coalesce(u.banned_until > now(), false))), '[]') from auth.users u),
    'actividad', (select coalesce(jsonb_agg(x order by x->>'fecha' desc), '[]') from (
        select jsonb_build_object('fecha', h.fecha, 'quien', h.usuario_nombre, 'tabla', h.tabla, 'accion', h.accion,
          'encargo', e.nombre) x
        from historial_encargo h left join encargos e on e.id = h.encargo_id order by h.fecha desc limit 8) t),
    'enviados', (select coalesce(jsonb_agg(x order by x->>'fecha' desc), '[]') from (
        select jsonb_build_object('fecha', c.fecha, 'asunto', c.asunto, 'encargo', e.nombre) x
        from correos_encargo c left join encargos e on e.id = c.encargo_id
        where c.direccion = 'enviado' order by c.fecha desc limit 6) t),
    'estado', jsonb_build_object(
      'encargos', (select count(*) from encargos where coalesce(estado, '') <> 'cerrado'),
      'accesos', (select count(*) from encargos where cliente_usuario_id is not null and coalesce(estado, '') <> 'cerrado'),
      'onedrive', (select actualizado from integraciones where id = 'onedrive'),
      'por_confirmar', (select count(*) from fin_movimientos where estado = 'por_confirmar'),
      'enviados_30', (select count(*) from correos_encargo where direccion = 'enviado' and fecha > now() - interval '30 days'),
      'recibidos_30', (select count(*) from correos_encargo where direccion = 'recibido' and fecha > now() - interval '30 days'),
      'excel', (select count(*) from excel_sincronia),
      'excel_ultimo', (select max(actualizado) from excel_sincronia),
      'dispositivos', (select count(*) from push_suscripciones),
      'propuestas_espera', (select count(*) from propuestas where estado = 'en_espera'))
  ) into r;
  return r;
end $$;
revoke all on function public.panel_ajustes() from public, anon;
grant execute on function public.panel_ajustes() to authenticated;
