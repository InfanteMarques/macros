# Macros App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A free, local-first PWA (pt-PT) for logging meals fast and hitting fat-loss macros, with an evidence-based adaptive coach.

**Architecture:** Pure TypeScript domain modules (coach math, food parser, suggestions) with no React or storage dependencies, fully unit-tested. Dexie (IndexedDB) repositories for persistence. React screens consume both. Deployed as a static site to GitHub Pages via GitHub Actions.

**Tech Stack:** Vite, React 18, TypeScript, Vitest + fake-indexeddb, Dexie + dexie-react-hooks, vite-plugin-pwa, @zxing/browser, Open Food Facts API.

**Spec:** `docs/superpowers/specs/2026-12-08-macros-app-design.md`. Visual reference: `mockups/index.html`.

## Global Constraints

- UI language: Portuguese (Portugal). Metric units. Numbers use `tabular-nums` and pt-PT formatting (`1 640`, `82,4`).
- All data stays on the device. No accounts, no paid APIs, no ads, no push notifications.
- iPhone Safari is the target: respect safe areas, no Vibration API, barcode scanning via `@zxing/browser`.
- Vite `base: '/macros/'` (GitHub Pages repo `InfanteMarques/macros`).
- Visual style from the mockup: bg `#050506`, card `#111114`, accent `#b6f24a`, protein `#5ee0a0`, carbs `#f5b94a`, fat `#f06a8a`, cards with a 22px radius, dark only.
- Coach: Mifflin-St Jeor; loss of 0.5–0.75 %/week (default 0.6 %); protein 2.0 g/kg of reference weight; fat ≥ 0.7 g/kg; the rest goes to carbs; calorie floor of 1500 (male) / 1200 (female) and never below BMR without a warning.
- Adaptive TDEE only after ≥ 14 days with ≥ 4 weigh-ins/week on average and logged food on ≥ 80 % of days.

## Review Focus

- Quick-text with unknown food ("200g xpto"): show it as unmatched and editable, never crash or drop the other items.
- Decimal comma and mixed units ("1,5 c. sopa", "2 ovos", "150 ml leite"): parse correctly.
- Days with no food logged must not count as 0 kcal in adaptive TDEE (exclude them).
- Importing a malformed or old backup JSON: reject with a message and leave the existing data untouched.
- Very high BMI user: protein is based on the adjusted reference weight, not on total weight (no 300 g protein targets).

---

### Task 1: Scaffold, theme, tab shell

**Files:** Create `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/styles/theme.css`, `src/components/TabBar.tsx`, `src/lib/format.ts`, `src/lib/format.test.ts`

**Produces:** `fmtInt(n: number): string` (`1640 → "1 640"`), `fmtDec(n: number, d=1): string` (`82.4 → "82,4"`); `App` with tabs `hoje | registar | progresso | perfil` held in state.

- [ ] Test: `fmtInt(1640)==="1 640"`, `fmtDec(82.44)==="82,4"`, `fmtInt(-410)==="−410"`.
- [ ] Implement, run `npx vitest run`, expect PASS. Run `npm run build`, expect success.
- [ ] Commit.

### Task 2: Coach math (`src/domain/coach.ts`)

**Produces:**
- `type Sex = 'm'|'f'`; `interface Profile { sex: Sex; age: number; heightCm: number; weightKg: number; activity: 'sedentario'|'leve'|'moderado'|'ativo'; stepsGoal?: number; lossRatePct: number }`
- `bmr(p): number`: Mifflin-St Jeor (10w + 6.25h − 5a + 5 for m / −161 for f).
- `stepKcal(steps, weightKg): number`: `steps * weightKg * 0.0005`.
- `baseFactor(activity)`: sedentario 1.2, leve 1.3, moderado 1.4, ativo 1.5 (applies to non-step activity, i.e. training).
- `referenceWeight(p)`: if BMI > 30, weight at BMI 27, else weightKg.
- `targets(p, tdee): { kcal, proteinG, fatG, carbG, floored: boolean }`: deficit = weightKg × lossRatePct/100 × 7700 / 7; floor rule per Global Constraints.
- `estimatedTdee(p, avgSteps): number` = bmr × baseFactor + stepKcal(avgSteps).
- `trendWeights(ws: {date, kg}[]): {date, kg}[]`: EMA with α = 0.1 over daily interpolated values.
- `adaptiveTdee(days: {date, kcal|null, trendKg}[]): number|null`: avg kcal of logged days − (Δtrend kg × 7700 / span days); `null` if the eligibility rule is not met.
- `stepsRecommendation(avg7: number): number`: min(10000, roundTo500(avg7 + 1000)).

