/** ── VETRINA V1 · T78 · I BLOCCHI DELLA SCHEDA: QUALI E IN CHE ORDINE ────────
 *  `src/shop/cms/vetrina-scheda.ts`. Criteri V1-S5 (blocchi sotto l'acquisto, «Scheda tecnica» solo con righe confermate) e
 *  V1-T8 (il box «Non è il prodotto giusto per te?» solo sulle patch; il pop-up d'uscita solo su una patch con il carrello vuoto).
 *  E18 T6a (SPEC C-21, C-24, C-25, C-26, C-29, V-31, V-33): nuovo ordine con «Di cosa si tratta» e «Descrizione completa», colore solo con
 *  foto o video, box DOPO l'ultima sezione di contenuto (e prima di «Ti serve anche»). Dati inventati (`_dati-vetrina.mjs`).
 *  Il disegno è di T88a/T88b/T97b: qui si prova solo la DECISIONE. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CATALOGO, CATALOGO_SENZA_FOTO, INVISIBLE_DERM, TARIFFA_ASSENTE, TARIFFA_OK, TESTI_CONFERMATI_PIENI, trovaParoleVietate } from "./_dati-vetrina.mjs";

export async function prove(mod, { c, gruppo, radice }) {
  const S = mod["shop/cms/vetrina-scheda"];
  gruppo("VETRINA V1 · T78 · BLOCCHI DELLA SCHEDA (23/11/2026)");

  const per = (slug) => CATALOGO.find((p) => p.slug === slug);
  const alfa = per("patch-prova-alfa"); // patch, correlato = shampoo, box
  const beta = per("patch-prova-beta"); // patch, correlato = balsamo
  const gamma = per("patch-prova-gamma"); // patch, nessun correlato
  const shampoo = per("shampoo-prova"); // cura
  const kit = per("kit-prova");
  // il contenuto della pagina (E18 T6a): foto del colore e video con la sua copertina, ciascuno con la sua descrizione
  const COLORE = { testi: { "shop.coloriFoto.alt": "Il campione alla luce del giorno", "shop.coloriVideo.alt": "Il campione in video", "shop.coloriPoster.alt": "Copertina del video" }, media: { "shop.coloriFoto": "https://media.prova.test/colori.webp", "shop.coloriVideo": "https://media.prova.test/colori.mp4", "shop.coloriPoster": "https://media.prova.test/poster.webp" } };
  const ctx = (extra = {}) => ({ testi: TESTI_CONFERMATI_PIENI, tariffa: TARIFFA_OK, cassa: "vecchia", carrelloVuoto: true, contenuto: COLORE, ...extra });
  const ids = (p, extra) => S.bloccheScheda(p, ctx(extra)).map((b) => b.id);
  const copia = (x) => structuredClone(x);

  // ── l'ordine ──
  const ORDINE = ["galleria", "acquisto", "diCosaSiTratta", "colore", "comeSiUsa", "confezione", "faq", "schedaTecnica", "avvertenze", "descrizioneCompleta", "box", "tiServeAnche"];
  c("patch con tutto: galleria, acquisto, di cosa si tratta, colore, come si usa, confezione, FAQ, scheda tecnica, avvertenze, descrizione completa, box, «Ti serve anche» (C-21)", ORDINE, ids(alfa));
  c("il box sta DOPO ogni sezione di contenuto (C-29): FAQ, scheda tecnica, avvertenze, descrizione completa", [true, true, true, true], (() => { const i = ids(alfa); return ["faq", "schedaTecnica", "avvertenze", "descrizioneCompleta"].map((x) => i.indexOf("box") > i.indexOf(x)); })());
  c("«Ti serve anche» sta in fondo, dopo il box (se c'è almeno una sezione di contenuto)", "tiServeAnche", ids(alfa).at(-1));
  c("senza nessuna sezione di contenuto il box scende DOPO «Ti serve anche» (C-29, V-31)", ["galleria", "acquisto", "tiServeAnche", "box"], ids({ ...alfa, rigaPresentazione: null, descrizioneBreve: "Una sola frase.", descrizioneLunga: null, perChi: null, caratteristiche: [], passi: [], confezione: [], avvertenze: [], faq: [] }, { contenuto: { testi: {}, media: {} } }));
  c("senza sezioni e senza «Ti serve anche» il box c'è comunque, dopo l'acquisto", ["galleria", "acquisto", "box"], ids({ ...alfa, correlato: null, rigaPresentazione: null, descrizioneBreve: "Una sola frase.", descrizioneLunga: null, perChi: null, caratteristiche: [], passi: [], confezione: [], avvertenze: [], faq: [] }, { contenuto: { testi: {}, media: {} } }));
  c("con una sola sezione (le FAQ) il box sta dopo di lei e prima di «Ti serve anche»", ["acquisto", "faq", "box", "tiServeAnche"], ids({ ...alfa, rigaPresentazione: null, descrizioneBreve: "Una sola frase.", descrizioneLunga: null, perChi: null, caratteristiche: [], passi: [], confezione: [], avvertenze: [] }, { contenuto: { testi: {}, media: {} } }).slice(1));
  c("il blocco d'acquisto viene subito dopo la galleria, prima di ogni sezione", ["galleria", "acquisto"], ids(alfa).slice(0, 2));
  c("nessun blocco recensioni (non esistono in questa commessa)", [], CATALOGO.flatMap((p) => ids(p)).filter((i) => /recension|stelle/i.test(i)));
  c("nessun box fra il prezzo e il bottone: il box non è mai il secondo né il terzo blocco", [], CATALOGO.filter((p) => ids(p).indexOf("box") !== -1 && ids(p).indexOf("box") < 3).map((p) => p.slug));
  c("ogni blocco compare al massimo una volta, per ogni prodotto e ogni contesto", [], (() => {
    const male = [];
    for (const p of CATALOGO) for (const e of [{}, { carrelloVuoto: false }, { tariffa: TARIFFA_ASSENTE }]) {
      const i = ids(p, e);
      if (new Set(i).size !== i.length) male.push(p.slug);
    }
    return male;
  })());
  c("l'ordine è sempre una sotto-sequenza di quello fisso (per tutto il catalogo)", [], CATALOGO.filter((p) => { const i = ids(p).map((x) => ORDINE.indexOf(x)); return i.includes(-1) || i.some((v, k) => k > 0 && v <= i[k - 1]); }).map((p) => p.slug));

  // ── colore: solo patch, e solo con una foto o il video del colore (C-26) ──
  const senzaMedia = { testi: {}, media: {} };
  const soloFoto = { testi: { "shop.coloriFoto.alt": "Il campione" }, media: { "shop.coloriFoto": "https://media.prova.test/colori.webp" } };
  const soloVideo = { testi: COLORE.testi, media: { "shop.coloriVideo": COLORE.media["shop.coloriVideo"], "shop.coloriPoster": COLORE.media["shop.coloriPoster"] } };
  const videoSenzaCopertina = { testi: COLORE.testi, media: { "shop.coloriVideo": COLORE.media["shop.coloriVideo"] } };
  const fotoSenzaDescrizione = { testi: {}, media: { "shop.coloriFoto": COLORE.media["shop.coloriFoto"] } };
  const conColore = (contenuto, p = alfa) => ids(p, { contenuto }).includes("colore");
  c("il colore c'è sulle patch con foto e video", [true, true, true], [alfa, beta, gamma].map((p) => ids(p).includes("colore")));
  c("il colore c'è con la sola foto, e con il solo video (con la sua copertina)", [true, true], [conColore(soloFoto), conColore(soloVideo)]);
  c("senza foto né video il colore NON c'è (mai una sezione che promette foto che non ci sono)", false, conColore(senzaMedia));
  c("foto senza la sua descrizione, video senza copertina: non sono usabili, il colore non c'è", [false, false], [conColore(fotoSenzaDescrizione), conColore(videoSenzaCopertina)]);
  c("il colore non c'è su cura, kit e Invisible Derm, nemmeno con foto e video", [false, false, false], [shampoo, kit, INVISIBLE_DERM].map((p) => ids(p).includes("colore")));
  c("contenuto della pagina assente o sbagliato (null, 5): nessun errore", [true, true], [null, 5].map((contenuto) => ids(alfa, { contenuto }).includes("acquisto")));

  // ── box: dopo FAQ, solo patch con `boxConsulenza` ──
  c("patch con `boxConsulenza`: il box c'è", true, ids(alfa).includes("box"));
  c("patch senza `boxConsulenza`: niente box", false, ids({ ...alfa, boxConsulenza: false }).includes("box"));
  c("MAI sulla cura: neppure con `boxConsulenza` vero", false, ids({ ...shampoo, boxConsulenza: true }).includes("box"));
  c("MAI sul kit: neppure con `boxConsulenza` vero", false, ids({ ...kit, boxConsulenza: true }).includes("box"));
  c("MAI su un prodotto che non si compra (Invisible Derm): il box parla proprio di lui", false, ids({ ...INVISIBLE_DERM, tipo: "patch", boxConsulenza: true }).includes("box"));
  c("`boxConsulenza` non vero (null, 1, «sì») non basta: serve `true`", [false, false, false], [null, 1, "sì"].map((v) => ids({ ...alfa, boxConsulenza: v }).includes("box")));
  c("il box dipende dal prodotto, non dal carrello: c'è anche col carrello pieno", true, ids(alfa, { carrelloVuoto: false }).includes("box"));
  c("la cura e il kit, in tutto il catalogo, non hanno mai il box", [], CATALOGO.filter((p) => p.tipo !== "patch" && ids({ ...p, boxConsulenza: true }).includes("box")).map((p) => p.slug));

  // ── «Ti serve anche»: una sola card, mai Invisible Derm ──
  const blocchi = S.bloccheScheda(alfa, ctx());
  c("«Ti serve anche»: una sola card, quella del correlato", [1, "shampoo-prova"], (() => { const b = blocchi.filter((x) => x.id === "tiServeAnche"); return [b.length, b[0].correlato.slug]; })());
  c("senza correlato: nessun blocco", false, ids(gamma).includes("tiServeAnche"));
  const conCorrelato = (correlato) => ids({ ...alfa, correlato }).includes("tiServeAnche");
  const card = (extra) => ({ slug: "balsamo-prova", nome: "Balsamo di prova", prezzoDaCent: 1690, foto: null, ...extra });
  c("correlato normale con prezzo: sì", true, conCorrelato(card()));
  c("MAI Invisible Derm, riconosciuto dal nome", false, conCorrelato(card({ nome: "Invisible Derm di prova", slug: "altro" })));
  c("MAI Invisible Derm, riconosciuto dallo slug", false, conCorrelato(card({ nome: "Un prodotto", slug: "invisible-derm-prova" })));
  c("MAI Invisible Derm, anche scritto «Invisible-Derm» o «InvisibleDerm»", [false, false], ["Invisible-Derm Protocol", "InvisibleDerm"].map((nome) => conCorrelato(card({ nome }))));
  c("un prodotto che contiene il nome ma non comincia così («Solvente per Invisible Derm») non è Invisible Derm", true, conCorrelato(card({ nome: "Solvente per Invisible Derm", slug: "solvente" })));
  c("senza prezzo (`prezzoDaCent` null): niente card, la card ha «Aggiungi»", false, conCorrelato(card({ prezzoDaCent: null })));
  c("il correlato non può essere il prodotto stesso", false, conCorrelato(card({ slug: alfa.slug, nome: alfa.nome })));
  c("tutto il catalogo e tutti i contesti: «Ti serve anche» mai Invisible Derm e al più una volta", [], (() => {
    const male = [];
    for (const p of CATALOGO) for (const e of [{}, { carrelloVuoto: false }]) {
      const b = S.bloccheScheda(p, ctx(e)).filter((x) => x.id === "tiServeAnche");
      if (b.length > 1 || b.some((x) => /^\s*invisib/i.test(x.correlato.nome) || /^invisible-derm/i.test(x.correlato.slug))) male.push(p.slug);
    }
    return male;
  })());
  c("Invisible Derm ha la sua scheda: nessun correlato da proporre nei dati, nessun blocco", false, ids(INVISIBLE_DERM).includes("tiServeAnche"));

  // ── scheda tecnica: solo le righe confermate ──
  const righe = (p) => S.bloccheScheda(p, ctx()).find((b) => b.id === "schedaTecnica")?.righe;
  c("le righe vere passano così come sono", alfa.caratteristiche, righe(alfa));
  const sporca = { ...alfa, caratteristiche: [
    { etichetta: "Peso", valore: "da confermare" },
    { etichetta: "Materiale", valore: "Valore vero" },
    { etichetta: "Misura", valore: "{{misura}}" },
    { etichetta: "Base", valore: "Da Confermare: 10 cm" },
    { etichetta: "Da confermare", valore: "Lace" },
    { etichetta: "", valore: "senza etichetta" },
    { etichetta: "Senza valore", valore: "   " },
    { etichetta: "Colore base", valore: "Nero" },
  ] };
  c("nessuna riga «da confermare» (in qualunque forma), né segnaposto {{…}}, né riga vuota", [{ etichetta: "Materiale", valore: "Valore vero" }, { etichetta: "Colore base", valore: "Nero" }], righe(sporca));
  c("se nessuna riga è confermata, la scheda tecnica non si monta (nessuna tabella vuota)", false, ids({ ...alfa, caratteristiche: [{ etichetta: "Peso", valore: "da confermare" }] }).includes("schedaTecnica"));
  c("nessuna caratteristica: nessun blocco", false, ids({ ...alfa, caratteristiche: [] }).includes("schedaTecnica"));
  c("tutto il catalogo, anche sporco: nessuna parola vietata nelle righe (da confermare, {{…})", [], (() => {
    const male = [];
    for (const p of [...CATALOGO, sporca]) male.push(...trovaParoleVietate(JSON.stringify(righe(p) ?? [])).map((x) => `${p.slug}: ${x}`));
    return male;
  })());
  c("la lista dei blocchi non porta mai «da confermare» né {{, qualunque prodotto", [], (() => {
    const male = [];
    for (const p of [...CATALOGO, sporca]) for (const e of [{}, { carrelloVuoto: false }, { tariffa: TARIFFA_ASSENTE }]) male.push(...trovaParoleVietate(JSON.stringify(S.bloccheScheda(p, ctx(e)))).map((x) => `${p.slug}: ${x}`));
    return male;
  })());

  // ── confezione, come si usa, FAQ ──
  c("«Nella confezione» per patch e cura, «Cosa contiene» per il kit (elenco di testo, D81)", ["confezione", "confezione", "cosaContiene"], [alfa, shampoo, kit].map((p) => S.bloccheScheda(p, ctx()).find((b) => b.id === "confezione").titolo));
  c("la confezione porta le voci del prodotto", alfa.confezione, S.bloccheScheda(alfa, ctx()).find((b) => b.id === "confezione").voci);
  c("senza voci di confezione: nessun blocco", false, ids({ ...alfa, confezione: [] }).includes("confezione"));
  // E18 T7 (C-27): la cura con la sola riga «Ingredienti» ha comunque «Cosa c'è dentro» (il blocco c'è, con zero voci: la riga la dà la scheda tecnica)
  const conIngredienti = (p, extra = {}) => ({ ...p, confezione: [], caratteristiche: [{ etichetta: "Ingredienti", valore: "Acqua, glicerina" }, ...p.caratteristiche], ...extra });
  c("cura senza voci di confezione ma con «Ingredienti» confermato: il blocco `confezione` c'è, con le voci vuote", [true, []], (() => { const b = S.bloccheScheda(conIngredienti(shampoo), ctx()).find((x) => x.id === "confezione"); return [!!b, b?.voci]; })());
  c("…il blocco sta al suo posto (dopo «Come si usa», prima delle FAQ) e la scheda tecnica resta", [true, true], (() => { const i = ids(conIngredienti(shampoo)); return [i.indexOf("confezione") > i.indexOf("comeSiUsa") && i.indexOf("confezione") < i.indexOf("faq"), i.includes("schedaTecnica")]; })());
  c("«Ingredienti» «da confermare», patch e kit con la sola riga «Ingredienti»: niente blocco `confezione` (solo la cura)", [false, false, false], [
    ids(conIngredienti(shampoo, { caratteristiche: [{ etichetta: "Ingredienti", valore: "da confermare" }] })).includes("confezione"),
    ids(conIngredienti(alfa)).includes("confezione"), ids(conIngredienti(kit)).includes("confezione")]);
  c("senza passi: niente «Come si usa»", false, ids({ ...alfa, passi: [] }).includes("comeSiUsa"));
  c("senza domande: niente FAQ (e il box resta dopo la scheda tecnica)", [false, true], (() => { const i = ids({ ...alfa, faq: [] }); return [i.includes("faq"), i.indexOf("box") > i.indexOf("schedaTecnica")]; })());
  c("il kit non ha colore né box e ha l'elenco di cosa contiene", ["galleria", "acquisto", "diCosaSiTratta", "comeSiUsa", "confezione", "faq", "schedaTecnica", "avvertenze", "descrizioneCompleta"], ids(kit));
  c("la cura: niente colore, box né «Ti serve anche»; le sezioni nell'ordine fisso", ["galleria", "acquisto", "diCosaSiTratta", "comeSiUsa", "confezione", "faq", "schedaTecnica", "avvertenze", "descrizioneCompleta"], ids(shampoo));

  // ── avvertenze: dopo la scheda tecnica, prima delle FAQ, solo se il dato c'è ──
  const avv = (p) => S.bloccheScheda(p, ctx()).find((b) => b.id === "avvertenze");
  c("le avvertenze portano le voci del prodotto", alfa.avvertenze, avv(alfa)?.voci);
  c("stanno dopo la scheda tecnica (e le FAQ) e prima della descrizione completa e del box", [true, true, true, true], (() => { const i = ids(alfa); return [i.indexOf("avvertenze") > i.indexOf("schedaTecnica"), i.indexOf("avvertenze") > i.indexOf("faq"), i.indexOf("avvertenze") < i.indexOf("descrizioneCompleta"), i.indexOf("avvertenze") < i.indexOf("box")]; })());
  c("senza avvertenze (vuote, assenti): nessun blocco", [false, false], [{ ...alfa, avvertenze: [] }, { ...alfa, avvertenze: undefined }].map((p) => ids(p).includes("avvertenze")));
  c("senza scheda tecnica e senza FAQ le avvertenze restano al loro posto, prima della descrizione completa e del box", ["comeSiUsa", "confezione", "avvertenze", "descrizioneCompleta", "box", "tiServeAnche"], ids({ ...alfa, caratteristiche: [], faq: [] }).slice(4));
  c("sulla cura e sul kit ci sono, se il dato c'è", [true, true], [shampoo, kit].map((p) => ids(p).includes("avvertenze")));
  c("nessuna parola vietata nelle voci delle avvertenze (nemmeno «da confermare»)", [], trovaParoleVietate(JSON.stringify(avv(alfa) ?? [])));

  // ── «Di cosa si tratta» (C-24, V-33): il resto della descrizione breve e «Per chi è» ──
  const dcst = (p, extra) => S.bloccheScheda(p, ctx(extra)).find((b) => b.id === "diCosaSiTratta");
  const base = { ...alfa, rigaPresentazione: null, descrizioneLunga: null, perChi: null };
  c("con la riga di presentazione il resto è la descrizione breve intera", [alfa.descrizioneBreve, alfa.perChi], [dcst(alfa)?.resto, dcst(alfa)?.perChi]);
  c("senza riga: apertura = prima frase, il resto è il seguito (due frasi)", ["Seconda frase."], [dcst({ ...base, descrizioneBreve: "Prima frase. Seconda frase." })?.resto]);
  c("senza riga, una sola frase, senza «per chi è»: la sezione non c'è", false, !!dcst({ ...base, descrizioneBreve: "Una sola frase." }));
  c("una sola frase ma con «per chi è»: c'è, solo con «per chi è» (resto nullo)", [null, "Per chi ha poco tempo."], (() => { const b = dcst({ ...base, descrizioneBreve: "Una sola frase.", perChi: "Per chi ha poco tempo." }); return [b?.resto, b?.perChi]; })());
  c("frase troppo lunga (taglio a 140): il resto è la descrizione intera, niente testo perso", true, (() => { const lunga = `${"parola ".repeat(30).trim()}.`; return dcst({ ...base, descrizioneBreve: lunga })?.resto === lunga; })());
  c("riga uguale alla descrizione (maiuscole e spazi a parte): niente resto, la sezione non c'è senza «per chi è»", false, !!dcst({ ...base, rigaPresentazione: "Una  riga.", descrizioneBreve: "una riga." }));
  c("«Per chi è» in attesa del titolare o col segnaposto non esce", false, !!dcst({ ...base, descrizioneBreve: "Una sola frase.", perChi: "da confermare" }));
  c("il resto in attesa del titolare non esce", false, !!dcst({ ...base, rigaPresentazione: "Riga.", descrizioneBreve: "Testo {{da scrivere}}" }));
  c("vale per cura, kit e Invisible Derm come per le patch", [true, true], [shampoo, kit].map((p) => !!dcst(p)));

  // ── «Descrizione completa» (C-25): chiusa, mai uguale alla breve né vuota ──
  const dc = (p) => S.bloccheScheda(p, ctx()).find((b) => b.id === "descrizioneCompleta");
  c("la descrizione completa porta il testo lungo del prodotto", alfa.descrizioneLunga, dc(alfa)?.testo);
  c("vuota, assente o di soli spazi: non c'è", [false, false, false], [{ ...alfa, descrizioneLunga: "" }, { ...alfa, descrizioneLunga: null }, { ...alfa, descrizioneLunga: "   " }].map((p) => !!dc(p)));
  c("uguale alla breve ignorando spazi e maiuscole: non c'è", [false, false], [{ ...alfa, descrizioneLunga: `  ${alfa.descrizioneBreve.toUpperCase()}` }, { ...alfa, descrizioneLunga: alfa.descrizioneBreve.replace(/ /g, "  ") }].map((p) => !!dc(p)));
  c("uguale alla riga di presentazione: non c'è (mai lo stesso testo due volte, V-33)", false, !!dc({ ...alfa, descrizioneLunga: alfa.rigaPresentazione }));
  c("in attesa del titolare o col segnaposto: non esce", [false, false], ["da confermare", "Testo {{da scrivere}}"].map((descrizioneLunga) => !!dc({ ...alfa, descrizioneLunga })));
  c("tutto il catalogo: apertura, «Di cosa si tratta» e «Descrizione completa» non si ripetono mai", [], CATALOGO.filter((p) => { const b = S.bloccheScheda(p, ctx()); const testi = [p.rigaPresentazione, b.find((x) => x.id === "diCosaSiTratta")?.resto, b.find((x) => x.id === "descrizioneCompleta")?.testo].filter(Boolean).map((t) => t.toLowerCase().replace(/\s+/g, " ").trim()); return new Set(testi).size !== testi.length; }).map((p) => p.slug));

  // ── galleria e acquisto ──
  c("senza nessuna foto utilizzabile: nessun blocco galleria (il resto resta)", [false, true], (() => { const i = ids(CATALOGO_SENZA_FOTO.find((p) => p.slug === alfa.slug)); return [i.includes("galleria"), i.includes("acquisto")]; })());
  c("l'acquisto c'è sempre, anche su Invisible Derm, ma dice che non si compra", [true, false], (() => { const b = S.bloccheScheda(INVISIBLE_DERM, ctx()).find((x) => x.id === "acquisto"); return [!!b, b.acquistabile]; })());
  c("patch normale: acquistabile", true, S.bloccheScheda(alfa, ctx()).find((x) => x.id === "acquisto").acquistabile);
  c("riga «Spedizione» solo con una tariffa", [true, false, false], [TARIFFA_OK, TARIFFA_ASSENTE, null].map((tariffa) => S.bloccheScheda(alfa, ctx({ tariffa })).find((x) => x.id === "acquisto").rigaSpedizione));
  c("riga «Spedizione» mai su Invisible Derm (non si compra)", false, S.bloccheScheda(INVISIBLE_DERM, ctx()).find((x) => x.id === "acquisto").rigaSpedizione);
  c("tariffa non valida (stato strano, undefined): nessuna riga", [false, false], [{ stato: "boh" }, undefined].map((tariffa) => S.bloccheScheda(alfa, ctx({ tariffa })).find((x) => x.id === "acquisto").rigaSpedizione));
  c("il contesto può mancare del tutto o essere parziale: nessun errore, nessun pop-up", [true, false], (() => { const a = S.bloccheScheda(alfa, undefined).length > 0; return [a, S.bloccheScheda(alfa, {}).some((b) => b.id === "popup")]; })());
  c("il pop-up non è un blocco della pagina (si monta a parte, `popupPuoMontarsi`)", [], CATALOGO.flatMap((p) => ids(p)).filter((i) => /popup/i.test(i)));
  c("non modifica il prodotto (anche congelato) e dà un elenco nuovo ogni volta", [true, true], (() => {
    const a = S.bloccheScheda(alfa, ctx()), b = S.bloccheScheda(alfa, ctx());
    return [a !== b, JSON.stringify(a) === JSON.stringify(b)];
  })());

  // ── popupPuoMontarsi: solo patch, carrello vuoto ──
  c("patch con il carrello vuoto: il pop-up può montarsi", true, S.popupPuoMontarsi(alfa, true));
  c("patch con il carrello NON vuoto: no (V1-T8)", false, S.popupPuoMontarsi(alfa, false));
  c("carrello non ancora letto (undefined, null): no, nel dubbio non si disturba", [false, false], [S.popupPuoMontarsi(alfa, undefined), S.popupPuoMontarsi(alfa, null)]);
  c("carrello «vuoto» ma non vero (0, «sì»): no, serve `true`", [false, false], [S.popupPuoMontarsi(alfa, 0), S.popupPuoMontarsi(alfa, "sì")]);
  c("cura e kit: mai, nemmeno a carrello vuoto", [false, false], [shampoo, kit].map((p) => S.popupPuoMontarsi(p, true)));
  c("Invisible Derm (non si compra) non lo monta, nemmeno se segnato come patch", false, S.popupPuoMontarsi({ ...INVISIBLE_DERM, tipo: "patch" }, true));
  c("tutto il catalogo: il pop-up sta solo sulle patch che si comprano, col carrello vuoto", [], CATALOGO.filter((p) => S.popupPuoMontarsi(p, true) !== (p.tipo === "patch" && p.acquistabile)).map((p) => p.slug));
  c("tutto il catalogo con il carrello pieno: mai", [], CATALOGO.filter((p) => S.popupPuoMontarsi(p, false)).map((p) => p.slug));
  c("prodotto assente: no, senza errori", [false, false], [S.popupPuoMontarsi(null, true), S.popupPuoMontarsi(undefined, true)]);

  // ── il file: puro e senza frasi ──
  const sorgente = readFileSync(join(radice, "src/shop/cms/vetrina-scheda.ts"), "utf8");
  const senzaCommenti = sorgente.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  c("riconosce Invisible Derm con `eInvisibleDerm` di pubblico.ts (una regola sola, D40)", true, /import\s*\{[^}]*\beInvisibleDerm\b[^}]*\}\s*from\s*"\.\/pubblico"/.test(senzaCommenti));
  c("nessuna frase scritta nel codice (le parole stanno in testi-shop.ts)", [], (senzaCommenti.match(/"[^"\n]*"/g) ?? []).filter((x) => /\s/.test(x.slice(1, -1)) && !/^"(?:\.\/|@\/)/.test(x)));
  c("niente tempo, caso, rete, schermo", [], ["Date", "setTimeout", "fetch", "window", "document", "Math.random", "console"].filter((k) => new RegExp(`(?<![\\w.])${k.replace(".", "\\.")}(?![\\w])`).test(senzaCommenti)));
}
