/** ── L'AVVISO «IL PONTE È FERMO»: LA REGOLA, SENZA SCHERMO ──────────────────
 *
 *  Commessa 2026-10-29-ponte-whatsapp-baileys, compito T8 (SPEC 8).
 *  Trasforma la riga di `ponte_wa_stato` e l'ora di adesso in «mostra o no, con
 *  quale gravità, con quale frase». Pura: nessun database, nessun orologio
 *  (l'ora arriva da fuori, così la prova la controlla).
 *
 *  REGOLE
 *   · Riga assente (`null`) → niente: il CRM di chi non ha il ponte resta quello
 *     di oggi. Anche una riga illeggibile (data non valida) non mostra niente:
 *     un avviso sbagliato è peggio di nessun avviso.
 *   · Battito più vecchio di 3 minuti → «non risponde», qualunque cosa dica
 *     `stato` (l'ultimo stato scritto può essere vecchio: Mac spento). Lo
 *     decide la lettura, non il server (PIANO §b3).
 *   · Orologio indietro (il battito sembra del futuro, per colpa dell'ora del
 *     Mac o del telefono): si considera fresco, non fermo.
 *   · `collegato` con battito fresco → niente, salvo lo storico ancora in
 *     arrivo (informativa discreta).
 *   · Le frasi sono per il titolare: mai QR, Baileys, token, JID, sessione,
 *     battito (le blocca la prova).
 *  Nessun dato dei clienti: la riga non ne contiene. */
import { STATI_PONTE, type StatoPonteWa } from "../ponte/tipi";

/** Oltre questo silenzio il ponte si considera fermo. */
export const SOGLIA_BATTITO_MS = 3 * 60_000;

/** Le colonne che la lettura chiede (un sottoinsieme di `ponte_wa_stato`). */
export interface RigaStatoPonte {
  stato: string;
  /** ISO 8601 dell'ultimo battito */
  aggiornato_il: string;
  /** numeri ripuliti dal server: `fatto` 0/1 e `avanzamento` 0-100 */
  storico?: Record<string, number> | null;
  /** i contatori del battito (es. `invii_attivi` 0/1, commessa 2026-10-30-ponte-invio-manuale) */
  contatori?: Record<string, number> | null;
}

export type GravitaPonte = "nessuna" | "info" | "attenzione" | "grave";

export interface AvvisoPonte {
  mostra: boolean;
  gravita: GravitaPonte;
  frase: string;
  /** La scatola nera (la aggiunge `useStatoPonte`; `avvisoPonte` non la mette). */
  scatola?: VoceScatola[];
  /** Il Mac risponde ma non è collegato: si può chiedere «Ricollega adesso» (lo aggiunge `useStatoPonte`). */
  ricollegabile?: boolean;
  /** WhatsApp chiede già un codice nuovo (lo aggiunge `useStatoPonte`). */
  codiceNuovo?: boolean;
}

const NIENTE: AvvisoPonte = { mostra: false, gravita: "nessuna", frase: "" };

/** «12 minuti», «2 ore», «3 giorni»: come lo direbbe una persona. */
export function durata(ms: number): string {
  const minuti = Math.max(1, Math.floor(ms / 60_000));
  if (minuti < 60) return `${minuti} ${minuti === 1 ? "minuto" : "minuti"}`;
  const ore = Math.floor(minuti / 60);
  if (ore < 24) return `${ore} ${ore === 1 ? "ora" : "ore"}`;
  const giorni = Math.floor(ore / 24);
  return `${giorni} ${giorni === 1 ? "giorno" : "giorni"}`;
}

/** Cosa vuol dire il codice di chiusura di WhatsApp, in parole semplici (codici di Baileys). */
export function spiegaCodice(codice: number): string {
  const frasi: Record<number, string> = {
    401: "codice 401: il collegamento è stato tolto dal telefono",
    403: "codice 403: WhatsApp ha bloccato l'accesso",
    405: "codice 405: WhatsApp non accetta il collegamento",
    408: "codice 408: WhatsApp non ha risposto in tempo",
    428: "codice 428: WhatsApp ha chiuso la connessione",
    440: "codice 440: WhatsApp è stato collegato su un altro computer",
    500: "codice 500: la sessione sul Mac è rovinata",
    503: "codice 503: WhatsApp non è disponibile",
    515: "codice 515: WhatsApp chiede di ricollegarsi",
  };
  return frasi[codice] ?? (codice > 0 ? `codice ${codice}` : "nessuna risposta");
}

