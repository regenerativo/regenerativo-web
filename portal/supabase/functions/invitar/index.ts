// Invita a una persona a un encargo (solo administración).
import { createClient } from "npm:@supabase/supabase-js@2";
import { correoBienvenidaAsociado, asuntoREG, CORREO_PROYECTOS } from "../_shared/correo.ts";

// Bienvenida al asociado (rol equipo): sale de proyectos@regenerativo.co con la cuenta conectada a OneDrive, en vez del correo genérico de Supabase.
// Si es nuevo (o nunca ha entrado) lleva el botón «Crear mi contraseña»; si ya entra, solo le dice cómo entrar.
const TENANT = "d5bde326-cff3-4067-b8ed-8821209cee21";
const CLIENTE_MS = "5fb20396-2b10-470b-b028-86f4b6e9d9ca";
const CORREO_APARDO = "apardo@regenerativo.co";
async function tokenCorreo(admin: any) {
  const { data } = await admin.from("integraciones").select("refresh_token").eq("id", "onedrive").maybeSingle();
  if (!data?.refresh_token) throw new Error("OneDrive no está conectado.");
  const r = await fetch(`https://login.microsoftonline.com/${TENANT}/oauth2/v2.0/token`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CLIENTE_MS, client_secret: Deno.env.get("MS_CLIENT_SECRET") ?? "", scope: "offline_access Mail.Send", grant_type: "refresh_token", refresh_token: data.refresh_token }) });
  const t = await r.json(); if (!r.ok) throw new Error("Microsoft rechazó la conexión.");
  return t.access_token as string;
}
async function enviarProyectos(at: string, para: string, asunto: string, html: string) {
  const dir = (l: string[]) => l.map((a) => ({ emailAddress: { address: a } }));
  const intento = (desde: boolean) => fetch("https://graph.microsoft.com/v1.0/me/sendMail", { method: "POST", headers: { Authorization: `Bearer ${at}`, "Content-Type": "application/json" },
    body: JSON.stringify({ message: { subject: asunto, body: { contentType: "HTML", content: html }, toRecipients: dir([para]),
      ...(desde ? { from: { emailAddress: { address: CORREO_PROYECTOS, name: "Proyectos · regenerativo" } }, ccRecipients: dir([CORREO_APARDO]) } : { ccRecipients: dir([CORREO_PROYECTOS]) }) }, saveToSentItems: true }) });
  const r = await intento(true); if (r.ok) return true;
  if (r.status !== 403 && r.status !== 400) return false;
  return (await intento(false)).ok;
}
async function bienvenidaAsociado(admin: any, correo: string, encargoId: string, enlace?: string) {
  const { data: e } = await admin.from("encargos").select("nombre,codigo,cliente:clientes(nombre)").eq("id", encargoId).maybeSingle();
  if (!e) return false;
  const [{ data: rs }, { data: per }] = await Promise.all([
    admin.from("encargo_responsables").select("nombre,email,numero").eq("encargo_id", encargoId).order("numero"),
    admin.from("perfiles").select("nombre").ilike("email", correo).maybeSingle()]);
  const yo = (rs || []).find((r: any) => String(r.email || "").toLowerCase() === correo);
  const html = correoBienvenidaAsociado({ encargo: e.nombre, cliente: e.cliente?.nombre, nombre: yo?.nombre || per?.nombre || "", codigo: e.codigo, correo,
    responsables: (rs || []).filter((r: any) => r.nombre).map((r: any) => ({ nombre: r.nombre, rol: "Responsable" })), enlace });
  return enviarProyectos(await tokenCorreo(admin), correo, asuntoREG(e.nombre, "Bienvenida al portal"), html);
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const responder = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const cuerpo = await req.clone().json().catch(() => ({}));
    // Cuenta del contador (facturacion@): solo ve Finanzas. Se invita sin contraseña: la persona la define desde el enlace del correo.
    if (cuerpo.rol === "facturacion") {
      const admin0 = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
      const { data: cl } = await admin0.from("integraciones").select("refresh_token").eq("id", "cron").maybeSingle();
      let permitido = !!cl?.refresh_token && cuerpo.clave === cl.refresh_token;
      if (!permitido) {
        const u0 = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
        const { data: a } = await u0.rpc("es_admin"); permitido = !!a;
      }
      if (!permitido) return responder({ error: "Solo administración puede invitar." }, 403);
      const correo = String(cuerpo.email || "").trim().toLowerCase();
      if (!/^[^@\s]+@regenerativo\.co$/.test(correo)) return responder({ error: "La cuenta de facturación debe ser un correo de regenerativo.co." }, 400);
      const { data: inv, error: e3 } = await admin0.auth.admin.inviteUserByEmail(correo, { redirectTo: cuerpo.redirect || "https://regenerativo.co/portal/" });
      if (e3) return responder({ error: e3.message }, 400);
      const uid = inv.user?.id;
      if (uid) {
        await admin0.from("perfiles").upsert({ id: uid, email: correo, nombre: "Facturación" });
        await admin0.from("roles_usuario").upsert({ usuario_id: uid, rol: "facturacion" });
      }
      return responder({ ok: true, usuario: uid });
    }
    const usuario = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: esAdmin } = await usuario.rpc("es_admin");
    if (!esAdmin) return responder({ error: "Solo administración puede invitar." }, 403);
    const { data: { user: quien } } = await usuario.auth.getUser();

    const { email, encargo_id, rol, redirect } = await req.json();
    const correo = String(email || "").trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) return responder({ error: "Correo no válido." }, 400);
    if (!["equipo", "cliente"].includes(rol)) return responder({ error: "Rol no válido." }, 400);

    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { error: e1 } = await admin.from("invitaciones")
      .insert({ email: correo, encargo_id, rol, invitado_por: quien?.id });
    if (e1) throw e1;

    // Asociado: la cuenta se crea sin el correo genérico de Supabase y la bienvenida sale de proyectos@ (con el enlace para crear su contraseña)
    if (rol === "equipo") {
      const { data: perfil } = await admin.from("perfiles").select("id").ilike("email", correo).maybeSingle();
      let enlace: string | undefined;
      if (!perfil) {
        const { data: g, error: eg } = await admin.auth.admin.generateLink({ type: "invite", email: correo, options: { redirectTo: redirect } });
        if (eg) throw eg;
        enlace = g?.properties?.action_link;
      } else {
        await admin.from("miembros_encargo").upsert({ encargo_id, usuario_id: perfil.id, rol });
        await admin.from("invitaciones").update({ estado: "aceptada" }).ilike("email", correo).eq("estado", "pendiente");
        // Si nunca ha entrado (por ejemplo, el correo anterior no le llegó), el botón le sirve para crear su contraseña
        const { data: u } = await admin.auth.admin.getUserById(perfil.id);
        if (!u?.user?.last_sign_in_at) { const { data: g } = await admin.auth.admin.generateLink({ type: "recovery", email: correo, options: { redirectTo: redirect } }); enlace = g?.properties?.action_link; }
      }
      const enviado = await bienvenidaAsociado(admin, correo, encargo_id, enlace).catch(() => false);
      return responder({ ok: true, existente: !!perfil, correo_enviado: enviado, ...(enviado ? {} : { aviso: "La cuenta quedó lista, pero la bienvenida no salió. Toca «Invitar» otra vez para reenviarla." }) });
    }
    const { error: e2 } = await admin.auth.admin.inviteUserByEmail(correo, { redirectTo: redirect });
    if (e2) {
      // Ya tiene cuenta: se agrega directamente al encargo.
      const { data: perfil } = await admin.from("perfiles").select("id").ilike("email", correo).maybeSingle();
      if (!perfil) throw e2;
      await admin.from("miembros_encargo").upsert({ encargo_id, usuario_id: perfil.id, rol });
      await admin.from("invitaciones").update({ estado: "aceptada" }).ilike("email", correo).eq("estado", "pendiente");
      return responder({ ok: true, existente: true });
    }
    return responder({ ok: true });
  } catch (err) {
    return responder({ error: (err as Error).message ?? String(err) }, 500);
  }
});
