/** ── LA CHAT WHATSAPP · DATI, EFFETTI E AZIONI DELLA PAGINA ────────────────
 *
 *  Commessa 2026-10-28, T6: il corpo "senza vista" di `CRM.whatsapp.tsx`, spostato
 *  qui senza cambiare comportamento. T7 ci ha aggiunto «Da rispondere», finestra
 *  di 24 ore, canale, invio dei modelli, «Fatto», abbinamento. Le regole stanno
 *  in `stato.ts` (pure, provate): qui si leggono i dati e si chiamano.
 *
 *  Gli effetti, perché nello spostamento non ne sparisca uno:
 *   1. carica i modelli di testo salvati (servono a otto pagine, non solo all'editor);
 *   2. sa se le chiavi Meta ci sono (sì/no dalla rotta del canale, mai il token) → `hasConfig`;
 *   3. legge il canale (`/api/crm/whatsapp-canale`) → `canale`;
 *   4. carica messaggi + contatti al montaggio e cambio utente (`reload("tutto")`):
 *      prima 300 messaggi (la pagina si vede subito), poi i 2000 (`"completa"`);
 *   5. realtime su `whatsapp_messages` e `whatsapp_contacts` → `reload()` A PEZZI:
 *      solo le righe scritte da poco (p1-chat-veloce, 30/10/2026, vedi sotto);
 *   6. legge TUTTA la chat aperta (e la rilegge a ogni lettura completa);
 *   7. segna letto il contatto quando si apre una chat con `unread_count > 0`;
 *   8. un solo timer (30 s) tiene vere «da 25 min» e le ore rimaste.
 *  (Lo scorrimento in basso dei messaggi sta in `Conversazione`, dov'è il suo elemento.)
 *
 *  ⚠️ «Da rispondere» si ricava dalla RIGA DEL CONTATTO, non dai messaggi
 *   caricati: i messaggi sono solo i 2000 più recenti, le chat vecchie in attesa
 *   devono esserci lo stesso. Dove le colonne mancano (prima della migrazione) si
 *   ripiega sui messaggi (`stato.ts`, D5).
 *  ⚠️ APRIRE UNA CHAT NON LA TOGLIE da «Da rispondere»: il segna-letto scrive solo
 *   `unread_count`. Escono solo la risposta dal CRM e «Fatto».
 *  ⚠️ `daRispondere` di una chat è il risultato intero di `stato.ts`: `attesa`, `dal`,
 *   `anteprima`. Regola unica (30/10/2026): in attesa se l'ultimo messaggio è del cliente, senza
 *   limite di età e senza guardare la finestra di 24 ore. `api.daRispondere` contiene le chat con
 *   `attesa` vera, e il filtro «Da rispondere» ne mostra esattamente le stesse.
 *  ───────────────────────────────────────────────────────────────────────── */
import { senzaEco } from "./eco";
import { costruisciChat } from "./costruisciChat";
import { combaciaRicerca } from "./cercaChat";
import { passaFiltri } from "./filtri";
import { useFiltriChat } from "./useFiltriChat";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { fetchCRM, useAuth } from "@/crm/AuthContext";
import { useCRM } from "@/crm/CRMContext";
import { supabase } from "@/integrations/supabase/client";
import { LEAD_STATUS_LABEL, type Lead, type LeadData, type LeadStatus } from "@/crm/types";
import { patchEsito } from "@/crm/importa/chi-chiamare";
import { requiresAnyDialog } from "@/crm/QuickStatusDialog";
import { caricaModelliSalvati } from "@/crm/EditorMessaggi";
import { getWhatsAppMessageForStatus, segnapostiResidui } from "@/crm/whatsapp";
import type { StatoCanale } from "@/crm/prova-modelli";
import {
  daRispondere as calcolaDaRispondere,
  type EventoDb,
  eventoDaIgnorare,
  finestra24,
  cursore,
  leggiContattiAPagine,
  leggiSenzaDoppioni,
  schedaUnica,
  statoCasella,
  togliPerId,
  unisciContatti,
  unisciMessaggi,
} from "./stato";
import type {
  ApiBlocco,
  ChatItem,
  ChatWaApi,
  EsitoBlocco,
  WaContactRow,
  WaMessageRow,
} from "./tipi";
import { aBlocchi } from "./selezione";
import { schedaDaChat } from "./schedaDaChat";

/** Stati che fissano un appuntamento: senza nome non si scrivono (come in `puoPrenotare`). */
const STATI_CON_APPUNTAMENTO: LeadStatus[] = ["appuntamento_fissato", "appuntamento_rifissato"];
/** Ha un nome o un cognome (stessa regola di `haNome` in manychat/prenota-scheda.ts). */
const haNome = (d: Partial<LeadData>): boolean =>
  !!(String(d.nome ?? "").trim() || String(d.cognome ?? "").trim());
import { patchChiamata } from "@/crm/chiamate";
import type { SceltaOrario } from "@/crm/QuickStatusDialog";
//  Con l'alias `@` (come gli altri moduli di rete) perché la prova della pagina lo sostituisce con uno finto.
import { useInvioPonte } from "@/crm/chatwa/usaInvioPonte";
import {
  frasiPerChat,
  MAX_MESSAGGI_TROVATI,
  schemaRicerca,
  type FrasiTrovate,
} from "./cercaMessaggi";

function digitsOnly(s: string): string {
  return (s || "").replace(/\D/g, "");
}

/** Il risultato di una chiamata al database (i tipi generati non conoscono le colonne nuove). */
interface Esito {
  data: unknown;
  error: { code?: string; message: string } | null;
}
interface Query extends PromiseLike<Esito> {
  select(colonne: string): Query;
  eq(colonna: string, valore: string): Query;
  in(colonna: string, valori: string[]): Query;
  gte(colonna: string, valore: string): Query;
  ilike(colonna: string, schema: string): Query;
  is(colonna: string, valore: null): Query;
  range(da: number, a: number): Query;
  or(condizioni: string): Query;
  order(colonna: string, o: { ascending: boolean }): Query;
  limit(n: number): Query;
  update(valori: Record<string, unknown>): Query;
  delete(): Query;
}
const tabella = (t: string) => (supabase as unknown as { from: (t: string) => Query }).from(t);
const chiamaFunzione = (fn: string, args: Record<string, unknown>) =>
  (
    supabase as unknown as { rpc: (fn: string, a: Record<string, unknown>) => PromiseLike<Esito> }
  ).rpc(fn, args);

/** Colonna non ancora creata (migrazione non applicata). */
const mancaColonna = (e: Esito["error"]) => ["42703", "PGRST204"].includes(String(e?.code ?? ""));
/** Funzione del database non ancora creata. */
const mancaFunzione = (e: Esito["error"]) => ["42883", "PGRST202"].includes(String(e?.code ?? ""));

/** I messaggi di una chat: il numero col «+» e senza, come `formati()` lato server. */
const filtroNumero = (phone: string) => {
  const d = digitsOnly(phone);
  return `from_number.eq.+${d},to_number.eq.+${d},from_number.eq.${d},to_number.eq.${d}`;
};

/** Le colonne dei messaggi che servono alla pagina: senza `raw_payload` (il carico
 *  grosso, sul telefono). Se una manca (migrazioni non applicate) si ripiega su `*`. */
const COLONNE_MSG =
  "id,user_id,lead_id,direction,from_number,to_number,body,status,wa_message_id," +
  "error_message,created_at,delivered_at,read_at,canale,duplicato_di,cambiato_il,eliminato_il";

/** ── LE LETTURE A PEZZI (p1-chat-veloce, 30/10/2026) ──────────────────────
 *  Prima ogni evento rileggeva 2000 messaggi e tutti i contatti. Ora:
 *   · prima lettura: 300 messaggi + i contatti (la pagina si vede subito), poi
 *     i 2000 in sottofondo (`"completa"`), solo se ce ne sono di più;
 *   · ogni evento, controllo dei 15 s, invio, «Fatto»: solo le righe scritte da
 *     poco (`cursore` in stato.ts), unite per id a quelle in pagina;
 *   · «Aggiorna» e il ritorno dopo una pausa lunga: tutto da capo (`"tutto"`).
 *  Le cancellazioni la lettura a pezzi non le vede: arrivano dall'evento DELETE.
 *  Senza la migrazione (`cambiato_il` manca) i messaggi si leggono interi, come prima. */