- [ ] Tests: male 30y 180cm 86.5kg → bmr 1841.25; female 25y 165cm 60kg → 1345.25; targets with BMI 35 use reference weight; the floor triggers for a small female (floored true, kcal 1200); adaptiveTdee returns null with 10 days; returns ≈2500 on synthetic data (2000 kcal/day, trend −0.065 kg/day over 21 days → 2000 + 500); days with kcal=null are excluded.
- [ ] Implement, PASS, commit.

### Task 3: Food database and quick-text parser

**Files:** `src/domain/foods.ts` (data), `src/domain/parser.ts`, `src/domain/parser.test.ts`

**Produces:**
- `interface Food { id: string; name: string; aliases: string[]; per100: { kcal, p, c, f }; units?: Record<string, number> /* grams per unit, e.g. un, fatia, 'c. sopa' */; defaultG: number }`
- `FOODS: Food[]`: ~300 common foods in Portugal (meat, fish, eggs, dairy, cereals, bread, fruit, vegetables, legumes, oils, nuts, supplements, common dishes), values per 100 g from INSA/USDA.
- `normalize(s): string`: lowercase, strip accents, singularize a trailing `s`/`es`.
- `searchFoods(q, limit=8): Food[]`: score = exact alias > prefix > token containment > Levenshtein ≤ 2.
- `parseLine(text): ParsedItem[]` where `ParsedItem = { raw, food: Food|null, grams: number, qtyLabel: string }`. Split on `,` `;` newline and ` e `. Quantity regex accepts `200g`, `200 g`, `1,5 c. sopa`, `2 ovos`, `150 ml`, `meia`, `uma`. Units: g, kg, ml (=g), l, un, fatia, c. sopa (13 g oil / 15 g default), c. chá (5 g), chávena (240 g), porção (defaultG).
- `macrosOf(food, grams)`.

- [ ] Tests: `"200g frango, 150g arroz, 1 c. sopa azeite"` → 3 items, frango 200, arroz 150, azeite 13; `"2 ovos"` → ovo ×2 units; `"1,5 c. sopa manteiga de amendoim"` → 1.5 × unit; `"brócolos"` → defaultG; `"200g xpto, 100g arroz"` → first food null, second matched; `searchFoods("frang")[0].name` contains "Frango".
- [ ] Implement, PASS, commit.

### Task 4: Storage and backup (`src/data/db.ts`, `src/data/backup.ts`)

**Produces:** Dexie DB `macros` v1 with tables `profile` (single row id 'me'), `entries {id, date 'YYYY-MM-DD', meal: 'pa'|'almoco'|'lanche'|'jantar', name, grams?, kcal, p, c, f, foodId?, favoriteId?, recipeId?, createdAt}`, `favorites {id, name, items: EntryItem[]}`, `recipes {id, name, items, servings}`, `customFoods`, `weights {date, kg}`, `waist {date, cm}`, `steps {date, steps}`, `budgets {weekStart, dayKcal: Record<date, number>}`.
Functions: `addEntries`, `copyMeal(fromDate, meal, toDate, toMeal)`, `copyDay(from, to)`, `exportBackup(): Promise<string>`, `importBackup(json): Promise<{ok:true}|{ok:false, error:string}>` (validate `version===1` and the shape first, then replace everything inside one transaction).

- [ ] Tests (fake-indexeddb): copyMeal duplicates entries with new ids; export→import roundtrip is equal; import of `"{bad"` returns ok:false and the data is unchanged.
- [ ] Implement, PASS, commit.

### Task 5: Suggestions (`src/domain/suggest.ts`)

**Produces:**
- `habitual(entries, meal, now): {key, name, kcal, p, c, f, count}[]`: group the past 28 days of entries/favorites for that meal, ranked by frequency × recency.
- `mealForHour(h)`: <11 pa, <15 almoco, <19 lanche, else jantar.
- `closeTheDay(remaining: Macros, candidates: Candidate[], n=3)`: score = |Δkcal|/remaining.kcal + 2×|Δp|/max(remaining.p,1) + |Δc|/… + |Δf|/…; reject options above remaining.kcal + 50; candidates come from favorites plus a curated list of high-protein foods with sensible portions.
- `weeklyBudget(weekTargetKcal, logged: Record<date, kcal>, plannedOverrides)`: redistributes the remaining weekly kcal over the remaining days, keeping each day ≥ the floor.

