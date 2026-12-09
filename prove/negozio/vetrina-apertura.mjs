/** ── SCHEDA PRODOTTO (E18) · T1 · IL TESTO DI APERTURA E L'ATTRIBUTO DEL BOTTONE (SPEC C-12, V-33) ──────────────────
 *  `src/shop/cms/vetrina-apertura.ts`: funzione pura, nessuna rete. Sopra il prezzo sta la riga di presentazione, oppure la prima frase della
 *  descrizione breve; il resto va in «Di cosa si tratta». Una fonte sola per tutti gli schermi: mai lo stesso testo due volte, mai testo perso.
 *  `src/components/shop/guscio/attributo-barra.ts`: l'attributo che la barra d'acquisto segue (il solo bottone), diverso da quello del carrello.
 *  Dati: frasi inventate. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { build } from "esbuild";

const carica = async (radice, percorso) => {
  const r = await build({ entryPoints: [join(radice, percorso)], bundle: true, write: false, format: "esm", alias: { "@": join(radice, "src") }, logLevel: "silent" });
  return import(`data:text/javascript;base64,${Buffer.from(r.outputFiles[0].text).toString("base64")}`);
};
/** Il testo come lo legge una persona: spazi ridotti a uno. */
const piatto = (s) => String(s ?? "").replace(/\s+/g, " ").trim();

