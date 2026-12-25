// Enciende o apaga una cuenta del portal (solo administración). Ajustes → Gestionar → Usuarios.
// Apagada no puede entrar; no se borra nada (perfil, encargos, acceso y contraseña quedan iguales).
// No deja apagar la cuenta propia ni la única cuenta de Administración.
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
    if (!esAdmin) return responder({ error: "Solo administración puede encender o apagar cuentas." }, 403);
    const { data: { user: quien } } = await usuario.auth.getUser();

    const { usuario_id, activa } = await req.json().catch(() => ({}));
    if (typeof usuario_id !== "string" || !/^[0-9a-f-]{36}$/i.test(usuario_id)) return responder({ error: "Cuenta no válida." }, 400);
    if (typeof activa !== "boolean") return responder({ error: "Falta indicar si la cuenta queda encendida o apagada." }, 400);
    if (!activa && usuario_id === quien?.id) return responder({ error: "No puedes apagar tu propia cuenta." }, 400);

    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    if (!activa) {
      const { data: admins, error } = await admin.from("roles_usuario").select("usuario_id").eq("rol", "admin");
      if (error) throw error;
      const ids = (admins ?? []).map((r) => r.usuario_id);
      if (ids.includes(usuario_id) && ids.length <= 1) {
        return responder({ error: "Es la única cuenta de Administración. El portal necesita al menos una." }, 400);
      }
    }
    // Apagar: la cuenta no puede volver a entrar (unos cien años). Encender: se quita el bloqueo.
    const { error } = await admin.auth.admin.updateUserById(usuario_id, { ban_duration: activa ? "none" : "876000h" });
    if (error) throw error;
    return responder({ ok: true, activa });
  } catch (err) {
    return responder({ error: (err as Error).message ?? String(err) }, 500);
  }
});
