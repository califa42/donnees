# Sources de données — BNB, BCE, Moniteur belge

> Contexte pour Claude Code. Mis à jour le 2026-12-11.
> Légende : ✅ vérifié/testé · ❓ à confirmer · ⚠️ risque
> Ne jamais committer de clé API. Les clés vont dans `.env.local` (dev) et dans les secrets Supabase (prod).

---

## 1. Projet en une phrase

SaaS belge d'information et de risque sur les entreprises (fiches, comptes annuels, score, alertes), stack Next.js + Supabase + Stripe + Vercel. Pilote : construction (NACE 41, 42, 43). Différenciation visée : expérience de paiement contributive, score mesuré, dossier KYB — **pas** l'accès aux données (Busibee, Jaarrekening.be utilisent les mêmes sources gratuites).

---

## 2. Vue d'ensemble des sources

| Source | Contenu | Accès retenu | Coût | Statut |
|---|---|---|---|---|
| BNB — Centrale des bilans | Comptes annuels, mandats, actionnariat, participations | Webservices CBSO (3 produits Authentic) | Gratuit | ✅ testé en prod |
| BCE / KBO (SPF Économie) | Identité, adresse, NACE, statut, établissements | Fichier Open Data (complet + mises à jour quotidiennes, 31 jours) | Gratuit | ❓ inscription à faire |
| BCE — fichier complet de réutilisation | Idem + liens, entités cessées | Licence | ≈ 30 000 €/an en usage commercial ❓ | ⚠️ principal risque économique, réponse écrite à obtenir |
| BCE — Public Search web service | API | ≈ 50 € / 2 000 requêtes ❓ | Non utilisé |
| Moniteur belge | Publications légales (statuts, nominations, faillites) | Portail ejustice.just.fgov.be | Gratuit | ❓ aucun accès en masse ni API trouvé |

---

## 3. BNB — Webservices CBSO

### Conditions (documents officiels)
- Conditions v2.0 (déc. 2025, année 2026) et v2.1 (nov. 2026, année 2027).
- **Gratuits** : Query Authentic Data, Extracts Authentic Data, Authentic Archive Data. ✅
- **Improved Data (3 300 €/an) et Improved Archive : arrêtés le 31/12/2026.** Ne rien construire dessus.
- Art. 5 : accès **non cessible** à un tiers. Usage des données téléchargées « libre et illimité sous réserve des restrictions légales » (RGPD). ⚠️ Interdit : une API qui relaie la BNB à nos clients. Autorisé (interprétation ❓, à valider par un juriste) : fiches et scores dérivés.
- Art. 3 : **pas de renouvellement tacite**. Convention = année civile. ⚠️ Renouveler avant le 31/12 chaque année (bon de commande à client.ba@nbb.be).
- Art. 7 : suspension unilatérale possible si on ralentit fortement le service. Limites de débit non publiées ❓ → pas d'aspiration massive via Query.
- Pas d'assistance technique, pas de garantie de disponibilité (nuits, week-ends, fériés).
- Contact : centraledesbilans@nbb.be · 02 221 30 01.

### Produits
| Produit | Usage dans le projet | Disponibilité |
|---|---|---|
| **Extracts** | Ingestion quotidienne (pg_cron) | ZIP J+1, **en ligne 30 jours** puis archivé → télécharger chaque jour |
| **Archive** | Chargement initial (backfill) 3 ans | Ajout à partir de 05h00 le lendemain |
| **Query** | Fiche à la demande, historique > 3 ans, trous | Quasi immédiat après acceptation du dépôt |

Couverture : références depuis 1978, PDF depuis 1999, XBRL depuis 2007, **JSON seulement pour les dépôts XBRL depuis le 04/04/2022**.

### Appels ✅ (production testée le 2026-12-11)
Base : `https://ws.cbso.nbb.be`

En-têtes obligatoires :
```
NBB-CBSO-Subscription-Key: <clé du produit>   # une clé différente par produit
X-Request-Id: <UUID v4 généré à chaque appel>
Accept: <voir tableau>
```

| # | Produit | Méthode + chemin | Accept |
|---|---|---|---|
| 1 | Query | `GET /authentic/legalEntity/{BCE10}/references` | `application/json` |
| 2 | Query | `GET /authentic/deposit/{ref}/accountingData` | `application/x.jsonxbrl` (JSON) · `application/pdf` · `application/x.xbrl` |
| 3 | Extracts | `GET /extracts/batch/{YYYY-MM-DD}/references` | `application/x.zip+json` |
| 4 | Extracts | `GET /extracts/batch/{YYYY-MM-DD}/accountingData` | `application/x.zip+jsonxbrl` (aussi `x.zip+pdf`, `x.zip+xbrl`) |
| 5 | Archive | ❓ chemin à copier depuis developer.cbso.nbb.be | ❓ |

