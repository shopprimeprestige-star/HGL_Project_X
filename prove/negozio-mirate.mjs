/** ── LE PROVE DEL NEGOZIO, UNA ALLA VOLTA (commessa E18, T0) ───────────────────────────────────────
 *  Uso:  node prove/negozio-mirate.mjs vetrina-scheda shop-barre vetrina-regole
 *  Fa girare solo i file `prove/negozio/<nome>.mjs` indicati, con lo stesso `proveNegozio` della suite (stessi `c`/`gruppo`/`radice`,
 *  stessa liberazione dei pacchetti, stesso rosso per un file che lancia): non copia le regole di `prove.mjs`.
 *  `mod` è un Proxy: il modulo si impacchetta con esbuild solo alla prima lettura (`mod["shop/cms/x"]`), cercandolo in `src/` e in `src/crm/`.
 *  Esce con 1 se c'è almeno un NO, con 2 se manca un nome o il nome non esiste. */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { proveNegozio } from "./negozio.mjs";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const cartella = join(radice, "prove/negozio");
const nomi = process.argv.slice(2).map((n) => n.replace(/\.mjs$/, ""));
const esistenti = readdirSync(cartella).filter((f) => f.endsWith(".mjs") && !f.startsWith("_") && f !== "dati.mjs").map((f) => f.slice(0, -4));
const mancanti = nomi.filter((n) => !esistenti.includes(n));
if (!nomi.length || mancanti.length) {
  if (mancanti.length) console.error(`Prove inesistenti: ${mancanti.join(", ")}`);
  console.error(`Uso: node prove/negozio-mirate.mjs <prova>…\nDisponibili: ${esistenti.join(" ")}`);
  process.exit(2);
}

// ── mod: impacchetta alla prima lettura ────────────────────────────────────
const tmp = mkdtempSync(join(tmpdir(), "prove-mirate-"));
const chiedi = createRequire(import.meta.url);
const fatti = new Map();
const mod = new Proxy({}, {
  get(_, chiave) {
    if (typeof chiave !== "string") return undefined;
    if (!fatti.has(chiave)) {
      // shortcut: cerca solo src/<m>.ts e src/crm/<m>.ts(x), come i moduli di MODULI; se serve altro, aggiungere un percorso qui
      const entrata = [`src/${chiave}.ts`, `src/crm/${chiave}.ts`, `src/crm/${chiave}.tsx`].find((p) => existsSync(join(radice, p)));
      if (!entrata) fatti.set(chiave, undefined);
      else {
        const fuori = join(tmp, `${chiave}.cjs`);
        mkdirSync(dirname(fuori), { recursive: true });
        execFileSync("npx", ["esbuild", entrata, "--bundle", "--format=cjs", `--outfile=${fuori}`, "--loader:.tsx=tsx", "--alias:@=./src", "--log-level=error"], { cwd: radice, stdio: ["ignore", "ignore", "inherit"] });
        fatti.set(chiave, chiedi(fuori));
      }
    }
    return fatti.get(chiave);
  },
});

// ── come in prove.mjs: `c` e `gruppo` ──────────────────────────────────────
let ok = 0, no = 0;
const gruppo = (t) => console.log(`\n── ${t} ${"─".repeat(Math.max(0, 62 - t.length))}`);
function c(nome, atteso, letto) {
  const bene = typeof atteso === "number" && typeof letto === "number" ? Math.abs(atteso - letto) < 0.005 : JSON.stringify(atteso) === JSON.stringify(letto);
  bene ? ok++ : no++;
  console.log((bene ? "  ok  " : "  NO  ") + nome.padEnd(54) + (bene ? "" : `atteso ${JSON.stringify(atteso)}, letto ${JSON.stringify(letto)}`));
}

// `proveNegozio` legge una cartella: gliene do una con i soli file scelti (collegamenti; gli import relativi seguono il file vero)
const scelte = join(tmp, "scelte");
mkdirSync(scelte);
for (const n of nomi) symlinkSync(join(cartella, `${n}.mjs`), join(scelte, `${n}.mjs`));
try {
  await proveNegozio(mod, { c, gruppo, radice }, scelte);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
console.log(`\n${ok} ok, ${no} NO`);
process.exit(no ? 1 : 0);
