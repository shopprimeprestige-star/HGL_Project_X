/** L'attributo che la barra d'acquisto della scheda segue (E18, T1). Una definizione sola: chi lo mette sul bottone e chi lo legge nella barra
 *  lo importano da qui, mai la stringa riscritta.
 *  `"dentro"` = il bottone è marcato e la barra si nasconde solo se il bottone è INTERAMENTE nell'area utile.
 *  `"vista"` (`ATTRIBUTO_BLOCCO`, in `BarreFisse.tsx`) resta del carrello e del riepilogo: lì basta che una parte sia a schermo. Sono due valori
 *  diversi perché il carrello non cambi comportamento. */
export const ATTRIBUTO_BOTTONE = { "data-barra-nascondi": "dentro" } as const;
