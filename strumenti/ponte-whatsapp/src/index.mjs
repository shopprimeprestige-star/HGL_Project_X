/** ── PONTE WHATSAPP · L'AVVIO (launchd → questo file) ───────────────────────
 *
 *  Commessa 2026-10-29-ponte-whatsapp-baileys, compito T6 (PIANO §a2-§a4, §b3).
 *  Lo lancia launchd (`it.hgl.ponte-whatsapp`) dalla copia in
 *  `~/Library/Application Support/HGL/ponte-wa/app/`, oppure il titolare a
 *  mano per la prima prova: `node src/index.mjs --senza-invio` (collega,
 *  scarica, scrive la fila e NON spedisce: stampa solo i conteggi).
 *
 *  In ordine: umask 077 → registro e uscite sostituite → Node 22 o 24 →
 *  `config.env` → fila → Baileys (import dinamico, solo qui) → collegamento
 *  → giro d'invio dei lotti → battito ogni 60 s. SIGTERM/SIGINT: chiude il
 *  socket, aspetta il lotto e l'eventuale invio in volo, scrive `fermo`, esce.
 *
 *  UN SOLO PUNTO D'INVIO (commessa 2026-10-30-ponte-invio-manuale): con
 *  `INVII_ATTIVI=1` in config.env il ponte manda, a mano e con limiti, i testi
 *  che il CRM mette in coda (`invio.mjs`, `inviaTesto` di `collega.mjs`); di
 *  serie è spento e il ponte resta di sola lettura. Il ciclo parte dalla
 *  risposta al battito (`invii_in_attesa`), non da un polling fisso.
 *
 *  ⚠️ LOG (obiezione 5 del revisore). Le librerie di cifratura scrivono con
 *   `console.*` per conto loro e i loro oggetti contengono JID e testi: qui
 *   `console.*`, `process.stdout.write`, `process.stderr.write` e i gestori
 *   `uncaughtException`/`unhandledRejection` diventano un codice e un
 *   contatore. Il log (`~/Library/Logs/hgl-ponte-wa.log`, rotazione a 5 MB)
 *   ha solo codici fissi e numeri. Il terminale, se c'è, serve solo al QR e
 *   ai conteggi di `--senza-invio`.
 *  ───────────────────────────────────────────────────────────────────────── */
import { appendFileSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { chiaveCache, controllaCache, creaCache } from "./cache.mjs";
import { creaCollegamento } from "./collega.mjs";
import { leggiConfig } from "./config.mjs";
import { creaInvii } from "./invio.mjs";
import { creaCatalogo } from "./catalogo.mjs";
import { creaImmagini } from "./immagini.mjs";
import { creaFila, spedisci } from "./lotti.mjs";
import { creaQr } from "./qr.mjs";
import { creaRevoche } from "./revoche.mjs";

/** Solo le linee LTS: le stesse di `engines` in package.json. */
export const NODE_AMMESSI = [22, 24];
export const nodeAmmesso = (versione) => NODE_AMMESSI.includes(Number(String(versione).replace(/^v/, "").split(".")[0]));

export const LOG_MAX_BYTE = 5 * 1024 * 1024;
export const BATTITO_MS = 60_000;
/** Il battito quando il ponte è staccato: la richiesta «Ricollega adesso» arriva entro 15 s. */
export const BATTITO_STACCATO_MS = 15_000;
/** Per quanto il codice da inquadrare va al CRM dopo una richiesta del titolare da lì. */
export const RICOLLEGA_QR_MS = 10 * 60_000;
/** ogni quanto la cache chiede al CRM se un suo numero è diventato noto (p3) */
export const CONTROLLO_CACHE_MS = 600_000;
const GIORNO_MS = 86_400_000;
const CODICE = /^[a-z_]+$/;

/** La versione di Baileys che il battito dichiara (package.json, esatta). */
export const VERSIONE_BAILEYS = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).dependencies["@whiskeysockets/baileys"];

/** Dove sta tutto sul Mac (PIANO §a1): fuori dal repo, fuori da iCloud, e
 *  diverso dal `com.ponte.whatsapp` di un altro progetto. */
