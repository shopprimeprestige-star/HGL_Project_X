/** ── CorrelatoScheda · E18 T6b ───────────────────────────────────────────────────────────────────────────────
 *  «Ti serve anche» SOLO della scheda (C-22, C-30): una card orizzontale bianca con bordo, foto 72 px `isolata` (palco al 4 %), nome, prezzo e «Aggiungi» di
 *  contorno da 44 px (dopo il clic «Aggiunto»), con il nome «Aggiungi {nome} al carrello» per chi non vede. `TiServeAnche` resta com'è: lo usa anche il carrello.
 *  Le regole sono quelle di oggi: mai Invisible Derm, mai senza prezzo. L'azione è quella di `BottoneAggiungi` di `CardProdotto` (stesso carrello, stesso
 *  `AddToCart`, stessi 2 secondi di «Aggiunto»): nessun evento nuovo. Non si compra con un clic (senza SKU o con scelte) = «Scegli», il nome porta alla scheda.
 *  shortcut: il bottone ripete le righe di `BottoneAggiungi` (non esportato, e `CardProdotto` serve anche a home e categoria) perché qui serve l'`aria-label`;
 *  unificarli quando `CardProdotto` potrà prendere un nome per il bottone. */
import { useEffect, useId, useRef, useState } from "react";
import { Check } from "lucide-react";
import { FotoShop } from "@/components/shop/FotoShop";
import { AzioneCard, NomeCard, PrezzoCard } from "@/components/shop/CardProdotto";
import { TESTI_SHOP, riempi } from "@/landing/testi-shop";
import { emettiEvento } from "@/lib/tracciamento/api";
import { useCart } from "@/shop/CartContext";
import type { ProdottoPubblico } from "@/shop/cms/modello";
import { eInvisibleDerm } from "@/shop/cms/pubblico";
import type { CardLeggera } from "@/shop/cms/vetrina-card";
import { DURATA_AGGIUNTO_MS, statoAggiunta } from "@/shop/cms/vetrina-interazioni";

type Correlato = NonNullable<ProdottoPubblico["correlato"]>;

/** La card da ciò che il server sa del correlato: `aggiungibile` conta solo con uno SKU vero e un prezzo (mai uno SKU inventato). */
function cardDaCorrelato(c: Correlato): CardLeggera {
  const sku = typeof c.sku === "string" && c.sku !== "" ? c.sku : null;
  const aggiungibile = c.aggiungibile === true && sku !== null && c.prezzoDaCent !== null;
  return {
    slug: c.slug,
    nome: c.nome,
    riga: null,
    prezzoCent: c.prezzoDaCent,
    prezziDiversi: c.prezziDiversi === true,
    foto: c.foto ? { w480: c.foto.w480, w960: c.foto.w960 } : null,
    fotoAlt: c.foto ? "" : null, // il nome è lì accanto: la foto è decorativa
    nColori: 0,
    conVarianti: !aggiungibile,
    aggiungibile,
    disponibile: aggiungibile,
    senzaPrezzo: false,
    skuVarianti: aggiungibile && sku ? [sku] : [],
  };
}

function BottoneAggiungi({ card }: { card: CardLeggera }) {
  const { add } = useCart();
  const [aggiuntoIl, setAggiuntoIl] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  const aggiunto = statoAggiunta(aggiuntoIl, Date.now()) === "aggiunto";

  const aggiungi = () => {
    const sku = card.skuVarianti[0];
    if (!sku || card.prezzoCent === null) return;
    add({ id: sku }, 1, undefined, {
      sku,
      snap: { nome: card.nome, slug: card.slug, prezzoCent: card.prezzoCent, foto: card.foto, varianteNome: null },
    });
    emettiEvento("AddToCart", { contentIds: [sku], contentName: card.nome, contentType: "product", valueCent: card.prezzoCent, numItems: 1 });
    setAggiuntoIl(Date.now());
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setAggiuntoIl(null), DURATA_AGGIUNTO_MS);
  };

  return (
    <>
      <button
        type="button"
        onClick={aggiungi}
        aria-label={riempi(TESTI_SHOP.schedaNuova.correlatoAria, { nome: card.nome })}
        className="shop-anello relative z-10 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-md border-2 border-[#0A1430] bg-white px-3 text-sm font-semibold text-[#0A1430] transition-colors hover:bg-ink/5 active:bg-ink/10"
      >
        {aggiunto ? (
          <>
            <Check aria-hidden className="shop-pop h-4 w-4" />
            {TESTI_SHOP.scheda.aggiunto}
          </>
        ) : (
          TESTI_SHOP.card.aggiungi
        )}
      </button>
      {/* La regione annuncia l'aggiunta; c'è sempre nel disegno (una regione nuova non verrebbe letta). */}
      <span role="status" className="sr-only">
        {aggiunto ? riempi(TESTI_SHOP.scheda.nelCarrello, { nome: card.nome }) : ""}
      </span>
    </>
  );
}

export function CorrelatoScheda({ correlato }: { correlato: Correlato | null | undefined }) {
  const idTitolo = useId();
  if (!correlato || correlato.prezzoDaCent === null || eInvisibleDerm(correlato.nome, correlato.slug)) return null;
  const c = cardDaCorrelato(correlato);
  return (
    <section aria-labelledby={idTitolo} className="flex flex-col gap-3">
      <h2 id={idTitolo} className="text-xl font-bold tracking-tight text-[#0A1430] md:text-2xl">
        {TESTI_SHOP.scheda.tiServeAnche}
      </h2>
      <div className="group relative flex max-w-[720px] items-center gap-4 rounded-[14px] border border-ink/10 bg-white p-3 transition-colors hover:border-brand/35 focus-within:border-brand/35">
        <FotoShop foto={c.foto} alt={c.fotoAlt} uso="correlato" trattamento="isolata" className="w-[72px] shrink-0 rounded-md" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="line-clamp-2 text-base font-semibold leading-[22px] text-[#0A1430]">
            <NomeCard card={c} />
          </p>
          <PrezzoCard card={c} />
        </div>
        <div className="w-[7.5rem] shrink-0">{c.aggiungibile ? <BottoneAggiungi card={c} /> : <AzioneCard card={c} />}</div>
      </div>
    </section>
  );
}