type Modo = "pezzi" | "tutto" | "completa";
const PRIMA_LETTURA = 300;
const RECENTI = 2000;
/** Oltre così tante righe cambiate insieme (storico importato) si rilegge tutto. */
const PEZZO_MSG = 500;
const PEZZO_CONTATTI = 1000;
/** Gli eventi in tempo reale che arrivano insieme si leggono insieme (una lettura ogni tanto). */
const RAGGRUPPA_EVENTI_MS = 250;
const PESO: Record<Modo, number> = { pezzi: 0, completa: 1, tutto: 2 };

/** Il messaggio più nuovo/i più recenti dell'utente, senza i doppioni del ponte (`duplicato_di` vuoto)
 *  e senza i messaggi nostri eliminati dal telefono (`eliminato_il` vuoto, revoche del 31/10/2026). */
const messaggiRecenti = (userId: string, colonne: string, n: number) => (filtra: boolean) => {
  const q = tabella("whatsapp_messages").select(colonne).eq("user_id", userId);
  return (filtra ? q.is("duplicato_di", null).is("eliminato_il", null) : q)
    .order("created_at", { ascending: false })
    .limit(n);
};

const ms = (x: string | null | undefined) => (x ? Date.parse(x) : NaN);

const FRASE_INVIO = "Invio non riuscito, riprova";

/** ── UNA RICHIESTA APPESA NON BLOCCA LA PAGINA (29/10/2026) ──────────────────
 *  Sul telefono, a rete appena tornata, una richiesta può restare appesa senza
 *  mai rispondere: il tasto «Aggiorna» resterebbe disabilitato e ogni ricarica
 *  dopo resterebbe in fila per sempre. Ogni attesa di rete ha un tetto. */
const LIMITE_RETE = 10_000;
/** Una ricarica «in corso» da più di così si considera persa: la prossima parte lo stesso. */
const LIMITE_RICARICA = 30_000;
/** Con l'errore che persiste, la sessione si rinnova al massimo una volta ogni tanto. */
const PAUSA_RINNOVO = 60_000;

function conTempo<T>(p: PromiseLike<T>, ms = LIMITE_RETE): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined;
  const scade = new Promise<never>((_, no) => {
    t = setTimeout(() => no(new Error("tempo scaduto")), ms);
  });
  return Promise.race([Promise.resolve(p), scade]).finally(() => clearTimeout(t));
}

/** Come la pagina decide di cambiare stato a un lead: la finestra di chiusura e
 *  le finestre rapide stanno nella pagina (`PaginaChat`), il lead da cambiare no. */
export interface OpzioniChatWa {
  /** `true` se una finestra di chiusura vinta si è presa la scelta (non si scrive niente). */
  intercettaChiusura: (lead: Lead, stato: LeadStatus) => boolean;
  /** Lo stato richiede una finestra di campi extra: la pagina la apre. */
  apriStatoRapido: (lead: Lead, stato: LeadStatus, scelta?: SceltaOrario) => void;
}

/** ── LA FRASE CERCATA DENTRO I MESSAGGI (30/11/2026, vedi cercaMessaggi.ts) ─────────────────
 *  Da 3 lettere, 350 ms dopo l'ultimo tasto, si leggono dal database i messaggi dell'utente che
 *  contengono la frase (tutti, non solo quelli in pagina). Una risposta arrivata dopo che la frase è
 *  cambiata si butta. Senza le colonne dei doppioni (migrazione non applicata) si ripiega su tutti. */
function useRicercaMessaggi(userId: string | undefined, ricerca: string): FrasiTrovate {
  const [frasi, setFrasi] = useState<FrasiTrovate>(() => new Map());
  const giro = useRef(0);
  useEffect(() => {
    const mio = ++giro.current;
    const schema = schemaRicerca(ricerca);
    if (!userId || !schema) {
      setFrasi((f) => (f.size ? new Map() : f));
      return;
    }
    const t = setTimeout(() => {
      const base = () =>
        tabella("whatsapp_messages")
          .select("direction,from_number,to_number,body,created_at")
          .eq("user_id", userId)
          .ilike("body", schema);
      const ordina = (q: Query) =>
        q.order("created_at", { ascending: false }).limit(MAX_MESSAGGI_TROVATI);
      void (async () => {
        try {
          let r = await ordina(base().is("duplicato_di", null).is("eliminato_il", null));
          if (r.error && mancaColonna(r.error)) r = await ordina(base());
          if (mio !== giro.current) return;
          //  Errore: resta la ricerca per nome e numero (niente nei log: ci sarebbe la frase).
          if (r.error) return;
          const righe = (r.data as Parameters<typeof frasiPerChat>[0] | null) ?? [];
          setFrasi(frasiPerChat(righe, ricerca));
        } catch {
          /* rete giù: resta la ricerca per nome e numero */
        }
      })();
    }, 350);
    return () => clearTimeout(t);
  }, [userId, ricerca]);
  return frasi;
}

