/** ── SezioniScheda1 · VETRINA V1 · T88a, E18 T6b ─────────────────────────────
 *  Le sezioni sotto il blocco d'acquisto, prima parte: «Il colore, alla luce del giorno» (solo patch, solo con foto o video), il contenuto («Cosa c'è dentro»
 *  della cura, «Nella confezione» della patch, «Cosa contiene» del kit: il titolo lo decide il TIPO), «Come si usa» (passi numerati), «Scheda tecnica» e
 *  «Avvertenze». Quali ci sono e in che ordine lo decide `bloccheScheda` (T78): qui si disegnano nell'ordine in cui arrivano i blocchi che si conoscono e si
 *  ignorano gli altri (FAQ, descrizione, box, «Ti serve anche» sono di `SezioniScheda2`). Nessuna sezione vuota: senza dati niente titolo; un testo provvisorio
 *  svuotato dal copywriter ha il suo testo di riserva. Slot vuoti (V1-T5): il blocco perde il media e tiene il testo; un video senza copertina non si disegna.
 *  Le voci ancora senza conferma (segnaposto aperto) non arrivano mai al DOM (secondo cancello dopo `bloccheScheda`).
 *  · Colore: pannello `--light-panel` (la tinta della foto isolata; `.bg-light-panel` disegna anche una griglia e qui non va). Tre testi secondo i media
 *    (foto e video / solo foto / solo video). La frase di chiusura c'è solo con `whatsapp` (confermato) e, con `onConsulenza`, apre la consulenza.
 *    `escludi` = indirizzi di foto e video già in galleria: sotto i 1024 px non si ripetono (nascosti con `max-lg`, non tolti: sul computer ci sono).
 *  · Contenuto e scheda tecnica: righe che si aprono (`RigaAccordion` di `SezioniScheda2`), chiuse; «Cosa c'è dentro» si apre da sé sul computer.
 *    Per la cura la riga «Ingredienti» sta fra le righe del contenuto e non si ripete nella scheda tecnica. «Come si usa» e «Avvertenze» sono sempre aperte.
 *  Contratto: `blocchi` = `bloccheScheda(prodotto, …)`, `testi`/`media` = `testiDi(contenuto)`/`mediaDi(contenuto)` (T80), tutti e due facoltativi.
 *  `parte`: «media» = colore e contenuto, «testo» = come si usa, scheda tecnica, avvertenze (sul computer la pagina mette i primi sotto la
 *  galleria); senza, tutte in ordine. `onConsulenza`: la pagina la dà per la frase di chiusura del colore. */
import { useEffect, useId, useState, type ReactNode } from "react";
import { FotoShop } from "@/components/shop/FotoShop";
import { Trascrizione } from "@/components/landing/blocchi";
import { VideoSlot } from "@/components/landing/invisible-derm/VideoSlot";
import { TESTI_PROVVISORI, TESTI_SHOP } from "@/landing/testi-shop";
import type { ProdottoPubblico } from "@/shop/cms/modello";
import { RigaAccordion } from "@/components/shop/scheda/SezioniScheda2";
import { slotUsabile } from "@/shop/cms/vetrina-contenuto";
import type { Blocco } from "@/shop/cms/vetrina-scheda";

type Riga = ProdottoPubblico["caratteristiche"][number];
type Contenuto = Record<string, string | null | undefined>;

export interface SezioniScheda1Props {
  prodotto: ProdottoPubblico;
  blocchi: readonly Blocco[];
  testi?: Contenuto;
  media?: Contenuto;
  parte?: "media" | "testo";
  onConsulenza?: () => void;
  /** `true` solo con il WhatsApp confermato dal titolare: senza, la frase di chiusura del colore non c'è. */
  whatsapp?: boolean;
  /** Indirizzi di foto e video del colore già in galleria: sotto i 1024 px non si ripetono. */
  escludi?: readonly string[];
}