export async function prove(mod, { c, gruppo, radice }) {
  gruppo("SCHEDA PRODOTTO (E18) · T1 · TESTO DI APERTURA E ATTRIBUTO DEL BOTTONE (09/12/2026)");
  const A = mod["shop/cms/vetrina-apertura"];
  c("il modulo c'è ed esporta `testoApertura`", true, typeof A?.testoApertura === "function");
  if (typeof A?.testoApertura !== "function") return;
  const t = (rigaPresentazione, descrizioneBreve, perChi) => A.testoApertura({ rigaPresentazione, descrizioneBreve, perChi });
  const nulla = { apertura: null, resto: null, perChi: null };

  /* ── riga di presentazione ─────────────────────────────────────────────── */
  c("con la riga: apre la riga, il resto è la descrizione breve intera", { apertura: "Patch pronta, base fine.", resto: "Una frase. Un'altra frase.", perChi: null }, t("Patch pronta, base fine.", "Una frase. Un'altra frase."));
  c("con la riga e senza descrizione: niente resto", { apertura: "Patch pronta.", resto: null, perChi: null }, t("Patch pronta.", ""));
  c("con la riga uguale alla descrizione (spazi e maiuscole a parte): il resto non la ripete", { apertura: "Patch pronta.", resto: null, perChi: null }, t("Patch pronta.", "  PATCH  pronta. "));
  c("la riga di soli spazi non conta: si usa la descrizione", { apertura: "Uno.", resto: "Due.", perChi: null }, t("   ", "Uno. Due."));

  /* ── prima frase ───────────────────────────────────────────────────────── */
  c("senza riga: apre la prima frase, il resto è il seguito", { apertura: "Tiene la patch al suo posto.", resto: "Si toglie con il solvente.", perChi: null }, t(null, "Tiene la patch al suo posto. Si toglie con il solvente."));
  c("la frase si chiude con «?»", { apertura: "Cerchi una colla?", resto: "Questa tiene.", perChi: null }, t(undefined, "Cerchi una colla? Questa tiene."));
  c("la frase si chiude con «!»", { apertura: "Pronta all'uso!", resto: "Basta applicarla.", perChi: null }, t(null, "Pronta all'uso! Basta applicarla."));
  c("una sola frase: il resto è nullo (la sezione non si monta)", { apertura: "Una sola frase.", resto: null, perChi: null }, t(null, "Una sola frase."));
  c("una sola frase senza punto finale: tutta in apertura", { apertura: "Una frase senza punto", resto: null, perChi: null }, t(null, "Una frase senza punto"));
  c("«n. 2» non chiude la frase", { apertura: "Colla n. 2 per basi sottili.", resto: "Si stende a strati.", perChi: null }, t(null, "Colla n. 2 per basi sottili. Si stende a strati."));
  c("«ml.» non chiude la frase", { apertura: "Flacone da 50 ml. con pennello.", resto: "Dura a lungo.", perChi: null }, t(null, "Flacone da 50 ml. con pennello. Dura a lungo."));
  c("i decimali non chiudono la frase («2,5 %», «2.5»)", { apertura: "Contiene il 2,5 % di glicerina e 2.5 g di olio.", resto: "Altro.", perChi: null }, t(null, "Contiene il 2,5 % di glicerina e 2.5 g di olio. Altro."));
  c("il punto senza spazio dopo non chiude («patch.it»)", { apertura: "Scrivi a info@patch.it per dubbi.", resto: null, perChi: null }, t(null, "Scrivi a info@patch.it per dubbi."));
  c("a capo dopo il punto: chiude (spazio qualsiasi)", { apertura: "Prima.", resto: "Seconda.", perChi: null }, t(null, "Prima.\nSeconda."));
  c("vuoto, nullo o solo spazi: tutto nullo", [nulla, nulla, nulla, nulla], [t(null, null), t("", ""), t(undefined, undefined), t("  ", " \n ")]);

  /* ── oltre 140 caratteri ───────────────────────────────────────────────── */
  const lunga = `${"parola ".repeat(30).trim()}.`; // 209 caratteri, una sola frase
  const r141 = t(null, lunga);
  c("frase di oltre 140: taglio all'ultima parola intera, con «…», al più 140 caratteri", true, r141.apertura.endsWith("…") && r141.apertura.length <= 140 && /parola…$/.test(r141.apertura) && lunga.startsWith(r141.apertura.slice(0, -1)));
  c("…e il resto è la descrizione intera (niente testo perso)", lunga, r141.resto);
  const esatta = `${"a".repeat(139)}.`; // 140 caratteri: ci sta
  c("frase di 140 caratteri: resta intera, senza «…»", { apertura: esatta, resto: null, perChi: null }, t(null, esatta));
  const unPo = `${"a".repeat(140)}.`; // 141 caratteri: si taglia
  const rUnPo = t(null, unPo);
  c("frase di 141 caratteri: si taglia, apertura ≤ 140", true, rUnPo.apertura.length <= 140 && rUnPo.apertura.endsWith("…") && rUnPo.resto === unPo);
  const conSeguito = `${"parola ".repeat(25).trim()}. Seconda frase breve.`;
  c("frase lunga con seguito: il resto è la descrizione intera, compresa la frase tagliata", conSeguito, t(null, conSeguito).resto);
  const rVirgola = t(null, `${"abcdefghi ".repeat(13)}xyz, ${"altro ".repeat(20)}.`);
  c("il taglio non lascia virgole o spazi prima dei puntini", true, !/[\s,;:]…$/.test(rVirgola.apertura) && rVirgola.apertura.endsWith("…"));
  const codice = `${"X".repeat(200)}.`; // nessuno spazio: taglio netto, comunque ≤ 140
  const rCodice = t(null, codice);
  c("una parola sola lunghissima: taglio netto, ≤ 140, «…», testo intero nel resto", true, rCodice.apertura.length <= 140 && rCodice.apertura.endsWith("…") && rCodice.resto === codice);
  c("la riga di presentazione non si taglia (ha il suo limite nel CRM)", `${"r".repeat(150)}`, t("r".repeat(150), null).apertura);

  /* ── «Per chi è» ───────────────────────────────────────────────────────── */
  c("«per chi è» passa com'è, ripulito dagli spazi", { apertura: "Una.", resto: null, perChi: "Chi porta la patch ogni giorno." }, t(null, "Una.", "  Chi porta la patch ogni giorno.  "));
  c("«per chi è» vuoto: nullo", [null, null], [t(null, "Una.", "").perChi, t(null, "Una.", undefined).perChi]);
  c("«per chi è» da solo, senza descrizione né riga", { apertura: null, resto: null, perChi: "Chi cerca una colla." }, t(null, null, "Chi cerca una colla."));

  /* ── V-33: mai ripetuto, mai perso, nessuna parola aggiunta ────────────── */
  const campioni = [
    ["Patch pronta.", "Una. Due. Tre."],
    [null, "Tiene la patch. Si toglie con il solvente. Non unge."],
    [null, "Colla n. 2 per basi sottili. Si stende a strati! Dura? Sì."],
    [null, lunga],
    [null, conSeguito],
    [null, "Una sola frase."],
    ["Riga", "Riga"],
  ];
  const guasti = [];
  campioni.forEach(([riga, desc], i) => {
    const r = t(riga, desc);
    const apertura = r.apertura ?? "";
    const resto = r.resto ?? "";
    const tagliata = apertura.endsWith("…");
    // niente testo perso: tutta la descrizione sta in apertura + resto (apertura tagliata: sta intera nel resto)
    const letta = tagliata ? resto : [riga ? "" : apertura, resto].filter(Boolean).join(" ");
    if (piatto(desc) && piatto(riga) !== piatto(desc) && piatto(letta) !== piatto(desc)) guasti.push(`${i}: perso «${letta}»`);
    // niente testo ripetuto: salvo il taglio, l'apertura non sta dentro il resto
    if (!tagliata && apertura && resto.includes(apertura)) guasti.push(`${i}: ripetuto`);
    // nessuna parola d'etichetta aggiunta: l'apertura viene da riga o descrizione
    const fonte = piatto(riga) || piatto(desc);
    if (!fonte.startsWith(apertura.replace(/…$/, ""))) guasti.push(`${i}: parole non del CMS`);
  });
  c("campioni: apertura + resto = testo del CMS, nessuna ripetizione, nessuna parola aggiunta", [], guasti);
  c("lo stesso ingresso dà sempre la stessa uscita (una fonte per ogni schermo)", t(null, conSeguito), t(null, conSeguito));

  /* ── attributo del bottone (la barra d'acquisto segue il solo bottone) ─── */
  let B;
  try {
    B = await carica(radice, "src/components/shop/guscio/attributo-barra.ts");
  } catch (e) {
    return c("attributo-barra.ts si carica", true, `no: ${String(e.message).split("\n")[0]}`);
  }
  c("`ATTRIBUTO_BOTTONE` è `data-barra-nascondi=\"dentro\"`", { "data-barra-nascondi": "dentro" }, B.ATTRIBUTO_BOTTONE);
  // il carrello (e T5 con il margine opzionale) legge ancora `ATTRIBUTO_BLOCCO`: deve restare «vista»
  const barre = readFileSync(join(radice, "src/components/shop/guscio/BarreFisse.tsx"), "utf8");
  c("non è quello del carrello: `ATTRIBUTO_BLOCCO` resta «vista»", true, /ATTRIBUTO_BLOCCO\s*=\s*\{\s*"data-barra-nascondi":\s*"vista"\s*\}/.test(barre));
}
