import { memo, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  EyeOff,
  ListChecks,
  Loader2,
  Search,
  Star,
  Wrench,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { combaciaRicerca, ordinaPerStelle } from "./cercaChat";
import { useStelle } from "./useStelle";
import { useCRM } from "@/crm/CRMContext";
import { useAuth, useConsulenteCollegato } from "@/crm/AuthContext";
import { faConsulenze } from "@/crm/permessi";
import { chiVale, consulenteDelloSchermo } from "@/crm/consulente-dentro";
import { attesaPerConsulente } from "./attesa-consulenti";
import { RigaChat, type ModoRiga } from "./RigaChat";
import { useStabile } from "./apiElenco";
import { PASSO_RIGHE, RIGHE_INIZIALI, tagliaSezioni } from "./finestraLista";
import { AzioniSelezione, TestataSelezione } from "./BarraSelezione";
import {
  commuta as commutaScelta,
  fraseEsito,
  pianoAzione,
  selezionaTutte,
  senzaDoppioni,
  sonoTutte,
  soloVisibili,
  type AzioneBlocco,
} from "./selezione";
import { AzioniMeet } from "./AzioniMeet";
import { BarraProssimoMeet } from "./BarraProssimoMeet";
import { prossimoMeet } from "./prossimo-meet";
import { BarraProssimoRicontatto } from "./BarraProssimoRicontatto";
import { prossimoRicontatto } from "./prossimo-ricontatto";
import { ordinaPerScadenza } from "./segniRiga";
import { ordinaComeWhatsapp } from "./ordineWhatsapp";
import { chatDaInstallare, saliAcconti } from "./accontiInCima";
import { LEAD_STATUS_LABEL } from "@/crm/types";
import { contaPerStato, vociConScelto } from "./perStato";
import {
  chatDaChiamare,
  delSottofiltro,
  contaSottofiltri,
  STATI_SOTTOFILTRI,
  type Sottofiltro,
} from "./daChiamare";
import {
  commuta,
  contaAccesi,
  contaGiorno,
  contaVoce,
  eAcceso,
  etichetteAccese,
  FILTRI_VUOTI,
  filtriValidi,
  passaFiltri,
  risentireDi,
  soloPillolaAccesa,
  togli,
  VOCI_RIGA,
  type CampoFiltro,
  type FiltriChat,
} from "./filtri";
import { BORDO_TASTO, Contatore, FUOCO, PannelloFiltri } from "./PannelloFiltri";
import type { ChatItem, ElencoChatProps } from "./tipi";
import {
  dividiNascosti,
  eNascosto,
  ePrioritario,
  fraseRicontattiVuoti,
  ordinaRicontatti,
  patchMostra,
  patchNascondi,
  patchPriorita,
} from "./ricontatti";
import { BarraEsitoRicontatti } from "./RigheRisentire";
import {
  descriviDataFiltro,
  eFiltroAMessaggio,
  giornoDiRoma,
  giornoUsatoSullaRiga,
  nomeGiorno,
  perGiorno,
  SEGMENTI_FILA_CORTA,
  type GiornoChat,
} from "./giorno";
import { RigaGiorno } from "./RigaGiorno";
import { TastoOrdine } from "./TastoOrdine";
import { filtroConOrdine, type VersoOrdine } from "./ordineFiltri";
import { useOrdineFiltri } from "./useFiltriChat";

/** I chip dello «Stato della chiamata» (con «Da chiamare» acceso): «Tutti» + uno per stato. */
const CHIP_SOTTOFILTRI: { v: Sottofiltro; l: string }[] = [
  { v: "tutti", l: "Tutti" },
  ...STATI_SOTTOFILTRI.map((v) => ({ v, l: LEAD_STATUS_LABEL[v] })),
];

/** La riga che scorre di lato (sul telefono col dito), uguale per le pillole principali e per i
 *  sottofiltri di «Da chiamare». La barra di scorrimento non si vede. */
const RIGA_SCORREVOLE =
  "flex overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

/** Un sottofiltro (30/10/2026): la versione leggera della pillola, solo testo con la linea sotto
 *  per quello scelto. 44 px di tocco sul telefono come le pillole, 32 dal computer. */
/** ── IL CONTATORE DELLE LINGUETTE (31/10/2026) ──────────────────────────
 *  Richiesta del titolare: «il numero dentro ogni filtro come badge, non
 *  attaccato al testo». Un tondino piccolo, grigio a riposo, del colore della
 *  linguetta quando è scelta, rosso per «Scaduti». */
const contatore = (acceso: boolean, allarme = false) =>
  cn(
    "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 t-etichetta font-semibold tabular-nums",
    allarme
      ? acceso
        ? "bg-red-700 text-white"
        : "bg-red-50 text-red-700"
      : acceso
        ? "bg-primary text-primary-foreground"
        : "bg-muted text-muted-foreground",
  );

const sottoTasto = (acceso: boolean, allarme = false) =>
  cn(
    "t-nota inline-flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-2.5 font-medium transition-colors lg:pointer-fine:h-8",
    acceso
      ? allarme
        ? "border-red-700 text-red-700"
        : "border-primary text-primary"
      : allarme
        ? "border-transparent text-red-700/80 hover:text-red-700"
        : "border-transparent text-muted-foreground hover:text-foreground",
    FUOCO,
  );

/** Il tasto di un chip: 44 px di tocco col dito, 32 dal computer col mouse. Il chip a vista
 *  (`chip`) è più basso: il resto è area da toccare, trasparente. */
const TASTO_CHIP =
  "group inline-flex items-center focus-visible:outline-none min-h-11 lg:pointer-fine:min-h-8";
/** Il chip a vista; `acceso` = i colori del secondo livello (primario chiaro). */
const chip = (acceso: boolean) =>
  cn(
    "t-nota inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-full border px-3 font-medium transition-colors lg:pointer-fine:h-7",
    "group-focus-visible:outline group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-primary",
    acceso
      ? "border-primary/40 bg-primary/10 text-[color-mix(in_oklab,var(--primary),black_25%)]"
      : `${BORDO_TASTO} bg-background text-muted-foreground group-hover:bg-muted`,
  );

/** Ogni quanto si rinfrescano «da 25 min» e simili (un solo timer per tutto l'elenco). */
const RINFRESCO_MS = 30_000;

/** L'ora «adesso», aggiornata ogni 30 secondi. */
function useAdesso(): number {
  const [adesso, setAdesso] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setAdesso(Date.now()), RINFRESCO_MS);
    return () => clearInterval(t);
  }, []);
  return adesso;
}

/** L'elenco delle chat. Con «Tutte» (la vista di partenza) è l'elenco di WhatsApp: uno solo, per ultimo
 *  messaggio. Con una coda scelta: in cima «Da rispondere», poi le altre. Riempie il contenitore che gli
 *  dà `PaginaChat`: larghezza e visibilità non sono affar suo (R12). Sul telefono è a tutta larghezza: bersagli da 44 px, testi
 *  della scala `t-*`, 16 px nella ricerca (altrimenti iOS ingrandisce la pagina).
 *
 *  ── I FILTRI A GRUPPI (30/10/2026), ESCLUSIVI (31/10/2026) ────────────────
 *  Una riga che scorre (Tutte · Da rispondere · Da chiamare · Con stelle · Sconosciuti · Clienti) e
 *  il tasto «Filtri» col pannello dei sei gruppi. Si accende UN filtro solo: toccarne un altro
 *  spegne il primo; il consulente e la ricerca restano. Le regole sono in filtri.ts. */
