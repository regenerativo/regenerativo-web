// Quita una cuenta del portal (solo administración). Ajustes generales → Usuarios.
// Nunca deja el portal sin una cuenta de Administración y no deja quitar la cuenta propia.
// Si la cuenta es el acceso de cliente de un encargo, el encargo queda "Sin acceso", igual que
// "Quitar acceso" en el engranaje del encargo.
import { createClient } from "npm:@supabase/supabase-js@2";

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
    const usuario = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: esAdmin } = await usuario.rpc("es_admin");
    if (!esAdmin) return responder({ error: "Solo administración puede quitar cuentas." }, 403);
    const { data: { user: quien } } = await usuario.auth.getUser();

    const { usuario_id } = await req.json().catch(() => ({}));
    if (typeof usuario_id !== "string" || !/^[0-9a-f-]{36}$/i.test(usuario_id)) return responder({ error: "Cuenta no válida." }, 400);
    if (usuario_id === quien?.id) return responder({ error: "No puedes quitar tu propia cuenta." }, 400);

    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: au } = await admin.auth.admin.getUserById(usuario_id);
    if (!au?.user) return responder({ error: "Esa cuenta ya no existe." }, 404);

    const { data: admins, error: e0 } = await admin.from("roles_usuario").select("usuario_id").eq("rol", "admin");
    if (e0) throw e0;
    const ids = (admins ?? []).map((r) => r.usuario_id);
    if (ids.includes(usuario_id) && ids.length <= 1) {
      return responder({ error: "Es la única cuenta de Administración. El portal necesita al menos una." }, 400);
    }

    // Referencias que no se borran solas: quedan sin dueño en vez de impedir el borrado.
    for (const [tabla, col] of [["invitaciones", "invitado_por"], ["encargo_responsables", "usuario_id"], ["marketing_ideas", "decidido_por"]]) {
      const { error } = await admin.from(tabla).update({ [col]: null }).eq(col, usuario_id);
      if (error) throw error;
    }
    // Invitaciones pendientes a ese correo: se anulan para que no vuelva a entrar sola.
    const correo = (au.user.email || "").toLowerCase();
    if (correo) await admin.from("invitaciones").update({ estado: "anulada" }).ilike("email", correo).eq("estado", "pendiente");
    // Acceso de cliente por encargo: el encargo queda sin acceso (igual que "Quitar acceso").
    const { error: e1 } = await admin.from("encargos").update({ cliente_usuario_id: null, acceso_clave: null }).eq("cliente_usuario_id", usuario_id);
    if (e1) throw e1;

    // Perfil, roles, encargos y avisos de la cuenta se borran en cascada.
    const { error: e2 } = await admin.auth.admin.deleteUser(usuario_id);
    if (e2) throw e2;
    return responder({ ok: true, email: correo });
  } catch (err) {
    return responder({ error: (err as Error).message ?? String(err) }, 500);
  }
});
