/** ── FotoShop · VETRINA V1 · T74 ─────────────────────────────────────────────
 *  L'unico modo di disegnare una foto nello shop nuovo (D98): `<img>` con `alt`, `width`, `height`, `srcset`/`sizes` quando le
 *  misure sono tre, `lazy` salvo la `prima`. Le regole stanno in `src/shop/cms/vetrina-foto.ts` (provate senza browser).
 *  Lo sfondo mentre la foto arriva è `brand-velo-10`, mai grigio; se non carica resta visibile l'`alt` dentro il riquadro.
 *  Senza foto non disegna niente (`nascondiSeVuoto`, di norma): nessun riquadro per un media vuoto (SPEC 4.3). */
import { attributiImg, margineDelPalco, USI, type DatiFoto, type Trattamento } from "@/shop/cms/vetrina-foto";

/** ── E18 · trattamenti della foto (C-2) ─────────────────────────────────────────────────────────────────────────────────────────────
 *  Tutto con utilità Tailwind nel componente, niente in `styles.css`: valgono sia nel guscio nuovo sia in quello vecchio dell'anteprima a shop
 *  chiuso (N-4), dove `[data-shop-v1]` non c'è. I nomi sono scritti per intero perché Tailwind li trova leggendo il sorgente.
 *  `isolata`: tinta del pannello (`--light-panel` = #EFF2F5, senza la griglia di `.bg-light-panel`), foto in un palco col margine, `object-contain`,
 *  fusione `multiply` (il bianco del fornitore diventa la tinta), bordo sfumato del 4 % sui quattro lati (due sfumature in intersezione).
 *  Nel palco niente opacità, trasformazioni o filtri: spezzerebbero la fusione. Dove il browser non sa fare la maschera resta la sola fusione.
 *  shortcut: la sfumatura sta sul palco, non sui bordi della foto: con una foto non quadrata le bande di tinta non sono sfumate (innocue sulla tinta); cambiarla se serve una sfumatura sul bordo reale del file. */
const TINTA = "bg-[var(--light-panel)]";
const PALCO = { 6: "inset-[6%] h-[88%] w-[88%]", 4: "inset-[4%] h-[92%] w-[92%]" } as const;
const FUSIONE = "mix-blend-multiply";
const SFUMATURA = [
  "supports-[mask-image:linear-gradient(#000,#000)]:[mask-image:linear-gradient(to_right,transparent,#000_4%,#000_96%,transparent),linear-gradient(to_bottom,transparent,#000_4%,#000_96%,transparent)]",
  "supports-[mask-image:linear-gradient(#000,#000)]:[mask-composite:intersect]",
  "supports-[-webkit-mask-image:linear-gradient(#000,#000)]:[-webkit-mask-image:linear-gradient(to_right,transparent,#000_4%,#000_96%,transparent),linear-gradient(to_bottom,transparent,#000_4%,#000_96%,transparent)]",
  "supports-[-webkit-mask-image:linear-gradient(#000,#000)]:[-webkit-mask-composite:source-in]",
].join(" ");

type Props = Omit<DatiFoto, "sviluppo"> & {
  /** Senza foto: `true` (di norma) niente nodo; `false` il solo riquadro di sfondo, per tenere il posto. */
  nascondiSeVuoto?: boolean;
  /** Classi del riquadro (larghezza, angoli: `rounded-full` per il ritratto…). */
  className?: string;
  /** Come si posa la foto (E18): `card` (di norma, com'è oggi: riempie e ritaglia), `isolata` o `scena` (mai ritagliate). */
  trattamento?: Trattamento;
};

const classiImg = (t: Trattamento, uso: DatiFoto["uso"]) =>
  t === "isolata" ? `absolute ${PALCO[margineDelPalco(uso)]} object-contain ${FUSIONE} ${SFUMATURA}`
    : t === "scena" ? "absolute inset-0 h-full w-full object-contain"
    : "absolute inset-0 h-full w-full object-cover";

export function FotoShop({ nascondiSeVuoto = true, className = "", trattamento = "card", ...dati }: Props) {
  // In produzione un `alt` mancante non rompe la pagina (alt=""); in sviluppo lancia.
  const img = attributiImg({ ...dati, sviluppo: !import.meta.env.PROD });
  if (!img && nascondiSeVuoto) return null;
  const [a, b] = USI[dati.uso].prop;
  return (
    <span
      className={`relative block overflow-hidden ${trattamento === "card" ? "bg-[var(--brand-velo-10)]" : TINTA} ${className}`}
      style={{ aspectRatio: `${a} / ${b}` }}
      aria-hidden={img ? undefined : true}
    >
      {img && <img {...img} className={classiImg(trattamento, dati.uso)} />}
    </span>
  );
}