/** Una riga della scatola nera: un'etichetta e il valore, già in parole. */
export interface VoceScatola {
  etichetta: string;
  valore: string;
}

/** La scatola nera del ponte: lo stato in chiaro, per capire cosa succede senza aprire il Mac.
 *  Legge solo stato, battito e i contatori `sc_*`, `invii_*` (nessun dato dei clienti). */
export function scatolaNera(riga: RigaStatoPonte | null, adesso: Date): VoceScatola[] {
  if (!riga) return [];
  const ora = adesso.getTime();
  const k = riga.contatori ?? {};
  const n = (x: unknown) => (Number.isFinite(Number(x)) ? Number(x) : 0);
  const quando = (ms: number) =>
    new Date(ms).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const fa = (ms: number) => (Number.isFinite(ms) && ms > 0 && ora >= ms ? `${quando(ms)} (${durata(ora - ms)} fa)` : "—");
  const voci: VoceScatola[] = [
    { etichetta: "Stato", valore: riga.stato.replace(/_/g, " ") },
    { etichetta: "Ultimo segnale dal Mac", valore: fa(Date.parse(riga.aggiornato_il)) },
  ];
  if (n(k.sc_scollegato_s) > 0) voci.push({ etichetta: "Staccato da WhatsApp dal", valore: fa(n(k.sc_scollegato_s) * 1000) });
  if (n(k.sc_chiusura_s) > 0) {
    voci.push({ etichetta: "Ultimo errore di WhatsApp", valore: `${spiegaCodice(n(k.sc_codice))}, ${fa(n(k.sc_chiusura_s) * 1000)}` });
  }
  if ("sc_tentativi" in k) voci.push({ etichetta: "Tentativi falliti di fila", valore: String(n(k.sc_tentativi)) });
  if ("sc_chiusure_ora" in k) voci.push({ etichetta: "Cadute nell'ultima ora", valore: String(n(k.sc_chiusure_ora)) });
  if ("invii_ok" in k || "invii_ko" in k) {
    voci.push({ etichetta: "Invii dal CRM", valore: `${n(k.invii_ok)} partiti, ${n(k.invii_ko)} non partiti` });
  }
  return voci;
}

/** Stati in cui il Mac è acceso e risponde ma non è collegato: lì «Ricollega adesso» serve
 *  (08/12/2026). Non col Mac zitto (il comando non arriverebbe), né con `fermo` (programma
 *  chiuso), né con `coda_piena` (è collegato), né con `errore` (403/500: il ponte aspetta
 *  30 minuti apposta, per non far bloccare il numero). */
const STATI_RICOLLEGABILI: readonly string[] = ["attesa_qr", "sessione_scaduta", "in_collegamento", "sostituita", "rete_assente"];
/** Stati in cui WhatsApp chiede già un codice nuovo: lì «Collega con un codice nuovo» si offre subito.
 *  Negli altri solo dopo un «Ricollega adesso» che non ha funzionato. */
const STATI_CODICE_NUOVO: readonly string[] = ["attesa_qr", "sessione_scaduta"];

/** Vero se dal CRM ha senso chiedere al Mac di ricollegarsi adesso. */
export function ricollegabile(riga: RigaStatoPonte | null, adesso: Date): boolean {
  if (!riga) return false;
  const battito = Date.parse(riga.aggiornato_il);
  if (!Number.isFinite(battito) || adesso.getTime() - battito > SOGLIA_BATTITO_MS) return false;
  return STATI_RICOLLEGABILI.includes(riga.stato);
}

/** Vero se WhatsApp chiede già un codice nuovo (il tasto del codice nuovo si mostra subito). */
export function codiceNuovoSubito(riga: RigaStatoPonte | null): boolean {
  return !!riga && STATI_CODICE_NUOVO.includes(riga.stato);
}

const eStatoNoto = (s: string): s is StatoPonteWa => (STATI_PONTE as readonly string[]).includes(s);

