/** ── PONTE WHATSAPP · COLLEGARLO A MANO DAL CRM ──────────────────────────────
 *
 *  Richiesta del titolare (08/12/2026): se il ponte non si ricollega da solo,
 *  dal CRM si chiede al Mac «riprova adesso» o «collega con un codice nuovo», e
 *  il codice da inquadrare si vede nel CRM. La logica sta qui, pura (le porte
 *  arrivano da fuori: `collega.server.ts`); la provano le prove con porte finte.
 *
 *  Il percorso:
 *   1. il browser (permesso «impostazioni») → `POST /api/crm/ponte-collega`
 *      `{ azione }` → `porte.chiedi` scrive la richiesta;
 *   2. il Mac, al battito, riceve `ricollega: "riprova" | "nuovo"` (`prendiRichiesta`:
 *      la richiesta si consuma una volta sola) e riapre il collegamento;
 *   3. se WhatsApp dà un codice nuovo, il Mac lo manda (`tipo: "qr"`) per 10 minuti
 *      dopo la richiesta; il browser lo rilegge ogni pochi secondi con `GET`.
 *
 *  ⚠️ Il codice vale come una password finché non è inquadrato: lo legge solo il
 *   server, per chi ha «impostazioni» e la stessa installazione di `manychat_config`,
 *   e solo se ha meno di `QR_VALIDO_MS`. Mai nei log.
 *  ⚠️ Senza la migrazione `20261208120000_ponte_collega_manuale` (tabella assente)
 *   il battito resta quello di sempre e il tasto risponde «non disponibile».
 *  ───────────────────────────────────────────────────────────────────────── */

export const AZIONI_COLLEGA = ["riprova", "nuovo"] as const;
export type AzioneCollega = (typeof AZIONI_COLLEGA)[number];

/** Oltre questa età il codice non si mostra più (WhatsApp lo rinnova ogni ~20 s). */
export const QR_VALIDO_MS = 60_000;
/** Oltre questa età una richiesta non presa dal Mac non vale più (Mac spento). */
export const RICHIESTA_VALIDA_MS = 10 * 60_000;
/** Il PNG in base64 più lungo accettato (un codice da 480 px pesa ~6 KB). */
export const QR_MAX_CARATTERI = 200_000;
/** Due richieste a meno di questo intervallo: la seconda non si scrive (niente raffiche), anche se
 *  il Mac ha già preso la prima. Un ricollegamento a raffica è la via più corta al blocco del numero. */
export const PAUSA_RICHIESTE_MS = 60_000;

export interface RigaCollega {
  richiesta: string | null;
  richiesta_il: string | null;
  qr_png: string | null;
  qr_il: string | null;
}

/** Le porte del collegamento a mano. Lanciano `{ code }` se il database dice di no. */
export interface PorteCollega {
  leggi(userId: string): Promise<RigaCollega | null>;
  /** Scrive la richiesta e toglie il codice vecchio (non deve ricomparire dopo il clic). */
  chiedi(userId: string, azione: AzioneCollega, adesso: Date): Promise<void>;
  /** Svuota la richiesta solo se è ancora quella letta (`richiestaIl`): vero se l'ha svuotata.
   *  Due battiti insieme non prendono la stessa richiesta due volte. */
  consuma(userId: string, richiestaIl: string): Promise<boolean>;
  /** `null` toglie il codice. */
  scriviQr(userId: string, png: string | null, adesso: Date): Promise<void>;
}

const eta = (iso: string | null | undefined, adesso: Date): number => {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? adesso.getTime() - t : Infinity;
};

/** Un PNG in base64 plausibile, oppure `null` (togliere). `undefined` = corpo non valido. */
export function leggiQr(json: unknown): string | null | undefined {
  if (!json || typeof json !== "object") return undefined;
  const o = json as Record<string, unknown>;
  if (o.v !== 1 || o.tipo !== "qr") return undefined;
  if (o.png === null) return null;
  if (typeof o.png !== "string" || !o.png || o.png.length > QR_MAX_CARATTERI) return undefined;
  //  Solo base64, e che cominci come un PNG («iVBOR» = \x89PNG).
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(o.png) || !o.png.startsWith("iVBOR")) return undefined;
  return o.png;
}