- [ ] Tests: mealForHour(13)='almoco'; closeTheDay with 38P/310kcal remaining ranks skyr/whey above olive oil; no suggestion exceeds kcal + 50; weeklyBudget with Saturday +500 lowers the other remaining days evenly and never below the floor.
- [ ] Implement, PASS, commit.

### Task 6: Onboarding and Profile screens

**Files:** `src/screens/Onboarding.tsx`, `src/screens/Profile.tsx`, `src/components/Field.tsx`

Steps flow: sex → age → height → weight → activity → result card ("why" text for kcal/P/H/G, steps and 3× strength training). Profile: edit the same fields, loss rate (0.5/0.6/0.75 %), export/import backup buttons, medical disclaimer. Show onboarding while `profile` is empty.

- [ ] Verify in Playwright (iPhone 14 emulation): complete onboarding → the Today screen shows targets. Commit.

### Task 7: Today screen

**Files:** `src/screens/Today.tsx`, `src/components/Ring.tsx`, `src/components/MacroBar.tsx`, `src/components/QuickAdd.tsx`

Matches mockup screen 1: ring (remaining kcal, animated stroke), P/H/G bars, quick-text input (opens Log with the text), "Costumas comer agora" chips (habitual + "↻ <meal> de ontem"), meal list with per-meal kcal; tap a meal → its entries with delete, "copiar de ontem"; steps input card ("Passos hoje"); "Fechar o dia" button → the close-the-day view (mockup screen 3) with suggestions and quick macros add. Day navigation by swiping or with arrows. The ring uses today's target from weeklyBudget.

- [ ] Playwright check: add a habitual chip → ring and bars update; copy yesterday's lunch works. Commit.

### Task 8: Log screen (write / favourites / search / barcode / recipes)

**Files:** `src/screens/Log.tsx`, `src/components/ParsedList.tsx`, `src/components/Scanner.tsx`, `src/data/off.ts`

Matches mockup screen 2. Write tab: live `parseLine` results, each row tappable to change the food (searchFoods) or the grams (slider/stepper); unmatched rows show "escolher alimento"; total; "Adicionar ao <refeição>"; "☆ Guardar como favorita". Favourites tab: list plus one-tap add, and recipes ("1 dose de N"), with recipe creation from the parsed list + servings. Search tab: local search, then OFF search when online (`https://world.openfoodfacts.org/cgi/search.pl?search_terms=…&json=1&page_size=20`). Code tab: camera via zxing → `https://world.openfoodfacts.org/api/v2/product/{code}.json`; a product without nutriments → custom food form. Quick-macros entry.

- [ ] Unit test `off.ts` mapping (`nutriments['energy-kcal_100g']`, `proteins_100g`, `carbohydrates_100g`, `fat_100g`) with fixture JSON; missing fields → null.
- [ ] Playwright check: type the mockup sentence → 4 items, total ≈ 779 kcal ± 15 %; add → Today updates. Commit.

### Task 9: Progress screen and weekly summary

**Files:** `src/screens/Progress.tsx`, `src/components/LineChart.tsx`, `src/components/WeeklySummary.tsx`

Matches mockup screen 4: weight entry, trend chart (dots = raw, line = EMA), waist entry and chart, estimated vs adaptive TDEE card, weekly summary (avg kcal and protein, days on target, trend Δ, coach sentence chosen by rules: on pace / too fast (> 1 %/week) → +150 kcal / stalled 3 weeks with adherence → −150 kcal / waist down while weight flat → "água, mantém"). When adaptive TDEE is available, offer "Atualizar meta" which updates targets.

- [ ] Unit test the coach sentence rules in `src/domain/weekly.ts` (`weeklyVerdict(...)`). Playwright screenshot. Commit.

### Task 10: PWA, deploy

**Files:** `public/icon-*.png`, `vite.config.ts` (VitePWA manifest: name "Macros", theme `#050506`, display standalone), `index.html` (apple-touch-icon, `apple-mobile-web-app-capable`, status bar black-translucent), `.github/workflows/deploy.yml` (build + `actions/deploy-pages`), call `navigator.storage.persist()` on first launch, `README.md` with iPhone install steps in Portuguese.

- [ ] `npm run build` + `npx vite preview` + a Playwright check that the service worker registers and the app loads offline. Push to `InfanteMarques/macros`, confirm the Pages URL loads. Commit.
