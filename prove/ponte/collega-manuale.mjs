/** ── PROVE: IL PONTE COLLEGATO A MANO DAL CRM (08/12/2026) ──
 *
 *  Richiesta del titolare: se il ponte non si ricollega da solo, dal CRM «Ricollega adesso»
 *  o «Collega con un codice nuovo», e il codice da inquadrare si vede nel CRM.
 *  Prova: la logica pura (`src/crm/ponte/collega.ts`, porte finte), l'ingresso del Mac
 *  (`tipo: "qr"` e `ricollega` nel battito), la rotta del CRM (permesso «impostazioni»),
 *  la migrazione (solo aggiuntiva, nessun permesso al browser), la fascia (`ricollegabile`)
 *  e il programma del Mac (`ricollega`, il codice al CRM solo dopo una richiesta).
 *  Dati inventati: nessun numero né nome vero, nessuna rete. */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const ADESSO = new Date("2026-12-08T12:00:00.000Z");
const fa = (ms) => new Date(ADESSO.getTime() - ms).toISOString();
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const UTENTE = "00000000-0000-0000-0000-000000000001";

/** Porte finte in memoria: una riga sola, e ogni chiamata annotata. */
function porteFinte(riga = null, { guasto = null } = {}) {
  const st = { riga: riga ? { ...riga } : null, chiamate: [] };
  const fallisci = () => {
    if (guasto) throw { code: guasto };
  };
  st.porte = {
    leggi: async (u) => {
      st.chiamate.push(["leggi", u]);
      fallisci();
      return st.riga ? { ...st.riga } : null;
    },
    chiedi: async (u, azione, adesso) => {
      st.chiamate.push(["chiedi", azione]);
      fallisci();
      st.riga = { ...(st.riga ?? {}), richiesta: azione, richiesta_il: adesso.toISOString(), qr_png: null, qr_il: null };
    },
    consuma: async (u, il) => {
      st.chiamate.push(["consuma"]);
      fallisci();
      if (!st.riga || st.riga.richiesta_il !== il || !st.riga.richiesta) return false;
      st.riga = { ...st.riga, richiesta: null };
      return true;
    },
    scriviQr: async (u, png, adesso) => {
      st.chiamate.push(["scriviQr", png === null ? null : "png"]);
      fallisci();
      st.riga = { ...(st.riga ?? { richiesta: null, richiesta_il: null }), qr_png: png, qr_il: png ? adesso.toISOString() : null };
    },
  };
  return st;
}

async function impacchetta(radice, dir, voce, nome) {
  const esbuild = createRequire(import.meta.url)("esbuild");
  const fuori = join(dir, `${nome}.cjs`);
  await esbuild.build({
    entryPoints: [join(radice, voce)],
    bundle: true,
    format: "cjs",
    platform: "node",
    outfile: fuori,
    logLevel: "error",
    alias: { "@": join(radice, "src") },
    external: ["@/integrations/*"],
  });
  return createRequire(import.meta.url)(fuori);
}