/** L'azione del browser, oppure `null` se il corpo non va bene. */
export function leggiAzione(corpo: unknown): AzioneCollega | null {
  const a = corpo && typeof corpo === "object" ? (corpo as Record<string, unknown>).azione : null;
  return (AZIONI_COLLEGA as readonly string[]).includes(a as string) ? (a as AzioneCollega) : null;
}

/** Il campo per la risposta al battito: la richiesta, presa una volta sola. Non lancia mai
 *  (tabella assente, rete, permessi → nessun campo, il battito resta quello di sempre). */
export async function campoBattitoCollega(
  porte: PorteCollega,
  userId: string,
  statoPonte: string,
  adesso: Date,
): Promise<{ ricollega?: AzioneCollega }> {
  try {
    const riga = await porte.leggi(userId);
    //  Collegato: il codice non serve più.
    if (statoPonte === "collegato" && riga?.qr_png) await porte.scriviQr(userId, null, adesso);
    const r = riga?.richiesta;
    if (!riga || !r || !riga.richiesta_il || !(AZIONI_COLLEGA as readonly string[]).includes(r)) return {};
    //  Vecchia (il Mac era spento quando è stata chiesta): si butta senza eseguirla.
    if (eta(riga.richiesta_il, adesso) > RICHIESTA_VALIDA_MS) {
      await porte.consuma(userId, riga.richiesta_il);
      return {};
    }
    if (!(await porte.consuma(userId, riga.richiesta_il))) return {};
    return { ricollega: r as AzioneCollega };
  } catch {
    return {};
  }
}

export type EsitoBrowser = { stato: number; corpo: Record<string, unknown> };

/** Controlla che la sessione sia dell'installazione del database. */
function stessaInstallazione(userId: string | null, adminUserId: string | undefined): boolean {
  return !!userId && !!adminUserId && userId === adminUserId;
}

/** `GET`: il codice (se fresco) e se c'è una richiesta ancora da prendere. */
export async function statoPerBrowser(
  porte: PorteCollega,
  i: { userId: string | null; adminUserId: string | undefined; adesso: Date },
): Promise<EsitoBrowser> {
  if (!stessaInstallazione(i.userId, i.adminUserId)) return { stato: 403, corpo: { ok: false, motivo: "installazione" } };
  try {
    const riga = await porte.leggi(i.userId!);
    const qr = riga?.qr_png && eta(riga.qr_il, i.adesso) <= QR_VALIDO_MS ? riga.qr_png : null;
    const inAttesa = !!riga?.richiesta && eta(riga.richiesta_il, i.adesso) <= RICHIESTA_VALIDA_MS;
    return { stato: 200, corpo: { ok: true, qr, in_attesa: inAttesa } };
  } catch (e) {
    return nonDisponibile(e);
  }
}

/** `POST { azione }`: scrive la richiesta (una ogni `PAUSA_RICHIESTE_MS`). */
export async function chiediDalBrowser(
  porte: PorteCollega,
  i: { userId: string | null; adminUserId: string | undefined; corpo: unknown; adesso: Date },
): Promise<EsitoBrowser> {
  if (!stessaInstallazione(i.userId, i.adminUserId)) return { stato: 403, corpo: { ok: false, motivo: "installazione" } };
  const azione = leggiAzione(i.corpo);
  if (!azione) return { stato: 400, corpo: { ok: false, motivo: "azione" } };
  try {
    const riga = await porte.leggi(i.userId!);
    //  `richiesta_il` resta anche dopo che il Mac l'ha presa (`consuma` svuota solo `richiesta`).
    if (riga?.richiesta_il && eta(riga.richiesta_il, i.adesso) < PAUSA_RICHIESTE_MS) {
      return { stato: 200, corpo: { ok: true, gia_chiesto: true } };
    }
    await porte.chiedi(i.userId!, azione, i.adesso);
    return { stato: 200, corpo: { ok: true } };
  } catch (e) {
    return nonDisponibile(e);
  }
}

/** Tabella assente (migrazione non applicata) → 503 «non_disponibile»; altro → 500. */
function nonDisponibile(e: unknown): EsitoBrowser {
  const code = (e as { code?: unknown } | null)?.code;
  if (code === "42P01" || code === "PGRST205" || code === "PGRST202") {
    return { stato: 503, corpo: { ok: false, motivo: "non_disponibile" } };
  }
  return { stato: 500, corpo: { ok: false, motivo: "database" } };
}
