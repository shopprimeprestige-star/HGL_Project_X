/** ── «RICOLLEGA ADESSO»: IL PONTE COLLEGATO A MANO DAL CRM ────────────────────
 *
 *  Richiesta del titolare (08/12/2026). Sta dentro la fascia del ponte, solo quando
 *  il Mac risponde ma non è collegato (`avviso.ricollegabile`) e solo per chi ha il
 *  permesso «impostazioni». Due tasti:
 *   · «Ricollega adesso»: il Mac riprova subito, senza aspettare il suo turno;
 *   · «Collega con un codice nuovo»: il Mac mette da parte la sessione (non la
 *     cancella) e chiede a WhatsApp un codice nuovo, che compare qui da inquadrare.
 *     Si offre subito solo se WhatsApp chiede già un codice (`codiceNuovo`); altrimenti
 *     solo dopo un «Ricollega adesso» che non ha funzionato (revisione 08/12).
 *  Dopo la richiesta si rilegge `GET /api/crm/ponte-collega` ogni 3 secondi per 3
 *  minuti; quando il ponte si collega la fascia sparisce, e questo con lei.
 *  Il codice non si salva da nessuna parte nel browser. */
import { useEffect, useRef, useState } from "react";
import { fetchCRM, usePuo } from "@/crm/AuthContext";
import type { AzioneCollega } from "@/crm/ponte/collega";

const PERCORSO = "/api/crm/ponte-collega";
const OGNI_MS = 3_000;
const PER_MS = 3 * 60_000;
/** Senza codice dopo questo tempo si suggerisce il codice nuovo. */
const SUGGERISCI_MS = 75_000;

type Fase = "pronto" | "chiesto" | "presto" | "nondisp" | "errore";

const TASTO =
  "t-corpo inline-flex min-h-11 items-center rounded-full border px-3 font-medium lg:pointer-fine:min-h-8";

export function RicollegaPonte({ codiceNuovo }: { codiceNuovo: boolean }) {
  const puo = usePuo()("impostazioni");
  const [fase, setFase] = useState<Fase>("pronto");
  const [qr, setQr] = useState<string | null>(null);
  const [daQuando, setDaQuando] = useState(0);
  const [adesso, setAdesso] = useState(0);
  const [invio, setInvio] = useState(false);
  /** Un «Ricollega adesso» è già andato a vuoto: da qui si offre anche il codice nuovo. */
  const [riprovaFallita, setRiprovaFallita] = useState(false);
  const vivo = useRef(true);

  useEffect(() => {
    vivo.current = true;
    return () => {
      vivo.current = false;
    };
  }, []);

  //  Dopo la richiesta: si rilegge finché arriva il codice o passano 3 minuti.
  useEffect(() => {
    if (fase !== "chiesto") return;
    let fermo = false;
    const leggi = async () => {
      if (fermo || document.visibilityState === "hidden") return;
      setAdesso(Date.now());
      try {
        const r = await fetchCRM(PERCORSO, { cache: "no-store" });
        const c = (await r.json().catch(() => null)) as { ok?: boolean; qr?: string | null } | null;
        if (!fermo && vivo.current && r.ok && c?.ok) setQr(typeof c.qr === "string" ? c.qr : null);
      } catch {
        //  rete: si riprova al giro dopo
      }
    };
    void leggi();
    const giro = setInterval(() => {
      if (Date.now() - daQuando > PER_MS) {
        clearInterval(giro);
        setQr(null);
        setFase("pronto");
        return;
      }
      void leggi();
    }, OGNI_MS);
    return () => {
      fermo = true;
      clearInterval(giro);
    };
  }, [fase, daQuando]);

  //  Nessun collegamento dopo il «Ricollega adesso»: da qui si offre anche il codice nuovo.
  useEffect(() => {
    if (fase === "chiesto" && adesso - daQuando > SUGGERISCI_MS) setRiprovaFallita(true);
  }, [fase, adesso, daQuando]);

  if (!puo) return null;

  async function chiedi(azione: AzioneCollega) {
    if (azione === "nuovo") {
      const si = window.confirm(
        "Il ponte lascia il collegamento di adesso (resta salvato sul Mac, ma non si riusa) e chiede a WhatsApp un codice nuovo, che vedrai qui da inquadrare col telefono.\n\nDopo, il ponte riscarica tutto lo storico delle chat: ci vuole un po' di tempo. Usalo solo se «Ricollega adesso» non è bastato. Continuare?",
      );
      if (!si) return;
    }
    setInvio(true);
    try {
      const r = await fetchCRM(PERCORSO, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ azione }),
      });
      const c = (await r.json().catch(() => null)) as { ok?: boolean; motivo?: string } | null;
      if (!vivo.current) return;
      if (r.ok && c?.ok && (c as { gia_chiesto?: boolean }).gia_chiesto) {
        setFase("presto");
      } else if (r.ok && c?.ok) {
        setQr(null);
        setDaQuando(Date.now());
        setAdesso(Date.now());
        setFase("chiesto");
      } else setFase(c?.motivo === "non_disponibile" ? "nondisp" : "errore");
    } catch {
      if (vivo.current) setFase("errore");
    } finally {
      if (vivo.current) setInvio(false);
    }
  }

  const tasti = (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={invio}
        onClick={() => void chiedi("riprova")}
        className={`${TASTO} border-current bg-background text-foreground disabled:opacity-60`}
      >
        Ricollega adesso
      </button>
      {(codiceNuovo || riprovaFallita) && (
        <button
          type="button"
          disabled={invio}
          onClick={() => void chiedi("nuovo")}
          className={`${TASTO} border-transparent underline underline-offset-2 disabled:opacity-60`}
        >
          Collega con un codice nuovo
        </button>
      )}
    </div>
  );

  if (fase === "nondisp") {
    return <p className="t-nota mt-2">Il collegamento dal CRM non è ancora attivo: manca l'aggiornamento del database.</p>;
  }

  if (fase === "chiesto") {
    if (qr) {
      return (
        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-start">
          <img
            src={`data:image/png;base64,${qr}`}
            alt="Codice da inquadrare con WhatsApp Business"
            width={240}
            height={240}
            className="h-60 w-60 shrink-0 rounded-md border bg-white p-1"
          />
          <ol className="t-corpo list-decimal space-y-1 pl-5">
            <li>Sul telefono apri WhatsApp Business.</li>
            <li>Vai in Impostazioni, poi Dispositivi collegati.</li>
            <li>Tocca Collega un dispositivo e inquadra questo codice.</li>
            <li className="t-nota list-none -ml-5 pt-1 opacity-80">
              Il codice cambia da solo ogni 20 secondi circa. Quando il ponte è collegato, questa fascia sparisce.
            </li>
          </ol>
        </div>
      );
    }
    const tardi = adesso - daQuando > SUGGERISCI_MS;
    return (
      <div className="mt-2">
        <p className="t-corpo" role="status">
          {tardi
            ? "Il Mac ha ricevuto la richiesta ma non si è ancora collegato. Se la fascia resta, prova «Collega con un codice nuovo»."
            : "Ho chiesto al Mac di ricollegarsi: aspetta qualche secondo. Se serve un codice da inquadrare, compare qui."}
        </p>
        {tardi && tasti}
      </div>
    );
  }

  return (
    <>
      {fase === "errore" && <p className="t-nota mt-2">La richiesta non è partita: riprova tra poco.</p>}
      {fase === "presto" && <p className="t-nota mt-2">Una richiesta è appena partita: aspetta un minuto prima di riprovare.</p>}
      {tasti}
    </>
  );
}
