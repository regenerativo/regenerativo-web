// Notificaciones del portal (celular y campana). La llaman los avisos de la base (enviar_push) y correo-push con la clave 'cron'.
//   {clave, para: 'admin'|'finanzas'|'u:<uuid>', titulo, cuerpo, url, tipo}  → a esas cuentas
//   {prueba: true} con la sesión de la persona                               → notificación de prueba a sí misma
// Tipos: correo, finanzas, clientes, equipo, recordatorios, comite, cuentas (y prueba / general, que siempre llegan).
// Cada persona apaga los tipos que no quiere en Ajustes (avisos_preferencias). Lo que sí le llega queda en su historial (tabla avisos).
// Llaves VAPID: integraciones id 'push' (refresh_token = privada, cuenta = pública). Las suscripciones vencidas se borran.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (c: unknown, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const SIEMPRE = new Set(["prueba", "general"]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Método no permitido." }, 405);
  const b = await req.json().catch(() => ({}));
  let destinos: string[] = [];
  if (b.prueba) {
    const usuario = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: yo } = await usuario.auth.getUser();
    if (!yo?.user) return json({ error: "Sesión no válida." }, 401);
    destinos = [yo.user.id];
    b.titulo = "regenerativo"; b.cuerpo = "Listo: las notificaciones del portal llegan a este dispositivo."; b.url = "/portal/#/"; b.tipo = "prueba";
  } else {
    const { data: k } = await admin.from("integraciones").select("refresh_token").eq("id", "cron").maybeSingle();
    if (!k?.refresh_token || b.clave !== k.refresh_token) return json({ error: "Sin acceso." }, 403);
    const para = String(b.para || "admin");
    if (para.startsWith("u:")) destinos = [para.slice(2)];
    else {
      const roles = para === "finanzas" ? ["admin", "facturacion"] : ["admin"];
      const { data: r } = await admin.from("roles_usuario").select("usuario_id").in("rol", roles);
      destinos = [...new Set((r || []).map((x) => x.usuario_id))];
    }
  }
  const tipo = String(b.tipo || "general");
  if (destinos.length && !SIEMPRE.has(tipo)) {
    const { data: apagados } = await admin.from("avisos_preferencias").select("usuario_id").eq("tipo", tipo).eq("activo", false).in("usuario_id", destinos);
    const fuera = new Set((apagados || []).map((x) => x.usuario_id));
    destinos = destinos.filter((u) => !fuera.has(u));
  }
  if (!destinos.length) return json({ ok: true, enviados: 0, apagado: true });
  const titulo = String(b.titulo || "regenerativo").slice(0, 120), cuerpo = String(b.cuerpo || "").slice(0, 240), url = String(b.url || "/portal/#/");
  // Historial (campana del portal)
  await admin.from("avisos").insert(destinos.map((u) => ({ usuario_id: u, tipo, titulo, cuerpo, url })));
  const { data: v } = await admin.from("integraciones").select("refresh_token,cuenta").eq("id", "push").maybeSingle();
  if (!v?.refresh_token) return json({ error: "Faltan las llaves de notificaciones." }, 500);
  webpush.setVapidDetails("mailto:info@regenerativo.co", v.cuenta, v.refresh_token);
  const { data: subs } = await admin.from("push_suscripciones").select("id,endpoint,p256dh,auth").in("usuario_id", destinos);
  const carga = JSON.stringify({ titulo, cuerpo, url });
  let enviados = 0; const vencidas: number[] = []; const errores: string[] = [];
  await Promise.all((subs || []).map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, carga, { TTL: 86400, urgency: "high" });
      enviados++;
    } catch (e) {
      const st = (e as any)?.statusCode;
      if (st === 404 || st === 410) vencidas.push(s.id); else errores.push(`${st || ""} ${(e as Error).message}`.slice(0, 160));
    }
  }));
  if (vencidas.length) await admin.from("push_suscripciones").delete().in("id", vencidas);
  return json({ ok: true, tipo, dispositivos: (subs || []).length, enviados, vencidas: vencidas.length, errores });
});
