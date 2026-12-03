/** ── PROVE: «DA RISPONDERE», TUTTI O UN CONSULENTE (03/12/2026, chatwa/attesa-consulenti.ts) ──
 *  Dati inventati: nessun cliente vero. */
import { readFileSync } from "node:fs";
import { join } from "node:path";

export function proveAttesaConsulenti(mod, { c, gruppo, radice }) {
  const A = mod["chatwa/attesa-consulenti"];
  gruppo("DA RISPONDERE: TUTTI O UN CONSULENTE");
  const di = (id) => ({ lead: id ? { data: { consulenteId: id } } : null });
  const cons = [{ id: "b", nome: "Bruno" }, { id: "a", nome: "Anna" }, { id: "z", nome: "Zeno" }];
  c("conta per consulente, in ordine di nome, senza chi non ha chat in attesa",
    [{ id: "a", nome: "Anna", n: 2 }, { id: "b", nome: "Bruno", n: 1 }],
    A.attesaPerConsulente([di("a"), di("b"), di("a"), di(null)], cons, ""));
  c("il consulente scelto resta anche a zero",
    [{ id: "a", nome: "Anna", n: 1 }, { id: "z", nome: "Zeno", n: 0 }],
    A.attesaPerConsulente([di("a")], cons, "z"));
  c("nessuna chat in attesa e nessuno scelto: nessun tasto", [], A.attesaPerConsulente([], cons, ""));
  const elenco = readFileSync(join(radice, "src/crm/chatwa/ElencoChat.tsx"), "utf8");
  c("i tasti usano lo stesso filtro consulente del pannello", true,
    /setFiltri\(\{ \.\.\.filtri, consulente: t\.id \}\)/.test(elenco));
  c("«Tutti» conta le chat in attesa senza il filtro consulente", true,
    /\{ id: "", nome: "Tutti", n: attesaTutti\.length \}/.test(elenco));
}
