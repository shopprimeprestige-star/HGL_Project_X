/** ── PROVE: LA DATA DI EMISSIONE DELLE FATTURE (03/12/2026, fatture/emissione.ts) ──────────────
 *  Dati inventati: nessun cliente vero. */
import { readFileSync } from "node:fs";
import { join } from "node:path";

export function proveFatturaEmissione(mod, { c, gruppo, radice }) {
  const E = mod["fatture/emissione"];
  gruppo("FATTURE: LA DATA DI EMISSIONE");
  c("emessa alle 00:30 di Roma del 3/12 (23:30 UTC del 2/12): giorno 3/12", "2026-12-03",
    E.giornoEmissione({ emessaIl: "2026-12-02T23:30:00.000Z", data: "2026-11-28" }));
  c("emessa in estate (ora legale): giorno di Roma", "2026-07-16",
    E.giornoEmissione({ emessaIl: "2026-07-15T22:30:00.000Z", data: "2026-07-10" }));
  c("senza istante salvato: la data del documento", "2026-11-28",
    E.giornoEmissione({ emessaIl: "", data: "2026-11-28" }));
  c("istante illeggibile: la data del documento", "2026-11-28",
    E.giornoEmissione({ emessaIl: "boh", data: "2026-11-28" }));
  const pagina = readFileSync(join(radice, "src/routes/CRM.fatture.tsx"), "utf8");
  c("la lista delle emesse scrive «emessa il» col giorno di emissione", true,
    /emessa il \$\{dataBreve\(giornoEmissione\(f\)\)\}/.test(pagina));
}