function ElencoChatBase({ api, onCreaScheda: creaSchedaProp }: ElencoChatProps) {
  const {
    filtri: filtriSalvati,
    setFiltri: salvaFiltri,
    ricerca,
    setRicerca,
    frasi,
    caricamento,
    attiva,
  } = api;
  //  Funzioni stabili: le righe non si ridisegnano se cambia solo la loro identità.
  const apri = useStabile(api.apri);
  const onCreaScheda = useStabile(creaSchedaProp);
  const cambiaStatoLead = useStabile(api.cambiaStatoLead);
  const creaSchedaConStato = useStabile(api.creaSchedaConStato);
  const segnaChiamataNumero = useStabile(api.segnaChiamataNumero);
  const adesso = useAdesso();
  const [pannelloAperto, setPannelloAperto] = useState(false);
  //  Le stelle (28/10/2026): ordinano sempre l'elenco, prima le tre; ora sono anche un filtro.
  const { di: stelleDi, cambia: cambiaStelle, metti: mettiStelle } = useStelle();
  //  Il sottofiltro di «Da chiamare» (28/10/2026): UN elenco, ordinato per stato. «Quando richiamare»
  //  (29/10/2026) non c'è più dal 16/11/2026: lo stesso lavoro lo fa la fila generica dei giorni
  //  (`filtri.giorno`, RigaGiorno), che da Compito 2 legge la regola giusta anche per «Da chiamare».
  const [sotto, setSotto] = useState<Sottofiltro>("tutti");
  //  Ogni cambio di filtri passa da qui (31/10/2026): se «Da chiamare» non è più acceso, il suo
  //  sotto-filtro torna a «Tutti». Così «Azzera», «Tutte», la ✕ di un'etichetta o un altro filtro non
  //  lasciano uno stato scelto di nascosto, pronto a restringere l'elenco alla prossima volta.
  const setFiltri = (f: FiltriChat) => {
    if (f.coda !== "da-chiamare") setSotto("tutti");
    salvaFiltri(f);
  };

  /*  ── IL CONSULENTE (28/10/2026) ────────────────────────────────────────
      Le chat dei lead assegnati a un consulente (`consulenteId` della scheda). Vale per TUTTE le
      sezioni, anche «Da rispondere»: è la vista di una persona, non un'etichetta — e quanti
      aspettano negli altri si dice. Fra le scelte i consulenti con almeno una chat, più quello
      scelto (anche se intanto le sue chat sono passate a un altro: il filtro non resta mai acceso
      senza vedersi). Dal 30/10 si ricorda sul dispositivo; se è stato cancellato dal CRM non vale. */
  const { consultants, updateLead: updateLeadCrm } = useCRM();
  const updateLead = useStabile(updateLeadCrm);
  const consulentiNoti = useMemo(() => new Set(consultants.map((x) => x.id)), [consultants]);
  //  «Ricontatti» (31/10/2026) mostra SOLO i lead di chi è dentro, admin compreso: `io` è il consulente
  //  che ha digitato il PIN (`""` per chi è entrato con email e password). Vedi ricontatti.ts.
  const io = useConsulenteCollegato()?.id ?? "";
  const filtri = useMemo(
    () => filtriValidi(filtriSalvati, consulentiNoti, io),
    [filtriSalvati, consulentiNoti, io],
  );
  const consulente = filtri.consulente;
  //  Il verso di «Ricontatti» e «Attesa acconto» (28/11/2026): un tasto nella fila dei giorni, ricordato
  //  per ciascun filtro. Con un altro filtro (o nessuno) non c'è tasto e l'ordine è quello di sempre.
  const { user: utenteOrdine } = useAuth();
  const { ordine, setOrdine } = useOrdineFiltri(utenteOrdine?.id);
  const filtroOrdine = filtroConOrdine(filtri);
  const verso: VersoOrdine = filtroOrdine ? ordine[filtroOrdine] : "nuovi";
  const nomeConsulente = (id: string) =>
    String(consultants.find((x) => x.id === id)?.data?.nome ?? "").trim() || "Senza nome";
  const accesi = contaAccesi(filtri);
  const cercando = ricerca.trim() !== "";
  //  «Tutte» è acceso quando nessun filtro è attivo (il consulente scelto non conta: si ricorda).
  const soloRiga = contaAccesi({ ...filtri, consulente: "" }) === 0;
  //  La fila dei giorni è corta (Compito 3, 17/11/2026) per i filtri «a messaggio» (Da rispondere,
  //  Con stelle, Sconosciuti, Clienti, Finestra, Acconto, Con scheda): Tutti/Oggi/Ieri/Più vecchi.
  const filaCorta = eFiltroAMessaggio(filtri);

  // ── Quante chat con questi filtri, e quanti numeri per ogni voce (ricerca esclusa) ────────
  //  L'ora per il filtro «giorno»: la stessa per l'elenco, per i numeri delle voci e per quelli dei segmenti.
  const adessoData = new Date(adesso);
  const passa = (c: ChatItem) => passaFiltri(c, filtri, stelleDi, adessoData);
  //  I miei ricontatti NON nascosti, senza i due filtri interni: la base dei numeri sulle loro pastiglie.
  const ricontattiMiei = filtri.ricontatti
    ? api.chats.filter(
        (c) =>
          !eNascosto(c) &&
          passaFiltri(
            c,
            { ...FILTRI_VUOTI, ricontatti: true, io: filtri.io, giorno: filtri.giorno },
            stelleDi,
            adessoData,
          ),
      )
    : [];
  //  Il numero su «Ricontatti» non conta i nascosti (31/10/2026): sono nel loro gruppo in fondo.
  const conta = (campo: CampoFiltro, valore: string | true) => {
    const n = contaVoce(api.chats, filtri, stelleDi, campo, valore, adessoData);
    if (campo !== "ricontatti") return n;
    const miei = { ...FILTRI_VUOTI, ricontatti: true, io: filtri.io };
    return n - api.chats.filter((c) => eNascosto(c) && passaFiltri(c, miei, stelleDi)).length;
  };

  // I riquadri obbediscono a ricerca e filtri. «Una chat una volta sola»: sotto.
  const trovate = api.chats.filter((c) => passa(c) && combaciaRicerca(c, ricerca, frasi));
  //  Nelle code gli acconti salgono DENTRO la sezione (30/10/2026), prima delle stelle; con «Con stelle»
  //  acceso l'ordine resta quello delle stelle, che è ciò che si sta cercando.
  const perStelle = (righe: ChatItem[]) =>
    filtri.stelle
      ? ordinaPerStelle(righe, stelleDi)
      : saliAcconti(ordinaPerStelle(righe, stelleDi));
  //  ── FINESTRA IN CHIUSURA IN CIMA (30/10/2026) ───────────────────────────
  //  Con «Si può scrivere» le chat che chiudono entro 4 ore hanno un riquadro tutto loro, sopra
  //  «Da rispondere», dalla scadenza più vicina: si scrive gratis finché si può.
  //  Escono dagli altri riquadri (una chat una volta sola). Vedi segniRiga.ts.
  //  ── «TUTTE» (30/10/2026) ────────────────────────────────────────────────
  //  Senza una coda scelta l'elenco è UNO solo, nell'ordine di WhatsApp (ordineWhatsapp.ts): niente
  //  riquadri, niente stelle in cima. Dal 31/10 anche gli sconosciuti (senza scheda) stanno IN MEZZO,
  //  all'ora del loro ultimo messaggio vero: «Tutte» è identica a WhatsApp. Per vederli a parte c'è
  //  la pastiglia «Sconosciuti». Restano sopra l'elenco, per richiesta esplicita, solo la barra del
  //  prossimo meet (il blocco «Acconto, da installare» solo col filtro «Acconto», dal 31/10). Per questo anche il riquadro «Finestra in chiusura» (che è una
  //  sezione) esce: con «Si può scrivere» la riga ha comunque il suo bollino.
  const tutte = filtri.coda === null;
  //  ── ACCONTO, DA INSTALLARE IN CIMA (30/10/2026) ────────────────────────
  //  In «Tutte», sotto la barra del prossimo meet, un blocco richiudibile con le chat di chi ha
  //  lasciato l'acconto e non ha ancora la posa fatta: l'acconto più vecchio per primo, e chi ha
  //  «Anticipa» acceso prima di tutti. Non si ripetono sotto. Il resto dell'elenco resta l'ordine
  //  di WhatsApp. Nelle altre viste niente blocco (i numeri devono restare quelli dei pulsanti):
  //  lì gli acconti salgono dentro la sezione. Le regole sono in accontiInCima.ts.
  //  Dal 31/10/2026 (richiesta del titolare): «Tutte» identica a WhatsApp, SENZA il blocco in cima;
  //  il blocco «Acconto, da installare» compare solo dentro il suo filtro «Acconto».
  const daInstallareTutte = tutte && filtri.acconto ? chatDaInstallare(trovate) : [];
  const inBloccoTel = new Set(daInstallareTutte.map((c) => c.phone));
  const [apertoAcconti, setApertoAcconti] = useState(true);
  //  «Ricontatti»: in cima i lead in priorità, poi dal lead arrivato più di recente (ricontatti.ts), non WhatsApp.
  //  I lead nascosti (icona sulla riga) escono dall'elenco e vanno nel gruppo «Nascosti» in fondo; il
  //  gruppo parte chiuso. Restano dentro i filtri (esito, data, ricerca) come gli altri.
  const { visibili: ricPrincipali, nascosti: ricNascosti } =
    tutte && filtri.ricontatti
      ? dividiNascosti(ordinaRicontatti(trovate, verso))
      : { visibili: [], nascosti: [] };
  const [apertoNascosti, setApertoNascosti] = useState(false);
  const elencoTutte = !tutte
    ? []
    : filtri.ricontatti
      ? ricPrincipali
      : ordinaComeWhatsapp(
          trovate.filter((c) => !inBloccoTel.has(c.phone)),
          verso,
        );
  //  Quante chat si vedono davvero: in «Ricontatti» i nascosti stanno a parte e non si contano qui.
  const nTrovate = trovate.length - ricNascosti.length;
  const inScadenza =
    filtri.coda !== null && filtri.finestra === "aperta" ? ordinaPerScadenza(trovate, adesso) : [];
  const inScadenzaTel = new Set(inScadenza.map((c) => c.phone));
  const fuoriScadenza = trovate.filter((c) => !inScadenzaTel.has(c.phone));

  const inAttesa = perStelle(fuoriScadenza.filter((c) => c.daRispondere?.attesa));
  //  Chi aspetta e non è di questo consulente (ma passa il resto): si dice, non si nasconde nel silenzio.
  //  Le chat che aspettano con tutti i filtri TRANNE il consulente: la base di «Tutti» e dei tasti
  //  per consulente sopra «Da rispondere» (03/12/2026, attesa-consulenti.ts).
  const attesaTutti = api.chats.filter(
    (c) =>
      c.daRispondere?.attesa &&
      !inScadenzaTel.has(c.phone) &&
      combaciaRicerca(c, ricerca, frasi) &&
      passaFiltri(c, { ...filtri, consulente: "" }, stelleDi, adessoData),
  );
  const nascostiInAttesa = consulente ? attesaTutti.length - inAttesa.length : 0;
  // Una chat una volta sola: se sta fra quelle che aspettano, non si ripete fra le altre.
  const altre = perStelle(fuoriScadenza.filter((c) => !c.daRispondere?.attesa));

  //  ── «DA CHIAMARE» CON I SOTTOFILTRI (28/10/2026) ──────────────────────
  //  Con «Da chiamare» acceso NON ci sono riquadri: un elenco solo, ordinato per stato (non
  //  risponde, segreteria…) e dentro ogni stato dal cambio più vecchio. I chip scelgono uno stato
  //  solo; quelli a zero spariscono. Ora ubbidisce anche agli altri gruppi (30/10/2026).
  //  Il giorno di Roma (16/11/2026, D6 dell'analisi), non quello dell'orologio del dispositivo: lo
  //  stesso «oggi» della fila dei giorni (giorno.ts), della barra del prossimo meet, di quella del
  //  prossimo ricontatto e della pastiglia del richiamo sulla riga.
  const oggi = giornoDiRoma(new Date(adesso));
  //  `trovate` ha già applicato `filtri.giorno` (anche qui, via `passaFiltri`/`passaGiorno`: dal
  //  Compito 2 «Da chiamare» legge la stessa regola di ogni altro filtro). «Quando richiamare»
  //  (29/10/2026, tolto il 16/11/2026) non serve più: lo stesso lavoro lo fa la fila generica dei
  //  giorni (RigaGiorno), con un solo conteggio invece di due diversi (D2/D3 dell'analisi).
  const daChiamareTutte = filtri.coda === "da-chiamare" ? trovate : [];
  const conti = contaSottofiltri(daChiamareTutte);
  //  Un chip scelto che nel frattempo si svuota (stato cambiato dalla riga) torna a «Tutti».
  const sottoAttivo: Sottofiltro = sotto === "tutti" || conti[sotto] > 0 ? sotto : "tutti";
  const elencoDaChiamare = chatDaChiamare(daChiamareTutte, sottoAttivo);

  /*  ── SELEZIONE TENENDO PREMUTO (30/10/2026) ───────────────────────────────
      Le chat «visibili» sono quelle che l'elenco mostra ORA, riquadri compresi: «Seleziona tutto» e le azioni valgono per loro, mai per chat nascoste
      da un filtro cambiato dopo. Le regole stanno in selezione.ts. */
  const [inSel, setInSel] = useState(false);
  const [scelte, setScelte] = useState<Set<string>>(() => new Set());
  //  Le righe in memoria non rivedono `scelte`: il tocco legge sempre quella di adesso.
  const scelteRef = useRef(scelte);
  scelteRef.current = scelte;
  const [inCorso, setInCorso] = useState<AzioneBlocco | null>(null);
  const blocco = api.inBlocco;
  const mostrate = senzaDoppioni(
    filtri.coda === "da-chiamare"
      ? elencoDaChiamare
      : filtri.ricontatti
        ? [...ricPrincipali, ...(apertoNascosti ? ricNascosti : [])]
        : [...inScadenza, ...inAttesa, ...altre],
  );
  //  ── SI DISEGNANO LE PRIME RIGHE (p1-chat-veloce, 30/10/2026) ─────────────────
  //  Con 2.000+ chat le righe nella pagina erano 95.000 nodi: ora ne bastano 40, e altre 40 a ogni
  //  discesa verso il fondo. I numeri, «Seleziona tutto» e `mostrate` restano sugli elenchi interi.
  const [visti, setVisti] = useState(RIGHE_INIZIALI);
  const chiaveVista = JSON.stringify([filtri, ricerca, sottoAttivo]);
  const [chiavePrec, setChiavePrec] = useState(chiaveVista);
  if (chiavePrec !== chiaveVista) {
    setChiavePrec(chiaveVista);
    setVisti(RIGHE_INIZIALI);
  }
  const tutteVis = elencoTutte.slice(0, visti);
  const [inScadenzaVis, inAttesaVis, altreVis] = tagliaSezioni(visti, inScadenza, inAttesa, altre);
  const elencoDaChiamareVis = elencoDaChiamare.slice(0, visti);
  const fondoRef = useRef<HTMLDivElement>(null);
  const daDisegnare = mostrate.length;
  useEffect(() => {
    const fondo = fondoRef.current;
    if (!fondo || visti >= daDisegnare) return;
    //  shortcut: senza IntersectionObserver (browser molto vecchi) si disegna tutto come prima.
    if (typeof IntersectionObserver === "undefined") {
      setVisti(daDisegnare);
      return;
    }
    const o = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) setVisti((v) => v + PASSO_RIGHE);
      },
      { root: fondo.parentElement, rootMargin: "800px" },
    );
    o.observe(fondo);
    return () => o.disconnect();
  }, [visti, daDisegnare]);

  const scelteVisibili = inSel ? soloVisibili(scelte, mostrate) : [];
  const esciDallaSelezione = () => {
    setInSel(false);
    setScelte(new Set());
  };
  //  Esc esce, come «Annulla».
  useEffect(() => {
    if (!inSel) return;
    const alTasto = (e: KeyboardEvent) => {
      if (e.key === "Escape") esciDallaSelezione();
    };
    window.addEventListener("keydown", alTasto);
    return () => window.removeEventListener("keydown", alTasto);
  }, [inSel]);

  const esegui = async (azione: AzioneBlocco) => {
    if (!blocco || inCorso) return;
    const piano = pianoAzione(
      azione,
      scelteVisibili.map((c) => ({
        phone: c.phone,
        unread: c.contact?.unread_count ?? 0,
        haContatto: c.contact !== null,
        inAttesa: c.daRispondere?.attesa === true,
        stelle: stelleDi(c.phone),
      })),
      attiva?.phone ?? null,
    );
    //  «Fatto» non si disfa: su più chat si chiede prima (come «Elimina»).
    if (
      azione === "fatto" &&
      piano.fare.length > 1 &&
      !confirm(
        `Segnare «Fatto» su ${piano.fare.length} chat?\n\nEscono da «Da rispondere» senza mandare nulla ai clienti.`,
      )
    )
      return;
    setInCorso(azione);
    let fatte = 0;
    let rimaste: string[] = [];
    let manca = false;
    try {
      if (piano.fare.length > 0) {
        if (azione === "osservazione") {
          const ok = await mettiStelle(piano.fare, 1).catch(() => false);
          if (ok) fatte = piano.fare.length;
          else rimaste = piano.fare;
        } else {
          const r = await (
            azione === "letto"
              ? blocco.segnaLetto
              : azione === "da-leggere"
                ? blocco.segnaDaLeggere
                : blocco.segnaFatto
          )(piano.fare);
          fatte = r.riuscite.length;
          rimaste = r.fallite;
          manca = r.manca === true;
        }
      }
    } catch {
      //  Un guasto imprevisto non deve sembrare un successo: tutte le chat da fare restano da fare.
      fatte = 0;
      rimaste = piano.fare;
    } finally {
      setInCorso(null);
    }
    if (manca) toast.error("Manca l'aggiornamento del database: avvisa il titolare");
    else {
      const esito = fraseEsito(azione, {
        fatte,
        gia: piano.gia.length,
        saltate: piano.saltate.length,
        fallite: rimaste.length,
        motivoSaltate: piano.saltate[0]?.motivo,
      });
      if (esito.tipo === "ok") toast.success(esito.testo);
      else if (esito.tipo === "niente") toast.info(esito.testo);
      else if (esito.tipo === "parziale") toast.warning(esito.testo);
      else toast.error(esito.testo);
    }
    //  Se qualcuna non è riuscita restano scelte solo quelle: riprovare è un tocco.
    if (rimaste.length > 0) setScelte(new Set(rimaste));
    else esciDallaSelezione();
  };

  // ── Le voci del pannello che cambiano con i dati ──────────────────────────────────────────
  //  «Altri stati»: gli stati con almeno una chat (con gli altri filtri accesi), più quello scelto.
  const stati = contaPerStato(
    api.chats.filter((c) =>
      passaFiltri(c, { ...FILTRI_VUOTI, consulente: filtri.consulente }, stelleDi),
    ),
  );
  const altriStati = vociConScelto(stati.voci, filtri.fase ?? "").map((v) => ({
    stato: v.stato,
    nome: v.etichetta,
    n: conta("fase", `stato:${v.stato}`),
  }));
  //  Consulenti: quelli con almeno una chat, più lo scelto.
  const conChat = new Set(api.chats.map((c) => c.lead?.data?.consulenteId).filter(Boolean));
  const consulenti = consultants
    .filter((x) => conChat.has(x.id) || x.id === consulente)
    .map((x) => ({ id: x.id, nome: nomeConsulente(x.id), n: conta("consulente", x.id) }))
    .sort((a, b) => a.nome.localeCompare(b.nome));

  const tastiAttesa = attesaPerConsulente(attesaTutti, consulenti, consulente);

  const etichette = etichetteAccese(filtri, nomeConsulente);
  const azzera = () => setFiltri(FILTRI_VUOTI);

  /*  ── IL PROSSIMO MEET IN CIMA (30/10/2026) ──────────────────────────────
      Fra le chat che passano filtri e ricerca (con il filtro consulente è il prossimo meet di quella
      persona). Sta in una barra incollata sopra tutte le sezioni e NON esce dalla sua sezione: i
      numeri di «Da rispondere» devono restare quelli del pulsante, e una chat che sparisce da lì
      sembrerebbe già risposta. In sezione la riga ha solo il segno viola. Si aggiorna col timer. */
  //  In «Da chiamare» si guarda l'elenco mostrato: mai un meet la cui riga non c'è.
  //  Chi è dentro (31/10/2026): il consulente vede solo il SUO prossimo meet, non quelli degli altri;
  //  il titolare (senza consulente collegato) quello di tutti, com'era. Regole: consulente-dentro.ts.
  const meSteso = useConsulenteCollegato();
  const { accesso } = useAuth();
  const soloDi = chiVale(
    consulenteDelloSchermo({
      collegatoId: meSteso?.id,
      admin: accesso.ruolo === "admin",
      faConsulenze: faConsulenze(accesso.puo),
    }),
    //  Col PIN la barra mostra SEMPRE il meet di chi ha messo il PIN, anche se il filtro
    //  «Consulente» delle chat (che si ricorda) è su un altro (31/10/2026, computer in sede).
    meSteso?.id ? null : filtri.consulente || null,
  );
  const meet = prossimoMeet(
    filtri.coda === "da-chiamare" ? elencoDaChiamare : trovate,
    oggi,
    adesso,
    consultants,
    soloDi,
  );
  //  Il prossimo ricontatto con l'ora concordata (11/11/2026): da TUTTE le chat, non solo quelle che
  //  i filtri mostrano («comunque promemoria sopra»), tranne i lead nascosti. Regole: prossimo-ricontatto.ts.
  const ricontatto = prossimoRicontatto(
    api.chats.filter((c) => !eNascosto(c)),
    oggi,
    adesso,
    consultants,
    soloDi,
  );

  //  Nasconde (o, `nascondere = false`, rimette) un lead dai ricontatti: due campi sulla scheda, vale su
  //  tutti i dispositivi. Con «Annulla» nel messaggio: un tocco sbagliato si disfa subito.
  const nascondi = async (c: ChatItem, nascondere: boolean) => {
    const lead = c.lead;
    if (!lead) return;
    const prima = lead.data.ricontattoPrioritaIl;
    const ok = await updateLead(lead.id, nascondere ? patchNascondi(c) : patchMostra());
    if (!ok) {
      toast.error(nascondere ? "Lead NON nascosto" : "Lead NON rimesso", {
        description: "La scheda è rimasta com'era. Riprova.",
      });
      return;
    }
    if (nascondere)
      toast("Nascosto dai ricontatti", {
        description: prima
          ? "Lo trovi in fondo, in «Nascosti». Non è più in priorità."
          : "Lo trovi in fondo, in «Nascosti».",
        //  «Annulla» rimette anche la priorità che aveva (nascondere la toglie).
        action: { label: "Annulla", onClick: () => void updateLead(lead.id, patchMostra(prima)) },
      });
  };

  //  Mette (o toglie) la priorità: un campo sulla scheda, con «Annulla» come il nascondi. Non si chiede
  //  conferma: un tocco sbagliato si disfa dal messaggio.
  const priorita = async (c: ChatItem, metti: boolean) => {
    const lead = c.lead;
    if (!lead) return;
    const prima = lead.data.ricontattoPrioritaIl;
    const ok = await updateLead(lead.id, patchPriorita(metti));
    if (!ok) {
      toast.error(metti ? "Priorità NON messa" : "Priorità NON tolta", {
        description: "La scheda è rimasta com'era. Riprova.",
      });
      return;
    }
    toast(metti ? "In priorità" : "Priorità tolta", {
      description: metti
        ? "Resta fisso in cima ai ricontatti."
        : "Torna al suo posto, dal più recente.",
      action: {
        label: "Annulla",
        onClick: () =>
          void updateLead(lead.id, prima ? { ricontattoPrioritaIl: prima } : patchPriorita(false)),
      },
    });
  };

  const riga = (
    c: ChatItem,
    modo: ModoRiga,
    mostraFinestra = filtri.finestra !== null,
    nascosto = false,
  ) => (
    <RigaChat
      comeWhatsapp={tutte}
      giornoUsato={(filtri.giorno && giornoUsatoSullaRiga(c, filtri)) || undefined}
      frase={cercando ? frasi?.get(c.phone) : undefined}
      risentire={filtri.ricontatti}
      nascosto={nascosto}
      onNascondi={filtri.ricontatti && c.lead ? () => void nascondi(c, !nascosto) : undefined}
      prioritario={ePrioritario(c)}
      onPriorita={
        filtri.ricontatti && c.lead && !nascosto
          ? () => void priorita(c, !ePrioritario(c))
          : undefined
      }
      prossimoMeet={meet?.chat.phone === c.phone}
      mostraFinestra={mostraFinestra}
      key={c.phone}
      chat={c}
      modo={modo}
      attiva={attiva?.phone === c.phone}
      adesso={adesso}
      onApri={() => apri(c.phone)}
      onCreaScheda={() => onCreaScheda(c)}
      stelle={stelleDi(c.phone)}
      onStelle={() => cambiaStelle(c.phone)}
      onCambiaStato={(lead, stato) => void cambiaStatoLead(lead, stato)}
      onCreaSchedaConStato={(stato) => void creaSchedaConStato(c, stato)}
      onChiamaSenzaScheda={() => segnaChiamataNumero(c)}
      selezione={
        blocco
          ? {
              attiva: inSel,
              scelta: inSel && scelte.has(c.phone),
              onInizia: () => {
                setInSel(true);
                setScelte(new Set([c.phone]));
              },
              onTocca: () => {
                const nuove = commutaScelta(scelteRef.current, c.phone);
                if (nuove.size === 0) esciDallaSelezione();
                else setScelte(nuove);
              },
            }
          : undefined
      }
    />
  );

  //  ── L'ELENCO A GRUPPI PER GIORNO (Compito 1, 17/11/2026) ────────────────────────────────────
  //  Con «Da chiamare» o «Ricontatti» e il giorno su «Tutti», l'elenco si divide in sezioni (Scaduti ·
  //  Ieri · Oggi · Domani · Prossimi giorni · Senza data), nello stesso ordine della fila dei giorni
  //  sopra: `perGiorno` (giorno.ts) raggruppa, SENZA riordinare, l'elenco che si vedrebbe comunque
  //  (per stato in «Da chiamare», per priorità e arrivo in «Ricontatti»). Con un giorno scelto resta
  //  una sezione sola, come oggi, senza intestazione: niente da raggruppare (l'elenco è già filtrato
  //  a quel giorno). Il caricamento a pezzi (`visti`) si applica qui, sull'elenco già raggruppato e
  //  appiattito, con lo stesso `tagliaSezioni` di sopra.
  const gruppoGiorni = filtri.giorno === "" && (filtri.coda === "da-chiamare" || filtri.ricontatti);
  const tagliaGruppi = (
    gruppi: { giorno: GiornoChat; chats: ChatItem[] }[],
  ): { giorno: GiornoChat; totale: number; chats: ChatItem[] }[] => {
    const tagliate = tagliaSezioni(visti, ...gruppi.map((g) => g.chats));
    return gruppi
      .map((g, i) => ({ giorno: g.giorno, totale: g.chats.length, chats: tagliate[i] }))
      .filter((g) => g.chats.length > 0);
  };
  const gruppiDaChiamareVis =
    gruppoGiorni && filtri.coda === "da-chiamare"
      ? tagliaGruppi(perGiorno(elencoDaChiamare, filtri, adessoData))
      : [];
  const gruppiRicontattiVis =
    gruppoGiorni && filtri.ricontatti
      ? tagliaGruppi(perGiorno(ricPrincipali, filtri, adessoData))
      : [];
  const sezioneGiorno = (
    g: { giorno: GiornoChat; totale: number; chats: ChatItem[] },
    mostraFinestra?: boolean,
  ) => (
    <section key={g.giorno} aria-labelledby={`titolo-giorno-${g.giorno}`}>
      <h2
        id={`titolo-giorno-${g.giorno}`}
        className="t-nota flex items-center gap-1.5 border-b border-border bg-muted/30 px-3 py-1.5 font-semibold text-muted-foreground md:px-2"
      >
        {nomeGiorno(g.giorno)}
        <span className="tabular-nums font-normal">({g.totale})</span>
      </h2>
      {/*  Revisione (17/11/2026): lo stesso aria-label della vista piatta, così chi usa lo screen
          reader ritrova la spiegazione dell'ordinamento anche a gruppi. */}
      <ul
        aria-label={
          filtri.coda === "da-chiamare"
            ? "Chat da chiamare, per stato"
            : verso === "vecchi"
              ? "Ricontatti, dal lead più vecchio; in cima quelli in priorità"
              : "Ricontatti, dal lead più recente; in cima quelli in priorità"
        }
      >
        {g.chats.map((c) => riga(c, c.daRispondere?.attesa ? "attesa" : "normale", mostraFinestra))}
      </ul>
    </section>
  );

  /** Tutto l'elenco è vuoto: si dice perché e, con dei filtri accesi, c'è il tasto per toglierli. */
  const vuoto = (
    <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      <p className="t-nota text-muted-foreground">
        {filtri.ricontatti
          ? fraseRicontattiVuoti(io, cercando)
          : filtri.coda === "da-chiamare" && accesi === 1 && !cercando
            ? "Nessuno da chiamare: tutto in ordine"
            : accesi > 0
              ? "Nessuna chat con questi filtri"
              : cercando
                ? "Nessuna chat trovata"
                : "Nessuna chat"}
      </p>
      {accesi > 0 && (
        <button
          type="button"
          onClick={azzera}
          className={cn(
            "t-corpo inline-flex items-center rounded-md border bg-background px-3 font-medium hover:bg-muted",
            BORDO_TASTO,
            "h-11 lg:pointer-fine:h-8",
            FUOCO,
          )}
        >
          Azzera filtri
        </button>
      )}
    </div>
  );

  return (
    <aside className="flex h-full w-full flex-col border-r border-border bg-card">
      {inSel ? (
        <TestataSelezione
          quante={scelteVisibili.length}
          tutte={sonoTutte(scelte, mostrate)}
          occupata={inCorso !== null}
          onTutte={() =>
            setScelte(sonoTutte(scelte, mostrate) ? new Set() : selezionaTutte(mostrate))
          }
          onAnnulla={esciDallaSelezione}
        />
      ) : (
        <div className="flex items-center justify-between gap-2 px-3 pb-1 pt-3 md:px-2 md:py-2.5">
          {/*  Il titolo dice cosa si sta guardando: con nessun filtro, tutte. */}
          <p className="t-riga font-semibold text-foreground">
            {accesi > 0 ? "Chat filtrate" : "Tutte le chat"}
            {!caricamento && (
              <span className="tabular-nums text-muted-foreground">
                {" · "}
                {accesi > 0 ? nTrovate : api.chats.length}
              </span>
            )}
          </p>
          {/*  Per chi non usa la pressione lunga (tastiera, mouse): accende la selezione senza scegliere. */}
          {blocco && (
            <button
              type="button"
              onClick={() => setInSel(true)}
              className="t-corpo -my-2 inline-flex h-11 items-center gap-1.5 rounded-md px-3 font-medium text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:pointer-fine:my-0 lg:pointer-fine:h-8 lg:pointer-fine:px-2"
            >
              <ListChecks aria-hidden="true" className="h-4 w-4" />
              Seleziona
            </button>
          )}
        </div>
      )}

      <div className="flex items-center gap-2 px-3 pb-2 md:px-2">
        <div className="relative min-w-0 flex-1">
          <Search
            aria-hidden="true"
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground lg:pointer-fine:left-2.5 lg:pointer-fine:h-3.5 lg:pointer-fine:w-3.5"
          />
          <Input
            type="search"
            value={ricerca}
            onChange={(e) => setRicerca(e.target.value)}
            placeholder="Cerca nome, numero o frase…"
            aria-label="Cerca nome, numero o una frase nei messaggi"
            className="h-11 bg-background pl-9 text-base focus-visible:ring-2 focus-visible:ring-primary md:text-base lg:pointer-fine:h-8 lg:pointer-fine:pl-8 lg:pointer-fine:text-[13px]"
          />
        </div>
        <PannelloFiltri
          filtri={filtri}
          onCambia={setFiltri}
          conta={conta}
          altriStati={altriStati}
          consulenti={consulenti}
          mostra={nTrovate}
          aperto={pannelloAperto}
          onApri={setPannelloAperto}
        />
      </div>

      {/*  ── LA RIGA DEI FILTRI RAPIDI (30/10/2026) ──────────────────────────
          Una riga sola che scorre di lato (sul telefono si scorre col dito), nell'ordine d'uso:
          Tutte · Da rispondere · Da chiamare · Con stelle · Sconosciuti. Tasti alti 44 px, nomi corti.
          Acceso = pieno primario E `aria-pressed` (il colore non basta da solo). Il numero è quello
          che vedrai se tocchi. «Tutte» spegne i filtri ma non il consulente, che si ricorda. */}
      <div
        role="group"
        aria-label="Filtri rapidi"
        className={cn(RIGA_SCORREVOLE, "gap-2 px-3 pb-2 md:px-2")}
      >
        <button
          type="button"
          aria-pressed={soloRiga}
          onClick={() => setFiltri({ ...FILTRI_VUOTI, consulente: filtri.consulente })}
          className={cn(
            "t-corpo flex h-11 shrink-0 items-center rounded-lg border px-3 font-medium transition-colors lg:pointer-fine:h-8",
            soloRiga
              ? "border-primary bg-primary text-primary-foreground"
              : `${BORDO_TASTO} bg-background text-foreground hover:bg-muted`,
            FUOCO,
          )}
        >
          Tutte
        </button>
        {VOCI_RIGA.map((v) => {
          const acceso = eAcceso(filtri, v.campo, v.valore);
          return (
            <button
              key={`${v.campo}:${String(v.valore)}`}
              type="button"
              aria-pressed={acceso}
              //  Un filtro rapido alla volta (titolare, 31/10): toccarne uno spegne gli altri; ritoccarlo
              //  torna a «Tutte». Il consulente scelto nel pannello resta.
              onClick={() =>
                setFiltri(
                  acceso
                    ? { ...FILTRI_VUOTI, consulente: filtri.consulente }
                    : commuta(
                        { ...FILTRI_VUOTI, consulente: filtri.consulente },
                        v.campo,
                        v.valore,
                      ),
                )
              }
              className={cn(
                "t-corpo flex h-11 shrink-0 items-center gap-1.5 rounded-lg border px-3 font-medium transition-colors lg:pointer-fine:h-8",
                acceso
                  ? "border-primary bg-primary text-primary-foreground"
                  : `${BORDO_TASTO} bg-background text-foreground hover:bg-muted`,
                FUOCO,
              )}
            >
              {v.campo === "stelle" && (
                <Star
                  aria-hidden="true"
                  className={cn(
                    "h-3.5 w-3.5 shrink-0",
                    acceso ? "text-amber-300" : "text-amber-600",
                  )}
                />
              )}
              <span className="whitespace-nowrap">{v.nome}</span>
              <Contatore
                n={conta(v.campo, v.valore)}
                acceso={acceso}
                urgente={v.valore === "da-rispondere"}
              />
            </button>
          );
        })}
      </div>

      {/*  Il riepilogo: mai un filtro acceso che non si vede. Ogni etichetta si toglie con la sua ✕.
          Compito 4 (17/11/2026): se l'unico acceso è una pillola della riga, niente fascia — il
          numero sta già nel titolo, e la pillola si spegne da sola ritoccandola o con «Tutte». */}
      {accesi > 0 && !soloPillolaAccesa(filtri) && (
        <div className="flex flex-wrap items-center gap-x-2 border-t border-border px-3 md:px-2">
          <p className="t-nota tabular-nums text-muted-foreground">
            {nTrovate} di {api.chats.length} chat
          </p>
          <button
            type="button"
            onClick={azzera}
            className={cn(
              "t-nota inline-flex items-center rounded-md px-1 font-medium text-primary underline-offset-2 hover:underline",
              "min-h-11 lg:pointer-fine:min-h-8",
              FUOCO,
            )}
          >
            Azzera
          </button>
          {etichette.map((e) => (
            <button
              key={e.campo}
              type="button"
              aria-label={`Togli il filtro ${e.etichetta}`}
              onClick={() => setFiltri(togli(filtri, e.campo))}
              className={TASTO_CHIP}
            >
              <span className={chip(true)}>
                {e.etichetta}
                <X aria-hidden="true" className="h-3 w-3 shrink-0" />
              </span>
            </button>
          ))}
        </div>
      )}

      {/*  Sotto «Da chiamare» (30/10/2026): lo stato della chiamata. «Quando richiamare» (tolto il
          16/11/2026) non c'è più come riga sua: la fila generica dei giorni, subito sotto (Compito 2
          del 17/11/2026: è salita qui, ferma, fuori dall'area che scorre), fa lo stesso lavoro con lo
          stesso nome di ogni altro filtro. Riga che scorre di lato come le pillole sopra, ma più
          leggera (solo testo, linea sotto quella scelta). I numeri sono quelli che vedrai toccando. */}
      {filtri.coda === "da-chiamare" && (
        <div className="border-y border-border bg-muted/30 px-3 md:px-2">
          <div
            role="group"
            aria-label="Stato della chiamata"
            className={cn(RIGA_SCORREVOLE, "gap-1")}
          >
            {CHIP_SOTTOFILTRI.filter((x) => x.v === "tutti" || conti[x.v] > 0).map((x) => (
              <button
                key={x.v}
                type="button"
                aria-pressed={sottoAttivo === x.v}
                onClick={() => setSotto(x.v)}
                className={sottoTasto(sottoAttivo === x.v)}
              >
                {x.l}
                <span className={contatore(sottoAttivo === x.v)}>{conti[x.v]}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/*  I giorni (09/11/2026, rifatto il 16/11/2026, salito qui il 17/11/2026 — Compito 2: subito
          sotto le pillole, e sotto «Stato della chiamata» in «Da chiamare», fermo mentre l'elenco
          sotto scorre). Dentro «Ricontatti» sta sotto la barra dell'Esito (che resta incollata in
          cima all'elenco, qui sotto) e i due filtri si sommano: la vecchia riga «Con data/Senza data»
          (D4 dell'analisi) non c'è più, «Senza data» è un segmento di questa fila come per ogni altro
          filtro. I nascosti di «Ricontatti» non si contano, come sul tasto. Compito 3: i filtri «a
          messaggio» hanno la fila corta (Tutti/Oggi/Ieri/Più vecchi), gli altri la fila completa.
          Revisione (17/11/2026): con una ricerca attiva, la base si filtra anche con `combaciaRicerca`
          (`combaciaRicerca(c, "")` vale sempre vero, quindi senza ricerca non cambia niente) — senza
          questo i numeri della fila divergevano da quelli delle sezioni raggruppate, che la ricerca
          la vedono già (`trovate`). Seconda revisione (17/11/2026, titolare dal telefono): la fila non
          scorre più di lato (tagliava «Prossimi giorni»/«Senza data» a 375 px); l'etichetta è
          «Scadenza:» per i filtri a richiamo (RigaGiorno.tsx). */}
      {!caricamento && !soloRiga && (
        <RigaGiorno
          valore={filtri.giorno}
          data={descriviDataFiltro(filtri)}
          etichetta={filaCorta ? "Ultimo messaggio:" : "Scadenza:"}
          segmenti={filaCorta ? SEGMENTI_FILA_CORTA : undefined}
          conta={(g) =>
            contaGiorno(
              (filtri.ricontatti
                ? api.chats.filter((c) => !eNascosto(c))
                : filtri.coda === "da-chiamare"
                  ? //  In «Da chiamare» con un chip acceso (revisione 16/11/2026) contano solo le
                    //  chat di quel chip, come l'elenco (`chatDaChiamare(…, sottoAttivo)`).
                    delSottofiltro(api.chats, sottoAttivo)
                  : api.chats
              ).filter((c) => combaciaRicerca(c, ricerca, frasi)),
              filtri,
              stelleDi,
              adessoData,
              g,
            )
          }
          onCambia={(giorno) => setFiltri({ ...filtri, giorno })}
          fine={
            filtroOrdine && (
              <TastoOrdine
                verso={verso}
                onCambia={(v) => setOrdine({ ...ordine, [filtroOrdine]: v })}
              />
            )
          }
        />
      )}

      {/*  Per chi usa lo screen reader: a ogni cambio, quante chat si vedono. */}
      <div role="status" aria-live="polite" className="sr-only">
        {caricamento ? "" : `${nTrovate} chat`}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-border">
        {/*  In cima, incollato: la barra dei filtri di «Ricontatti» (31/10/2026, sempre chiusa all'ingresso: si
            monta solo qui) e sotto il prossimo meet. Un blocco solo, così non si sovrappongono. */}
        {!caricamento && (filtri.ricontatti || meet || ricontatto) && (
          <div className="sticky top-0 z-10">
            {filtri.ricontatti && (
              <BarraEsitoRicontatti
                chats={ricontattiMiei}
                valore={risentireDi(filtri)}
                onCambia={(r) => setFiltri({ ...filtri, rEsito: r.esito })}
              />
            )}
            {meet && (
              <>
                <BarraProssimoMeet meet={meet} onApri={() => apri(meet.chat.phone)} />
                <AzioniMeet key={meet.chat.phone} meet={meet} onCambiaStato={cambiaStatoLead} />
              </>
            )}
            {ricontatto && (
              <BarraProssimoRicontatto
                ricontatto={ricontatto}
                onApri={() => apri(ricontatto.chat.phone)}
              />
            )}
          </div>
        )}
        {caricamento ? (
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center text-xs text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Caricamento chat…
          </div>
        ) : trovate.length === 0 ? (
          vuoto
        ) : filtri.coda === "da-chiamare" ? (
          elencoDaChiamare.length === 0 ? (
            vuoto
          ) : gruppoGiorni ? (
            <>{gruppiDaChiamareVis.map((g) => sezioneGiorno(g, true))}</>
          ) : (
            <ul aria-label="Chat da chiamare, per stato">
              {elencoDaChiamareVis.map((c) => riga(c, "normale", true))}
            </ul>
          )
        ) : tutte ? (
          <>
            {daInstallareTutte.length > 0 && (
              <section aria-labelledby="titolo-da-installare">
                <h2
                  id="titolo-da-installare"
                  className="border-b border-violet-200 bg-violet-50/70"
                >
                  <button
                    type="button"
                    aria-expanded={apertoAcconti}
                    aria-controls="elenco-da-installare"
                    onClick={() => setApertoAcconti(!apertoAcconti)}
                    className={cn(
                      "t-corpo flex min-h-11 w-full items-center gap-2 px-3 text-left font-semibold text-foreground lg:pointer-fine:min-h-8",
                      FUOCO,
                    )}
                  >
                    <Wrench aria-hidden="true" className="h-4 w-4 shrink-0 text-violet-700" />
                    <span className="min-w-0 flex-1 truncate">
                      Acconto, da installare ({daInstallareTutte.length})
                      <span className="t-nota ml-2 font-normal text-muted-foreground">
                        il più vecchio in alto
                      </span>
                    </span>
                    <ChevronDown
                      aria-hidden="true"
                      className={cn(
                        "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
                        apertoAcconti && "rotate-180",
                      )}
                    />
                  </button>
                </h2>
                {apertoAcconti && (
                  <ul id="elenco-da-installare">
                    {daInstallareTutte.map((c) =>
                      riga(c, c.daRispondere?.attesa ? "attesa" : "normale"),
                    )}
                  </ul>
                )}
              </section>
            )}
            {filtri.ricontatti && ricPrincipali.length === 0 && (
              <p className="t-nota border-b border-border px-3 py-3 text-muted-foreground">
                Tutti i ricontatti sono nascosti: aprili qui sotto.
              </p>
            )}
            {filtri.ricontatti && gruppoGiorni ? (
              <>{gruppiRicontattiVis.map((g) => sezioneGiorno(g))}</>
            ) : (
              <ul
                aria-label={
                  filtri.ricontatti
                    ? verso === "vecchi"
                      ? "Ricontatti, dal lead più vecchio; in cima quelli in priorità"
                      : "Ricontatti, dal lead più recente; in cima quelli in priorità"
                    : verso === "vecchi"
                      ? "Tutte le chat, dal messaggio più vecchio"
                      : "Tutte le chat, dall'ultimo messaggio"
                }
              >
                {/*  Come WhatsApp: nessuna riga sbiadita, il grassetto solo per chi aspetta. */}
                {tutteVis.map((c) => riga(c, c.daRispondere?.attesa ? "attesa" : "normale"))}
              </ul>
            )}
            {/*  ── NASCOSTI (31/10/2026) ── in fondo, richiudibile, parte chiuso. Compare quando l'elenco
                principale è disegnato tutto (le righe arrivano a 40 alla volta). Le righe qui sono tutte
                disegnate. shortcut: nessun taglio a 40, i nascosti sono pochi; se diventano centinaia, tagliare come `visti`. */}
            {filtri.ricontatti && ricNascosti.length > 0 && visti >= ricPrincipali.length && (
              <section aria-labelledby="titolo-nascosti">
                <h2 id="titolo-nascosti" className="border-y border-border bg-muted/40">
                  <button
                    type="button"
                    aria-expanded={apertoNascosti}
                    aria-controls="elenco-nascosti"
                    onClick={() => setApertoNascosti(!apertoNascosti)}
                    className={cn(
                      "t-corpo flex min-h-11 w-full items-center gap-2 px-3 text-left font-medium text-muted-foreground lg:pointer-fine:min-h-8 md:px-2",
                      FUOCO,
                    )}
                  >
                    <EyeOff aria-hidden="true" className="h-4 w-4 shrink-0" />
                    <span className="min-w-0 flex-1 truncate">Nascosti ({ricNascosti.length})</span>
                    <ChevronDown
                      aria-hidden="true"
                      className={cn(
                        "h-4 w-4 shrink-0 transition-transform",
                        apertoNascosti && "rotate-180",
                      )}
                    />
                  </button>
                </h2>
                {apertoNascosti && (
                  <ul id="elenco-nascosti" aria-label="Ricontatti nascosti">
                    {ricNascosti.map((c) => riga(c, "normale", undefined, true))}
                  </ul>
                )}
              </section>
            )}
          </>
        ) : (
          <>
            {inScadenza.length > 0 && (
              <section aria-labelledby="titolo-in-scadenza">
                <h2
                  id="titolo-in-scadenza"
                  className="t-corpo border-b border-amber-200 bg-amber-50 px-3 py-2 font-semibold text-amber-900"
                >
                  Finestra in chiusura ({inScadenza.length}) · scrivi ora, è gratis
                </h2>
                <ul>
                  {inScadenzaVis.map((c) => riga(c, c.daRispondere?.attesa ? "attesa" : "normale"))}
                </ul>
              </section>
            )}
            <section aria-labelledby="titolo-da-rispondere">
              <h2
                id="titolo-da-rispondere"
                className={cn(
                  "t-corpo border-b px-3 py-2 font-semibold",
                  inAttesa.length > 0
                    ? "border-amber-200 bg-amber-50 text-amber-900"
                    : "border-border bg-muted/40 text-muted-foreground",
                )}
              >
                Da rispondere ({inAttesa.length})
                {nascostiInAttesa > 0
                  ? ` · altre ${nascostiInAttesa} non di questo consulente`
                  : ""}
              </h2>
              {tastiAttesa.length > 0 && (
                //  Tutti o un consulente (03/12/2026): lo stesso filtro consulente del pannello.
                <div
                  role="group"
                  aria-label="Da rispondere: tutti o un consulente"
                  className="flex flex-wrap gap-1.5 border-b border-border px-3 py-2"
                >
                  {[{ id: "", nome: "Tutti", n: attesaTutti.length }, ...tastiAttesa].map((t) => (
                    <button
                      key={t.id || "tutti"}
                      type="button"
                      aria-pressed={consulente === t.id}
                      onClick={() => setFiltri({ ...filtri, consulente: t.id })}
                      className={cn(
                        "t-corpo inline-flex min-h-11 items-center gap-1 rounded-full border px-3 lg:pointer-fine:min-h-8",
                        consulente === t.id
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-foreground hover:bg-muted",
                      )}
                    >
                      {t.nome}
                      <span className="tabular-nums opacity-70">{t.n}</span>
                    </button>
                  ))}
                </div>
              )}
              {inAttesa.length === 0 ? (
                <p className="t-nota flex items-center gap-2 border-b border-border px-3 py-3 text-muted-foreground">
                  {accesi === 0 && !cercando && (
                    <CheckCircle2
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 text-muted-foreground"
                    />
                  )}
                  {cercando
                    ? "Nessuna in questa ricerca"
                    : accesi > 0
                      ? "Nessuna con questi filtri"
                      : "Nessuno aspetta una risposta"}
                </p>
              ) : (
                <ul>{inAttesaVis.map((c) => riga(c, "attesa"))}</ul>
              )}
            </section>

            {altre.length > 0 && (
              <section aria-labelledby="titolo-altre-chat">
                <h2
                  id="titolo-altre-chat"
                  className="t-corpo border-b border-border bg-muted/40 px-3 py-2 font-semibold text-muted-foreground"
                >
                  {filtri.stelle ? "Con stelle" : "Altre chat"}
                </h2>
                <ul>{altreVis.map((c) => riga(c, "normale"))}</ul>
              </section>
            )}
          </>
        )}
        {visti < daDisegnare && <div ref={fondoRef} aria-hidden="true" className="h-px" />}
      </div>
      {inSel && (
        <AzioniSelezione
          quante={scelteVisibili.length}
          inCorso={inCorso}
          onAzione={(a) => void esegui(a)}
        />
      )}
    </aside>
  );
}

/** In memoria: si ridisegna solo se cambia l'`api` che le dà `useApiElenco` (vedi apiElenco.ts). */
export const ElencoChat = memo(ElencoChatBase);