export function useChatWa(opz: OpzioniChatWa): ChatWaApi {
  const { user } = useAuth();
  const { leads, updateLead, createLead, consultants, loading: crmInCaricamento } = useCRM();
  //  I filtri a gruppi (30/10/2026): stato e memoria in useFiltriChat, regole in filtri.ts.
  const { filtri, setFiltri } = useFiltriChat(user?.id);
  const [ricerca, setRicerca] = useState("");
  const frasi = useRicercaMessaggi(user?.id, ricerca);
  const [activePhone, setActivePhone] = useState<string | null>(null);
  const [bozza, setBozza] = useState("");
  const [messages, setMessages] = useState<WaMessageRow[]>([]);
  const [contacts, setContacts] = useState<WaContactRow[]>([]);
  /** Le stesse righe di `messages`/`contacts`, subito (senza aspettare il rendering):
   *  le letture a pezzi si uniscono qui. `letture` = letture riuscite (0 = mai). */
  const datiRef = useRef({
    messaggi: [] as WaMessageRow[],
    contatti: [] as WaContactRow[],
    troncato: false,
    letture: 0,
  });
  const [caricamento, setCaricamento] = useState(true);
  const [inviando, setInviando] = useState(false);
  const [hasConfig, setHasConfig] = useState<boolean | null>(null);
  const [canale, setCanale] = useState<StatoCanale | null>(null);
  /** La chat aperta, letta per intero: i `messages` sono solo i 2000 più recenti. */
  const [extra, setExtra] = useState<{ phone: string; righe: WaMessageRow[] } | null>(null);
  const [letture, setLetture] = useState(0);
  /** Ora dell'ultima lettura riuscita, ed errore dell'ultima fallita (si mostrano in alto). */
  const [aggiornatoIl, setAggiornatoIl] = useState<number | null>(null);
  const [erroreLettura, setErroreLettura] = useState<string | null>(null);
  const [aggiornando, setAggiornando] = useState(false);
  /** «Aggiorna» a mano: riapre il canale e rilegge (lo imposta l'effetto del tempo reale). */
  const forzaRef = useRef<(() => Promise<void>) | null>(null);
  /** Ultimo rinnovo della sessione dopo un errore: con la rete giù non se ne fa uno a ogni giro. */
  const rinnovatoRef = useRef(0);
  /** Chat (per telefono) uscite da «Da rispondere» PRIMA che la ricarica lo confermi: ora locale. */
  const [ottimistici, setOttimistici] = useState<Record<string, number>>({});
  /** Chat a cui il server ha detto «solo modelli»: telefono → ultimo messaggio del cliente allora. */
  const [forzati, setForzati] = useState<Record<string, string | null>>({});
  const [adesso, setAdesso] = useState(() => Date.now());
  const inviandoRef = useRef(false);

  /** ── I TESTI MODIFICATI VANNO CARICATI QUI, NON NELL'EDITOR ───────────────
   *  Gli stessi modelli li compongono otto pagine (agenda, trattative, scheda
   *  cliente, area consulenti…) leggendo la copia in memoria di whatsapp.ts.
   *  Se li caricasse solo l'editor, chi non apre mai la scheda "Messaggi"
   *  scriverebbe ai clienti con i testi originali senza accorgersene. */
  useEffect(() => {
    void caricaModelliSalvati();
  }, []);

  //  Il canale (ManyChat o Meta): decide se la casella si blocca. Non leggibile
  //  (403, 503, rete) = `null` = non blocca mai, decide il server all'invio (D12).
  useEffect(() => {
    if (!user) return;
    let vivo = true;
    fetchCRM("/api/crm/whatsapp-canale")
      .then(async (res) => {
        if (!vivo) return;
        const j = res.ok
          ? ((await res.json()) as Partial<StatoCanale> & { chiaviMeta?: unknown })
          : null;
        setCanale(
          j && (j.canale === "manychat" || j.canale === "cloud") ? (j as StatoCanale) : null,
        );
        //  Le chiavi Meta ci sono? Sì/no dal server: il browser non legge più il token (`hasConfig`).
        setHasConfig(typeof j?.chiaviMeta === "boolean" ? j.chiaviMeta : null);
      })
      .catch(() => {
        if (!vivo) return;
        setCanale(null);
        setHasConfig(null);
      });
    return () => {
      vivo = false;
    };
  }, [user]);

  //  Un solo orologio per tutta la pagina: ogni 30 s «da 25 min» e le ore rimaste restano vere.
  useEffect(() => {
    const t = setInterval(() => setAdesso(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  // Caricamento messaggi + contatti
  //  ⚠️ I messaggi si leggono dal PIÙ NUOVO (DESC) e poi si capovolgono: con ASC
  //   si prendevano i 2000 più VECCHI e, superata quota, i nuovi sparivano.
  //  `modo`: "pezzi" (di norma), "tutto" (prima volta, «Aggiorna»), "completa"
  //  (i 2000 messaggi dopo i primi 300; i contatti a pezzi).
  const reload = async (modo: Modo = "pezzi"): Promise<void> => {
    if (!user) return;
    const d = datiRef.current;
    const primo = d.letture === 0;
    const curM = cursore(d.messaggi as unknown as Record<string, unknown>[], [
      "cambiato_il",
      "created_at",
    ]);
    const curC = cursore(d.contatti as unknown as Record<string, unknown>[], ["updated_at"]);
    const tuttiMsg = primo || modo !== "pezzi" || curM === null;
    const tuttiCont = primo || modo === "tutto" || curC === null;
    const quanti = primo && modo !== "completa" ? PRIMA_LETTURA : RECENTI;

    const recenti = async () => {
      //  Senza i doppioni del ponte: non consumano posti dei 2000 (`leggiSenzaDoppioni`).
      let r = await leggiSenzaDoppioni(messaggiRecenti(user.id, COLONNE_MSG, quanti));
      //  Manca `cambiato_il` (migrazione p1 non applicata): tutte le colonne, come prima.
      if (r.error && mancaColonna(r.error))
        r = await leggiSenzaDoppioni(messaggiRecenti(user.id, "*", quanti));
      return { ...r, tutti: true };
    };
    const leggiMessaggi = async () => {
      if (tuttiMsg) return recenti();
      //  Senza filtro sui doppioni né sugli eliminati: uno marcato DOPO deve arrivare, per toglierlo.
      const r = await tabella("whatsapp_messages")
        .select(COLONNE_MSG)
        .eq("user_id", user.id)
        .gte("cambiato_il", curM as string)
        .order("cambiato_il", { ascending: true })
        .limit(PEZZO_MSG);
      if (r.error ? mancaColonna(r.error) : ((r.data as unknown[]) ?? []).length >= PEZZO_MSG)
        return recenti();
      return { ...r, tutti: false };
    };
    const tuttiIContatti = () =>
      //  I contatti a pagine di 1000: una richiesta sola ne darebbe 1000 in silenzio.
      leggiContattiAPagine((da, a) =>
        tabella("whatsapp_contacts")
          .select("*")
          .eq("user_id", user.id)
          .order("id", { ascending: true })
          .range(da, a),
      ).then((r) => ({ ...r, tutti: true }));
    const leggiContatti = async () => {
      if (tuttiCont) return tuttiIContatti();
      const r = await tabella("whatsapp_contacts")
        .select("*")
        .eq("user_id", user.id)
        .gte("updated_at", curC as string)
        .order("updated_at", { ascending: true })
        .limit(PEZZO_CONTATTI);
      if (!r.error && ((r.data as unknown[]) ?? []).length >= PEZZO_CONTATTI)
        return tuttiIContatti();
      return { ...r, troncato: false, tutti: false };
    };
    //  Lo spinner solo al primo caricamento (`caricamento` parte vero): ogni
    //  risposta fa più ricariche, e l'elenco non deve lampeggiare né perdere un tocco.
    //  Una lettura appesa o caduta vale come una lettura in errore (`null`).
    const leggi = () => conTempo(Promise.all([leggiMessaggi(), leggiContatti()])).catch(() => null);
    let letti = await leggi();
    /*  ── LA SESSIONE SCADUTA SUL TELEFONO (29/10/2026) ──────────────────────
        Il titolare vedeva sul telefono solo le chat del giorno prima. Con il CRM
        lasciato aperto in un browser dentro un'app, i timer si fermano e la
        sessione scade senza rinnovarsi: ogni lettura tornava errore e la pagina
        teneva, ZITTA, i dati vecchi. Ora: al primo errore si rinnova la sessione
        e si riprova; se fallisce ancora, l'errore si mostra in alto con «Aggiorna». */
    if (
      (!letti || letti[0].error || letti[1].error) &&
      Date.now() - rinnovatoRef.current > PAUSA_RINNOVO
    ) {
      rinnovatoRef.current = Date.now();
      await conTempo(supabase.auth.refreshSession()).catch(() => null);
      letti = await leggi();
    }
    //  Errore di lettura (rete, RLS): si tengono i dati di prima, non si svuota l'elenco.
    if (!letti || letti[0].error || letti[1].error) {
      setErroreLettura(
        "Chat non aggiornate: connessione o accesso scaduto. Tocca «Aggiorna» o ricarica la pagina.",
      );
      setCaricamento(false);
      return;
    }
    const [m, ct] = letti;
    //  Uniti ai dati di ADESSO (`datiRef`), non a quelli di prima dell'attesa.
    const ora = datiRef.current;
    const righeM = (m.data as WaMessageRow[] | null) ?? [];
    const righeC = (ct.data as WaContactRow[] | null) ?? [];
    //  Una lettura completa fotografa il database: le righe arrivate in pagina
    //  DOPO la sua partenza (lettura a pezzi in parallelo) si tengono.
    const letteOra = new Set(righeM.map((x) => x.id));
    const msgs = m.tutti
      ? unisciMessaggi(
          [...righeM].reverse(),
          ora.messaggi.filter(
            (x) => curM !== null && !letteOra.has(x.id) && (x.cambiato_il ?? x.created_at) > curM,
          ),
        )
      : unisciMessaggi(ora.messaggi, righeM);
    const cts = ct.tutti ? righeC : unisciContatti(ora.contatti, righeC);
    datiRef.current = {
      messaggi: msgs,
      contatti: cts,
      troncato: ct.tutti ? ct.troncato : ora.troncato,
      letture: ora.letture + 1,
    };
    //  shortcut: l'avviso dei contatti troncati riusa il banner d'errore in alto (con «Aggiorna»);
    //  se serve un avviso a parte, aggiungere un campo a `ChatWaApi`.
    setErroreLettura(
      datiRef.current.troncato
        ? "Ci sono più di 5000 contatti: se ne vedono solo i primi 5000, alcune chat potrebbero mancare."
        : null,
    );
    setAggiornatoIl(Date.now());
    setMessages(msgs);
    setContacts(cts);
    //  Un doppione marcato dopo, o un messaggio eliminato dal telefono, esce anche dalla chat aperta (letta a parte).
    const doppi = new Set(righeM.filter((x) => x.duplicato_di || x.eliminato_il).map((x) => x.id));
    if (doppi.size > 0)
      setExtra((e) => (e ? { ...e, righe: e.righe.filter((x) => !doppi.has(x.id)) } : e));
    //  Se il cliente ha riscritto, il «solo modelli» forzato non vale più.
    setForzati((prima) => {
      const resta = Object.entries(prima).filter(
        ([tel, dal]) =>
          (cts.find((x) => x.phone_e164 === tel)?.ultimo_in_entrata_il ?? null) === dal,
      );
      return resta.length === Object.keys(prima).length ? prima : Object.fromEntries(resta);
    });
    setCaricamento(false);
    //  La chat aperta si rilegge intera solo dopo una lettura completa: a pezzi
    //  le sue righe nuove arrivano già con le altre.
    if (m.tutti) setLetture((n) => n + 1);
    //  I primi 300 erano pieni: gli altri (fino a 2000) in sottofondo, a pagina già visibile.
    if (primo && quanti === PRIMA_LETTURA && righeM.length >= PRIMA_LETTURA)
      await reload("completa");
  };

  /** Toglie una riga cancellata (evento DELETE): la lettura a pezzi non la vede. */
  const togli = (t: "whatsapp_messages" | "whatsapp_contacts", id: string) => {
    const d = datiRef.current;
    if (t === "whatsapp_messages") {
      const msgs = togliPerId(d.messaggi, id);
      if (msgs === d.messaggi) return;
      datiRef.current = { ...d, messaggi: msgs };
      setMessages(msgs);
      setExtra((e) => (e ? { ...e, righe: togliPerId(e.righe, id) } : e));
    } else {
      const cts = togliPerId(d.contatti, id);
      if (cts === d.contatti) return;
      datiRef.current = { ...d, contatti: cts };
      setContacts(cts);
    }
  };

  /** ── I MESSAGGI NUOVI ARRIVANO SEMPRE (28/10/2026) ──────────────────────
   *  Il titolare riceveva messaggi che nella chat non comparivano finché non
   *  ricaricava la pagina. Il canale in tempo reale da solo non basta:
   *   - se si iscrive prima che la sessione sia passata al socket, entra come
   *     anonimo e la RLS (`auth.uid() = user_id`) gli nasconde ogni riga;
   *   - sul telefono, con lo schermo spento o l'app in secondo piano, il socket
   *     muore e non si riapre da solo.
   *  Quindi: la sessione si passa al socket PRIMA di iscriversi; se il canale
   *  cade si riapre; appena iscritto si rilegge (quello perso nel frattempo);
   *  si rilegge al ritorno sulla pagina; e ogni 15 s un controllo leggero
   *  (l'ultimo messaggio e l'ultimo contatto cambiato) fa da rete di sicurezza.
   *  Le ricariche si mettono in fila: mai due insieme. */
  const reloadRef = useRef(reload);
  reloadRef.current = reload;
  const togliRef = useRef(togli);
  togliRef.current = togli;
  useEffect(() => {
    if (!user) return;
    let vivo = true;
    //  `inCorso` è l'ora d'inizio della ricarica in corso (0 = nessuna). Una ricarica
    //  appesa da più di LIMITE_RICARICA non tiene più in fila le altre: la sua
    //  fine, se mai arriva, non tocca più niente (`turno`).
    let inCorso = 0;
    let turno = 0;
    //  La ricarica rimasta in fila: se ne chiedono più, vale la più ampia («tutto» vince).
    let ancora: Modo | null = null;
    const ricarica = async (modo: Modo = "pezzi") => {
      if (inCorso && Date.now() - inCorso < LIMITE_RICARICA) {
        if (ancora === null || PESO[modo] > PESO[ancora]) ancora = modo;
        return;
      }
      inCorso = Date.now();
      const mio = ++turno;
      try {
        await reloadRef.current(modo);
      } catch {
        //  Rete caduta: si riprova al prossimo segnale (canale, controllo, ritorno sulla pagina).
      } finally {
        if (mio === turno) inCorso = 0;
        if (mio === turno && ancora !== null && vivo) {
          const poi = ancora;
          ancora = null;
          void ricarica(poi);
        }
      }
    };
    //  La prima lettura: tutto (300 messaggi subito, poi i 2000).
    void ricarica("tutto");
    //  ── UNA RAFFICA DI EVENTI È UNA LETTURA SOLA (p1-chat-veloce, 30/10/2026) ──
    //  Ogni evento (e ogni messaggio ne fa due: riga e contatto) lanciava una lettura e un ridisegno
    //  completo: 30 messaggi in 3 secondi = 68 richieste e quasi un secondo di blocco ciascuno sul telefono.
    //  Ora: un evento dopo una pausa legge SUBITO; gli altri entro `RAGGRUPPA_EVENTI_MS` si raggruppano
    //  in una lettura sola, alla fine dell'intervallo. Canale, controllo e ritorno non aspettano.
    let timerEventi: ReturnType<typeof setTimeout> | null = null;
    let ultimaPerEvento = 0;
    const alEvento = () => {
      const passato = Date.now() - ultimaPerEvento;
      //  Passato l'intervallo (o l'orologio è tornato indietro, o il timer è rimasto fermo con la pagina
      //  congelata): si legge adesso.
      if (passato < 0 || passato >= RAGGRUPPA_EVENTI_MS) {
        if (timerEventi) clearTimeout(timerEventi);
        timerEventi = null;
        ultimaPerEvento = Date.now();
        void ricarica();
        return;
      }
      if (timerEventi) return;
      timerEventi = setTimeout(() => {
        timerEventi = null;
        ultimaPerEvento = Date.now();
        if (vivo) void ricarica();
      }, RAGGRUPPA_EVENTI_MS - passato);
    };
    //  Una riga cancellata si toglie subito dalla pagina (la lettura a pezzi non la vedrebbe).
    const cancellata = (t: "whatsapp_messages" | "whatsapp_contacts", e: EventoDb) => {
      const id = e?.eventType === "DELETE" ? e.old?.id : undefined;
      if (typeof id === "string") togliRef.current(t, id);
    };

    let ch: ReturnType<typeof supabase.channel> | null = null;
    let riprova: ReturnType<typeof setTimeout> | null = null;
    //  Ogni `apri` ha il suo numero: se mentre aspetta la sessione ne parte un altro
    //  («Aggiorna», ritorno sulla pagina, ritento dei 5 s), il primo si ritira senza
    //  aprire niente. Così di canali vivi ce n'è sempre uno solo.
    let generazione = 0;
    const apri = async () => {
      if (!vivo) return;
      const mia = ++generazione;
      const { data } = await conTempo(supabase.auth.getSession());
      const token = data.session?.access_token;
      if (token) await conTempo(supabase.realtime.setAuth(token));
      if (!vivo || mia !== generazione) return;
      const questo = supabase
        .channel(`wa-${user.id}-${Date.now()}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "whatsapp_messages",
            filter: `user_id=eq.${user.id}`,
          },
          //  Lo storico del ponte (messaggi vecchi) non riavvia la lettura: il controllo ogni 15 s resta la rete.
          (e: EventoDb) => {
            cancellata("whatsapp_messages", e);
            if (!eventoDaIgnorare("whatsapp_messages", e, Date.now())) alEvento();
          },
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "whatsapp_contacts",
            filter: `user_id=eq.${user.id}`,
          },
          (e: EventoDb) => {
            cancellata("whatsapp_contacts", e);
            if (!eventoDaIgnorare("whatsapp_contacts", e, Date.now())) alEvento();
          },
        );
      //  Un canale rimasto da un tentativo più vecchio si chiude: mai due canali aperti insieme.
      if (ch && ch !== questo) void supabase.removeChannel(ch);
      ch = questo;
      questo.subscribe((stato) => {
        //  ⚠️ `removeChannel` richiama la callback del canale tolto con CLOSED:
        //   contano solo gli stati del canale attuale, sennò si riapre in giro ogni 5 s.
        if (!vivo || ch !== questo) return;
        if (stato === "SUBSCRIBED") void ricarica();
        else if (stato === "CHANNEL_ERROR" || stato === "TIMED_OUT" || stato === "CLOSED") {
          if (riprova) return;
          riprova = setTimeout(() => {
            riprova = null;
            ch = null;
            void supabase.removeChannel(questo);
            tenta();
          }, 5_000);
        }
      });
    };
    //  ⚠️ Se `apri` stesso fallisce (sessione appesa: `getSession` scade dopo il ritorno da WhatsApp) il
    //   canale non si riapriva MAI più: nessuno stato lo richiamava. Ora ritenta ogni 5 s finché c'è.
    const tenta = () => {
      void apri().catch(() => {
        if (!vivo || riprova) return;
        riprova = setTimeout(() => {
          riprova = null;
          tenta();
        }, 5_000);
      });
    };
    tenta();

    //  Rete di sicurezza: una riga sola per tabella, si rilegge tutto solo se è cambiato qualcosa.
    let impronta = "";
    let primo = true;
    const controlla = async () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      const [m, c] = await Promise.all([
        leggiSenzaDoppioni(messaggiRecenti(user.id, "id,created_at", 1)),
        tabella("whatsapp_contacts")
          .select("id,updated_at")
          .eq("user_id", user.id)
          .order("updated_at", { ascending: false })
          .limit(1),
      ]);
      if (!vivo) return;
      //  Errore anche qui (sessione scaduta?): la ricarica rinnova la sessione e lo mostra.
      if (m.error || c.error) {
        void ricarica();
        return;
      }
      const ora = JSON.stringify([m.data, c.data]);
      if (ora !== impronta) {
        impronta = ora;
        if (!primo) void ricarica();
      }
      primo = false;
    };
    const controllaZitto = () => controlla().catch(() => {});
    //  Sessione rinnovata e canale riaperto da capo (anche se il rinnovo non risponde: ha un tetto).
    const riapriCanale = async () => {
      await conTempo(supabase.auth.refreshSession()).catch(() => null);
      if (riprova) {
        clearTimeout(riprova);
        riprova = null;
      }
      const vecchio = ch;
      ch = null;
      if (vecchio) void supabase.removeChannel(vecchio);
      tenta();
    };
    //  «Aggiorna»: sessione rinnovata, canale riaperto da capo, tutto riletto.
    forzaRef.current = async () => {
      await riapriCanale();
      await ricarica("tutto");
    };
    void controllaZitto();
    const giro = setInterval(() => void controllaZitto(), 15_000);
    //  Al ritorno sulla pagina si rilegge SUBITO (senza aspettare il rinnovo della sessione) e, se la pagina è
    //  stata ferma a lungo (telefono in tasca) o è stata in sfondo anche solo qualche secondo (iPhone: WhatsApp e
    //  ritorno, iOS può aver chiuso il socket senza dirlo), il canale si riapre come con «Aggiorna».
    let ultimoGiro = Date.now();
    let nascostoDal = 0;
    const torna = () => {
      if (typeof document === "undefined") return;
      if (document.visibilityState !== "visible") {
        if (!nascostoDal) nascostoDal = Date.now();
        return;
      }
      const ora = Date.now();
      const fermo = ora - ultimoGiro > 60_000;
      const inSfondo = nascostoDal > 0 && ora - nascostoDal > 5_000;
      ultimoGiro = ora;
      nascostoDal = 0;
      void ricarica();
      if (fermo && forzaRef.current) void forzaRef.current();
      else if (inSfondo) void riapriCanale();
    };
    const battito = setInterval(() => {
      //  I timer sospesi non battono: un buco di oltre un minuto vuol dire pagina congelata.
      if (Date.now() - ultimoGiro > 60_000) torna();
      else ultimoGiro = Date.now();
    }, 20_000);
    const pagina = typeof document !== "undefined";
    if (pagina) {
      document.addEventListener("visibilitychange", torna);
      window.addEventListener("focus", torna);
      window.addEventListener("online", torna);
      //  Pagina ripresa dalla cache del browser (indietro/avanti, app riaperta).
      window.addEventListener("pageshow", torna);
    }
    return () => {
      vivo = false;
      forzaRef.current = null;
      clearInterval(giro);
      clearInterval(battito);
      if (riprova) clearTimeout(riprova);
      if (timerEventi) clearTimeout(timerEventi);
      if (pagina) {
        document.removeEventListener("visibilitychange", torna);
        window.removeEventListener("focus", torna);
        window.removeEventListener("online", torna);
        window.removeEventListener("pageshow", torna);
      }
      if (ch) void supabase.removeChannel(ch);
    };
  }, [user]);

  //  Tutta la chat aperta, per telefono: i recenti non bastano per una chat vecchia.
  //  Si rilegge a ogni lettura completa (`letture`) e si butta via se la risposta arriva tardi.
  //  Senza `raw_payload` (`COLONNE_MSG`); se manca una colonna nuova, `*` come prima.
  useEffect(() => {
    if (!user || !activePhone) {
      setExtra(null);
      return;
    }
    let vivo = true;
    void (async () => {
      const { data } = await leggiSenzaDoppioni((filtra) => {
        const q = tabella("whatsapp_messages")
          .select(filtra ? COLONNE_MSG : "*")
          .eq("user_id", user.id)
          .or(filtroNumero(activePhone));
        return (filtra ? q.is("duplicato_di", null).is("eliminato_il", null) : q)
          .order("created_at", { ascending: false })
          .limit(500);
      });
      if (vivo)
        setExtra({ phone: activePhone, righe: ((data as WaMessageRow[] | null) ?? []).reverse() });
    })();
    return () => {
      vivo = false;
    };
  }, [user, activePhone, letture]);

  /** I recenti e la chat aperta, senza doppioni per `id`, dal più vecchio.
   *  ⚠️ Senza le eco di ManyChat (crm/chatwa/eco): le righe salvate prima della
   *   correzione del 29/10 sembravano risposte del cliente. Si tolgono qui, una
   *   volta, per le bolle della chat. «Da rispondere» e l'anteprima dell'elenco
   *   leggono le colonne del contatto: lì le vecchie eco si chiudono con «Fatto». */
  const tutti = useMemo<WaMessageRow[]>(() => {
    if (!extra) return senzaEco(messages);
    const noti = new Set(messages.map((x) => x.id));
    const nuovi = extra.righe.filter((x) => !noti.has(x.id));
    if (nuovi.length === 0) return senzaEco(messages);
    return senzaEco([...messages, ...nuovi].sort((x, y) => ms(x.created_at) - ms(y.created_at)));
  }, [messages, extra]);

  // Costruisco l'elenco chat: una per phone unico (interlocutore = "altro" rispetto a noi)
  const chats = useMemo<ChatItem[]>(
    () => costruisciChat({ tutti, contacts, leads, adesso, ottimistici }),
    [tutti, contacts, leads, adesso, ottimistici],
  );

  /** «Da rispondere»: come su WhatsApp, l'ultima chat che si è mossa sta sopra
   *  (richiesta del titolare, 29/10/2026: prima stava sopra chi aspettava da più
   *  tempo, e un messaggio appena arrivato finiva in fondo). `chats` è già
   *  ordinato per ultimo messaggio, compresi quelli del ponte WhatsApp. */
  const daRispondere = useMemo<ChatItem[]>(
    () => chats.filter((c) => c.daRispondere?.attesa),
    [chats],
  );

  /** Le chat che passano ricerca e filtri. Le stelle no: stanno in `useStelle`, che legge il database
   *  una volta sola dentro `ElencoChat`; è lui a sommarle e a disegnare i riquadri (non usa questa lista). */
  const visibili = useMemo(
    () =>
      chats.filter(
        (c) =>
          passaFiltri(c, { ...filtri, stelle: false }, () => 0) &&
          combaciaRicerca(c, ricerca, frasi),
      ),
    [chats, filtri, ricerca, frasi],
  );

  const attiva = useMemo<ChatItem | null>(() => {
    if (!activePhone) return null;
    return chats.find((c) => c.phone === activePhone) ?? null;
  }, [activePhone, chats]);

  const activeMessages = useMemo<WaMessageRow[]>(() => {
    if (!activePhone) return [];
    return tutti.filter((m) => {
      const peer = m.direction === "inbound" ? m.from_number : m.to_number;
      const key = peer?.startsWith("+") ? peer : `+${peer}`;
      return key === activePhone;
    });
  }, [tutti, activePhone]);

  // Mark contact as read quando apro la chat
  //  ⚠️ Scrive SOLO `unread_count`: aprire non è rispondere (la chat resta in «Da rispondere»).
  //  Le dipendenze sono i due valori, non l'oggetto `attiva`: il timer lo rifà ogni 30 s.
  const phoneLetto = attiva?.contact?.phone_e164;
  const nonLetti = attiva?.contact?.unread_count ?? 0;
  useEffect(() => {
    if (!user || !phoneLetto || nonLetti === 0) return;
    //  ⚠️ Il costruttore di Supabase parte solo quando lo si aspetta (`then`): un
    //   `void costruttore` non manda niente. Per questo c'è l'`await`.
    void (async () => {
      await tabella("whatsapp_contacts")
        .update({ unread_count: 0 })
        .eq("user_id", user.id)
        .eq("phone_e164", phoneLetto);
    })();
  }, [user, phoneLetto, nonLetti]);

  /** ── I SEGNAPOSTO RIMASTI NELLA BOZZA ────────────────────────────────────
   *  Il testo qui dentro parte così com'è: se è stato incollato da un modello,
   *  un `{nome}` non sostituito arriva scritto alla lettera sul telefono del
   *  cliente. Si vede prima di premere invio, e all'invio si chiede conferma. */
  const residuiBozza = useMemo(() => segnapostiResidui(bozza), [bozza]);

  /** Cosa mostra la casella (D12): blocca solo se il canale è letto, è Meta e mancano le chiavi. */
  const stato = statoCasella({
    stop: attiva?.stop ?? false,
    finestraAperta: attiva?.finestra?.aperta ?? true,
    forzaModelli: attiva ? attiva.phone in forzati : false,
    canale: canale?.canale ?? null,
    chiaviMeta: hasConfig === true,
  });
  const forzaModelli = useMemo(
    () => Object.fromEntries(Object.keys(forzati).map((tel) => [tel, true])),
    [forzati],
  );

  /*  ── SCRIVERE DAL TELEFONO DOPO LE 24 ORE (30/10/2026) ──────────────────
      Commessa 2026-10-30-ponte-invio-manuale. I dati della coda e le due azioni
      (mettere in coda, riprovare). ⚠️ `messaggi` resta quello di prima: le bolle
      della coda le mescola solo la conversazione, al momento di disegnare. */
  const ponte = useInvioPonte({
    userId: user?.id,
    attiva,
    messaggi: activeMessages,
    adesso,
    letture,
  });

  /** Fa uscire la chat da «Da rispondere» subito e lascia che la ricarica lo confermi. */
  const rispostoOra = async (tel: string | string[]) => {
    const tels = Array.isArray(tel) ? tel : [tel];
    const ora = Date.now();
    setOttimistici((prima) => ({ ...prima, ...Object.fromEntries(tels.map((t) => [t, ora])) }));
    await reload().catch(() => undefined);
    setOttimistici((prima) => {
      const resto = { ...prima };
      for (const t of tels) delete resto[t];
      return resto;
    });
  };

  /** ── LA STRADA UNICA DELL'INVIO (testo e modelli) ──────────────────────────
   *  Mai un messaggio tecnico a schermo: si mostra la frase del server, altrimenti
   *  «Invio non riuscito, riprova». Fuori dalle 24 ore la casella passa ai modelli
   *  e la bozza resta com'è. Una chiamata alla volta (doppio clic, Invio ripetuto). */
  const manda = async (invio: {
    body?: string;
    templateName?: string;
    templateLang?: string;
    templateParams?: string[];
    /** Solo il testo scritto a mano nella casella: può partire da Meta con l'anteprima del link. */
    anteprimaLink?: boolean;
  }): Promise<boolean> => {
    if (!user || !attiva || inviandoRef.current) return false;
    inviandoRef.current = true;
    setInviando(true);
    const tel = attiva.phone;
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) {
        toast.error("Sessione scaduta");
        return false;
      }
      const res = await fetch("/api/whatsapp-send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ to: tel, ...invio, leadId: attiva.leadId }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        category?: string;
        message?: string;
      } | null;
      if (res.ok && json?.ok) {
        await rispostoOra(tel);
        return true;
      }
      const frase = typeof json?.message === "string" && json.message.trim() ? json.message : "";
      if (json?.category === "outside_24h_window") {
        setForzati((prima) => ({ ...prima, [tel]: attiva.contact?.ultimo_in_entrata_il ?? null }));
        toast.error("Sono passate più di 24 ore: scegli un modello");
      } else if (res.status === 429 || json?.error === "riprova_fra_poco") {
        toast.error("Un attimo, riprova");
      } else {
        toast.error(frase || FRASE_INVIO);
      }
      return false;
    } catch {
      toast.error(FRASE_INVIO);
      return false;
    } finally {
      inviandoRef.current = false;
      setInviando(false);
    }
  };

  const invia = async () => {
    if (!user || !bozza.trim() || !attiva) return;
    if (stato === "configura") {
      toast.error("Configura prima le credenziali WhatsApp in Impostazioni → WhatsApp");
      return;
    }
    if (
      residuiBozza.length > 0 &&
      !confirm(
        `Nel messaggio ci sono segnaposto non sostituiti: ${residuiBozza.join("  ")}\n\n` +
          "Arriverebbero scritti così al cliente. Inviare lo stesso?",
      )
    )
      return;
    //  Si svuota solo se nel frattempo nessuno ha scritto altro nella casella.
    const inviata = bozza;
    if (await manda({ body: bozza.trim(), anteprimaLink: true }))
      setBozza((b) => (b === inviata ? "" : b));
  };

  const inviaModello = async (m: { nome: string; lingua: string; parametri: string[] }) => {
    //  L'errore l'ha già mostrato `manda`; si lancia perché la casella non creda che sia partito.
    const partito = await manda({
      templateName: m.nome,
      templateLang: m.lingua,
      templateParams: m.parametri,
    });
    if (!partito) throw new Error("invio non riuscito");
  };

  /** «Risposto / Fatto»: il cliente esce senza mandare nulla. L'ora la scrive il database (D3). */
  const segnaFatto = async () => {
    if (!user || !attiva) return;
    const tel = attiva.phone;
    try {
      const { data, error } = await chiamaFunzione("whatsapp_segna_fatto", { p_phone: tel });
      if (error) {
        toast.error(
          mancaFunzione(error)
            ? "Manca l'aggiornamento del database: avvisa il titolare"
            : "Non sono riuscito a segnare «Fatto», riprova",
        );
        return;
      }
      if (data === false) {
        toast.error("Non sono riuscito a segnare «Fatto»: questa chat non ha un contatto");
        return;
      }
      toast.success("Fatto: la chat non è più in «Da rispondere»");
      await rispostoOra(tel);
    } catch {
      toast.error("Non sono riuscito a segnare «Fatto», riprova");
    }
  };

  /** ── LE AZIONI SU PIÙ CHAT (selezione tenendo premuto, 30/10/2026) ────────
   *  «Letto» è la STESSA scrittura dell'apertura della chat (`unread_count = 0`), qui a
   *  blocchi con `in(...)`; sempre con `user_id` (RLS e filtro): mai chat di altri.
   *  `.select()` in coda riporta le righe davvero scritte: quelle che mancano sono
   *  `fallite`, e l'elenco lo dice (nessun «fatto» di cortesia). Anche sul posto, subito. */
  const BLOCCO = 50;
  const scriviNonLetti = async (telefoni: string[], valore: number): Promise<EsitoBlocco> => {
    if (!user) return { riuscite: [], fallite: telefoni };
    const riuscite: string[] = [];
    for (const blocco of aBlocchi(telefoni, BLOCCO)) {
      try {
        const r = await conTempo(
          tabella("whatsapp_contacts")
            .update({ unread_count: valore })
            .eq("user_id", user.id)
            .in("phone_e164", blocco)
            .select("phone_e164"),
        );
        if (!r.error)
          riuscite.push(...((r.data as { phone_e164: string }[] | null) ?? []).map((x) => x.phone_e164));
      } catch {
        // un blocco caduto: le sue chat finiscono fra le `fallite`, gli altri blocchi proseguono
      }
    }
    if (riuscite.length > 0) {
      const scritte = new Set(riuscite);
      const d = datiRef.current;
      const cts = d.contatti.map((x) =>
        scritte.has(x.phone_e164) ? { ...x, unread_count: valore } : x,
      );
      datiRef.current = { ...d, contatti: cts };
      setContacts(cts);
    }
    return { riuscite, fallite: telefoni.filter((t) => !riuscite.includes(t)) };
  };

  /** «Fatto» su più chat: la stessa funzione del database di `segnaFatto`, cinque alla volta. */
  const segnaFattoMolte = async (telefoni: string[]): Promise<EsitoBlocco> => {
    if (!user) return { riuscite: [], fallite: telefoni };
    const riuscite: string[] = [];
    let manca = false;
    for (const gruppo of aBlocchi(telefoni, 5)) {
      await Promise.all(
        gruppo.map(async (tel) => {
          try {
            const { data, error } = await conTempo(
              chiamaFunzione("whatsapp_segna_fatto", { p_phone: tel }),
            );
            if (error && mancaFunzione(error)) manca = true;
            else if (!error && data !== false) riuscite.push(tel);
          } catch {
            // questa chat resta fra le `fallite`
          }
        }),
      );
    }
    if (riuscite.length > 0) await rispostoOra(riuscite);
    return { riuscite, fallite: telefoni.filter((t) => !riuscite.includes(t)), manca };
  };

  const inBlocco: ApiBlocco = {
    segnaLetto: (telefoni) => scriviNonLetti(telefoni, 0),
    segnaDaLeggere: (telefoni) => scriviNonLetti(telefoni, 1),
    segnaFatto: segnaFattoMolte,
  };

  /** «Abbina a una scheda»: scrive `lead_id` sul contatto (RLS dell'utente).
   *  Se non riesce mostra UN toast e LANCIA: chi la chiama (la finestra) resta aperto. */
  const abbina = async (leadId: string, phone?: string) => {
    const non = (frase: string): never => {
      toast.error(frase);
      throw new Error("abbinamento non riuscito");
    };
    if (!user || !attiva) return non("Abbinamento non riuscito, riprova");
    //  La finestra mostra una chat: se nel frattempo ne è aperta un'altra, non si abbina quella sbagliata.
    if (phone !== undefined && digitsOnly(phone) !== digitsOnly(attiva.phone))
      return non("La chat aperta è cambiata: riprova l'abbinamento");
    if (!attiva.contact) return non("Questa chat non ha ancora un contatto: non posso abbinarla");
    let riuscito = false;
    try {
      //  `select("id")`: con la RLS un update che non tocca righe non dà errore.
      const { data, error } = await tabella("whatsapp_contacts")
        .update({ lead_id: leadId })
        .eq("id", attiva.contact.id)
        .eq("user_id", user.id)
        .select("id");
      riuscito = !error && Array.isArray(data) && data.length > 0;
    } catch {
      riuscito = false;
    }
    if (!riuscito) return non("Abbinamento non riuscito, riprova");
    toast.success("Chat abbinata alla scheda");
    await reload().catch(() => undefined);
  };

  /** Cambio stato di UN lead (anche non aperto: dalla riga dell'elenco) — stesso comportamento
   *  della pagina Leads e della coda dei lead importati: se lo stato richiede campi extra apre
   *  QuickStatusDialog, altrimenti `updateLead` scrive stato, statoDal e statoPrecedente (e il
   *  contatore dei tentativi, `patchEsito`). Se è la chat aperta precompila anche il template WA.
   *  Il toast ha «Annulla»: rimette com'era, senza rinnovare `statoDal` (`annulla: true`). */
  const cambiaStatoLead = async (lead: Lead, newStatus: LeadStatus) => {
    if (newStatus === lead.data.stato) return;
    //  Un appuntamento non si fissa senza nome: la scheda va completata prima.
    if (STATI_CON_APPUNTAMENTO.includes(newStatus) && !haNome(lead.data)) {
      toast.error("Scrivi prima il nome", {
        description: "Senza nome non fisso l'appuntamento. Completa la scheda e riprova.",
      });
      return;
    }
    //  Le tre chiusure vinte hanno la loro finestra, che scrive stato, importi
    //  e modo di consegna in un salvataggio solo. ⚠️ Il ramo va PRIMA di
    //  `requiresAnyDialog` e non scrive niente da sé: vedi ChiusuraDialog.
    if (opz.intercettaChiusura(lead, newStatus)) return;
    if (requiresAnyDialog(newStatus)) {
      opz.apriStatoRapido(lead, newStatus);
      return;
    }
    try {
      if (!(await updateLead(lead.id, patchEsito(lead.data, newStatus)))) {
        toast.error("Stato NON salvato", {
          description: "La scheda in archivio è rimasta com'era. Riprova.",
        });
        return;
      }
      const nome = `${lead.data.nome ?? ""} ${lead.data.cognome ?? ""}`.trim() || "Lead";
      //  Com'era PRIMA, per «Annulla»: anche la data da cui valeva lo stato.
      const prima: Partial<LeadData> = {
        stato: lead.data.stato,
        noRispondeCount: Number(lead.data.noRispondeCount) || 0,
        //  Il conto delle chiamate: se il cambio l'ha azzerato (entrata in appuntamento) torna com'era.
        chiamate: lead.data.chiamate,
        statoPrecedente: lead.data.statoPrecedente,
        statoPrecedenteIl: lead.data.statoPrecedenteIl,
        statoDa: lead.data.statoDa,
        statoDal: lead.data.statoDal,
      };
      const annulla = {
        label: "Annulla",
        onClick: () =>
          void updateLead(lead.id, prima, { annulla: true }).then((ok) =>
            ok
              ? toast.success(`${nome}: tornato com'era`)
              : toast.error("Non sono riuscito a tornare indietro"),
          ),
      };
      if (lead.id === attiva?.lead?.id) {
        //  Il nome del consulente serve alla firma: senza, la riga sparisce e il
        //  messaggio si chiude con "A presto," e basta.
        const refreshed = { ...lead, data: { ...lead.data, stato: newStatus } };
        const consulente = consultants.find((c) => c.id === refreshed.data.consulenteId)?.data.nome;
        setBozza(getWhatsAppMessageForStatus(refreshed, consulente));
        toast.success(`Stato → "${LEAD_STATUS_LABEL[newStatus]}". Template precompilato.`, {
          action: annulla,
        });
      } else {
        toast.success(`${nome} → ${LEAD_STATUS_LABEL[newStatus]}`, { action: annulla });
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Errore cambio stato");
    }
  };

  /** Numeri la cui scheda si sta creando: un secondo tocco non ne fa due. */
  const inCreazione = useRef(new Set<string>());

  /** Rilegge dall'ARCHIVIO le schede di questo utente con questo numero (ultime 9 cifre, come
   *  `schedaUnica`): la copia a schermo può essere vecchia o ancora in arrivo, e creare una scheda
   *  doppia è peggio che aspettare. Legge solo id e telefono, a pagine da 1000. `null` = lettura
   *  fallita (non si crea niente). Con una sola scheda torna intera, per cambiarle lo stato. */
  const schedaInArchivio = async (
    telefono: string,
  ): Promise<{ tipo: "nessuna" | "piu" } | { tipo: "una"; lead: Lead } | null> => {
    if (!user) return null;
    const righe: { id: string; phone: string }[] = [];
    for (let da = 0; da < 100_000; da += 1000) {
      const { data, error } = await tabella("crm_leads")
        .select("id, telefono:data->>telefono")
        .eq("user_id", user.id)
        .order("id", { ascending: true })
        .range(da, da + 999);
      if (error || !Array.isArray(data)) return null;
      for (const r of data as { id: string; telefono?: unknown }[])
        righe.push({ id: r.id, phone: String(r.telefono ?? "") });
      if (data.length < 1000) break;
    }
    const e = schedaUnica(righe, telefono);
    if (e.tipo !== "una") return { tipo: e.tipo };
    const { data, error } = await tabella("crm_leads")
      .select("*")
      .eq("id", e.lead.id)
      .eq("user_id", user.id)
      .limit(1);
    const intera = Array.isArray(data) ? (data[0] as Lead | undefined) : undefined;
    return error || !intera ? null : { tipo: "una", lead: intera };
  };

  /** Dalla riga di una chat SENZA scheda (30/10/2026): crea la scheda col numero (origine «WhatsApp»)
   *  e le dà lo stato scelto con `cambiaStatoLead`, quindi con le stesse finestre e lo stesso
   *  salvataggio del resto del CRM. Se la scheda non nasce lo dice e non cambia niente.
   *  ⚠️ Mai doppioni: non parte se le schede non sono ancora arrivate, e prima di creare rilegge
   *  l'archivio — se quel numero ha già una scheda, il nuovo stato va su quella. */
  /*  ── LA CORNETTA DI UN NUMERO SENZA SCHEDA (04/11/2026) ──────────────
      Segnalazione del titolare: senza scheda il conto partiva dalla seconda
      chiamata. Il tocco ora si conta sul contatto WhatsApp (subito a schermo,
      poi in archivio); `schedaDaChat` lo porta sulla scheda quando si crea. */
  /** Orario tenuto premuto nella griglia «Proponi orari» (05/11/2026): si apre la
   *  finestra dell'appuntamento già compilata. Senza scheda non si può fissare. */
  const fissaDaOrari = (scelta: SceltaOrario) => {
    const lead = attiva?.lead;
    if (!lead) {
      toast.error("Prima imposta lo stato", {
        description: "Questo numero non ha ancora una scheda: l'appuntamento va sulla scheda.",
      });
      return;
    }
    opz.apriStatoRapido(lead, "appuntamento_fissato", scelta);
  };

  const segnaChiamataNumero = (chat: ChatItem) => {
    const contatto = chat.contact;
    if (!user || chat.lead || !contatto?.id) return;
    const { chiamate } = patchChiamata({ chiamate: contatto.chiamate } as never);
    setContacts((prev) => prev.map((x) => (x.id === contatto.id ? { ...x, chiamate } : x)));
    void tabella("whatsapp_contacts")
      .update({ chiamate })
      .eq("id", contatto.id)
      .eq("user_id", user.id)
      .then(({ error }: { error?: { message?: string } | null }) => {
        if (error) toast.error("Chiamata non contata", { description: "Il conto non si è salvato." });
      });
  };

  const creaSchedaConStato = async (chat: ChatItem, newStatus: LeadStatus) => {
    if (chat.lead || chat.schedaAmbigua || inCreazione.current.has(chat.phone)) return;
    if (crmInCaricamento || leads.length === 0) {
      toast.error("Le schede si stanno ancora caricando", { description: "Riprova fra un istante." });
      return;
    }
    inCreazione.current.add(chat.phone);
    try {
      const trovata = await schedaInArchivio(chat.phone);
      if (!trovata) {
        toast.error("Non riesco a controllare le schede", { description: "Nessuna scheda creata: riprova." });
        return;
      }
      if (trovata.tipo === "piu") {
        toast.error("Più schede con questo numero", { description: "Scegli la scheda giusta, non ne creo un'altra." });
        return;
      }
      if (trovata.tipo === "una") {
        await cambiaStatoLead(trovata.lead, newStatus);
        return;
      }
      const bozza = schedaDaChat(chat);
      //  Senza nome non si crea una scheda che andrebbe in appuntamento: si avvisa il setter.
      if (STATI_CON_APPUNTAMENTO.includes(newStatus) && !haNome(bozza)) {
        toast.error("Scrivi prima il nome", {
          description: "Senza nome non fisso l'appuntamento. Crea la scheda con il nome e riprova.",
        });
        return;
      }
      const nuova = await createLead(bozza);
      if (!nuova) {
        toast.error("Scheda NON creata", { description: "Riprova fra un istante." });
        return;
      }
      await cambiaStatoLead(nuova, newStatus);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Errore nella creazione della scheda");
    } finally {
      inCreazione.current.delete(chat.phone);
    }
  };

  /** Cambio stato della chat aperta (intestazione della conversazione). */
  const cambiaStato = async (newStatus: LeadStatus) => {
    if (attiva?.lead) await cambiaStatoLead(attiva.lead, newStatus);
  };

  /** Elimina TUTTI i messaggi WA della chat corrente lato CRM (non tocca WhatsApp del destinatario). */
  const elimina = async () => {
    if (!user || !attiva) return;
    if (
      !confirm(
        `Eliminare tutti i messaggi della chat con ${attiva.phone}?\n\nQuesta azione non può essere annullata. Verrà cancellato solo lato CRM, il destinatario manterrà la sua copia su WhatsApp.`,
      )
    )
      return;
    try {
      // Cancello dai messaggi le righe in cui peer = activePhone (sia inbound che outbound).
      const { error } = await tabella("whatsapp_messages")
        .delete()
        .eq("user_id", user.id)
        .or(filtroNumero(attiva.phone));
      if (error) throw new Error(error.message);
      // Azzero il contatto, se esiste: anche l'ultimo messaggio del cliente, il «risposto» e l'ultimo messaggio salvato,
      // altrimenti una chat eliminata resterebbe in «Da rispondere» (D19).
      let azzerato = true;
      if (attiva.contact) {
        const azzera = (valori: Record<string, unknown>) =>
          tabella("whatsapp_contacts")
            .update(valori)
            .eq("user_id", user.id)
            .eq("phone_e164", attiva.phone);
        let r = await azzera({
          unread_count: 0,
          last_message_at: null,
          ultimo_in_entrata_il: null,
          risposto_il: null,
          //  p1-chat-veloce: l'anteprima salvata sul contatto sparisce con i messaggi.
          ultimo_messaggio_il: null,
          ultimo_messaggio_anteprima: null,
          ultimo_messaggio_direzione: null,
        });
        //  Colonne non ancora create: si riprova col solo set di prima.
        if (r.error && mancaColonna(r.error)) {
          r = await azzera({ unread_count: 0, last_message_at: null });
        }
        if (r.error) azzerato = false;
      }
      //  Un solo esito a schermo: o l'errore o «Chat eliminata».
      if (azzerato) toast.success("Chat eliminata");
      else toast.error("Messaggi eliminati, ma il contatto non si è azzerato: riprova");
      setActivePhone(null);
      //  I messaggi cancellati escono subito dalla pagina (la lettura a pezzi non li vede).
      const cifre = digitsOnly(attiva.phone);
      const d = datiRef.current;
      const resta = d.messaggi.filter(
        (x) => digitsOnly(x.direction === "inbound" ? x.from_number : x.to_number) !== cifre,
      );
      datiRef.current = { ...d, messaggi: resta };
      setMessages(resta);
      void reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Errore eliminazione");
    }
  };

  return {
    chats,
    daRispondere,
    visibili,
    filtri,
    setFiltri,
    ricerca,
    setRicerca,
    frasi,
    attiva,
    //  Un uuid è l'id di un contatto (T11 apre con `?chat=`), altrimenti è un telefono.
    apri: (chatIdOPhone: string) =>
      setActivePhone(contacts.find((c) => c.id === chatIdOPhone)?.phone_e164 ?? chatIdOPhone),
    messaggi: activeMessages,
    caricamento,
    aggiornatoIl,
    erroreLettura,
    aggiornando,
    aggiorna: async () => {
      if (!forzaRef.current || aggiornando) return;
      setAggiornando(true);
      try {
        await forzaRef.current();
      } finally {
        setAggiornando(false);
      }
    },
    canale,
    stato,
    bozza,
    setBozza,
    residuiBozza,
    invia,
    inviaModello,
    inviando,
    segnaFatto,
    abbina,
    elimina,
    forzaModelli,
    cambiaStato,
    cambiaStatoLead,
    creaSchedaConStato,
    segnaChiamataNumero,
    fissaDaOrari,
    hasConfig,
    ponte,
    inBlocco,
  };
}
