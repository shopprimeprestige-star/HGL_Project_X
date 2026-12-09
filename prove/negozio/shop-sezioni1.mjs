/** ── VETRINA V1 · T88a + E18 T6b · SEZIONI SOTTO IL BLOCCO D'ACQUISTO, PRIMA PARTE, E «TI SERVE ANCHE» DELLA SCHEDA ───────
 *  Il componente VERO `SezioniScheda1` disegnato con esbuild + react-dom/server (aiuti di `_rende.mjs`) con i dati inventati di
 *  `_dati-vetrina.mjs`: «Il colore, alla luce del giorno» (solo patch, solo con foto o video), «Cosa c'è dentro» (cura) / «Nella confezione»
 *  (patch) / «Cosa contiene» (kit) come riga che si apre, «Come si usa» (passi numerati), «Scheda tecnica» (riga che si apre, mai una riga
 *  «da confermare») e «Avvertenze» (solo con voci). In fondo `CorrelatoScheda`, la card nuova di «Ti serve anche» (E18 C-30).
 *  Regole: slot vuoti = il blocco perde il media e tiene il testo (V1-T5); video senza copertina = non si disegna; nessuna sezione vuota
 *  (testo di riserva se il testo manca); nessuna stella, nessun «da confermare», nessuna parola vietata (V1-S5, V1-T6).
 *  `FotoShop` e `VideoSlot` sono quelli veri. Nessuna rete, nessun browser: fuoco e scorrimento restano [M]. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CATALOGO, CATALOGO_SENZA_FOTO, INVISIBLE_DERM, TARIFFA_OK, carrelloFinto, trovaParoleVietate } from "./_dati-vetrina.mjs";
import { gestore, rendiComponente } from "./_rende.mjs";

const per = (slug, catalogo = CATALOGO) => catalogo.find((p) => p.slug === slug);
/** Il testo che si legge: senza marcatura, spazi fissi come spazi. */
const leggibile = (html) => html.replace(/<[^>]*>/g, " ").replace(/ /g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();
const conta = (html, re) => (html.match(re) ?? []).length;
const attr = (tag, nome) => (tag?.match(new RegExp(`\\s${nome}="([^"]*)"`, "i")) ?? [])[1];
const copia = (x) => structuredClone(x);
/** Come la scrive il disegno: l'apostrofo diventa `&#x27;` nell'attributo. */
const esc = (t) => String(t).replace(/'/g, "&#x27;");

export async function prove(mod, { c, gruppo, radice }) {
  gruppo("VETRINA V1 · T88a · SEZIONI SOTTO IL BLOCCO D'ACQUISTO, PRIMA PARTE (23/11/2026)");
  const KS = mod["shop/cms/vetrina-scheda"];
  const KC = mod["shop/cms/vetrina-contenuto"];
  const file = join(radice, "src/components/shop/scheda/SezioniScheda1.tsx");
  const sorgente = readFileSync(file, "utf8");

  // ── i contenuti dell'editor (T80): testi e media come li dà il server, passati per `testiDi`/`mediaDi` ──
  const BASE = "https://prova.test/slot";
  const SALVATI = {
    testi: { "shop.coloriTrascrizione": "Il testo parlato del video dei colori." },
    media: {
      "shop.pacco": `${BASE}/pacco.webp`,
      "shop.coloriFoto": `${BASE}/colori-foto.webp`,
      "shop.coloriVideo": `${BASE}/colori-video.mp4`,
      "shop.coloriPoster": `${BASE}/colori-poster.webp`,
    },
  };
  const dati = (contenuto = SALVATI) => ({ testi: KC.testiDi(contenuto), media: KC.mediaDi(contenuto) });
  const VUOTO = dati({ testi: {}, media: {} });

  // L'ordine lo decide `bloccheScheda`; il componente disegna nell'ordine in cui riceve i blocchi. Qui li si mette nell'ordine di C-21 (come si usa prima
  // della confezione), così la prova è uguale prima e dopo il cambio di `bloccheScheda` (T6a).
  const C21 = ["galleria", "acquisto", "diCosaSiTratta", "colore", "comeSiUsa", "confezione", "faq", "schedaTecnica", "avvertenze", "descrizioneCompleta", "box", "tiServeAnche"];
  const blocchiDi = (p) => KS.bloccheScheda(p, { tariffa: TARIFFA_OK }).sort((a, b) => C21.indexOf(a.id) - C21.indexOf(b.id));
  const disegna = async (p, extra = {}, stato = {}) => {
    const { blocchi = blocchiDi(p), contenuto = dati(), ...resto } = extra;
    return rendiComponente(radice, file, "SezioniScheda1", { prodotto: p, blocchi, testi: contenuto.testi, media: contenuto.media, ...resto }, stato);
  };
  const html = async (p, extra, stato) => (await disegna(p, extra, stato)).html;
  /** I titoli (h2) di una pagina, come testo. Le righe che si aprono hanno il titolo dentro un bottone dentro l'h2. */
  const titoli = (h) => [...h.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => leggibile(m[1]));
  /** Il pezzo di HTML della sezione col titolo `titolo` (dal suo `<section` al `</section>`). */
  const sezione = (h, titolo) => {
    const i = h.indexOf(`>${esc(titolo)}</`);
    if (i < 0) return "";
    const da = h.lastIndexOf("<section", i);
    return h.slice(da, h.indexOf("</section>", i) + 10);
  };
  const hTesto = (h, t) => titoli(h).includes(t);
  const T = { colore: "Il colore, alla luce del giorno", confezione: "Nella confezione", cosa: "Cosa contiene", dentro: "Cosa c'è dentro", uso: "Come si usa", tecnica: "Scheda tecnica", avv: "Avvertenze" };
  /** Una riga che si apre: il bottone nell'h2, chiuso a server, e il suo contenuto (sempre nel DOM, `hidden`). */
  const riga = (s) => {
    const b = s.match(/<button\b[^>]*aria-expanded="[^"]*"[^>]*>/)?.[0];
    const id = attr(b, "aria-controls");
    return { bottone: b, id, aperta: attr(b, "aria-expanded"), contenuto: id ? s.match(new RegExp(`<div\\b[^>]*id="${id}"[^>]*>`))?.[0] : undefined };
  };

  const alfa = per("patch-prova-alfa");
  const hAlfa = await html(alfa);
  const tAlfa = leggibile(hAlfa);

  // ════ 1 · LE SEZIONI, L'ORDINE, I TITOLI ═══════════════════════════════════
  c("una patch: i cinque titoli, ognuno un h2 (e nessun altro)", [T.colore, T.uso, T.confezione, T.tecnica, T.avv], titoli(hAlfa));
  // prima → dopo, perché: «colore, confezione, come si usa» → «colore, come si usa, confezione» (C-21: come si usa prima del contenuto)
  c("ordine (C-21): colore, come si usa, confezione, scheda tecnica, avvertenze", true, [T.colore, T.uso, T.confezione, T.tecnica, T.avv].map((t) => hAlfa.indexOf(`>${t}<`)).every((n, i, v) => n > 0 && (i === 0 || n > v[i - 1])));
  // prima → dopo, perché: le due sezioni che ora sono una riga che si apre hanno il titolo dentro il bottone (non c'è un id sull'h2): il nome è `aria-label` = il titolo
  c("ogni sezione è una <section> col titolo come nome (aria-labelledby che punta al suo h2; per le righe che si aprono, aria-label uguale al titolo)", true, [T.colore, T.confezione, T.uso, T.tecnica, T.avv].every((t) => {
    const s = sezione(hAlfa, t);
    const apertura = s.match(/^<section\b[^>]*>/)?.[0];
    const id = attr(apertura, "aria-labelledby");
    return (!!id && new RegExp(`<h2\\b[^>]*id="${id}"`).test(s)) || attr(apertura, "aria-label") === t;
  }));
  c("i testi vengono da `testi-shop.ts`: nessun titolo scritto nel componente", [false, true], [/Il colore, alla luce del giorno|Nella confezione|Scheda tecnica|Come si usa|Hai dubbi tra due tonalit/.test(sorgente.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")), /TESTI_SHOP\.scheda/.test(sorgente)]);
  c("nessuna stella, recensione, barrato, ombra, gradiente nel disegno e nessuna parola vietata", [[], false], [trovaParoleVietate(hAlfa), /\bstar\b|stell|recension|★|shadow|gradient|backdrop|blur/i.test(hAlfa)]);
  c("nessun «da confermare», nessun segnaposto aperto, nessun «undefined»/«null» nel testo", false, /da confermare|\{\{|undefined|\bnull\b|NaN/i.test(tAlfa));

  // ── i blocchi comandano: senza il blocco la sezione non c'è ──
  const senza = (id) => blocchiDi(alfa).filter((b) => b.id !== id);
  c("senza il blocco `colore` niente colore (decide `bloccheScheda`, non il componente)", [false, true], [hTesto(await html(alfa, { blocchi: senza("colore") }), T.colore), hTesto(await html(alfa, { blocchi: senza("avvertenze") }), T.colore)]);
  c("un blocco che non è suo (galleria, acquisto, faq, box, tiServeAnche) non disegna niente: solo i blocchi di T88a", true, !/Domande frequenti|Non è il prodotto giusto|Ti serve anche|Aggiungi al carrello/.test(tAlfa) && leggibile(await html(alfa, { blocchi: [{ id: "galleria" }, { id: "faq" }, { id: "box" }] })) === "");
  c("nessun blocco suo = nessun nodo (stringa vuota, non un <div> vuoto)", "", await html(alfa, { blocchi: [{ id: "galleria" }, { id: "faq" }] }));

  // ── `parte`: la pagina sul computer mette colore e confezione sotto la galleria e il resto a tutta larghezza ──
  const hMedia = await html(alfa, { parte: "media" });
  const hTesto2 = await html(alfa, { parte: "testo" });
  c("`parte=\"media\"`: solo colore e confezione", [true, true, false, false, false], [T.colore, T.confezione, T.uso, T.tecnica, T.avv].map((t) => hTesto(hMedia, t)));
  c("`parte=\"testo\"`: solo come si usa, scheda tecnica, avvertenze", [false, false, true, true, true], [T.colore, T.confezione, T.uso, T.tecnica, T.avv].map((t) => hTesto(hTesto2, t)));
  // prima → dopo, perché: le due parti messe in fila (colore, confezione | come si usa…) non sono più nell'ordine del disegno intero (C-21: come si usa prima della confezione); dicono le stesse sezioni e le stesse parole
  c("le due parti insieme dicono quello che dice il disegno intero (stesse sezioni, stesse parole; l'ordine è dei blocchi)", [[...titoli(hAlfa)].sort(), leggibile(hAlfa).split(" ").sort()], [[...titoli(hMedia), ...titoli(hTesto2)].sort(), `${leggibile(hMedia)} ${leggibile(hTesto2)}`.split(" ").sort()]);

  // ════ 2 · IL COLORE, ALLA LUCE DEL GIORNO (solo patch) ═════════════════════
  const sColore = sezione(hAlfa, T.colore);
  const tColore = leggibile(sColore);
  // prima → dopo, perché: il testo cambia secondo i media (foto e video / solo foto / solo video, 3.2 F) e la chiusura c'è solo con WhatsApp confermato (C-26)
  const TXT = { fotoVideo: "A schermo i colori possono cambiare. Nelle foto e nel video vedi il campione alla luce del giorno, vicino a una base vera.", foto: "A schermo i colori possono cambiare. Nelle foto vedi il campione alla luce del giorno, vicino a una base vera.", video: "A schermo i colori possono cambiare. Nel video vedi il campione alla luce del giorno, vicino a una base vera." };
  const CHIUSURA = "Hai dubbi tra due tonalità? Scrivici, scegliamo insieme.";
  c("colore con foto e video: il testo «foto e video»; senza WhatsApp confermato nessuna chiusura", [true, false, false, false], [tColore.includes(TXT.fotoVideo), tColore.includes("Hai dubbi"), tColore.includes(TXT.foto), tColore.includes(TXT.video)]);
  c("colore con WhatsApp confermato: la chiusura c'è, una volta", 1, conta(leggibile(sezione(await html(alfa, { whatsapp: true }), T.colore)), /Hai dubbi tra due tonalità\? Scrivici, scegliamo insieme\./g));
  const imgColore = sColore.match(/<img\b[^>]*>/g) ?? [];
  const fotoColore = imgColore.find((i) => attr(i, "src") === SALVATI.media["shop.coloriFoto"]);
  c("colore: la foto dell'anello colori è una <img> vera (FotoShop), 4:3, con la descrizione del CMS, lazy", [true, "960", "720", "lazy", true], [!!fotoColore, attr(fotoColore, "width"), attr(fotoColore, "height"), attr(fotoColore, "loading"), /aspect-ratio:\s*4\s*\/\s*3/.test(sColore)]);
  c("colore: la descrizione della foto è quella dell'editor (non vuota)", true, !!attr(fotoColore, "alt") && attr(fotoColore, "alt") === dati().testi["shop.coloriFoto.alt"]);
  const bottoneVideo = sColore.match(/<button\b[^>]*>/)?.[0];
  c("colore: il video è con la copertina e un bottone «Guarda come si abbina il colore» (un solo <button>), niente <video> prima del clic", [1, "button", true, 0], [conta(sColore, /<button\b/g), "button", attr(bottoneVideo, "aria-label")?.includes("Guarda come si abbina il colore"), conta(sColore, /<video\b/g)]);
  c("colore: la copertina è quella dello slot; il bottone ha il tipo giusto e un nome", [true, "button"], [sColore.includes(SALVATI.media["shop.coloriPoster"]), attr(bottoneVideo, "type") === "button" ? "button" : "?"]);
  c("colore: il testo parlato sta in «Leggi il testo del video» (details/summary), con il testo", [true, true], [/<details\b/.test(sColore) && tColore.includes("Leggi il testo del video"), tColore.includes(SALVATI.testi["shop.coloriTrascrizione"])]);
  c("colore: i media stanno PRIMA del testo nell'ordine del documento (la <img> prima del titolo)", true, sColore.indexOf("<img") < sColore.indexOf(`>${T.colore}</h2>`));
  c("colore: due colonne (media a sinistra) solo se c'è lo spazio per davvero: container query, non la larghezza dello schermo", [true, false], [/@container/.test(sColore) && /@2xl:grid-cols-2/.test(sColore), /\b(md|lg|sm):grid-cols-2/.test(sColore)]);

  // ── slot vuoti (V1-T5): senza foto né video del colore la sezione non c'è (C-26: prima prometteva foto che potevano non esserci) ──
  c("colore con tutti gli slot vuoti: nessuna sezione, nemmeno con WhatsApp confermato (prima restava il solo testo)", [false, false], [hTesto(await html(alfa, { contenuto: VUOTO }), T.colore), hTesto(await html(alfa, { contenuto: VUOTO, whatsapp: true }), T.colore)]);
  const senzaCopertina = dati({ ...SALVATI, media: { ...SALVATI.media, "shop.coloriPoster": "" } });
  const sSenzaCopertina = sezione(await html(alfa, { contenuto: senzaCopertina }), T.colore);
  c("video SENZA copertina = non si disegna (né bottone né testo parlato); la foto resta e il testo è quello «solo foto»", [0, 0, false, true, true], [conta(sSenzaCopertina, /<button\b/g), conta(sSenzaCopertina, /<video\b/g), /Leggi il testo del video/.test(sSenzaCopertina), sSenzaCopertina.includes(SALVATI.media["shop.coloriFoto"]), leggibile(sSenzaCopertina).includes(TXT.foto)]);
  const soloFoto = dati({ ...SALVATI, media: { "shop.coloriFoto": SALVATI.media["shop.coloriFoto"] } });
  const sSoloFoto = sezione(await html(alfa, { contenuto: soloFoto }), T.colore);
  c("solo la foto: testo «solo foto», niente video, niente «Guarda come si abbina il colore», niente testo parlato (non c'è il video)", [true, true, 0, false, false], [sSoloFoto.includes(SALVATI.media["shop.coloriFoto"]), leggibile(sSoloFoto).includes(TXT.foto), conta(sSoloFoto, /<button\b/g), /Guarda come si abbina/.test(sSoloFoto), /Leggi il testo del video/.test(sSoloFoto)]);
  const soloVideo = dati({ ...SALVATI, media: { ...SALVATI.media, "shop.coloriFoto": "" } });
  const sSoloVideo = sezione(await html(alfa, { contenuto: soloVideo }), T.colore);
  c("solo il video: testo «solo video», nessuna <img> di foto, il bottone «Guarda come si abbina il colore» c'è, il testo parlato c'è", [true, 1, false, true, true], [leggibile(sSoloVideo).includes(TXT.video), conta(sSoloVideo, /<button\b/g), sSoloVideo.includes(SALVATI.media["shop.coloriFoto"]), /Guarda come si abbina il colore/.test(sSoloVideo), /Leggi il testo del video/.test(sSoloVideo)]);
  c("solo il video, senza video usabile e senza foto: nessuna sezione (video senza copertina non conta)", false, hTesto(await html(alfa, { contenuto: dati({ ...SALVATI, media: { "shop.coloriVideo": SALVATI.media["shop.coloriVideo"] } }) }), T.colore));
  const senzaAlt = dati({ testi: { "shop.coloriFoto.alt": "" }, media: SALVATI.media });
  const sSenzaAlt = sezione(await html(alfa, { contenuto: senzaAlt }), T.colore);
  c("una foto senza la sua descrizione non si disegna (il video non c'entra: ha la sua) e il testo diventa «solo video»", [0, true], [conta(sSenzaAlt.replace(/<button[\s\S]*?<\/button>/g, ""), /<img\b[^>]*colori-foto/g), leggibile(sSenzaAlt).includes(TXT.video)]);

  // ── testo parlato e descrizioni: senza vero non si disegna ──
  const sParlato = async (parlato) => sezione(await html(alfa, { contenuto: { testi: { ...dati().testi, "shop.coloriTrascrizione": parlato }, media: dati().media } }), T.colore);
  c("testo parlato «da confermare» o con segnaposto (passato com'è, senza `testiDi`): niente «Leggi il testo del video», il video resta", [false, false, 1], [/<details\b/.test(await sParlato("Da confermare: il parlato")), /<details\b/.test(await sParlato("Il parlato {{da scrivere}}")), conta(await sParlato("Da confermare"), /<button\b/g)]);
  c("testo parlato vero: «Leggi il testo del video» c'è", true, /<details\b/.test(await sParlato("Il parlato vero.")));
  const conAlt = async (chiave) => sezione(await html(alfa, { contenuto: { testi: { ...dati().testi, [chiave]: "" }, media: dati().media } }), T.colore);
  c("copertina SENZA descrizione: il video non si disegna (né bottone né testo parlato); la foto resta", [0, false, true], [conta(await conAlt("shop.coloriPoster.alt"), /<button\b/g), /<details\b/.test(await conAlt("shop.coloriPoster.alt")), (await conAlt("shop.coloriPoster.alt")).includes(SALVATI.media["shop.coloriFoto"])]);
  c("video SENZA descrizione: il video non si disegna (la descrizione dà il nome al bottone)", [0, false], [conta(await conAlt("shop.coloriVideo.alt"), /<button\b/g), /<details\b/.test(await conAlt("shop.coloriVideo.alt"))]);

  // ── la chiusura: solo con WhatsApp confermato, e un'azione solo se la pagina la dà ──
  c("colore: senza `whatsapp` nessuna chiusura, nemmeno se la pagina dà `onConsulenza` (prima c'era sempre)", [false, 1], [/Hai dubbi/.test(leggibile(sezione(await html(alfa, { contenuto: soloFoto, onConsulenza: () => {} }), T.colore))), conta(sColore, /<button\b/g)]);
  const sSoloTesto = sezione(await html(alfa, { contenuto: soloFoto, whatsapp: true }), T.colore);
  c("colore: con WhatsApp ma senza `onConsulenza` la chiusura è solo testo (nessun <button>)", [true, 0], [leggibile(sSoloTesto).includes(CHIUSURA), conta(sSoloTesto, /<button\b/g)]);
  let chiamate = 0;
  const prova = await disegna(alfa, { contenuto: soloFoto, whatsapp: true, onConsulenza: () => (chiamate += 1) });
  const sConsulenza = sezione(prova.html, T.colore);
  c("colore: con WhatsApp e `onConsulenza` la frase «Hai dubbi tra due tonalità? Scrivici, scegliamo insieme.» è un bottone da 44 px, un clic = una chiamata", [1, true, true, 1], [conta(sConsulenza, /<button\b/g), /<button\b(?=[^>]*type="button")(?=[^>]*min-h-11)[^>]*>Hai dubbi tra due tonalità\? Scrivici, scegliamo insieme\.<\/button>/.test(sConsulenza), !leggibile(sConsulenza.replace(/<button[\s\S]*?<\/button>/g, "")).includes("Hai dubbi"), (gestore(prova.pagina, "button", "Hai dubbi")(), chiamate)]);

  // ── sul telefono non ripete foto e video già in galleria (C-26): `escludi` = gli indirizzi, nascosti sotto i 1024 px (non tolti: sul computer ci sono) ──
  const FOTO = SALVATI.media["shop.coloriFoto"], VIDEO = SALVATI.media["shop.coloriVideo"];
  const sEscFoto = sezione(await html(alfa, { escludi: [FOTO] }), T.colore);
  const spanFoto = sEscFoto.match(/<span\b[^>]*>(?=<img\b[^>]*colori-foto)/)?.[0];
  c("`escludi` una foto: la foto è nascosta sotto i 1024 px (max-lg:hidden) ma c'è; il video no", [true, true, false], [/max-lg:hidden/.test(spanFoto ?? ""), sEscFoto.includes(FOTO), /<div\b[^>]*max-lg:hidden[^>]*>\s*<div\b[^>]*relative/.test(sEscFoto)]);
  c("`escludi` il video: il bottone c'è dentro un contenitore nascosto sotto i 1024 px, la foto no", [true, false], [/<div\b[^>]*max-lg:hidden[^>]*><div\b/.test(sezione(await html(alfa, { escludi: [VIDEO] }), T.colore)), /max-lg:hidden/.test(sezione(await html(alfa, { escludi: [VIDEO] }), T.colore).match(/<span\b[^>]*>(?=<img\b[^>]*colori-foto)/)?.[0] ?? "")]);
  const sEscTutto = sezione(await html(alfa, { escludi: [FOTO, VIDEO] }), T.colore);
  c("`escludi` tutto: il testo resta, la colonna dei media è nascosta sotto i 1024 px e le due colonne partono solo da lì (lg:@2xl), mai una metà vuota", [true, true, true, false], [leggibile(sEscTutto).includes(TXT.fotoVideo), /<div\b[^>]*flex flex-col[^>]*max-lg:hidden|<div\b[^>]*max-lg:hidden[^>]*flex flex-col/.test(sEscTutto), /lg:@2xl:grid-cols-2/.test(sEscTutto), /(?<!lg:)@2xl:grid-cols-2/.test(sEscTutto)]);
  c("senza `escludi` niente è nascosto", false, /max-lg:hidden/.test(sColore));

  // ── solo patch ──
  const cura = per("balsamo-prova");
  const kit = per("kit-prova");
  c("sulla cura e sul kit nessun «colore», anche se la pagina passa il blocco per errore", [false, false], [hTesto(await html(cura, { blocchi: [...blocchiDi(cura), { id: "colore" }] }), T.colore), hTesto(await html(kit, { blocchi: [...blocchiDi(kit), { id: "colore" }] }), T.colore)]);
  c("sulla cura nessun testo del colore e nessun video dei colori", false, /alla luce del giorno|tonalità|abbina il colore/i.test(leggibile(await html(cura))));

  // ════ 3 · NELLA CONFEZIONE ═════════════════════════════════════════════════
  const sConf = sezione(hAlfa, T.confezione);
  const proprio = alfa.media.find((m) => m.slot === "confezione");
  c("confezione: le voci sono un elenco di testo (<ul>, un <li> per voce)", [1, 2, true], [conta(sConf, /<ul\b/g), conta(sConf, /<li\b/g), alfa.confezione.every((v) => sConf.includes(`>${v}</li>`))]);
  const imgConf = sConf.match(/<img\b[^>]*>/g) ?? [];
  c("confezione: la foto è QUELLA DEL PRODOTTO (slot confezione) se c'è, con la sua descrizione; non quella globale", [1, proprio.alt, false], [imgConf.length, attr(imgConf[0], "alt"), sConf.includes(SALVATI.media["shop.pacco"])]);
  c("confezione: foto 4:3 (FotoShop, uso «pacco»), lazy, con srcset della foto del prodotto", [true, "lazy", true], [/aspect-ratio:\s*4\s*\/\s*3/.test(sConf), attr(imgConf[0], "loading"), /480w/.test(imgConf[0] ?? "")]);
  const senzaSua = copia(alfa);
  senzaSua.media = senzaSua.media.filter((m) => m.slot !== "confezione");
  const sPacco = sezione(await html(senzaSua), T.confezione);
  const imgPacco = sPacco.match(/<img\b[^>]*>/g) ?? [];
  c("confezione: il prodotto senza la sua foto usa `shop.pacco` (foto globale, un solo file) con la descrizione dell'editor", [1, SALVATI.media["shop.pacco"], esc(dati().testi["shop.pacco.alt"])], [imgPacco.length, attr(imgPacco[0], "src"), attr(imgPacco[0], "alt")]);
  // una foto «confezione» del prodotto senza nessuna misura usabile non conta: o `shop.pacco`, o niente (mai una seconda colonna vuota)
  const sSenzaMisure = copia(alfa);
  sSenzaMisure.media = sSenzaMisure.media.map((m) => (m.slot === "confezione" ? { ...m, src: null } : m));
  const sSenzaMisureConPacco = sezione(await html(sSenzaMisure), T.confezione);
  const sSenzaMisureVuoto = sezione(await html(sSenzaMisure, { contenuto: VUOTO }), T.confezione);
  c("confezione: la foto del prodotto senza misure (`src` nullo) cade su `shop.pacco`", [1, SALVATI.media["shop.pacco"]], [conta(sSenzaMisureConPacco, /<img\b/g), attr(sSenzaMisureConPacco.match(/<img\b[^>]*>/)?.[0], "src")]);
  c("confezione: né foto utilizzabile né `shop.pacco` = una colonna sola (nessuna griglia a due colonne vuota), l'elenco c'è", [false, 0, 2], [/@2xl:grid-cols-2/.test(sSenzaMisureVuoto), conta(sSenzaMisureVuoto, /<img\b/g), conta(sSenzaMisureVuoto, /<li\b/g)]);
  const sSenzaMisure0 = copia(alfa);
  sSenzaMisure0.media = sSenzaMisure0.media.map((m) => (m.slot === "confezione" ? { ...m, src: {} } : m));
  c("confezione: anche una foto con l'oggetto `src` vuoto (nessuna misura) non apre la seconda colonna", false, /@2xl:grid-cols-2/.test(sezione(await html(sSenzaMisure0, { contenuto: VUOTO }), T.confezione)));
  c("confezione: l'<ul> dichiara il suo ruolo (`role=\"list\"`, come i passi)", true, /<ul\b[^>]*role="list"/.test(sConf));
  const sNiente = sezione(await html(senzaSua, { contenuto: VUOTO }), T.confezione);
  c("confezione: né la sua foto né `shop.pacco` = nessuna <img>, resta l'elenco", [0, 2], [conta(sNiente, /<img\b/g), conta(sNiente, /<li\b/g)]);
  const hKit = await html(kit);
  // ── E18 C-27: il titolo lo decide il TIPO (cura «Cosa c'è dentro», patch «Nella confezione», kit «Cosa contiene»); prima: «Cosa contiene» il kit, «Nella confezione» tutto il resto ──
  const hCura = await html(cura);
  c("titolo per tipo: la cura «Cosa c'è dentro», la patch «Nella confezione», il kit «Cosa contiene» (mai due titoli insieme)", [[T.dentro], [T.confezione], [T.cosa]], [titoli(hCura).filter((t) => [T.dentro, T.confezione, T.cosa].includes(t)), titoli(hAlfa).filter((t) => [T.dentro, T.confezione, T.cosa].includes(t)), titoli(hKit).filter((t) => [T.dentro, T.confezione, T.cosa].includes(t))]);
  c("il titolo non dipende dal blocco: anche con `titolo: \"confezione\"` sulla cura vale «Cosa c'è dentro»", true, hTesto(await html(cura, { blocchi: blocchiDi(cura).map((b) => (b.id === "confezione" ? { ...b, titolo: "confezione" } : b)) }), T.dentro));
  // ── E18 C-23: riga che si apre (56 px, titolo 18/600, freccia 20 px in 200 ms), chiusa a server (sul telefono), il contenuto resta nel DOM ──
  const rConf = riga(sConf);
  c("confezione: una riga che si apre, chiusa; bottone nell'h2, contenuto collegato e `hidden` ma nel DOM (le voci ci sono)", ["button", "false", true, true, true], [attr(rConf.bottone, "type"), rConf.aperta, /<h2\b[^>]*><button\b/.test(sConf), /\bhidden\b/.test(rConf.contenuto ?? ""), alfa.confezione.every((v) => sConf.includes(`>${v}</li>`))]);
  c("riga: altezza 56 (min-h-14), titolo 18/600 (text-lg font-semibold), freccia 20 px (h-5 w-5) che gira in 200 ms e si ferma con il movimento ridotto", [true, true, true, true], [/<button\b[^>]*\bmin-h-14\b/.test(sConf), /\btext-lg\b[^"]*\bfont-semibold\b|\bfont-semibold\b[^"]*\btext-lg\b/.test(sConf), /<svg\b(?=[^>]*aria-hidden="true")(?=[^>]*\bh-5\b)(?=[^>]*\bw-5\b)/.test(sConf), /duration-200/.test(sConf) && /motion-reduce:transition-none/.test(sConf)]);
  c("riga: filo sottile sopra e sotto (border-t sulla riga, border-b sul gruppo)", true, /border-b border-\[#0A1430\]\/15/.test(sConf) && /border-t border-\[#0A1430\]\/15/.test(sConf));
  const sTec0 = sezione(hAlfa, T.tecnica);
  const rTec = riga(sTec0);
  c("scheda tecnica: una riga che si apre, chiusa (sul telefono e sul computer), la tabella resta nel DOM", ["false", true, 1], [rTec.aperta, /\bhidden\b/.test(rTec.contenuto ?? ""), conta(sTec0, /<table\b/g)]);
  c("«Come si usa» e «Avvertenze» sono sempre aperte: nessun bottone che le chiude", [0, 0], [conta(sezione(hAlfa, T.uso), /aria-expanded/g), conta(sezione(hAlfa, T.avv), /aria-expanded/g)]);
  c("solo il contenuto si apre da sé sul computer (una sola `matchMedia` a 1024 px nel sorgente, passata alla riga come `aperta`), la scheda tecnica no", [1, 1, 1], [conta(sorgente, /matchMedia\("\(min-width: 1024px\)"\)/g), conta(sorgente, /aperta=\{computer\}/g), conta(sorgente, /<RigaAccordion\b/g) - 1]);
  // ── E18 C-22: il pannello della confezione è `--light-panel` senza la griglia di `.bg-light-panel`; senza foto non c'è pannello ──
  c("confezione con foto: pannello `bg-[var(--light-panel)]` (la tinta della foto), MAI `bg-light-panel` (disegna una griglia di linee), angoli 14, padding 20 / 32", [true, false, true, true], [/bg-\[var\(--light-panel\)\]/.test(sConf), /bg-light-panel/.test(sConf), /rounded-\[14px\]/.test(sConf), /\bp-5\b[^"]*\bsm:p-8\b/.test(sConf)]);
  c("confezione senza foto: solo l'elenco a tutta larghezza, nessun pannello", [false, false], [/light-panel/.test(sNiente), /rounded-\[14px\]/.test(sNiente)]);
  // ── E18 C-27: per la cura «Ingredienti» sta fra le righe del «Cosa c'è dentro» e non si ripete nella scheda tecnica ──
  const conIngredienti = (p) => { const x = copia(p); x.caratteristiche = [...x.caratteristiche, { etichetta: "Ingredienti", valore: "Acqua, glicerina" }]; return x; };
  const curaIng = conIngredienti(cura);
  const hCuraIng = await html(curaIng);
  c("cura: «Ingredienti: …» è una riga del «Cosa c'è dentro», dopo le righe della confezione, e nella scheda tecnica non c'è più (una volta sola in tutta la pagina)", [true, false, 1, true], [sezione(hCuraIng, T.dentro).includes(">Ingredienti: Acqua, glicerina</li>"), /<th\b[^>]*>Ingredienti</.test(sezione(hCuraIng, T.tecnica)), conta(hCuraIng, /Acqua, glicerina/g), sezione(hCuraIng, T.dentro).lastIndexOf("<li") > sezione(hCuraIng, T.dentro).indexOf(`>${cura.confezione[0]}</li>`)]);
  c("cura: la scheda tecnica tiene le altre righe", cura.caratteristiche.length, conta(sezione(hCuraIng, T.tecnica), /<tr\b/g));
  const patchIng = conIngredienti(alfa);
  const hPatchIng = await html(patchIng);
  c("patch con una riga «Ingredienti»: resta nella scheda tecnica (la regola è della cura), non entra nella confezione", [1, false], [conta(sezione(hPatchIng, T.tecnica), /<th\b[^>]*>Ingredienti</g), /Ingredienti/.test(sezione(hPatchIng, T.confezione))]);
  const curaSenzaConf = conIngredienti(cura);
  curaSenzaConf.confezione = [];
  const hSenzaConf = await html(curaSenzaConf);
  // prima → dopo (E18 T7, C-27): `bloccheScheda` ora emette il blocco `confezione` (voci vuote) per la cura con la sola riga «Ingredienti»: «Cosa c'è dentro» c'è e la riga sta lì, una volta sola
  c("cura con «Ingredienti» ma senza righe di confezione: il blocco c'è (voci vuote), quindi «Cosa c'è dentro» con la riga, e la riga non si ripete nella scheda tecnica (una volta)", [true, 1], [hTesto(hSenzaConf, T.dentro), conta(hSenzaConf, /Acqua, glicerina/g)]);
  c("«Ingredienti» di una riga da confermare o vuota non entra nel «Cosa c'è dentro»", false, /Ingredienti:/.test(await html(cura, { blocchi: blocchiDi(cura).map((b) => (b.id === "schedaTecnica" ? { ...b, righe: [...b.righe, { etichetta: "Ingredienti", valore: "Da confermare" }] } : b)) })));
  c("kit: «Cosa contiene» al posto di «Nella confezione», sempre un elenco di testo", [true, false, true, 2], [hTesto(hKit, T.cosa), hTesto(hKit, T.confezione), kit.confezione.every((v) => sezione(hKit, T.cosa).includes(`>${v}</li>`)), conta(sezione(hKit, T.cosa), /<li\b/g)]);
  const vuotaConf = copia(alfa);
  vuotaConf.confezione = [];
  c("confezione senza voci: nessuna sezione, nemmeno con la foto (mai un titolo sopra il vuoto)", false, hTesto(await html(vuotaConf, { blocchi: [...blocchiDi(alfa).filter((b) => b.id !== "confezione"), { id: "confezione", titolo: "confezione", voci: [] }] }), T.confezione));
  c("confezione: le voci con un segnaposto aperto o «da confermare» o vuote non si disegnano", [1, false], [conta(sezione(await html(alfa, { blocchi: blocchiDi(alfa).map((b) => (b.id === "confezione" ? { ...b, voci: ["Un pezzo vero", "Da confermare: cosa c'è", "Qualcosa {{da dire}}", "  "] } : b)) }), T.confezione), /<li\b/g), /da confermare|\{\{/i.test(leggibile(await html(alfa, { blocchi: blocchiDi(alfa).map((b) => (b.id === "confezione" ? { ...b, voci: ["Un pezzo vero", "Da confermare: cosa c'è", "Qualcosa {{da dire}}"] } : b)) })))]);

  // ════ 4 · COME SI USA ══════════════════════════════════════════════════════
  const sUso = sezione(hAlfa, T.uso);
  c("come si usa: un elenco ordinato (<ol>) con un <li> per passo, nell'ordine del prodotto", [1, 2, true], [conta(sUso, /<ol\b/g), conta(sUso, /<li\b/g), sUso.indexOf(alfa.passi[0]) > 0 && sUso.indexOf(alfa.passi[0]) < sUso.indexOf(alfa.passi[1])]);
  c("come si usa: il numero grande `ng-pillar__num` (1, 2) su ogni passo, nascosto a chi legge (la lista già numera)", [2, ["1", "2"], 2], [conta(sUso, /class="ng-pillar__num"/g), [...sUso.matchAll(/<span\b[^>]*class="ng-pillar__num"[^>]*>(\d+)<\/span>/g)].map((m) => m[1]), conta(sUso, /<span\b(?=[^>]*aria-hidden="true")[^>]*class="ng-pillar__num"|<span\b(?=[^>]*class="ng-pillar__num")[^>]*aria-hidden="true"/g)]);
  c("come si usa: l'elenco dichiara il suo ruolo (list-none toglie la lista a VoiceOver) e il testo ha spazio per il numero", [true, true], [/<ol\b[^>]*role="list"/.test(sUso), /<li\b[^>]*\bpr-1[4-9]\b|<li\b[^>]*\bpr-2\d\b/.test(sUso)]);
  const tantiPassi = copia(alfa);
  tantiPassi.passi = ["Uno.", "Due.", "Tre.", "Quattro.", "Cinque.", "Sei.", "Sette.", "Otto.", "Nove.", "Dieci.", "Undici."];
  const numeri = [...sezione(await html(tantiPassi), T.uso).matchAll(/ng-pillar__num[^>]*>(\d+)</g)].map((m) => m[1]);
  c("come si usa con 11 passi: i numeri arrivano a 11", ["1", "11", 11], [numeri[0], numeri.at(-1), numeri.length]);
  const passiSporchi = copia(alfa);
  passiSporchi.passi = ["Un passo vero.", "", "Da confermare: il secondo passo", "Un passo con {{segnaposto}}", "Un altro passo vero."];
  const sSporchi = sezione(await html(passiSporchi), T.uso);
  c("come si usa: i passi vuoti o con segnaposto non si disegnano e i numeri restano di fila (1, 2)", [2, ["1", "2"], false], [conta(sSporchi, /<li\b/g), [...sSporchi.matchAll(/ng-pillar__num[^>]*>(\d+)</g)].map((m) => m[1]), /da confermare|\{\{/i.test(sSporchi)]);
  const senzaPassi = copia(alfa);
  senzaPassi.passi = [];
  c("senza passi nessuna sezione «Come si usa» (il blocco non c'è, e un blocco forzato col prodotto vuoto non disegna nulla)", [false, false], [hTesto(await html(senzaPassi), T.uso), hTesto(await html(senzaPassi, { blocchi: [...blocchiDi(alfa)] }), T.uso)]);
  c("come si usa su cura e kit: c'è, con lo stesso titolo", [true, true], [hTesto(await html(cura), T.uso), hTesto(hKit, T.uso)]);

  // ════ 5 · SCHEDA TECNICA ═══════════════════════════════════════════════════
  const sTec = sezione(hAlfa, T.tecnica);
  const righe = alfa.caratteristiche;
  c("scheda tecnica: una tabella a due colonne, una riga per caratteristica (etichetta = th di riga, valore = td)", [1, righe.length, righe.length, righe.length], [conta(sTec, /<table\b/g), conta(sTec, /<tr\b/g), conta(sTec, /<th\b[^>]*scope="row"/g), conta(sTec, /<td\b/g)]);
  c("scheda tecnica: le etichette e i valori sono quelli del prodotto, nell'ordine", true, righe.every((r, i) => sTec.indexOf(`>${r.etichetta}</th>`) > 0 && sTec.indexOf(`>${r.valore}</td>`) > 0 && (i === 0 || sTec.indexOf(`>${r.etichetta}</th>`) > sTec.indexOf(`>${righe[i - 1].etichetta}</th>`))));
  c("scheda tecnica: la tabella ha un nome per chi non vede (caption)", true, /<caption\b[^>]*>Scheda tecnica<\/caption>/.test(sTec));
  const sporco = copia(alfa);
  sporco.caratteristiche = [...alfa.caratteristiche, { etichetta: "Origine", valore: "Da Confermare" }, { etichetta: "Peso {{grammi}}", valore: "12 g" }, { etichetta: "", valore: "senza etichetta" }, { etichetta: "Senza valore", valore: "  " }];
  const hSporco = await html(sporco);
  c("scheda tecnica: nessuna riga «da confermare», con segnaposto o vuota nel DOM (le tre fonti: prodotto, blocchi, disegno)", [righe.length, false], [conta(sezione(hSporco, T.tecnica), /<tr\b/g), /da\s+confermare|\{\{|senza etichetta|Senza valore|Origine/i.test(hSporco)]);
  const sporcoNelBlocco = blocchiDi(alfa).map((b) => (b.id === "schedaTecnica" ? { ...b, righe: [...b.righe, { etichetta: "Origine", valore: "da confermare" }, { etichetta: "Colore {{x}}", valore: "ok" }] } : b));
  c("scheda tecnica: anche se il blocco arriva sporco il disegno la ripulisce (secondo cancello, come T78)", [righe.length, false], [conta(sezione(await html(alfa, { blocchi: sporcoNelBlocco }), T.tecnica), /<tr\b/g), /da\s+confermare|\{\{|Origine/i.test(await html(alfa, { blocchi: sporcoNelBlocco }))]);
  const soloSporche = copia(alfa);
  soloSporche.caratteristiche = [{ etichetta: "Origine", valore: "da confermare" }];
  c("scheda tecnica con sole righe da confermare: nessuna sezione, nessun titolo sopra il vuoto", false, hTesto(await html(soloSporche), T.tecnica));
  c("scheda tecnica: la tabella si legge anche stretta (larga al massimo come il testo, mai oltre lo schermo)", true, /<table\b[^>]*\bw-full\b/.test(sTec));

  // ════ 6 · AVVERTENZE (aggiunta del capo progetto) ═════════════════════════
  const sAvv = sezione(hAlfa, T.avv);
  c("avvertenze: un elenco di testo, una voce per riga, titolo «Avvertenze»", [1, alfa.avvertenze.length, true], [conta(sAvv, /<ul\b/g), conta(sAvv, /<li\b/g), alfa.avvertenze.every((v) => sAvv.includes(`>${v}</li>`))]);
  c("avvertenze: dopo la scheda tecnica (mai prima, mai dopo il resto)", true, hAlfa.indexOf(`>${T.avv}<`) > hAlfa.indexOf(`>${T.tecnica}<`));
  const piene = copia(alfa);
  piene.avvertenze = ["Prima avvertenza.", "Seconda avvertenza.", "Terza avvertenza."];
  c("avvertenze con tre voci: tre righe", 3, conta(sezione(await html(piene), T.avv), /<li\b/g));
  const senzaAvv = copia(alfa);
  senzaAvv.avvertenze = [];
  c("avvertenze vuote: nessun blocco, nessun titolo; il resto c'è", [false, true], [hTesto(await html(senzaAvv), T.avv), hTesto(await html(senzaAvv), T.tecnica)]);
  c("avvertenze: un blocco con voci vuote o con segnaposto non diventa una sezione vuota", [false, 1], [hTesto(await html(alfa, { blocchi: blocchiDi(alfa).map((b) => (b.id === "avvertenze" ? { ...b, voci: ["", "  ", "Da confermare"] } : b)) }), T.avv), conta(sezione(await html(alfa, { blocchi: blocchiDi(alfa).map((b) => (b.id === "avvertenze" ? { ...b, voci: ["Vera.", "{{da scrivere}}"] } : b)) }), T.avv), /<li\b/g)]);
  c("avvertenze anche sulla cura e sul kit", [true, true], [hTesto(await html(cura), T.avv), hTesto(hKit, T.avv)]);
  // il testo di riserva: se il copywriter svuota il titolo provvisorio, la sezione non resta senza nome
  const finto = { "@/landing/testi-shop": `import * as V from ${JSON.stringify(join(radice, "src/landing/testi-shop.ts"))}; export * from ${JSON.stringify(join(radice, "src/landing/testi-shop.ts"))}; export const TESTI_PROVVISORI = { ...V.TESTI_PROVVISORI, scheda: { ...V.TESTI_PROVVISORI.scheda, avvertenze: "", cosaContiene: "  " } };` };
  const hRiserva = await html(alfa, undefined, { finti: finto });
  c("avvertenze: il titolo provvisorio svuotato → testo di riserva «Avvertenze», mai una sezione senza titolo", [true, 1], [hTesto(hRiserva, "Avvertenze"), conta(hRiserva, /<h2\b[^>]*><\/h2>/g) === 0 ? 1 : 0]);
  c("kit: il titolo «Cosa contiene» svuotato → riserva «Cosa contiene», non «Nella confezione» e non vuoto", [true, false], [hTesto(await html(kit, undefined, { finti: finto }), "Cosa contiene"), /<h2\b[^>]*><\/h2>/.test(await html(kit, undefined, { finti: finto }))]);
  c("il disegno con il finto dei titoli è per il resto uguale (stesso testo, stesse sezioni)", leggibile(hAlfa), leggibile(hRiserva));

  // ════ 7 · INVISIBLE DERM: NESSUNA CIFRA, NIENTE DA COMPRARE ═══════════════
  const hDerm = await html(INVISIBLE_DERM);
  c("Invisible Derm: le sezioni di testo ci sono, ma nessun «colore», nessuna cifra, nessun euro", [true, false, false, false], [hTesto(hDerm, T.uso), hTesto(hDerm, T.colore), /€|euro/i.test(leggibile(hDerm)), /\d/.test(leggibile(hDerm).replace(/\b1\b|\b2\b/g, ""))]);

  // ════ 8 · SENZA FOTO, SENZA CONTENUTO ═════════════════════════════════════
  const nuda = per("patch-prova-alfa", CATALOGO_SENZA_FOTO);
  const hNuda = await html(nuda, { contenuto: VUOTO });
  // prima → dopo, perché: «nessun bottone» → «solo i bottoni delle righe che si aprono» (C-23); il colore non c'è senza foto né video (C-26)
  c("tutto vuoto (nessuna foto del prodotto, nessuno slot): nessuna <img>, solo i bottoni delle righe che si aprono, nessun riquadro di fondo azzurro, i testi ci sono tutti tranne il colore", [0, 2, false, true, false], [conta(hNuda, /<img\b/g), conta(hNuda, /<button\b(?![^>]*aria-expanded)/g) + conta(hNuda, /aria-expanded/g), /brand-velo-10/.test(hNuda), [T.confezione, T.uso, T.tecnica, T.avv].every((t) => hTesto(hNuda, t)), hTesto(hNuda, T.colore)]);
  c("senza `testi`/`media` (props mancanti) il componente non lancia e tiene i testi (il colore no: non ha media)", [true, false], [hTesto(await html(alfa, { contenuto: { testi: undefined, media: undefined } }), T.uso), hTesto(await html(alfa, { contenuto: { testi: undefined, media: undefined } }), T.colore)]);

  // ════ 9 · FORMA, ACCESSIBILITÀ, MOVIMENTO ═════════════════════════════════
  // prima → dopo, perché: `bg-light-panel` (con la griglia di linee) → `bg-[var(--light-panel)]`, la stessa tinta della foto isolata, senza griglia (promemoria del revisore su T2)
  c("fondi: colore e confezione (con foto) su `bg-[var(--light-panel)]`, il resto su fondo pagina; mai `bg-light-panel` (griglia) nel sorgente", [true, true, false, false, false], [/bg-\[var\(--light-panel\)\]/.test(sColore), /bg-\[var\(--light-panel\)\]/.test(sConf), /light-panel/.test(sUso), /light-panel/.test(sezione(hAlfa, T.tecnica)), /bg-light-panel/.test(sorgente.replace(/\/\*[\s\S]*?\*\//g, ""))]);
  c("nessun contenitore dentro un contenitore: il pannello del colore non contiene altri riquadri con bordo", false, /<section\b[\s\S]*?<(div|figure)\b[^>]*border-ink\/10[\s\S]*?<\/section>/.test(sColore));
  // prima → dopo, perché: nessun movimento scritto qui → ancora nessuno qui: la freccia che gira in 200 ms (C-23) sta in `RigaAccordion`, riusata da `SezioniScheda2`
  const senzaCommenti = sorgente.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
  c("movimento: niente scritto qui (animate, transition, translate); le righe che si aprono sono `RigaAccordion` di `SezioniScheda2` (200 ms, ferma con il movimento ridotto)", [false, true], [/animate-|transition|hover:-?translate/.test(senzaCommenti), /import \{ RigaAccordion \} from "@\/components\/shop\/scheda\/SezioniScheda2"/.test(sorgente)]);
  c("il sorgente non contiene «da confermare» né segnaposto aperti, nemmeno nei commenti, né l'indirizzo dello studio", false, /da confermare|\{\{|Scipioni/i.test(sorgente));
  c("il sorgente usa `FotoShop` per ogni foto (nessun <img> scritto a mano) e importa i testi solo da `testi-shop`", [false, true, true], [/<img\b/.test(sorgente.replace(/\/\*[\s\S]*?\*\//g, "")), /from "@\/components\/shop\/FotoShop"/.test(sorgente), /from "@\/landing\/testi-shop"/.test(sorgente)]);
  c("lo importa solo `PaginaScheda` (T97b), nessuna route lo nomina direttamente", ["/src/components/shop/pagine/PaginaScheda.tsx"], await montato(radice));

  // ════ 10 · «TI SERVE ANCHE» DELLA SCHEDA: `CorrelatoScheda` (E18 C-22, C-30) ═════════════════
  //  `TiServeAnche` non si tocca (lo usa anche il carrello): qui una card nuova, solo per la scheda.
  const fileCorr = join(radice, "src/components/shop/scheda/CorrelatoScheda.tsx");
  const sorgCorr = readFileSync(fileCorr, "utf8");
  const registro = () => { const aggiunte = []; return { aggiunte, carrello: carrelloFinto([], { add: (...a) => aggiunte.push(a) }) }; };
  const corr = async (props, extra = {}) => rendiComponente(radice, fileCorr, "CorrelatoScheda", props, { carrello: registro().carrello, ...extra });
  const VC = mod["shop/cms/vetrina-card"];
  const blocco = KS.bloccheScheda(alfa, { tariffa: TARIFFA_OK }).find((b) => b.id === "tiServeAnche");
  const { html: hCorr } = await corr({ correlato: blocco.correlato });
  const tCorr = leggibile(hCorr);
  c("correlato: un titolo «Ti serve anche» (h2), UNA card con la foto (72 px), il nome-link, il prezzo", [["Ti serve anche"], 1, 1, true, true], [titoli(hCorr), conta(hCorr, /<img\b/g), conta(hCorr, /<a\b/g), /w-\[72px\]/.test(hCorr), tCorr.includes(blocco.correlato.nome) && tCorr.includes("14,90 €")]);
  const imgCorr = hCorr.match(/<img\b[^>]*>/)?.[0];
  c("correlato: la foto è decorativa (alt vuoto: il nome è lì accanto), `isolata` (fusione `multiply`) e dell'uso `correlato` (72 px)", ["", true, "72px"], [attr(imgCorr, "alt"), /mix-blend-multiply/.test(imgCorr ?? ""), attr(imgCorr, "sizes")]);
  c("correlato: la card è bianca con bordo e angoli 14; senza ombra, stelle, parole vietate", [true, [], false], [/rounded-\[14px\][^"]*border|border[^"]*rounded-\[14px\]/.test(hCorr) && /bg-white/.test(hCorr), trovaParoleVietate(hCorr), /shadow|stell|★/i.test(hCorr)]);
  c("correlato senza SKU «si compra con un clic»: «Scegli» (mai uno SKU inventato), nessun bottone", [true, 0], [/>Scegli</.test(hCorr), conta(hCorr, /<button\b/g)]);
  const cardCorr = VC.cardDaPubblico(per("balsamo-prova"));
  const sku = cardCorr.skuVarianti[0];
  const aggiungibile = { slug: cardCorr.slug, nome: cardCorr.nome, prezzoDaCent: cardCorr.prezzoCent, foto: per("balsamo-prova").media[0].src, sku, prezziDiversi: false, aggiungibile: true };
  const rc = registro();
  const { html: hCorr2, pagina: pCorr2 } = await corr({ correlato: aggiungibile }, { carrello: rc.carrello });
  const bottone = hCorr2.match(/<button\b[^>]*>/)?.[0];
  c("correlato che si compra con un clic: «Aggiungi» di contorno da 44 px, con il nome «Aggiungi {nome} al carrello» (aria-label)", [1, true, true, `Aggiungi ${aggiungibile.nome} al carrello`, true], [conta(hCorr2, /<button\b/g), /\bmin-h-11\b/.test(bottone ?? "") && /\bborder-2\b/.test(bottone ?? ""), /\bbg-white\b/.test(bottone ?? "") && !/\bbg-\[#0A1430\]/.test(bottone ?? ""), attr(bottone, "aria-label"), />Aggiungi</.test(hCorr2)]);
  c("correlato: il clic mette lo SKU nel carrello (una volta) e dice «AddToCart» una volta, con lo stesso SKU; prima del clic nessun evento", [0, 1, sku, 1, "AddToCart", [sku]], [pCorr2.eventi.length, (gestore(pCorr2, "button", "Aggiungi")(), rc.aggiunte.length), rc.aggiunte[0]?.[3]?.sku, pCorr2.eventi.length, pCorr2.eventi[0]?.[0], pCorr2.eventi[0]?.[1]?.contentIds]);
  c("correlato: lo stato «Aggiunto» e il timer sono quelli di oggi (`statoAggiunta`, `DURATA_AGGIUNTO_MS`), l'evento è `AddToCart` e nessun altro", [true, true, 1, 0], [/statoAggiunta\(/.test(sorgCorr) && /DURATA_AGGIUNTO_MS/.test(sorgCorr), /TESTI_SHOP\.scheda\.aggiunto/.test(sorgCorr), conta(sorgCorr, /emettiEvento\(/g), conta(sorgCorr, /emettiSoloContatore|traccia\(/g)]);
  const dermCorr = { slug: INVISIBLE_DERM.slug, nome: INVISIBLE_DERM.nome, prezzoDaCent: 12300, foto: null };
  c("correlato non disegna: Invisible Derm (anche con un prezzo), correlato senza prezzo, assente", ["", "", "", ""], [(await corr({ correlato: dermCorr })).html, (await corr({ correlato: { ...aggiungibile, prezzoDaCent: null } })).html, (await corr({ correlato: null })).html, (await corr({ correlato: undefined })).html]);
  c("correlato: il sorgente non usa `TiServeAnche` (è del carrello) e non scrive testi a mano", [false, true], [/TiServeAnche/.test(sorgCorr.replace(/\/\*[\s\S]*?\*\//g, "")), /TESTI_SHOP\.schedaNuova\.correlatoAria/.test(sorgCorr)]);
}

/** I file di `src/routes` e `src/components` che importano `SezioniScheda1` (riga `from …/SezioniScheda1`: una citazione in un commento non conta) (salvo il file stesso). */
async function montato(radice) {
  const { readdirSync, statSync } = await import("node:fs");
  const trovati = [];
  const giro = (dir) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) giro(p);
      else if (/\.(tsx?|jsx?)$/.test(f) && !p.endsWith("SezioniScheda1.tsx") && /from\s+["'][^"']*\/SezioniScheda1["']/.test(readFileSync(p, "utf8"))) trovati.push(p.replace(radice, ""));
    }
  };
  for (const d of ["src/routes", "src/components", "src/shop"]) giro(join(radice, d));
  return trovati;
}