export function percorsiDi(casa) {
  const base = join(casa, "Library/Application Support/HGL/ponte-wa");
  return {
    base,
    app: join(base, "app"),
    auth: join(base, "auth"),
    fila: join(base, "fila"),
    invii: join(base, "invii"),
    immagini: join(base, "immagini"),
    //  DEDICATA: il catalogo cancella i file che non riconosce (mai `media/` né un'altra cartella)
    catalogo: join(base, "media/catalogo"),
    config: join(base, "config.env"),
    stato: join(base, "stato.json"),
    lid: join(base, "lid.json"),
    qr: join(base, "qr.png"),
    cache: join(base, "cache"),
    chiaveCache: join(base, "chiave-cache"),
    log: join(casa, "Library/Logs/hgl-ponte-wa.log"),
  };
}

/** Il registro: una riga `<ISO> <codice> chiave=numero …`. Un codice che
 *  non è una parola minuscola diventa `codice_non_valido`; i conteggi che
 *  non sono numeri si scartano. Oltre `maxByte` il file passa in `.1`.
 *  Non lancia mai: il log non deve fermare il ponte. */
export function creaRegistro({ percorso, maxByte = LOG_MAX_BYTE, orologio = Date.now }) {
  let byte = 0;
  try {
    byte = statSync(percorso).size;
  } catch {
    byte = 0;
  }
  return function registro(codice, conteggi = {}) {
    const c = typeof codice === "string" && CODICE.test(codice) ? codice : "codice_non_valido";
    const parti = Object.entries(conteggi ?? {})
      .filter(([k, v]) => CODICE.test(k) && typeof v === "number" && Number.isFinite(v))
      .map(([k, v]) => `${k}=${v}`);
    const riga = `${new Date(orologio()).toISOString()} ${[c, ...parti].join(" ")}\n`;
    try {
      if (byte > 0 && byte + riga.length > maxByte) {
        renameSync(percorso, `${percorso}.1`);
        byte = 0;
      }
      appendFileSync(percorso, riga, { mode: 0o600 });
      byte += Buffer.byteLength(riga);
    } catch {
      // disco pieno o cartella sparita: si va avanti senza log
    }
  };
}

/** Sostituisce `console.*`, le scritture su stdout/stderr e i gestori degli
 *  errori non presi: al registro arriva solo `console_<metodo>`,
 *  `uscita_stdout`, `promessa_rifiutata`, `eccezione` e quante volte (le
 *  prime tre, poi ogni mille). Un'eccezione non presa chiude il processo con
 *  il codice 70: launchd lo rilancia (ThrottleInterval 30 s).
 *  `terminale`: se vero, restituisce la scrittura vera sul terminale (QR e
 *  conteggi); altrimenti null. */
export function blindaUscite(registro, { terminale = Boolean(process.stdout.isTTY) } = {}) {
  const scriviTerminale = terminale ? process.stdout.write.bind(process.stdout) : null;
  const conti = {};
  const conta = (codice) => {
    conti[codice] = (conti[codice] ?? 0) + 1;
    const n = conti[codice];
    if (n <= 3 || n % 1000 === 0) registro(codice, { n });
  };
  console.log = () => conta("console_log");
  console.info = () => conta("console_info");
  console.warn = () => conta("console_warn");
  console.error = () => conta("console_error");
  console.debug = () => conta("console_debug");
  console.trace = () => conta("console_trace");
  console.dir = () => conta("console_dir");
  console.table = () => conta("console_table");
  console.assert = () => conta("console_assert");
  const zitto = (codice) =>
    function scrivi(...argomenti) {
      conta(codice);
      const fatto = argomenti.find((a) => typeof a === "function");
      if (fatto) fatto();
      return true;
    };
  process.stdout.write = zitto("uscita_stdout");
  process.stderr.write = zitto("uscita_stderr");
  process.noDeprecation = true;
  process.on("unhandledRejection", () => conta("promessa_rifiutata"));
  process.on("uncaughtException", () => {
    registro("eccezione");
    process.exit(70);
  });
  return { terminale: scriviTerminale };
}

