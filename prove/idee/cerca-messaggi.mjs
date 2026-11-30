/** La ricerca dentro i messaggi della chat (30/11/2026): vedi src/crm/chatwa/cercaMessaggi.ts. */
import { readFileSync } from "node:fs";
import { join } from "node:path";

export function proveCercaMessaggi(mod, { c, gruppo, radice }) {
  const M = mod["chatwa/cercaMessaggi"];
  const { combaciaRicerca } = mod["chatwa/cercaChat"];
  const leggi = (p) => readFileSync(join(radice, p), "utf8");

  gruppo("CHAT: LA FRASE SI CERCA ANCHE DENTRO I MESSAGGI");
  c("sotto 3 lettere non si cerca nei messaggi", null, M.schemaRicerca(" ci "));
  c("lo schema è %frase% con gli spazi messi in ordine", "%prezzo  finale%".replace("  ", " "), M.schemaRicerca("  prezzo   finale "));
  c("% _ e \\ valgono per quello che sono, * si toglie", "%50\\% sc\\_onto%", M.schemaRicerca("50% sc_onto*"));
  c("numero di un messaggio in entrata: chi scrive", "+393331112222", M.numeroDelMessaggio({ direction: "inbound", from_number: "+393331112222", to_number: "123" }));
  c("numero di un messaggio in uscita senza +: si aggiunge", "+393331112222", M.numeroDelMessaggio({ direction: "outbound", from_number: "123", to_number: "393331112222" }));
  c("in entrata senza + (id Meta): nessuna chat", null, M.numeroDelMessaggio({ direction: "inbound", from_number: "123456", to_number: "x" }));

  const righe = [
    { direction: "inbound", from_number: "+391", to_number: "x", body: "Quanto costa il PROTOCOLLO completo?", created_at: "2026-11-29T10:00:00Z" },
    { direction: "outbound", from_number: "x", to_number: "+391", body: "il protocollo completo costa…", created_at: "2026-11-20T10:00:00Z" },
    { direction: "outbound", from_number: "x", to_number: "+392", body: "Ti mando il protocollo completo", created_at: "2026-11-25T10:00:00Z" },
    { direction: "inbound", from_number: "+393", to_number: "x", body: "niente di che", created_at: "2026-11-28T10:00:00Z" },
  ];
  const f = M.frasiPerChat(righe, "protocollo completo");
  c("tutte le chat con la frase, maiuscole a parte", ["+391", "+392"], [...f.keys()].sort());
  c("per chat il messaggio più recente con la frase", "2026-11-29T10:00:00Z", f.get("+391").il);
  c("un messaggio senza la frase non porta la chat", false, f.has("+393"));
  c("si sa se il messaggio è nostro", true, f.get("+392").mio);
  const lungo = "a".repeat(200) + " la frase cercata " + "b".repeat(200);
  const p = M.pezzoAttorno(lungo, "frase cercata");
  c("il pezzo mostrato contiene la frase, tagliato con …", true, p.includes("frase cercata") && p.startsWith("…") && p.endsWith("…") && p.length < 100);

  const chat = { phone: "+391", lead: { data: { nome: "Mario", cognome: "Rossi" } }, contact: null };
  c("la chat passa la ricerca se la frase sta in un suo messaggio", true, combaciaRicerca(chat, "protocollo completo", f));
  c("senza messaggi trovati non passa (non è nel nome)", false, combaciaRicerca(chat, "protocollo completo", new Map()));
  c("il nome si trova ancora come prima", true, combaciaRicerca(chat, "rossi"));

  const hook = leggi("src/crm/chatwa/useChatWa.ts");
  const elenco = leggi("src/crm/chatwa/ElencoChat.tsx");
  const riga = leggi("src/crm/chatwa/RigaChat.tsx");
  c("si legge dal database: ilike sul testo, solo i messaggi dell'utente, dal più recente", true,
    /\.ilike\("body", schema\)/.test(hook) && /\.eq\("user_id", userId\)/.test(hook) && /MAX_MESSAGGI_TROVATI/.test(hook));
  c("una risposta vecchia (frase già cambiata) si butta", true, /if \(mio !== giro\.current\) return;/.test(hook));
  c("l'elenco e i conti usano le frasi trovate", true, !/combaciaRicerca\(c, ricerca\)/.test(elenco) && /combaciaRicerca\(c, ricerca, frasi\)/.test(elenco) && /combaciaRicerca\(c, ricerca, frasi\)/.test(hook));
  c("sulla riga, cercando, si legge il messaggio trovato", true, /frase=\{cercando \? frasi\?\.get\(c\.phone\)/.test(elenco) && /\{frase \? \(/.test(riga));
}
