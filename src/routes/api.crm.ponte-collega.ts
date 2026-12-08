/** ─────────────────────────────────────────────────────────────────────────
 *  PONTE WHATSAPP · COLLEGARLO A MANO DAL CRM (08/12/2026)
 *
 *    GET                          → { ok:true, qr: <PNG base64> | null, in_attesa }
 *    POST { azione: "riprova" }   → { ok:true } (il Mac riprova subito a collegarsi)
 *    POST { azione: "nuovo" }     → { ok:true } (il Mac mette da parte la sessione e chiede un codice nuovo)
 *  oppure { ok:false, motivo } con 400, 401, 403, 500, 503 («non_disponibile» = migrazione non applicata).
 *  La logica sta in `crm/ponte/collega.ts`.
 *
 *  ⚠️ Solo chi ha il permesso «impostazioni» e la stessa installazione di `manychat_config`:
 *   il codice da inquadrare vale come una password del numero WhatsApp.
 *  ⚠️ `Cache-Control: no-store` sempre. Nei log niente.
 *  ───────────────────────────────────────────────────────────────────────── */
import { createFileRoute } from "@tanstack/react-router";
import { guardiaCRM } from "./api.crm.accesso";
import { leggiCorpoLimitato } from "@/crm/manychat/ritorno";
import { chiediDalBrowser, statoPerBrowser } from "@/crm/ponte/collega";
import { porteCollega, porteIngresso } from "@/crm/ponte/porte.server";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, x-crm-token",
};

const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), {
    status,
    headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

async function utente(): Promise<string | null> {
  try {
    return await porteIngresso().utente();
  } catch {
    return null;
  }
}

export const Route = createFileRoute("/api/crm/ponte-collega")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: cors }),

      GET: async ({ request }) => {
        const g = await guardiaCRM(request, cors, "impostazioni");
        if (!g.ok) return g.risposta;
        const r = await statoPerBrowser(porteCollega(), {
          userId: await utente(),
          adminUserId: g.chi.adminUserId,
          adesso: new Date(),
        });
        return json(r.corpo, r.stato);
      },

      POST: async ({ request }) => {
        const g = await guardiaCRM(request, cors, "impostazioni");
        if (!g.ok) return g.risposta;
        const letto = await leggiCorpoLimitato(request.body, 1024);
        if (letto.troppoGrande) return json({ ok: false, motivo: "corpo_troppo_grande" }, 413);
        let corpo: unknown;
        try {
          corpo = JSON.parse(letto.testo);
        } catch {
          corpo = null;
        }
        const r = await chiediDalBrowser(porteCollega(), {
          userId: await utente(),
          adminUserId: g.chi.adminUserId,
          corpo,
          adesso: new Date(),
        });
        return json(r.corpo, r.stato);
      },
    },
  },
});
