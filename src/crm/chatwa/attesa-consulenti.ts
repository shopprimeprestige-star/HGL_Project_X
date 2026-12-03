/** ── «DA RISPONDERE»: TUTTI O UN CONSULENTE (richiesta del titolare, 03/12/2026) ───────────────
 *  «Sulle chat da rispondere posso mettere filtro tutti oppure filtro del consulente a cui è
 *  assegnato il lead». Sopra le chat che aspettano c'è una fila di tasti: «Tutti» e un tasto per
 *  ogni consulente che ha almeno una chat in attesa (più quello scelto), col numero. Il tasto usa lo
 *  stesso filtro consulente del pannello Filtri (`filtri.consulente`), così le due cose non si
 *  contraddicono mai. Qui solo il conteggio, puro. Provato in prove/idee/attesa-consulenti.mjs. */

export interface ConsulenteInAttesa {
  id: string;
  nome: string;
  n: number;
}

/** Le chat in attesa (già filtrate da tutto TRANNE il consulente) contate per consulente del lead.
 *  Si tengono i consulenti con almeno una chat e quello scelto (anche a zero: il tasto acceso non
 *  sparisce mai), in ordine di nome. Le chat senza consulente contano solo in «Tutti». */
export function attesaPerConsulente(
  chats: readonly { lead?: { data?: { consulenteId?: string | null } } | null }[],
  consulenti: readonly { id: string; nome: string }[],
  scelto: string,
): ConsulenteInAttesa[] {
  const n = new Map<string, number>();
  for (const c of chats) {
    const id = c.lead?.data?.consulenteId;
    if (id) n.set(id, (n.get(id) ?? 0) + 1);
  }
  return consulenti
    .filter((x) => (n.get(x.id) ?? 0) > 0 || x.id === scelto)
    .map((x) => ({ id: x.id, nome: x.nome, n: n.get(x.id) ?? 0 }))
    .sort((a, b) => a.nome.localeCompare(b.nome));
}