const numero = (x) => (Number.isFinite(x) ? x : 0);

/** Una mappa di diagnosi ripulita: chiavi `[a-z_]`, valori numeri finiti. */
function soloConti(m) {
  if (!m || typeof m !== "object") return {};
  return Object.fromEntries(Object.entries(m).filter(([k, v]) => CODICE.test(k) && typeof v === "number" && Number.isFinite(v)));
}

/** La diagnosi per il log, in una riga: `scarto_<motivo>`, `tipo_<in|out>_<tipo>`,
 *  `nodo_<tipo di unavailable>` → quante volte. Solo codici e numeri. */
export function contiDiagnosi(d) {
  const conti = {};
  for (const [prefisso, m] of [["scarto", d?.scarti], ["tipo", d?.tipi], ["nodo", d?.nodi]]) {
    for (const [k, v] of Object.entries(soloConti(m))) conti[`${prefisso}_${k}`] = v;
  }
  return conti;
}

/** I contatori delle immagini per la riga `immagini` del log: solo questi cinque, solo numeri
 *  (`scartate` e `coda_piena` restano dentro `immagini.mjs`). */
export function contiImmagini(c) {
  return Object.fromEntries(["ok", "scadute", "errori", "tetto", "in_coda"].map((k) => [k, numero(c?.[k])]));
}

/** Il battito (`BattitoPonte`, §b3) da stato del collegamento e fila: solo
 *  parole della lista chiusa, date ISO e numeri. Il QR non c'è mai.
 *  `contatori` resta entro 25 chiavi (5 della scatola nera `sc_*` per prime): il CRM ne
 *  tiene 28 con `in_coda` e `scartati`. `invii` = `{ invii_attivi, invii_ok, invii_ko }` di `invio.mjs`
 *  (assente = ponte senza invii: tre zeri). `cache`: `{ numeri, promossi, errori }`
 *  della cache sul Mac (p3), 0 se manca. Il dettaglio va in `diagnosi`
 *  (stato.json e log; la rotta del CRM non lo legge e non lo salva). */
export function corpoBattito(ist, fc, { erroreServer = false, invii = {}, cache } = {}) {
  let stato = ist.stato;
  if (stato === "collegato" && erroreServer) stato = "errore";
  else if (stato === "collegato" && fc.piena) stato = "coda_piena";
  const e = ist.estrazione ?? {};
  const d = ist.diagnosi ?? {};
  return {
    v: 1,
    tipo: "battito",
    stato,
    collegato_dal: ist.collegato_dal ?? null,
    ultimo_messaggio_il: ist.ultimo_messaggio_il ?? null,
    storico: { fatto: Boolean(ist.storico?.fatto), avanzamento: numero(ist.storico?.avanzamento) },
    in_coda: numero(fc.in_coda),
    scartati: numero(fc.scartati),
    contatori: {
      //  Prima di tutto la scatola nera: se il CRM taglia le chiavi, queste restano.
      sc_codice: numero(ist.scatola?.codice),
      sc_chiusura_s: numero(ist.scatola?.chiusura_s),
      sc_scollegato_s: numero(ist.scatola?.scollegato_s),
      sc_tentativi: numero(ist.scatola?.tentativi),
      sc_chiusure_ora: numero(ist.scatola?.chiusure_ora),
      lotti_storico: numero(fc.lotti_storico),
      lotti_vivo: numero(fc.lotti_vivo),
      non_noti_scaduti: numero(fc.non_noti_scaduti),
      divisi: numero(fc.divisi),
      letti: numero(e.letti),
      validi: numero(e.validi),
      chat: numero(e.chat),
      scartati_estrazione: numero(e.letti) - numero(e.validi),
      lid_risolti: numero(e.lid_risolti),
      lid_errori: numero(e.lid_errori),
      storico_rifiutati: numero(e.storico_rifiutati),
      //  i segnaposto «non leggibile» scritti (prima qui c'era tipo_sconosciuto: ora vale sempre 0)
      non_decifrati: numero(e.non_decifrati),
      fanout_ospitati: numero(d.nodi?.hosted_unavailable_fanout),
      fanout_registrati: numero(e.invii_nascosti),
      invii_attivi: numero(invii?.invii_attivi),
      invii_ok: numero(invii?.invii_ok),
      invii_ko: numero(invii?.invii_ko),
      cache_numeri: numero(cache?.numeri),
      cache_promossi: numero(cache?.promossi),
      cache_errori: numero(cache?.errori),
    },
    versione: VERSIONE_BAILEYS,
    diagnosi: { scarti: soloConti(d.scarti), tipi: soloConti(d.tipi), nodi: soloConti(d.nodi) },
  };
}