/** Cosa mostrare, data la riga letta (o `null`) e l'ora di adesso. */
export function avvisoPonte(riga: RigaStatoPonte | null, adesso: Date): AvvisoPonte {
  if (!riga) return NIENTE;
  const battito = Date.parse(riga.aggiornato_il);
  const ora = adesso.getTime();
  if (!Number.isFinite(battito) || !Number.isFinite(ora)) return NIENTE;

  const silenzio = ora - battito;
  if (silenzio > SOGLIA_BATTITO_MS) {
    return {
      mostra: true,
      gravita: "grave",
      frase: `Il ponte con WhatsApp non risponde da ${durata(silenzio)}: i messaggi scritti dal telefono non arrivano qui. Controlla che il Mac sia acceso.`,
    };
  }

  //  Uno stato fuori lista (non dovrebbe: il server lo riduce a `errore`) si legge come errore.
  const stato: StatoPonteWa = eStatoNoto(riga.stato) ? riga.stato : "errore";
  switch (stato) {
    case "collegato": {
      const s = riga.storico;
      const avanzamento = s && Number.isFinite(s.avanzamento) ? Math.floor(s.avanzamento) : null;
      //  Solo se il server ha scritto `fatto: 0` e un avanzamento sotto il 100.
      if (s && s.fatto === 0 && avanzamento !== null && avanzamento < 100) {
        const percento = Math.max(0, avanzamento);
        return {
          mostra: true,
          gravita: "info",
          frase: `Il ponte è collegato ma lo storico è ancora in arrivo (${percento}%).`,
        };
      }
      return NIENTE;
    }
    case "attesa_qr":
    case "sessione_scaduta":
      return {
        mostra: true,
        gravita: "grave",
        frase:
          "WhatsApp ha scollegato il ponte: sul Mac c'è un codice da inquadrare. Sul telefono apri WhatsApp Business, vai in Dispositivi collegati, scegli Collega un dispositivo e inquadra il codice.",
      };
    case "in_collegamento":
      return {
        mostra: true,
        gravita: "attenzione",
        frase:
          "Il ponte si sta collegando a WhatsApp. Se dura più di qualche minuto, controlla il Mac.",
      };
    case "sostituita":
      return {
        mostra: true,
        gravita: "attenzione",
        frase:
          "WhatsApp è stato collegato altrove e il ponte aspetta prima di riprovare. Se non riparte da solo, controlla i Dispositivi collegati sul telefono.",
      };
    case "rete_assente": {
      //  Scatola nera (01/12/2026): con il codice di WhatsApp si dice la causa vera. Prima
      //  qui c'era sempre «il Mac non ha internet», anche quando WhatsApp rifiutava (405).
      const k = riga.contatori ?? {};
      const codice = Number(k.sc_codice) || 0;
      const dal = Number(k.sc_scollegato_s) || 0;
      const da = dal > 0 && ora > dal * 1000 ? ` da ${durata(ora - dal * 1000)}` : "";
      if (codice > 0 && codice !== 408) {
        return {
          mostra: true,
          gravita: "grave",
          frase: `WhatsApp rifiuta il collegamento del ponte${da} (${spiegaCodice(codice)}): i messaggi non arrivano qui e non partono. Il ponte riprova da solo.`,
        };
      }
      return {
        mostra: true,
        gravita: "attenzione",
        frase: `Il ponte non riesce a raggiungere WhatsApp${da}: controlla internet sul Mac. Riparte da solo appena torna la connessione.`,
      };
    }
    case "coda_piena":
      return {
        mostra: true,
        gravita: "info",
        frase:
          "Il ponte ha molto lavoro arretrato: i messaggi nuovi arrivano, lo storico va più piano.",
      };
    case "fermo":
      return {
        mostra: true,
        gravita: "grave",
        frase:
          "Il ponte è fermo: i messaggi scritti dal telefono non arrivano qui. Riaprilo dal Mac.",
      };
    case "errore":
      return {
        mostra: true,
        gravita: "grave",
        frase:
          "Il ponte ha un problema: i messaggi scritti dal telefono potrebbero non arrivare qui. Riaprilo dal Mac.",
      };
  }
}