Environnement de test : `https://ws.uat2.cbso.nbb.be` (portail `developer.uat2.cbso.nbb.be`), gratuit, sans bon de commande.

Variables d'environnement attendues :
```
NBB_BASE_URL=https://ws.cbso.nbb.be
NBB_KEY_AUTHENTIC=
NBB_KEY_EXTRACTS=
NBB_KEY_ARCHIVE=
```

### Résultats des tests (2026-12-11)
| Test | Résultat |
|---|---|
| Query références (Companyweb 0869703978) | 200, 13,5 Ko, 20 dépôts (2007 → 2026), ≈ 3 s |
| Query JSON dépôt 2026-00107658 | 200, 31 Ko |
| Extracts références 2026-12-10 | 200, ZIP 463 Ko → 893 fichiers `{ref}-reference.json` |
| Extracts comptes 2026-12-10 | 200, ZIP 1,3 Mo (12 Mo décompressé) → 874 fichiers `{ref}.json` |

Analyse du jour 2026-12-10 :
- 874 / 893 dépôts avec JSON (**98 %**). Les 19 sans JSON = modèles `*-p` (PDF, non standard).
- Construction (NACE 41–43) : 84 dépôts, **100 % avec JSON**.
- Modèles : m87-f (micro) 548 · m81-f 155 · m07-f 70 · m01-f 58 · m82-f 13 · m02-f 13…
- 14 dépôts `Correction` sur 893 → historiser.
- 783 / 874 JSON contiennent des administrateurs **personnes physiques** (≈ 90 %).
- JSON médian ≈ 9 Ko, ≈ 98 rubriques.
- Contrôle de cohérence : Companyweb, rubrique 70 = 13 263 005,31 € ; 9904 = 5 959 423,95 €.
- ⚠️ Jour calme. Pic estimé (été) ≈ 10 000–20 000 dépôts/jour, ZIP ≈ 15–30 Mo ❓ — à mesurer.

---

## 4. Structure des JSON BNB

### Référence de dépôt
⚠️ **La casse diffère selon le produit** :
- Query : `ReferenceNumber`, `DepositDate`, `EnterpriseNumber`, `ModelType`… (PascalCase)
- Extracts : `referenceNumber`, `depositDate`, `enterpriseNumber`, `modelType`… (camelCase)

Champs : référence, date de dépôt, `exerciseDates {startDate, endDate}`, modelType, depositType (`Initial` | `Correction`), language, currency, enterpriseNumber, enterpriseName, address, legalForm, legalSituation, fullFillLegalValidation, activityCode (NACE), generalAssemblyDate, accountingDataURL, dataVersion (`Authentic`), improvementDate, correctedData.

### Comptes (`accountingData`, JSON)
```
ReferenceNumber, EnterpriseName,
Address { Street, Number, Box, City:"pcd:m1800", Country:"cty:mBE", ... },
LegalForm { LegalFormCode:"lgf:m610" },
JointCommittees [ ... ],
Rubrics [ { Code:"70", Value:"13263005.31", Period:"N"|"NM1", DataType:"met:am1", TypeAmount:"original" } ],
Administrators { LegalPersons:[ {Entity, Mandates, Representatives} ], NaturalPersons:[ {Person, Profession, Mandates} ] },
ParticipatingInterests [ ... ],
Shareholders { EntityShareHolders:[], IndividualShareHolders:[] }
```

Règles de parsing :
- `Value` est une **chaîne** → `numeric`, jamais `float`.
- `Period` : `N` = exercice du dépôt, `NM1` = exercice précédent. Stocker les deux, rattachés au dépôt.
- Codes préfixés à nettoyer : `pcd:m` (code postal), `cty:m` (pays), `lgf:m` (forme), `fct:m` (fonction), `nmt:m`, `atc:m`, `met:` (type de donnée). Garder le code brut + une table de correspondance.
- Les rubriques varient selon le modèle (complet, abrégé, micro). **Rubrique absente = non publiée, jamais 0.** Les micro (m87) publient souvent la marge brute (9900) sans chiffre d'affaires (70).
- Exercices de durée variable (Companyweb : 15 mois). Annualiser les ratios avec `exerciseDates`.

