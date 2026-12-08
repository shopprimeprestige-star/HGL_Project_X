/** ── «PAGINE CHE VEDE» (richiesta del titolare, 08/12/2026) ─────────────────
 *
 *  «Posso selezionare cosa può vedere il consulente nel CRM: nascondere delle
 *  schede, per esempio i KPI, o la scheda Collaboratori.»
 *
 *  Un interruttore per ogni pagina del menu. Spento = la pagina sparisce dal
 *  suo menu e dalla ricerca ⌘K, e se apre l'indirizzo a mano trova il
 *  lucchetto (GuardiaPagina). Nascondere NON apre mai niente: una pagina che i
 *  permessi già chiudono resta chiusa, e qui si vede spenta con il motivo.
 *
 *  La regola sta in crm/permessi.ts (`nascoste`, `paginaNascosta`); qui c'è
 *  solo l'elenco da mostrare (`pagineDaScegliere`, pura) e il disegno. */
import { EyeOff, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { NotaFinestra, SezioneFinestra } from "@/crm/ui/Finestra";
import { GRUPPI_MENU, permessoDiVoce, type GruppoMenu } from "@/crm/CRMSidebar";
import { ETICHETTA_PERMESSO, paginaNascosta, type Permesso } from "@/crm/permessi";

export interface PaginaScelta {
  percorso: string;
  titolo: string;
  permesso: Permesso | null;
}

/** Le pagine del menu, una per percorso (le «lenti» di Installazioni sono la
 *  stessa pagina), raggruppate come nel menu. Fuori «Oggi» (`/CRM`): è la
 *  porta d'ingresso e non si nasconde (vedi `pulisciNascoste`). */
export function pagineDaScegliere(
  gruppi: readonly GruppoMenu[] = GRUPPI_MENU,
): { titolo: string; pagine: PaginaScelta[] }[] {
  const viste = new Set<string>();
  const fuori: { titolo: string; pagine: PaginaScelta[] }[] = [];
  for (const g of gruppi) {
    const pagine: PaginaScelta[] = [];
    for (const v of g.voci) {
      if (v.nascosta) continue;
      const percorso = v.url.split("?")[0].replace(/\/+$/, "");
      if (percorso === "/CRM" || viste.has(percorso)) continue;
      viste.add(percorso);
      pagine.push({ percorso, titolo: v.titolo, permesso: permessoDiVoce(v) });
    }
    if (pagine.length) fuori.push({ titolo: g.titolo, pagine });
  }
  return fuori;
}

export function SezionePagineVisibili({
  nome,
  concessi,
  nascoste,
  onCambia,
  onSalva,
  salvando,
  modificato,
  senzaPin,
}: {
  nome: string;
  /** I permessi come saranno dopo il salvataggio della sezione permessi. */
  concessi: Permesso[];
  nascoste: string[];
  onCambia: (nascoste: string[]) => void;
  onSalva: () => void;
  salvando: boolean;
  modificato: boolean;
  senzaPin: boolean;
}) {
  const gruppi = pagineDaScegliere();
  const titoloDi = new Map(gruppi.flatMap((g) => g.pagine.map((p) => [p.percorso, p.titolo])));
  const quante = nascoste.length;

  const cambia = (percorso: string, visibile: boolean) =>
    onCambia(visibile ? nascoste.filter((h) => h !== percorso) : [...nascoste, percorso]);

  return (
    <SezioneFinestra titolo="Pagine che vede" classeCorpo="p-4 space-y-4">
      <NotaFinestra icona={EyeOff}>
        Spegni le pagine che {nome || "questa persona"} non deve vedere: spariscono dal suo menu e,
        se apre l&apos;indirizzo a mano, trova la pagina chiusa. Nascondere non dà nessun permesso
        in più.
      </NotaFinestra>

      {gruppi.map((g) => (
        <div key={g.titolo} className="space-y-1.5">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
            {g.titolo}
          </p>
          {g.pagine.map((p) => {
            const senzaPermesso = !!p.permesso && !concessi.includes(p.permesso);
            const protetta = p.percorso === "/CRM/consulenti" && concessi.includes("consulenti");
            const scelta = nascoste.includes(p.percorso);
            const genitore = !scelta && paginaNascosta(nascoste, p.percorso)
              ? nascoste.find((h) => p.percorso.startsWith(`${h}/`))
              : undefined;
            const visibile = !senzaPermesso && (protetta || (!scelta && !genitore));
            const nota = senzaPermesso
              ? `Già chiusa: non ha il permesso «${ETICHETTA_PERMESSO[p.permesso as Permesso].toLowerCase()}»`
              : protetta
                ? "Resta visibile: da qui assegna PIN e permessi"
                : genitore
                  ? `Nascosta insieme a «${titoloDi.get(genitore) ?? genitore}»`
                  : null;
            return (
              <label
                key={p.percorso}
                className="flex items-center justify-between gap-3 rounded-md border border-slate-200 bg-white px-3 py-2"
              >
                <span className="min-w-0">
                  <span
                    className={
                      visibile ? "block text-[13px] text-slate-800" : "block text-[13px] text-slate-500"
                    }
                  >
                    {p.titolo}
                  </span>
                  {nota && <span className="block text-[11px] text-slate-500">{nota}</span>}
                </span>
                <Switch
                  checked={visibile}
                  disabled={senzaPermesso || protetta || !!genitore || salvando}
                  onCheckedChange={(v) => cambia(p.percorso, v)}
                  aria-label={`${p.titolo}: ${visibile ? "visibile" : "nascosta"}`}
                />
              </label>
            );
          })}
        </div>
      ))}

      {senzaPin ? (
        <NotaFinestra icona={ShieldCheck}>
          {nome || "Il collaboratore"} non ha ancora un PIN: assegnalo prima, poi scegli qui le
          pagine che vede.
        </NotaFinestra>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={onSalva} disabled={!modificato || salvando}>
            <EyeOff className="h-3.5 w-3.5" />
            {salvando ? "Salvataggio…" : "Salva pagine visibili"}
          </Button>
          <span className="text-[11px] text-slate-500">
            {modificato
              ? "Modifiche non ancora salvate."
              : quante
                ? `${quante} ${quante === 1 ? "pagina nascosta" : "pagine nascoste"}.`
                : "Vede tutte le pagine che i permessi gli aprono."}
          </span>
        </div>
      )}
    </SezioneFinestra>
  );
}
