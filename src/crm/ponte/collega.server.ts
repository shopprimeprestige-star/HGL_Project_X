/** ── LA PORTA VERA DEL COLLEGAMENTO A MANO DEL PONTE ──────────────────────────
 *
 *  Il collegamento fra `collega.ts` (la logica) e Supabase: la tabella
 *  `ponte_wa_collega` della migrazione `20261208120000_ponte_collega_manuale`.
 *  Nessuna regola qui.
 *
 *  ⚠️ Chiave di servizio (la RLS qui non vale): l'utente viene SOLO da
 *   `manychat_config` (rotta del Mac) o dalla sessione controllata (rotta del CRM).
 *  ⚠️ LANCIA `{ code }` se il database dice di no: mai il messaggio d'errore.
 *  ⚠️ Nei log niente da qui: il codice da inquadrare non ci finisce mai.
 *  ───────────────────────────────────────────────────────────────────────── */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { PorteCollega, RigaCollega } from "./collega";

type Errore = { code?: string | null } | null;
type Esito<T> = PromiseLike<{ data: T | null; error: Errore }>;

/** La catena di Supabase, ridotta ai soli metodi usati qui (i tipi generati non
 *  conoscono la tabella nuova). */
interface Catena<T> extends Esito<T> {
  select(s: string): Catena<T>;
  eq(k: string, v: string): Catena<T>;
  maybeSingle(): Esito<T>;
  upsert(r: Record<string, unknown>, o: { onConflict: string }): Catena<T>;
  update(r: Record<string, unknown>): Catena<T>;
}
const tabella = <T,>() =>
  (supabaseAdmin as unknown as { from(t: string): Catena<T> }).from("ponte_wa_collega");

const lancia = (error: Errore): never => {
  throw { code: String(error?.code ?? "?") };
};

export function porteCollega(): PorteCollega {
  return {
    leggi: async (userId) => {
      const { data, error } = await tabella<RigaCollega>()
        .select("richiesta,richiesta_il,qr_png,qr_il")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) lancia(error);
      return data ?? null;
    },

    chiedi: async (userId, azione, adesso) => {
      const quando = adesso.toISOString();
      const { error } = await tabella<unknown>().upsert(
        { user_id: userId, richiesta: azione, richiesta_il: quando, qr_png: null, qr_il: null, aggiornato_il: quando },
        { onConflict: "user_id" },
      );
      if (error) lancia(error);
    },

    consuma: async (userId, richiestaIl) => {
      const { data, error } = await tabella<{ user_id: string }[]>()
        .update({ richiesta: null, aggiornato_il: new Date().toISOString() })
        .eq("user_id", userId)
        .eq("richiesta_il", richiestaIl)
        .select("user_id");
      if (error) lancia(error);
      return Array.isArray(data) && data.length > 0;
    },

    scriviQr: async (userId, png, adesso) => {
      const quando = adesso.toISOString();
      const { error } = await tabella<unknown>().upsert(
        { user_id: userId, qr_png: png, qr_il: png ? quando : null, aggiornato_il: quando },
        { onConflict: "user_id" },
      );
      if (error) lancia(error);
    },
  };
}
