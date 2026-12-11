// Test des webservices NBB CBSO (Authentic Query, Extracts, Archive)
// Node 18+ requis. Aucune dependance.
//
// Usage (macOS / Linux) :
//   export NBB_KEY_AUTHENTIC="..."   # cle du produit Authentic Data
//   export NBB_KEY_EXTRACTS="..."    # cle du produit Extracts
//   export NBB_KEY_ARCHIVE="..."     # cle du produit Authentic Archive Data
//   node nbb-test.mjs 0869703978
//
// Windows (PowerShell) : $env:NBB_KEY_AUTHENTIC="..." puis node nbb-test.mjs 0869703978
//
// Les cles ne sont jamais affichees. Les reponses sont enregistrees dans ./nbb-test-output/

import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";

const BASE = process.env.NBB_BASE_URL || "https://ws.cbso.nbb.be"; // production (a confirmer). Test : https://ws.uat2.cbso.nbb.be
const CBE = (process.argv[2] || "0869703978").replace(/\D/g, "");
const OUT = "./nbb-test-output";
const KEYS = {
  authentic: process.env.NBB_KEY_AUTHENTIC,
  extracts: process.env.NBB_KEY_EXTRACTS,
  archive: process.env.NBB_KEY_ARCHIVE,
};

await mkdir(OUT, { recursive: true });

async function call(name, path, key, accept, file) {
  if (!key) {
    console.log(`\n[${name}] IGNORE : cle absente`);
    return null;
  }
  const url = BASE + path;
  const t0 = Date.now();
  let res;
  try {
    res = await fetch(url, {
      headers: {
        "NBB-CBSO-Subscription-Key": key,
        "X-Request-Id": randomUUID(),
        Accept: accept,
      },
    });
  } catch (e) {
    console.log(`\n[${name}] ERREUR RESEAU : ${e.message}`);
    return null;
  }
  const buf = Buffer.from(await res.arrayBuffer());
  const ms = Date.now() - t0;
  console.log(`\n[${name}] ${res.status} ${res.statusText} | ${ms} ms | ${(buf.length / 1024).toFixed(1)} Ko`);
  console.log(`  URL     : ${url}`);
  console.log(`  Type    : ${res.headers.get("content-type")}`);
  if (file) await writeFile(`${OUT}/${file}`, buf);
  if (!res.ok) console.log(`  Reponse : ${buf.toString("utf8").slice(0, 400)}`);
  return { status: res.status, buf };
}

// Cherche dans un JSON quelconque une valeur qui ressemble a une reference de depot (ex. 2025-00012345)
function findReferences(obj, acc = []) {
  if (Array.isArray(obj)) obj.forEach((x) => findReferences(x, acc));
  else if (obj && typeof obj === "object")
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v === "string" && /^\d{4}-\d{5,}$/.test(v)) acc.push(v);
      else findReferences(v, acc);
    }
  return acc;
}

// Dernier jour ouvrable avant aujourd'hui (les extraits sont publies en J+1)
function lastBusinessDay() {
  const d = new Date();
  do d.setDate(d.getDate() - 1);
  while (d.getDay() === 0 || d.getDay() === 6);
  return d.toISOString().slice(0, 10);
}

console.log(`Base : ${BASE} | Societe : ${CBE}`);

// 1. Authentic Query : references de la societe
const refs = await call("1. Authentic - references", `/authentic/legalEntity/${CBE}/references`,
  KEYS.authentic, "application/json", `references_${CBE}.json`);

// 2. Authentic Query : JSON du depot le plus recent
if (refs?.status === 200) {
  let list = [];
  try { list = findReferences(JSON.parse(refs.buf.toString("utf8"))); } catch {}
  const latest = [...new Set(list)].sort().pop();
  console.log(`  Depots trouves : ${new Set(list).size} | plus recent : ${latest ?? "aucun"}`);
  if (latest) {
    const js = await call("2. Authentic - comptes JSON", `/authentic/deposit/${latest}/accountingData`,
      KEYS.authentic, "application/x.jsonxbrl", `depot_${latest}.json`);
    if (js?.status !== 200) console.log("  (Pas de JSON : depot PDF ou XBRL avant le 04/04/2022 ?)");
  }
}

// 3. Extracts : references publiees le dernier jour ouvrable
const day = process.env.NBB_DATE || lastBusinessDay();
await call("3. Extracts - references du jour", `/extracts/batch/${day}/references`,
  KEYS.extracts, "application/x.zip+json", `extract_references_${day}.zip`);
await call("4. Extracts - comptes JSON du jour", `/extracts/batch/${day}/accountingData`,
  KEYS.extracts, "application/x.zip+jsonxbrl", `extract_accountingData_${day}.zip`);

// 5. Archive : chemin a copier depuis le portail developpeur (onglet APIs > Authentic Archive)
const ARCHIVE_PATH = process.env.NBB_ARCHIVE_PATH; // ex. /archive/... (non documente publiquement)
if (ARCHIVE_PATH) {
  await call("5. Archive", ARCHIVE_PATH, KEYS.archive, process.env.NBB_ARCHIVE_ACCEPT || "application/x.zip+json", "archive_test.zip");
} else {
  console.log("\n[5. Archive] IGNORE : definissez NBB_ARCHIVE_PATH avec le chemin indique sur developer.cbso.nbb.be");
}

console.log(`\nFichiers enregistres dans ${OUT}/`);