export async function provePonteCollegaManuale(mod, { c, gruppo, radice }) {
  gruppo("PONTE WHATSAPP · COLLEGARLO A MANO DAL CRM (08/12/2026)");
  const dir = mkdtempSync(join(tmpdir(), "ponte-collega-"));
  try {
    const L = await impacchetta(radice, dir, "src/crm/ponte/collega.ts", "collega");
    const A = await impacchetta(radice, dir, "src/crm/chatwa/avvisoPonte.ts", "avviso");

    // ── a) Il codice dal Mac: solo un PNG in base64, oppure null ─────────
    c("qr: PNG in base64 accettato", PNG, L.leggiQr({ v: 1, tipo: "qr", png: PNG }));
    c("qr: null = togliere", null, L.leggiQr({ v: 1, tipo: "qr", png: null }));
    c(
      "qr: corpi storti rifiutati (versione, tipo, non base64, non PNG, vuoto, troppo lungo, numero)",
      [undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined],
      [
        L.leggiQr({ v: 2, tipo: "qr", png: PNG }),
        L.leggiQr({ v: 1, tipo: "battito", png: PNG }),
        L.leggiQr({ v: 1, tipo: "qr", png: "<script>" }),
        L.leggiQr({ v: 1, tipo: "qr", png: "AAAA" }),
        L.leggiQr({ v: 1, tipo: "qr", png: "" }),
        L.leggiQr({ v: 1, tipo: "qr", png: `iVBOR${"A".repeat(L.QR_MAX_CARATTERI)}` }),
        L.leggiQr({ v: 1, tipo: "qr", png: 12 }),
        L.leggiQr(null),
      ],
    );
    c("azione del browser: solo riprova e nuovo", ["riprova", "nuovo", null, null, null], [
      L.leggiAzione({ azione: "riprova" }),
      L.leggiAzione({ azione: "nuovo" }),
      L.leggiAzione({ azione: "cancella" }),
      L.leggiAzione({}),
      L.leggiAzione(null),
    ]);

    // ── b) La richiesta nel battito: una volta sola, mai vecchia ─────────
    {
      const st = porteFinte({ richiesta: "riprova", richiesta_il: fa(5_000), qr_png: null, qr_il: null });
      const primo = await L.campoBattitoCollega(st.porte, UTENTE, "rete_assente", ADESSO);
      const secondo = await L.campoBattitoCollega(st.porte, UTENTE, "rete_assente", ADESSO);
      c("battito: la richiesta arriva al Mac una volta sola", [{ ricollega: "riprova" }, {}], [primo, secondo]);
    }
    {
      const st = porteFinte({ richiesta: "nuovo", richiesta_il: fa(L.RICHIESTA_VALIDA_MS + 1_000), qr_png: null, qr_il: null });
      c("battito: una richiesta di oltre 10 minuti (Mac spento) si butta senza eseguirla", [{}, null], [await L.campoBattitoCollega(st.porte, UTENTE, "errore", ADESSO), st.riga.richiesta]);
    }
    {
      const st = porteFinte({ richiesta: null, richiesta_il: null, qr_png: PNG, qr_il: fa(1_000) });
      await L.campoBattitoCollega(st.porte, UTENTE, "collegato", ADESSO);
      c("battito: collegato → il codice si toglie anche dal CRM", null, st.riga.qr_png);
    }
    c("battito: tabella assente → nessun campo, nessun errore", {}, await L.campoBattitoCollega(porteFinte(null, { guasto: "42P01" }).porte, UTENTE, "errore", ADESSO));
    c("battito: nessuna riga → nessun campo", {}, await L.campoBattitoCollega(porteFinte(null).porte, UTENTE, "errore", ADESSO));
    {
      //  Due battiti insieme: il secondo trova la richiesta già consumata.
      const st = porteFinte({ richiesta: "riprova", richiesta_il: fa(1_000), qr_png: null, qr_il: null });
      const [x, y] = await Promise.all([
        L.campoBattitoCollega(st.porte, UTENTE, "errore", ADESSO),
        L.campoBattitoCollega(st.porte, UTENTE, "errore", ADESSO),
      ]);
      c("battito: due battiti insieme non prendono la stessa richiesta due volte", 1, [x, y].filter((e) => e.ricollega).length);
    }

    // ── c) Il browser: stessa installazione, codice solo se fresco ───────
    {
      const st = porteFinte({ richiesta: null, richiesta_il: null, qr_png: PNG, qr_il: fa(10_000) });
      c("GET: codice fresco mostrato", { stato: 200, corpo: { ok: true, qr: PNG, in_attesa: false } }, await L.statoPerBrowser(st.porte, { userId: UTENTE, adminUserId: UTENTE, adesso: ADESSO }));
      st.riga.qr_il = fa(L.QR_VALIDO_MS + 1_000);
      c("GET: codice di oltre 60 secondi non mostrato", null, (await L.statoPerBrowser(st.porte, { userId: UTENTE, adminUserId: UTENTE, adesso: ADESSO })).corpo.qr);
      c("GET: un'altra installazione → 403 e il database non si legge", [403, 0], [
        (await L.statoPerBrowser(porteFinte({ qr_png: PNG, qr_il: fa(1) }).porte, { userId: UTENTE, adminUserId: "altro", adesso: ADESSO })).stato,
        (() => {
          const s = porteFinte();
          void L.statoPerBrowser(s.porte, { userId: null, adminUserId: UTENTE, adesso: ADESSO });
          return s.chiamate.length;
        })(),
      ]);
      c("GET: tabella assente → 503 non_disponibile", { stato: 503, corpo: { ok: false, motivo: "non_disponibile" } }, await L.statoPerBrowser(porteFinte(null, { guasto: "PGRST205" }).porte, { userId: UTENTE, adminUserId: UTENTE, adesso: ADESSO }));
    }
    {
      const st = porteFinte(null);
      const r1 = await L.chiediDalBrowser(st.porte, { userId: UTENTE, adminUserId: UTENTE, corpo: { azione: "nuovo" }, adesso: ADESSO });
      const r2 = await L.chiediDalBrowser(st.porte, { userId: UTENTE, adminUserId: UTENTE, corpo: { azione: "riprova" }, adesso: new Date(ADESSO.getTime() + 5_000) });
      c("POST: la richiesta si scrive; una seconda entro 60 secondi no (niente raffiche)", [{ ok: true }, { ok: true, gia_chiesto: true }, "nuovo"], [r1.corpo, r2.corpo, st.riga.richiesta]);
      //  Il Mac la prende subito (battito ogni 15 s): la pausa deve valere lo stesso.
      await st.porte.consuma(UTENTE, st.riga.richiesta_il);
      const r3 = await L.chiediDalBrowser(st.porte, { userId: UTENTE, adminUserId: UTENTE, corpo: { azione: "riprova" }, adesso: new Date(ADESSO.getTime() + 30_000) });
      const r4 = await L.chiediDalBrowser(st.porte, { userId: UTENTE, adminUserId: UTENTE, corpo: { azione: "riprova" }, adesso: new Date(ADESSO.getTime() + 61_000) });
      c("POST: anche dopo che il Mac l'ha presa, niente seconda richiesta entro 60 secondi; dopo sì", [true, undefined, "riprova"], [r3.corpo.gia_chiesto, r4.corpo.gia_chiesto, st.riga.richiesta]);
      {
        const s2 = porteFinte({ richiesta: null, richiesta_il: fa(120_000), qr_png: PNG, qr_il: fa(5_000) });
        await L.chiediDalBrowser(s2.porte, { userId: UTENTE, adminUserId: UTENTE, corpo: { azione: "riprova" }, adesso: ADESSO });
        c("POST: una richiesta nuova toglie il codice vecchio (non ricompare dopo il clic)", null, s2.riga.qr_png);
      }
      c("POST: azione sconosciuta → 400", 400, (await L.chiediDalBrowser(st.porte, { userId: UTENTE, adminUserId: UTENTE, corpo: { azione: "x" }, adesso: ADESSO })).stato);
      c("POST: un'altra installazione → 403", 403, (await L.chiediDalBrowser(st.porte, { userId: UTENTE, adminUserId: "altro", corpo: { azione: "riprova" }, adesso: ADESSO })).stato);
      c("POST: database guasto → 500 database", 500, (await L.chiediDalBrowser(porteFinte(null, { guasto: "XX000" }).porte, { userId: UTENTE, adminUserId: UTENTE, corpo: { azione: "riprova" }, adesso: ADESSO })).stato);
    }

    // ── d) L'ingresso del Mac: `tipo: "qr"` e `ricollega` ────────────────
    const ing = readFileSync(join(radice, "src/crm/ponte/ingresso.ts"), "utf8");
    c("ingresso: il tipo qr esiste solo con la porta collega", true, /i\.collega && tipo === "qr" \? leggiQr\(json\)/.test(ing));
    c("ingresso: il battito aggiunge ricollega solo con la porta collega", true, /i\.collega \? await campoBattitoCollega\(i\.collega, userId, battito!\.stato, i\.adesso\)/.test(ing));
    c("ingresso: nei log del codice solo un contatore (scritto 0/1), mai il codice", true, /porte\.avviso\("qr", \{ scritto: 1 \}\)/.test(ing) && !/avviso\([^)]*png/.test(ing));
    const rotta = readFileSync(join(radice, "src/routes/api.public.ponte-whatsapp.ts"), "utf8");
    c("rotta del Mac: passa collega: porteCollega()", true, /collega:\s*porteCollega\(\)/.test(rotta));

    // ── e) La rotta del CRM ──────────────────────────────────────────────
    const crm = readFileSync(join(radice, "src/routes/api.crm.ponte-collega.ts"), "utf8");
    c("rotta CRM: GET e POST solo con il permesso «impostazioni»", 2, (crm.match(/guardiaCRM\(request, cors, "impostazioni"\)/g) || []).length);
    c("rotta CRM: no-store, niente console", [true, false], [crm.includes('"Cache-Control": "no-store"'), /console\./.test(crm)]);
    const server = readFileSync(join(radice, "src/crm/ponte/collega.server.ts"), "utf8");
    c("porta vera: solo la tabella ponte_wa_collega, niente console", [["ponte_wa_collega"], false], [[...new Set([...server.matchAll(/from\("(\w+)"\)/g)].map((m) => m[1]))], /console\./.test(server)]);
    c("porta vera: consuma svuota solo la richiesta letta (eq su richiesta_il)", true, /\.eq\("richiesta_il", richiestaIl\)/.test(server));

    // ── f) La migrazione ─────────────────────────────────────────────────
    const FILE = "20261208120000_ponte_collega_manuale.sql";
    const grezzo = readFileSync(join(radice, "supabase/migrations", FILE), "utf8");
    const sql = grezzo.replace(/--.*$/gm, "");
    c("migrazione: crea la tabella con RLS accesa", [true, true], [/CREATE TABLE IF NOT EXISTS public\.ponte_wa_collega/.test(sql), /ALTER TABLE public\.ponte_wa_collega ENABLE ROW LEVEL SECURITY/.test(sql)]);
    c("migrazione: nessuna policy e nessun permesso al browser", [false, true, true], [/CREATE POLICY/.test(sql), /REVOKE ALL ON public\.ponte_wa_collega FROM anon/.test(sql), /REVOKE ALL ON public\.ponte_wa_collega FROM authenticated/.test(sql)]);
    c("migrazione: niente che cancelli o tocchi altre tabelle (fuori dai commenti)", false, /DROP |DELETE FROM|TRUNCATE|ALTER TABLE public\.(?!ponte_wa_collega)/i.test(sql));
    c("migrazione: come si annulla, scritto nel commento", true, /COME SI ANNULLA[\s\S]*DROP TABLE public\.ponte_wa_collega/.test(grezzo));
    const altre = readdirSync(join(radice, "supabase/migrations")).filter((n) => n.endsWith(".sql") && n !== FILE).sort();
    c("migrazione: viene dopo tutte le altre", true, FILE > altre.at(-1));

    // ── g) La fascia: il tasto solo quando serve ─────────────────────────
    const riga = (stato, ms = 10_000) => ({ stato, aggiornato_il: fa(ms) });
    c(
      "fascia: ricollegabile negli stati staccati col Mac acceso",
      [true, true, true, true, true],
      ["attesa_qr", "sessione_scaduta", "in_collegamento", "sostituita", "rete_assente"].map((s) => A.ricollegabile(riga(s), ADESSO)),
    );
    c("fascia: con errore (403/500) niente tasto: il ponte aspetta 30 minuti apposta", false, A.ricollegabile(riga("errore"), ADESSO));
    c("fascia: il codice nuovo si offre subito solo se WhatsApp lo chiede già", [true, true, false, false], ["attesa_qr", "sessione_scaduta", "rete_assente", "in_collegamento"].map((s) => A.codiceNuovoSubito(riga(s))));
    c(
      "fascia: non ricollegabile se collegato, coda piena, fermo, Mac zitto o nessuna riga",
      [false, false, false, false, false],
      [
        A.ricollegabile(riga("collegato"), ADESSO),
        A.ricollegabile(riga("coda_piena"), ADESSO),
        A.ricollegabile(riga("fermo"), ADESSO),
        A.ricollegabile(riga("rete_assente", A.SOGLIA_BATTITO_MS + 1_000), ADESSO),
        A.ricollegabile(null, ADESSO),
      ],
    );
    const ui = readFileSync(join(radice, "src/crm/chatwa/RicollegaPonte.tsx"), "utf8");
    c("fascia: il pannello c'è solo per chi ha «impostazioni»", true, /usePuo\(\)\("impostazioni"\)/.test(ui) && /if \(!puo\) return null;/.test(ui));
    c("fascia: il codice nuovo chiede conferma; il codice non si salva nel browser", [true, false], [/window\.confirm\(/.test(ui), /localStorage|sessionStorage|indexedDB/.test(ui)]);
    c("fascia: tasti da 44 px e scala t-*", [true, false], [/min-h-11 [^"]*lg:pointer-fine:min-h-8/.test(ui), /text-\[\d/.test(ui)]);
    c("fascia: le frasi non dicono QR, Baileys, token, sessione", false, /\b(QR|Baileys|token|JID|sessione|battito)\b/.test(ui.replace(/\/\*\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")));
    const fascia = readFileSync(join(radice, "src/crm/chatwa/StatoPonte.tsx"), "utf8");
    c("fascia: StatoPonte mostra RicollegaPonte solo con avviso.ricollegabile", true, fascia.includes("{avviso.ricollegabile && <RicollegaPonte codiceNuovo={!!avviso.codiceNuovo} />}"));
    c("fascia: il tasto del codice nuovo solo se WhatsApp lo chiede o dopo un riprova andato a vuoto", true, ui.includes("(codiceNuovo || riprovaFallita) &&"));

    // ── h) Il programma del Mac ──────────────────────────────────────────
    const src = join(radice, "strumenti/ponte-whatsapp/src");
    const K = await import(pathToFileURL(join(src, "collega.mjs")).href);
    const Q = await import(pathToFileURL(join(src, "qr.mjs")).href);
    const Lo = await import(pathToFileURL(join(src, "lotti.mjs")).href);
    const base = mkdtempSync(join(tmpdir(), "ponte-ricollega-"));
    try {
      //  Il codice al CRM: con `remoto` va in base64; `togli` manda null.
      const remoti = [];
      const q = Q.creaQr({
        percorso: join(base, "qr.png"),
        generaPng: async () => Buffer.from("PNGFINTO"),
        esegui: async () => {},
        remoto: async (png) => void remoti.push(png),
      });
      await q.mostra("2@CODICEFINTO");
      await q.mostra("2@CODICEFINTO2");
      q.togli();
      await new Promise((ok) => setTimeout(ok, 0));
      {
        const fatti = [];
        const lento = Q.creaQr({ percorso: join(base, "qr4.png"), generaPng: async () => Buffer.from("x"), esegui: async (cmd) => void fatti.push(cmd), remoto: () => new Promise(() => {}) });
        await lento.mostra("2@LENTO");
        c("Mac: un CRM lento non ferma il codice sul Mac (Anteprima e notifica partono lo stesso)", ["open", "osascript"], fatti);
      }
      c("Mac: ogni codice nuovo va a remoto in base64, togli manda null", [Buffer.from("PNGFINTO").toString("base64"), Buffer.from("PNGFINTO").toString("base64"), null], remoti);
      const qSenza = Q.creaQr({ percorso: join(base, "qr2.png"), generaPng: async () => Buffer.from("x"), esegui: async () => {} });
      await qSenza.mostra("2@ALTRO");
      c("Mac: senza remoto il codice resta solo sul Mac (come prima)", true, existsSync(join(base, "qr2.png")));
      const qGuasto = Q.creaQr({ percorso: join(base, "qr3.png"), generaPng: async () => Buffer.from("x"), esegui: async () => {}, remoto: async () => { throw new Error("rete"); } });
      await qGuasto.mostra("2@ALTRO");
      c("Mac: se l'invio al CRM fallisce il codice resta sul Mac", true, existsSync(join(base, "qr3.png")));

      //  `ricollega` con un Baileys finto.
      const socket = [];
      const baileys = {
        Browsers: { macOS: (b) => ["Mac OS", b, "14.4.1"] },
        useMultiFileAuthState: async (cartella) => ({ state: { cartella }, saveCreds: async () => {} }),
        makeWASocket: (opzioni) => {
          const ascolti = new Map();
          const s = {
            opzioni,
            chiuso: 0,
            user: { id: "390000000001:3@s.whatsapp.net" },
            ev: { on: (n, f) => ascolti.set(n, [...(ascolti.get(n) ?? []), f]) },
            ws: { on: () => {} },
            end: () => void s.chiuso++,
            emetti: async (n, d) => {
              for (const f of ascolti.get(n) ?? []) await f(d);
            },
          };
          socket.push(s);
          return s;
        },
      };
      const auth = join(base, "auth");
      let ora = ADESSO.getTime();
      mkdirSync(base, { recursive: true });
      const timer = [];
      const annullati = [];
      const qrFinto = { mostra: async () => {}, togli: () => {}, notifica: async () => {} };
      const col = K.creaCollegamento({
        baileys,
        percorsi: { auth, lid: join(base, "lid.json") },
        fila: Lo.creaFila({ cartella: join(base, "fila"), orologio: () => ora }),
        qr: qrFinto,
        registro: () => {},
        orologio: () => ora,
        casuale: () => 0.5,
        pianifica: (f, ms) => {
          timer.push({ f, ms });
          return timer.length;
        },
        annulla: (t) => void annullati.push(t),
      });
      await col.avvia();
      await socket[0].emetti("connection.update", { connection: "open" });
      c("Mac: collegato → ricollega non fa niente", [false, 1], [col.ricollega("riprova"), socket.length]);
      //  WhatsApp chiude (408): il ponte aspetta il suo turno.
      await socket[0].emetti("connection.update", { connection: "close", lastDisconnect: { error: { output: { statusCode: 408 } } } });
      c("Mac: dopo una chiusura c'è un'attesa programmata", true, timer.length === 1 && timer[0].ms > 0);
      c("Mac: modo sconosciuto rifiutato", false, col.ricollega("cancella"));
      const fatto = col.ricollega("riprova");
      await new Promise((ok) => setTimeout(ok, 0));
      c("Mac: riprova → attesa annullata, socket nuovo subito, stato in_collegamento", [true, [1], 2, "in_collegamento"], [fatto, annullati, socket.length, col.istantanea().stato]);
      //  Gli eventi del socket vecchio non contano più.
      await socket[0].emetti("connection.update", { connection: "close", lastDisconnect: { error: { output: { statusCode: 408 } } } });
      c("Mac: un evento del socket vecchio non programma un'altra attesa", 1, timer.length);
      c("Mac: un secondo ricollega entro 60 secondi è rifiutato (mai a raffica)", [false, 2], [col.ricollega("riprova"), socket.length]);
      ora += K.PAUSA_RICOLLEGA_MS + 1_000;
      mkdirSync(auth, { recursive: true });
      const prima = readdirSync(base).filter((n) => n.startsWith("auth.scollegato-")).length;
      col.ricollega("nuovo");
      await new Promise((ok) => setTimeout(ok, 0));
      const dopo = readdirSync(base).filter((n) => n.startsWith("auth.scollegato-")).length;
      c("Mac: nuovo → la sessione va da parte (spostata, non cancellata), socket nuovo", [prima + 1, 3, true], [dopo, socket.length, existsSync(auth)]);
      c("Mac: i socket vecchi si chiudono", [1, 1], [socket[0].chiuso, socket[1].chiuso]);
      await col.ferma();
      c("Mac: fermato → ricollega non fa niente", false, col.ricollega("riprova"));
      //  Il codice nuovo senza che WhatsApp lo chieda e senza un riprova prima: rifiutato.
      const nuovoCol = async (nome) => {
        const sk = [];
        const b = { ...baileys, makeWASocket: (o) => { const x = baileys.makeWASocket(o); sk.push(x); return x; } };
        const cc = K.creaCollegamento({
          baileys: b,
          percorsi: { auth: join(base, `auth-${nome}`), lid: join(base, `lid-${nome}.json`) },
          fila: Lo.creaFila({ cartella: join(base, `fila-${nome}`), orologio: () => ora }),
          qr: qrFinto,
          registro: () => {},
          orologio: () => ora,
          casuale: () => 0.5,
          pianifica: () => 1,
          annulla: () => {},
        });
        await cc.avvia();
        return { cc, sk };
      };
      {
        const { cc, sk } = await nuovoCol("a");
        await sk[0].emetti("connection.update", { connection: "close", lastDisconnect: { error: { output: { statusCode: 408 } } } });
        c("Mac: codice nuovo rifiutato se WhatsApp non lo chiede e non c'è stato un riprova", [false, 1], [cc.ricollega("nuovo"), sk.length]);
        await cc.ferma();
      }
      {
        const { cc, sk } = await nuovoCol("b");
        await sk[0].emetti("connection.update", { qr: "2@FINTO" });
        const permesso = cc.ricollega("nuovo");
        await new Promise((ok) => setTimeout(ok, 0));
        c("Mac: con WhatsApp che chiede già il codice, il codice nuovo è permesso", [true, 2], [permesso, sk.length]);
        await cc.ferma();
      }
    } finally {
      rmSync(base, { recursive: true, force: true });
    }

    const idx = readFileSync(join(src, "index.mjs"), "utf8");
    c("Mac: il codice va al CRM solo nei 10 minuti dopo una richiesta del titolare", [true, true], [/if \(png !== null && Date\.now\(\) > qrRemotoFino\) return;/.test(idx), /qrRemotoFino = Date\.now\(\) \+ RICOLLEGA_QR_MS;/.test(idx)]);
    c("Mac: la finestra si richiude se il Mac rifiuta la richiesta", true, idx.includes("if (!col.ricollega(modo)) qrRemotoFino = prima;"));
    c("Mac: gli invii del codice in fila (un codice vecchio non arriva dopo il null); un battito alla volta", [true, true], [idx.includes("filaQr = filaQr.then("), idx.includes("if (battitoInCorso) return;")]);
    c("Mac: mai con --senza-invio", true, /if \(!senzaInvio\) \{\s*mandaQr = /.test(idx) && /if \(senzaInvio \|\| \(modo !== "riprova"/.test(idx));
    c("Mac: battito ogni 15 s solo se staccato; fermato alla chiusura", [true, true], [/if \(col\.istantanea\(\)\.stato !== "collegato"\) void battito\(\);/.test(idx), /clearInterval\(battitiRapidi\);/.test(idx)]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
