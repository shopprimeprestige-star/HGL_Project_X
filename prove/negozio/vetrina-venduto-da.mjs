/** ── SCHEDA PRODOTTO (E18) · T4 · LA RIGA «VENDUTO DA…», LA SPEDIZIONE E LE VOCI DELLA SCHEDA ──────────────────────
 *  `src/shop/cms/vetrina-venduto-da.ts` (SPEC C-13, C-15, C-16, C-17, C-18; M-4). Funzioni pure, nessun React, nessuna rete.
 *  Una fonte sola per le voci: `vociFiducia` (T76), che NON si tocca; qui si scelgono e si leggono, mai si riscrivono.
 *  Home e carrello restano come prima (le loro prove sono in sola lettura): qui si prova solo ciò che è nuovo, per la scheda. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { TARIFFA_OK, TESTI_CONFERMATI_PIENI, TESTI_CONFERMATI_VUOTI, trovaParoleVietate } from "./_dati-vetrina.mjs";

export async function prove(mod, { c, gruppo, radice }) {
  const V = mod["shop/cms/vetrina-venduto-da"];
  const F = mod["shop/cms/vetrina-fiducia"];
  const T = mod["landing/testi-shop"];
  gruppo("SCHEDA E18 · T4 · VENDUTO DA, SPEDIZIONE, VOCI DELLA SCHEDA");
  if (!V) return c("il modulo `vetrina-venduto-da.ts` esiste", true, false);

  const N = T.TESTI_SHOP.schedaNuova;
  const CASSA = { sicuro: true, metodi: ["Carta", "PayPal"] };
  const voci = (extra = {}) => F.vociFiducia({ tariffa: TARIFFA_OK, testi: TESTI_CONFERMATI_PIENI, prodotto: { reso: { consentito: true, giorni: 14 } }, cassa: CASSA, ...extra });
  const id = (v) => v.map((x) => x.id);
  const gratis = { stato: "ok", costoCent: 0, confermata: false };

  // ── «Venduto da…»: sempre, solo testo, per prima ──
  c("la riga è «Venduto da Hair Genius Labs · studio a Roma» (il testo viene da testi-shop.ts)", [N.vendutoDa, "Venduto da Hair Genius Labs · studio a Roma"], [V.fiduciaScheda([], true).riga, N.vendutoDa]);
  c("c'è SEMPRE, anche senza nessuna voce confermata (M-4: è l'unica fiducia se nient'altro è confermato)", [N.vendutoDa, []], (() => { const f = V.fiduciaScheda([], true); return [f.riga, f.voci]; })());
  c("ingresso non valido (undefined, null, non elenco): la riga c'è e nessuna voce, nessun errore", [[N.vendutoDa, []], [N.vendutoDa, []], [N.vendutoDa, []]], [undefined, null, "x"].map((x) => { const f = V.fiduciaScheda(x, true); return [f.riga, f.voci]; }));
  c("non acquistabile: «Hair Genius Labs · studio a Roma» senza «Venduto da», nessuna voce", [N.nonAcquistabileSotto, "Hair Genius Labs · studio a Roma", []], (() => { const f = V.fiduciaScheda(voci(), false); return [f.riga, N.nonAcquistabileSotto, f.voci]; })());

  // ── le altre voci: reso, pagamenti, WhatsApp, una per riga, solo se vere; la spedizione non si ripete ──
  const tutte = voci();
  c("`vociFiducia` di oggi dà tutte le voci (la prova parte da qui)", ["studio", "spedizione", "reso", "pagamenti", "whatsapp", "consulenza"], id(tutte));
  c("con tutte le voci vere: reso, pagamenti, WhatsApp (ordine di `vociFiducia`), con il TESTO della voce, non riscritto", [["reso", "pagamenti", "whatsapp"], tutte.filter((x) => ["reso", "pagamenti", "whatsapp"].includes(x.id)).map((x) => x.testo)], (() => { const f = V.fiduciaScheda(tutte, true); return [id(f.voci), f.voci.map((x) => x.testo)]; })());
  c("la spedizione, lo studio e la consulenza non entrano mai fra le voci sotto «Venduto da…»", [false, false, false], ["spedizione", "studio", "consulenza"].map((i) => id(V.fiduciaScheda(tutte, true).voci).includes(i)));
  c("senza reso, pagamenti e WhatsApp confermati: nessuna voce, nessun segnaposto", [[], false], (() => { const f = V.fiduciaScheda(voci({ testi: TESTI_CONFERMATI_VUOTI, prodotto: { reso: { consentito: null, giorni: null } }, cassa: null }), true); return [f.voci, /[{}]|da confermare/i.test([f.riga, ...f.voci.map((x) => x.testo)].join(" "))]; })());
  c("una voce sola (il reso): la riga e quella voce", [["reso"]], [id(V.fiduciaScheda(voci({ testi: TESTI_CONFERMATI_VUOTI, cassa: null }), true).voci)]);
  c("una voce senza testo o con un id strano non entra (come `montaBlocco`)", [[]], [V.fiduciaScheda([{ id: "reso", testo: "  " }, { id: "altro", testo: "x" }, null], true).voci]);
  c("non modifica l'ingresso (voci congelate)", true, (() => { const congelate = Object.freeze(tutte.map((x) => Object.freeze({ ...x }))); const f = V.fiduciaScheda(congelate, true); return f.voci.length === 3; })());

  // ── WhatsApp sotto i campioni: lo stesso testo della voce di fiducia (una fonte sola) ──
  c("`testoWhatsapp`: il testo della voce WhatsApp, identico (nessun campo nuovo, nessuna frase riscritta)", [tutte.find((x) => x.id === "whatsapp").testo, true], [V.testoWhatsapp(tutte), V.testoWhatsapp(tutte) === V.fiduciaScheda(tutte, true).voci.find((x) => x.id === "whatsapp").testo]);
  c("senza WhatsApp confermato non c'è (né qui né nella riga di fiducia)", [null, null, false], [V.testoWhatsapp(voci({ testi: TESTI_CONFERMATI_VUOTI })), V.testoWhatsapp([]), id(V.fiduciaScheda(voci({ testi: TESTI_CONFERMATI_VUOTI }), true).voci).includes("whatsapp")]);
  c("ingresso non valido: nessun testo, nessun errore", [null, null], [V.testoWhatsapp(undefined), V.testoWhatsapp(null)]);

  // ── spedizione: «gratuita» a costo zero, solo per la scheda; altrimenti la voce di oggi ──
  const vSped = (tariffa) => F.vociFiducia({ tariffa }).find((x) => x.id === "spedizione")?.testo ?? null;
  c("costo zero nel CRM: «Spedizione: gratuita.» (testo di testi-shop.ts)", [N.spedizioneGratuita, "Spedizione: gratuita."], [V.testoSpedizione(vSped(gratis), gratis), N.spedizioneGratuita]);
  c("…e `vociFiducia` di oggi dice ancora «0,00 €» (carrello e cassa non cambiano: la regola nuova è solo qui)", true, /0,00/.test(vSped(gratis)));
  c("con un costo: la voce di oggi, identica (costo, e i tempi solo se la tariffa li conferma)", [vSped(TARIFFA_OK), true], [V.testoSpedizione(vSped(TARIFFA_OK), TARIFFA_OK), /4,90/.test(V.testoSpedizione(vSped(TARIFFA_OK), TARIFFA_OK))]);
  const nonConf = { stato: "ok", costoCent: 490, confermata: false };
  c("costo senza tempi confermati: la voce di oggi, senza tempi né corriere", [vSped(nonConf), false], [V.testoSpedizione(vSped(nonConf), nonConf), /giorni|corriere/i.test(V.testoSpedizione(vSped(nonConf), nonConf))]);
  c("senza `tariffa` data (la pagina ancora non la passa): la voce di oggi, com'è", [vSped(TARIFFA_OK)], [V.testoSpedizione(vSped(TARIFFA_OK), undefined)]);
  c("senza voce (nessuna tariffa vera): nessuna riga, mai «gratuita» inventata", [null, null, null], [V.testoSpedizione(null, { stato: "assente" }), V.testoSpedizione(undefined, gratis), V.testoSpedizione(null, undefined)]);
  c("un costo non intero o negativo non diventa «gratuita» (solo lo zero vero)", [false, false, false], [{ stato: "ok", costoCent: -1 }, { stato: "ok", costoCent: 0.5 }, { stato: "ok", costoCent: null }].map((t) => V.testoSpedizione("Spedizione: x.", t) === N.spedizioneGratuita));
  c("tariffa non «ok» con costo 0: non è gratuita", false, V.testoSpedizione("Spedizione: x.", { stato: "assente", costoCent: 0 }) === N.spedizioneGratuita);

  // ── il nome nella striscia del computer: 40 caratteri ──
  c("`accorciaNome`: fino a 40 caratteri com'è", ["Patch di prova Alfa", "x".repeat(40)], [V.accorciaNome("Patch di prova Alfa"), V.accorciaNome("x".repeat(40))]);
  c("…oltre 40: 39 caratteri e i puntini, mai più di 40; niente spazio prima dei puntini", [40, "…", false], (() => { const s = V.accorciaNome("Patch con un nome davvero molto lungo che non sta in riga"); return [s.length, s.at(-1), / …$/.test(s)]; })());
  c("…una parola sola da 60 caratteri: taglio netto (nessun errore)", [40], [V.accorciaNome("x".repeat(60)).length]);

  // ── i testi: niente parole vietate, niente segnaposto, niente frasi nel file ──
  c("le frasi usate non hanno parole vietate né segnaposto", [[], false], [trovaParoleVietate([N.vendutoDa, N.nonAcquistabileSotto, N.spedizioneGratuita].join(" ")), /\{|da confermare/i.test([N.vendutoDa, N.nonAcquistabileSotto, N.spedizioneGratuita].join(" "))]);
  const src = readFileSync(join(radice, "src/shop/cms/vetrina-venduto-da.ts"), "utf8");
  const senzaCommenti = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  c("nessuna frase scritta nel file (solo i puntini del taglio): le parole stanno in testi-shop.ts", [], (senzaCommenti.match(/"[^"\n]*"/g) ?? []).filter((x) => /\s|[A-Za-zÀ-ÿ]{3}/.test(x.slice(1, -1)) && !/^"(?:\.\/|@\/|\.\.\/)/.test(x) && !["ok", "reso", "pagamenti", "whatsapp", "spedizione", "string"].includes(x.slice(1, -1))));
  c("non modifica `vociFiducia` né `BloccoFiducia` (sono di home e carrello): le legge soltanto", [true, false], [/from "\.\/vetrina-fiducia"/.test(senzaCommenti), /BloccoFiducia/.test(senzaCommenti)]);
  c("niente tempo, caso, rete, schermo", [], ["Date", "setTimeout", "fetch", "window", "document", "Math.random", "console"].filter((k) => new RegExp(`(?<![\\w.])${k.replace(".", "\\.")}(?![\\w])`).test(senzaCommenti)));
}