/** Scrittura atomica con permessi 600. */
function scriviJson(percorso, dati) {
  const temporaneo = `${percorso}.tmp-${process.pid}`;
  writeFileSync(temporaneo, `${JSON.stringify(dati, null, 2)}\n`, { mode: 0o600 });
  renameSync(temporaneo, percorso);
}

const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function main() {
  process.umask(0o077);
  const P = percorsiDi(homedir());
  mkdirSync(dirname(P.log), { recursive: true });
  const registro = creaRegistro({ percorso: P.log });
  const { terminale } = blindaUscite(registro);
  const dici = (testo) => terminale?.(`${testo}\n`);
  //  Il codice al CRM (08/12/2026): `mandaQr` esiste solo dopo la configurazione e mai con --senza-invio.
  let mandaQr = null;
  const qr = creaQr({ percorso: P.qr, terminale, registro, remoto: (png) => mandaQr?.(png) });
  registro("avvio");

  // Un errore di configurazione esce con 0: launchd (KeepAlive solo sulle
  // uscite con errore) non lo rilancia in ciclo; la notifica dice cosa fare.
  if (!nodeAmmesso(process.versions.node)) {
    registro("node_non_lts", { versione: Number(process.versions.node.split(".")[0]) });
    dici(`Questo Node è il ${process.versions.node}: il ponte vuole Node 22 o 24 (LTS). Rilancia installa.sh.`);
    await qr.notifica("node");
    process.exit(0);
  }
  mkdirSync(P.base, { recursive: true, mode: 0o700 });
  const conf = leggiConfig(P.config);
  if (!conf.ok) {
    registro(`config_${conf.errore}`);
    dici(conf.messaggio);
    await qr.notifica("config");
    process.exit(0);
  }
  const { url, token, storicoGiorni, attesaPariSecondi, invii: inviAttivi, identita } = conf.config;
  const senzaInvio = process.argv.includes("--senza-invio");
  if (senzaInvio) registro("senza_invio");

  // La cache dei numeri fuori dal CRM (p3). Se non si apre (chiave che non si
  // legge, disco) si salta per quel giro e si riprova al prossimo: la chiave
  // buona non si rigenera mai per un errore momentaneo.
  let cache = null;
  function apriCache() {
    if (cache) return cache;
    try {
      cache = creaCache({ cartella: P.cache, chiave: chiaveCache(P.chiaveCache) });
      registro("cache_aperta", { ...cache.contatori(), tolti: cache.pulisci() });
    } catch {
      registro("cache_non_aperta");
    }
    return cache;
  }
  apriCache();
  let promossi = 0;
  /** scritture in cache fallite fuori dalla cache stessa (cache non aperta) */
  let erroriFuori = 0;
  const allaCache = (messaggi, nomi) => {
    try {
      const c = apriCache();
      if (!c) {
        erroriFuori++;
        return;
      }
      const r = c.metti(messaggi, nomi);
      if (r.rifiutati) registro("cache_piena", { rifiutati: r.rifiutati });
    } catch {
      erroriFuori++;
    }
  };
  const contiCache = () => ({ numeri: cache?.contatori().numeri ?? 0, promossi, errori: (cache?.contatori().errori ?? 0) + erroriFuori });

  const fila = creaFila({ cartella: P.fila, attesaPariMs: attesaPariSecondi * 1000, fuoriRubrica: allaCache });
  registro("scartati_puliti", { tolti: fila.pulisciScartati() });

  let erroreServer = false;
  let fermo = false;
  /** `ricollega` nella risposta al battito (08/12/2026); lo prepara il blocco più sotto. */
  let dopoBattitoCollega = null;
  let invii = null;
  let catalogo = null;
  let immagini = null;
  let revoche = null;
  let inVolo = null;
  let sveglia = null;

  function scriviStato() {
    try {
      scriviJson(P.stato, { ...corpoBattito(col.istantanea(), fila.contatori(), { erroreServer, invii: invii?.contatori(), cache: contiCache() }), aggiornato_il: new Date().toISOString() });
    } catch {
      registro("stato_non_scritto");
    }
  }

  function pianificaGiro() {
    if (senzaInvio || fermo) return;
    if (sveglia) clearTimeout(sveglia);
    sveglia = null;
    const quando = fila.prossimaSveglia();
    if (quando === null) return;
    sveglia = setTimeout(giro, Math.min(Math.max(0, quando - Date.now()), BATTITO_MS));
  }

  /** Spedisce i lotti pronti, uno alla volta (vivi prima, storico al ritmo). */
  async function giro() {
    if (senzaInvio || fermo || inVolo) return;
    inVolo = (async () => {
      let voce;
      while (!fermo && (voce = fila.prossimo())) {
        const r = await spedisci({ url, token, corpo: voce.lotto });
        const e = fila.esito(voce, r);
        if (r.stato === 200) erroreServer = false;
        else if (e.stato === "errore") erroreServer = true;
        registro(`lotto_${e.azione}`, { http: r.stato ?? 0, messaggi: voce.lotto.messaggi.length, pausa_ms: e.pausaStorico });
      }
    })();
    try {
      await inVolo;
    } catch {
      registro("giro_fallito");
    } finally {
      inVolo = null;
      pianificaGiro();
    }
  }

  /** le righe `diagnosi` e `immagini` si scrivono solo quando cambiano (il log non si gonfia) */
  let ultimaDiagnosi = "";
  let ultimeImmagini = "";
  let ultimeRevoche = "";

  /** Chiede al CRM se un numero della cache è diventato noto e mette la sua
   *  cronologia in fila (storico). Uno alla volta; mai con --senza-invio. */
  let inControllo = false;
  async function controllo() {
    if (senzaInvio || fermo || inControllo || !apriCache()) return;
    inControllo = true;
    try {
      const e = await controllaCache({ cache, fila, invia: (corpo) => spedisci({ url, token, corpo }) });
      promossi += e.promossi;
      registro("cache_controllo", { chiesti: e.chiesti, noti: e.noti, promossi: e.promossi, http: e.stato, piena: e.piena ? 1 : 0 });
      if (e.promossi) giro();
    } catch {
      registro("cache_controllo_fallito");
    } finally {
      inControllo = false;
    }
  }

  let battitoInCorso = false;
  async function battito() {
    //  Il battito rapido e quello normale possono cadere insieme: uno alla volta.
    if (battitoInCorso) return;
    battitoInCorso = true;
    try {
      await battitoUnico();
    } finally {
      battitoInCorso = false;
    }
  }

  async function battitoUnico() {
    const corpo = corpoBattito(col.istantanea(), fila.contatori(), { erroreServer, invii: invii?.contatori(), cache: contiCache() });
    scriviStato();
    registro(`battito_${corpo.stato}`, { in_coda: corpo.in_coda, scartati: corpo.scartati, ...corpo.contatori });
    const conti = contiDiagnosi(corpo.diagnosi);
    const firma = JSON.stringify(conti);
    if (firma !== ultimaDiagnosi && Object.keys(conti).length) registro("diagnosi", conti);
    ultimaDiagnosi = firma;
    if (immagini) {
      const ci = contiImmagini(immagini.contatori());
      const firmaImmagini = JSON.stringify(ci);
      if (firmaImmagini !== ultimeImmagini) registro("immagini", ci);
      ultimeImmagini = firmaImmagini;
    }
    if (revoche) {
      const cr = revoche.contatori();
      const firmaRevoche = JSON.stringify(cr);
      if (firmaRevoche !== ultimeRevoche) registro("revoche", cr);
      ultimeRevoche = firmaRevoche;
    }
    if (senzaInvio) {
      const k = corpo.contatori;
      dici(`[senza invio] messaggi letti ${k.letti}, validi ${k.validi}, chat ${k.chat}, in fila ${corpo.in_coda}, storico ${corpo.storico.avanzamento}% · stato ${corpo.stato}`);
      return;
    }
    const r = await spedisci({ url, token, corpo });
    if (r.stato === 200) fila.segnalaBuono(); // il database risponde: un 500 ripetuto è colpa del lotto
    if (r.stato === 200) invii?.dopoBattito(r.corpo); // «ce n'è in coda» → il ciclo degli invii
    if (r.stato === 200) immagini?.dopoBattito(r.corpo); // `media_v`, `media_auto`, `media_richieste` → categorie automatiche e «Mostra»
    if (r.stato === 200) dopoBattitoCollega?.(r.corpo); // `ricollega` → il titolare ha chiesto di ricollegarsi dal CRM
    if (r.stato === 200) erroreServer = false;
    else if (r.stato === 401 || r.stato === 503) erroreServer = true;
    if (r.stato !== 200) registro("battito_non_arrivato", { http: r.stato ?? 0 });
  }

  const baileys = await import("@whiskeysockets/baileys");

  //  I media (commesse 2026-10-30-ponte-storico-completo T8 e 2026-10-31-media-e-archiviazione T7): foto, vocali,
  //  video e documenti. Mai con --senza-invio (non si chiede niente al CRM). Il catalogo (`media/catalogo`) è UNO,
  //  condiviso con `immagini.mjs`, e deve essere pronto PRIMA che il socket si colleghi: altrimenti `accoda`
  //  risponde `non_avviato` e il media resta la sola riga di testo. `scarica` è il download di Baileys, che non
  //  passa dal socket; l'host e la copia da scaricare li decide `immagini.mjs`. Un guasto qui non deve fermare il
  //  ponte: senza media le righe di testo restano quelle di sempre.
  try {
    if (!senzaInvio && typeof baileys.downloadContentFromMessage === "function") {
      catalogo = creaCatalogo({ cartella: P.catalogo, registro });
      await catalogo.avvia();
      immagini = creaImmagini({ url, token, cartella: P.immagini, catalogo, scarica: baileys.downloadContentFromMessage, registro });
    }
  } catch {
    registro("immagini_non_avviate");
  }

  //  Le revoche (commessa 2026-10-31): un nostro messaggio eliminato per tutti dal telefono sparisce dal CRM.
  //  Come le immagini, mai con --senza-invio (non si chiede niente al CRM); la coda sta in memoria.
  if (!senzaInvio) revoche = creaRevoche({ url, token, registro });

  const col = creaCollegamento({
    baileys: { makeWASocket: baileys.makeWASocket ?? baileys.default, useMultiFileAuthState: baileys.useMultiFileAuthState, Browsers: baileys.Browsers, fetchLatestWaWebVersion: baileys.fetchLatestWaWebVersion },
    percorsi: { auth: P.auth, lid: P.lid },
    fila,
    immagini,
    revoche,
    qr,
    registro,
    identita,
    storicoDal: storicoGiorni > 0 ? Math.floor(Date.now() / 1000) - storicoGiorni * 86_400 : undefined,
    avvisa: () => {
      scriviStato();
      giro();
    },
  });

  //  Gli invii a mano: spenti di serie (INVII_ATTIVI=0) e mai con --senza-invio.
  invii = creaInvii({
    url,
    token,
    cartella: P.invii,
    attivo: inviAttivi === 1 && !senzaInvio,
    collegato: () => col.istantanea().stato === "collegato",
    inviaTesto: (numero, testo) => col.inviaTesto(numero, testo),
    registro,
  });
  if (inviAttivi === 1 && !senzaInvio) registro("invii_attivi");

  //  Collegare a mano dal CRM (08/12/2026). Il codice va al CRM solo per 10 minuti dopo una
  //  richiesta del titolare da lì; `null` (collegato) lo toglie anche dal CRM.
  let qrRemotoFino = 0;
  //  Gli invii del codice vanno in fila, uno alla volta: un codice vecchio non arriva mai dopo il `null`.
  let filaQr = Promise.resolve();
  if (!senzaInvio) {
    mandaQr = (png) => {
      if (png !== null && Date.now() > qrRemotoFino) return;
      if (png === null) {
        if (!qrRemotoFino) return;
        qrRemotoFino = 0;
      }
      filaQr = filaQr.then(async () => {
        const r = await spedisci({ url, token, corpo: { v: 1, tipo: "qr", png }, timeoutMs: 15_000 });
        registro(r.stato === 200 ? "qr_al_crm" : "qr_al_crm_fallito", { http: r.stato ?? 0 });
      }).catch(() => registro("qr_al_crm_fallito", { http: 0 }));
    };
  }
  dopoBattitoCollega = (corpo) => {
    const modo = corpo?.ricollega;
    if (senzaInvio || (modo !== "riprova" && modo !== "nuovo")) return;
    //  La finestra del codice verso il CRM si apre PRIMA (il codice può arrivare subito), e si
    //  richiude se il Mac ha rifiutato (collegato, troppo presto, codice nuovo non permesso).
    const prima = qrRemotoFino;
    qrRemotoFino = Date.now() + RICOLLEGA_QR_MS;
    if (!col.ricollega(modo)) qrRemotoFino = prima;
  };

  const battiti = setInterval(() => void battito(), BATTITO_MS);
  //  Staccato: un battito ogni 15 s, così «Ricollega adesso» dal CRM arriva in fretta.
  const battitiRapidi = setInterval(() => {
    if (col.istantanea().stato !== "collegato") void battito();
  }, BATTITO_STACCATO_MS);
  const pulizia = setInterval(() => {
    registro("scartati_puliti", { tolti: fila.pulisciScartati() });
    if (cache) registro("cache_pulita", { tolti: cache.pulisci() });
  }, GIORNO_MS);
  const controlli = setInterval(() => void controllo(), CONTROLLO_CACHE_MS);

  async function chiudi() {
    if (fermo) return;
    fermo = true;
    clearInterval(battiti);
    clearInterval(battitiRapidi);
    clearInterval(pulizia);
    clearInterval(controlli);
    if (sveglia) clearTimeout(sveglia);
    //  `col.ferma()` aspetta (al massimo 6 s) lo scarico del buffer di Baileys: i messaggi
    //  arrivati a ponte spento sono già confermati a WhatsApp e chiudendo prima si perdono.
    await Promise.race([Promise.all([col.ferma(), inVolo ?? Promise.resolve(), invii.ferma(), immagini?.ferma(), revoche?.ferma()]), pausa(10_000)]).catch(() => {});
    //  Per ultimo il catalogo: scrive quel che ha in attesa (il socket e il ciclo dei media non lo usano più).
    await Promise.race([catalogo?.ferma(), pausa(3_000)]).catch(() => {});
    const corpo = corpoBattito(col.istantanea(), fila.contatori(), { invii: invii.contatori(), cache: contiCache() });
    scriviStato();
    if (!senzaInvio) await spedisci({ url, token, corpo, timeoutMs: 5000 });
    registro("fermo");
    process.exit(0);
  }
  process.on("SIGTERM", () => void chiudi());
  process.on("SIGINT", () => void chiudi());

  await col.avvia();
  void invii.avvia(); // consegna gli esiti rimasti e chiude gli invii a metà (non invia mai da sé)
  void immagini?.avvia(); // riprende i media rimasti in coda nel catalogo (anche dopo un riavvio)
  void battito();
  giro();
  void controllo();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(() => process.exit(1));
}
