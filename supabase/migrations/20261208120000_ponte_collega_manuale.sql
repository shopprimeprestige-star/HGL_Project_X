-- ── PONTE WHATSAPP · COLLEGARLO A MANO DAL CRM (08/12/2026) ───────────────────
--
-- Richiesta del titolare: quando il ponte non si ricollega da solo, dal CRM si
-- deve poter dire al Mac «riprova adesso» oppure «collega con un codice nuovo»,
-- e vedere il codice da inquadrare senza andare al Mac.
--
-- Cosa aggiunge (SOLO aggiuntiva: non tocca né cancella nessun dato):
--   · la tabella ponte_wa_collega, una riga per utente:
--       richiesta / richiesta_il — l'ultima richiesta del titolare dal CRM
--         («riprova» o «nuovo»); il Mac la prende alla risposta del battito e
--         il server la svuota;
--       qr_png / qr_il — l'immagine del codice da inquadrare (PNG in base64),
--         che il Mac manda SOLO nei 10 minuti dopo una richiesta dal CRM e che
--         si svuota appena il ponte è collegato. Vale come una password finché
--         non è inquadrato: per questo nessuna policy, nessun permesso al
--         browser. La legge solo il server, per chi ha il permesso
--         «impostazioni», e solo se ha meno di 60 secondi.
--
-- COME SI ANNULLA
--   DROP TABLE public.ponte_wa_collega;
--   (il CRM e il Mac tornano a funzionare come prima: senza tabella il tasto
--    risponde «non disponibile» e il battito non porta richieste)

CREATE TABLE IF NOT EXISTS public.ponte_wa_collega (
  user_id uuid PRIMARY KEY,
  richiesta text CHECK (richiesta IS NULL OR richiesta IN ('riprova', 'nuovo')),
  richiesta_il timestamptz,
  qr_png text CHECK (qr_png IS NULL OR length(qr_png) <= 200000),
  qr_il timestamptz,
  aggiornato_il timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.ponte_wa_collega ENABLE ROW LEVEL SECURITY;

-- Nessuna policy: né lettura né scrittura dal browser. Solo il server, con la
-- chiave di servizio.
REVOKE ALL ON public.ponte_wa_collega FROM anon;
REVOKE ALL ON public.ponte_wa_collega FROM authenticated;
GRANT ALL ON public.ponte_wa_collega TO service_role;