Rubriques utiles : 70 CA · 9900 marge brute · 9901 résultat d'exploitation · 9904 résultat de l'exercice · 10/15 capitaux propres · 20/58 total actif · 29/58 actifs circulants · 42/48 dettes ≤ 1 an · 17/49 dettes · 54/58 trésorerie · 40/41 créances commerciales · 44 dettes fournisseurs · 9087 ETP · 694 dividendes.

---

## 5. Architecture d'ingestion (Supabase)

1. **pg_cron** (nuit, après 05h00) → Edge Function : télécharge le ZIP Extracts de J-1 (références + comptes JSON), dépose dans Storage.
2. **Chargement brut** : une ligne par dépôt, JSON complet en `jsonb`, clé unique = `reference_number`, `ON CONFLICT DO NOTHING`.
3. **Normalisation SQL** (`jsonb_to_recordset`) : dépôts, rubriques en lignes, mandats, participations. Statut + version de la fonction pour rejouer.
4. **Ratios / score** : fonction SQL versionnée, sur les dépôts nouveaux.
5. **Alertes** : nouveau dépôt, dépôt rectificatif, variation des fonds propres.
6. **Journal d'ingestion** : une ligne par jour et par produit (fichier reçu, nb dépôts, erreurs) → détecter un jour manqué avant les 30 jours.
7. **Backfill** : Archive (3 ans), puis Query uniquement pour le périmètre pilote, avec cache.

⚠️ Edge Functions : limites mémoire/durée. Traiter le ZIP par lots, pas tout en mémoire. Si trop lourd un jour de pointe → script cron hors Supabase (GitHub Actions / Vercel cron).

### Tables proposées (à adapter à l'existant)
| Table | Contenu | Clé |
|---|---|---|
| `nbb_deposit_raw` | référence, BCE, date dépôt, JSON référence + JSON comptes (`jsonb`), source, fetched_at, statut | `reference_number` |
| `nbb_deposit` | référence, BCE, exercice début/fin, modèle, type (Initial/Correction), NACE, date AG | `reference_number` |
| `nbb_rubric` | référence, code, période (N/NM1), valeur `numeric`, data_type | (référence, code, période) |
| `nbb_mandate_legal` | mandats de personnes morales | — |
| `nbb_mandate_natural` | ⚠️ personnes physiques — RLS stricte, accès serveur seulement | — |
| `nbb_participation`, `nbb_shareholder` | participations, actionnariat | — |
| `ingestion_log` | jour, produit, statut, compteurs, erreurs | (jour, produit) |
| `code_lookup` | préfixe, code, libellé FR/NL | (préfixe, code) |

Principes : historiser plutôt qu'écraser · traçabilité source + date par champ · RLS sur toutes les tables clients · clés API en secrets.

---

## 6. Juridique et conformité (⚠️ à valider par un professionnel)

- RGPD : ≈ 90 % des dépôts contiennent des personnes physiques (noms, adresses privées). Rester sur les personnes morales au MVP ou obtenir un avis juridique. Pas de marketing direct avec des données personnelles BCE (décision APD n° 72/2025).
- BNB art. 5 : revente de données/scores dérivés à faire confirmer par écrit.
- BCE : licence commerciale à 30 000 €/an ❓ — confirmation écrite avant la première vente. Tension possible avec la loi du 4 mai 2016 modifiée le 25/12/2023 (gratuité de principe) et le règlement UE 2023/138 (jeux de données à haute valeur).
- Busibee : leurs CGU interdisent de revendre leurs données. Ne jamais aspirer un concurrent.

---

## 7. À faire

- [ ] Tester Archive (chemin depuis developer.cbso.nbb.be).
- [ ] S'inscrire à BCE Open Data et mesurer le fichier complet.
- [ ] Migration SQL : tables ci-dessus + journal.
- [ ] Edge Function d'ingestion Extracts quotidienne + pg_cron.
- [ ] Mesurer un ZIP de jour de pointe (juillet–septembre).
- [ ] Mesurer la part sans JSON sur les dépôts avant 04/2022 pour le pilote.
- [ ] Mail BNB : conformité art. 5 pour un SaaS de fiches/scores.
- [ ] Mail BCE : licence commerciale, 30 000 €, règlement 2023/138.
- [ ] Rappel annuel : renouveler la convention BNB avant le 31/12.

Script de test existant : `nbb-test.mjs` (Node 18+, clés en variables d'environnement).