/** Un testo da mostrare: non vuoto e non ancora senza conferma: niente segnaposto aperto (come le righe di `bloccheScheda`). */
// shortcut: la regola è ripetuta da `vetrina-scheda.ts` (lì non è esportata), da unificare quando T78 la esporta
const DA_SISTEMARE = /\{\{|da\s+confermare/i;
const vero = (s: unknown): s is string => typeof s === "string" && s.trim() !== "" && !DA_SISTEMARE.test(s);
const rigaVera = (r: Riga) => vero(r?.etichetta) && vero(r?.valore);
/** Il titolo provvisorio (non del documento): svuotato dal copywriter, vale il testo di riserva. */
const titolo = (provvisorio: string | undefined, riserva: string) => provvisorio?.trim() || riserva;

const H2 = "text-xl font-bold tracking-tight text-[#0A1430] md:text-2xl";
const TESTO = "text-base leading-relaxed text-ink-muted";
const PANNELLO = "@container rounded-[14px] bg-[var(--light-panel)] p-5 sm:p-8";
/** La copertina del video sta in un riquadro 4:5 largo al più 320 px (`max-w-xs`): le misure riservano il posto, il riquadro decide l'aspetto. */
const MISURE_COPERTINA = { width: 320, height: 400 };

/** Le due colonne (media a sinistra) solo quando la sezione stessa è larga: sotto la galleria sul computer resta una colonna.
 *  `soloComputer`: i media sono tutti nascosti sotto i 1024 px, quindi anche le due colonne partono solo da lì (mai una metà vuota). */
const Colonne = ({ media, soloComputer = false, children }: { media: ReactNode; soloComputer?: boolean; children: ReactNode }) =>
  media ? (
    <div className={`grid gap-6 ${soloComputer ? "lg:@2xl:grid-cols-2" : "@2xl:grid-cols-2"} @2xl:items-center @2xl:gap-10`}>
      <div className={`flex flex-col gap-4 ${soloComputer ? "max-lg:hidden" : ""}`}>{media}</div>
      <div>{children}</div>
    </div>
  ) : (
    <div>{children}</div>
  );

/** Foto e video del colore che si possono disegnare (con la loro descrizione; il video anche con la copertina). Né l'una né l'altro = niente sezione (C-26). */
function mediaColore(testi: Contenuto, media: Contenuto) {
  const foto = slotUsabile(media["shop.coloriFoto"], testi["shop.coloriFoto.alt"]);
  const video = slotUsabile(media["shop.coloriVideo"], testi["shop.coloriVideo.alt"]);
  const copertina = slotUsabile(media["shop.coloriPoster"], testi["shop.coloriPoster.alt"]);
  return { foto, video: video && copertina ? { ...video, copertina: copertina.src } : null };
}

function Colore({ testi, media, escludi, whatsapp, onConsulenza }: { testi: Contenuto; media: Contenuto; escludi: readonly string[]; whatsapp?: boolean; onConsulenza?: () => void }) {
  const id = useId();
  const T = TESTI_SHOP.scheda;
  const { foto, video } = mediaColore(testi, media);
  const testoParlato = vero(testi["shop.coloriTrascrizione"]) ? testi["shop.coloriTrascrizione"] : "";
  const testo = foto && video ? TESTI_SHOP.schedaNuova.coloreTestoFotoVideo : foto ? T.coloreTesto : TESTI_SHOP.schedaNuova.coloreTestoVideo;
  const fuoriFoto = !foto || escludi.includes(foto.src);
  const fuoriVideo = !video || escludi.includes(video.src);
  return (
    <section aria-labelledby={id} className={PANNELLO}>
      <Colonne
        soloComputer={fuoriFoto && fuoriVideo}
        media={
          <>
            {foto && <FotoShop src={foto.src} alt={foto.alt} uso="colori" className={`w-full rounded-md ${fuoriFoto ? "max-lg:hidden" : ""}`} />}
            {video && (
              <div className={`w-full max-w-xs ${fuoriVideo ? "max-lg:hidden" : ""}`}>
                <VideoSlot src={video.src} poster={video.copertina} alt={video.alt} titolo={T.coloreLink} misure={MISURE_COPERTINA} />
                <Trascrizione testo={testoParlato ?? ""} />
              </div>
            )}
          </>
        }
      >
        <h2 id={id} className={H2}>
          {T.coloreTitolo}
        </h2>
        <p className={`mt-3 ${TESTO}`}>{testo}</p>
        {whatsapp &&
          (onConsulenza ? (
            <button
              type="button"
              onClick={onConsulenza}
              className="shop-anello mt-2 inline-flex min-h-11 items-center text-left text-base font-semibold text-[#0A1430] underline underline-offset-4"
            >
              {T.coloreChiusura}
            </button>
          ) : (
            <p className={`mt-3 ${TESTO}`}>{T.coloreChiusura}</p>
          ))}
      </Colonne>
    </section>
  );
}

/** Il contenuto: «Cosa c'è dentro» (cura), «Nella confezione» (patch), «Cosa contiene» (kit; C-27). Una riga che si apre, chiusa sul telefono e aperta sul
 *  computer; con una foto sta in un pannello con la foto, senza solo la riga a tutta larghezza. */
function Confezione({ prodotto, voci, testi, media }: { prodotto: ProdottoPubblico; voci: string[]; testi: Contenuto; media: Contenuto }) {
  // la foto del prodotto vince; senza, quella globale `shop.pacco`; senza nessuna resta l'elenco
  const sua = prodotto.media.find((m) => m.slot === "confezione" && m.src?.w480);
  const globale = slotUsabile(media["shop.pacco"], testi["shop.pacco.alt"]);
  const foto = sua ? <FotoShop foto={sua.src} alt={sua.alt} uso="pacco" className="w-full rounded-md" /> : globale && <FotoShop src={globale.src} alt={globale.alt} uso="pacco" className="w-full rounded-md" />;
  const nome = prodotto.tipo === "kit" ? titolo(TESTI_PROVVISORI.scheda.cosaContiene, "Cosa contiene") : prodotto.tipo === "cura" ? TESTI_SHOP.schedaNuova.cosaCeDentro : TESTI_SHOP.scheda.confezione;
  // Sul computer si apre da sé, dopo il primo disegno: a server e sul telefono resta chiusa (nessun salto di pagina sul telefono).
  // shortcut: `RigaAccordion` tiene lo stato iniziale solo alla nascita, quindi la `key` la rifà quando lo schermo risulta largo; cambiarla se la riga impara a riaprirsi da sé.
  const [computer, setComputer] = useState(false);
  useEffect(() => setComputer(window.matchMedia("(min-width: 1024px)").matches), []);
  return (
    <section aria-label={nome} className={foto ? PANNELLO : ""}>
      <Colonne media={foto}>
        <div className="border-b border-[#0A1430]/15">
          <RigaAccordion key={computer ? "computer" : "telefono"} titolo={nome} livello={2} aperta={computer}>
            <ul role="list" className="divide-y divide-ink/10 text-base text-[#0A1430]">
              {voci.map((v, i) => (
                <li key={i} className="py-3">
                  {v}
                </li>
              ))}
            </ul>
          </RigaAccordion>
        </div>
      </Colonne>
    </section>
  );
}

function ComeSiUsa({ passi }: { passi: string[] }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="@container">
      <h2 id={id} className={H2}>
        {TESTI_SHOP.scheda.comeSiUsa}
      </h2>
      {/* `role="list"`: con `list-none` Safari smette di annunciare la lista */}
      <ol role="list" className="mt-4 grid list-none gap-3 @2xl:grid-cols-2 @4xl:grid-cols-3">
        {passi.map((p, i) => (
          <li key={i} className="relative rounded-[14px] border border-ink/10 bg-white p-5 pr-20">
            <span className="ng-pillar__num" aria-hidden="true">
              {i + 1}
            </span>
            <p className="text-base leading-relaxed text-[#3B4359]">{p}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function SchedaTecnica({ righe }: { righe: Riga[] }) {
  const nome = TESTI_SHOP.scheda.schedaTecnica;
  return (
    <section aria-label={nome}>
      <div className="border-b border-[#0A1430]/15">
        <RigaAccordion titolo={nome} livello={2}>
          <table className="w-full max-w-3xl border-collapse text-left text-base">
            <caption className="sr-only">{nome}</caption>
            <tbody className="divide-y divide-ink/10">
              {righe.map((r, i) => (
                <tr key={i}>
                  <th scope="row" className="w-2/5 py-3 pr-4 align-top font-medium text-ink-muted">
                    {r.etichetta}
                  </th>
                  <td className="py-3 align-top text-[#0A1430]">{r.valore}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </RigaAccordion>
      </div>
    </section>
  );
}

function Avvertenze({ voci }: { voci: string[] }) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className={H2}>
        {titolo(TESTI_PROVVISORI.scheda.avvertenze, "Avvertenze")}
      </h2>
      <ul className={`mt-4 max-w-3xl list-disc space-y-2 pl-5 marker:text-ink-muted text-base leading-relaxed text-[#0A1430]`}>
        {voci.map((v, i) => (
          <li key={i}>{v}</li>
        ))}
      </ul>
    </section>
  );
}

export function SezioniScheda1({ prodotto, blocchi, testi = {}, media = {}, parte, onConsulenza, whatsapp, escludi = [] }: SezioniScheda1Props) {
  const inMedia = parte !== "testo";
  const inTesto = parte !== "media";
  // Per la cura «Ingredienti» sta nel contenuto e non si ripete nella scheda tecnica: ma solo se il contenuto c'è davvero (altrimenti resta dov'è).
  const tecnica = (blocchi.find((b) => b.id === "schedaTecnica")?.righe ?? []).filter(rigaVera);
  const ingredienti = prodotto.tipo === "cura" ? tecnica.find((r) => /^ingredienti$/i.test(r.etichetta.trim())) : undefined;
  const vociConfezione = (blocchi.find((b) => b.id === "confezione")?.voci ?? []).filter(vero);
  // c'è il blocco `confezione` (anche a voci vuote, E18 T7: la cura con la sola riga «Ingredienti»)
  const ingredientiNelContenuto = ingredienti && blocchi.some((b) => b.id === "confezione") ? ingredienti : undefined;
  const sezioni: ReactNode[] = [];
  for (const b of blocchi) {
    // il colore è solo delle patch (V1-S5): anche se la pagina passa il blocco per errore, sulla cura non c'è
    if (b.id === "colore" && inMedia && prodotto.tipo === "patch") {
      const { foto, video } = mediaColore(testi, media);
      if (foto || video) sezioni.push(<Colore key={b.id} testi={testi} media={media} escludi={escludi} whatsapp={whatsapp} onConsulenza={onConsulenza} />);
    } else if (b.id === "confezione" && inMedia) {
      const voci = [...vociConfezione, ...(ingredientiNelContenuto ? [`${ingredientiNelContenuto.etichetta}: ${ingredientiNelContenuto.valore}`] : [])];
      if (voci.length) sezioni.push(<Confezione key={b.id} prodotto={prodotto} voci={voci} testi={testi} media={media} />);
    } else if (b.id === "comeSiUsa" && inTesto) {
      const passi = (prodotto.passi ?? []).filter(vero);
      if (passi.length) sezioni.push(<ComeSiUsa key={b.id} passi={passi} />);
    } else if (b.id === "schedaTecnica" && inTesto) {
      const righe = tecnica.filter((r) => r !== ingredientiNelContenuto);
      if (righe.length) sezioni.push(<SchedaTecnica key={b.id} righe={righe} />);
    } else if (b.id === "avvertenze" && inTesto) {
      const voci = (b.voci ?? []).filter(vero);
      if (voci.length) sezioni.push(<Avvertenze key={b.id} voci={voci} />);
    }
  }
  return sezioni.length ? <div className="flex flex-col gap-10 lg:gap-14">{sezioni}</div> : null;
}
