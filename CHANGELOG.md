# Changelog

Zmiany wprowadzone w projekcie wraz z uzasadnieniem, migracjami i sposobem weryfikacji.
Najnowsze na górze. Hash commita prowadzi do pełnego opisu w `git show <hash>`.

Gałąź produkcyjna: `main`. Zmiany trafiają przez `staging` i merge request `staging → main`,
który merguje człowiek (zob. `AGENTS.md`).

---

## 2026-12-07 — poprawka publikacji postów z kategorią, Next.js 16.4.6, e2e

Status: na `staging`, czeka na MR do `main`.

### `ddc41d8` fix(search): posty z kategorią nie zostają już draftami

**Objaw:** „Publish changes” zwracało sukces, ale post z ustawioną kategorią dalej był
draftem. Post bez kategorii publikował się poprawnie.

**Przyczyna:** plugin wyszukiwarki po każdym zapisie posta kopiuje kategorie do indeksu
(`search_categories`). Podpole tablicy nazywało się `id`, a w Payloadzie `id` w tablicy to
klucz główny wiersza. Drugi post z tą samą kategorią próbował wstawić wiersz z tym samym
kluczem i dostawał błąd unikalności. Plugin tylko logował ten błąd, ale Postgres przerywał
całą transakcję, a końcowy `COMMIT` zamieniał się w `ROLLBACK`. Odpowiedź API była więc
„published”, a w bazie zostawał draft.

**Zmiana:**
- `src/search/fieldOverrides.ts`: podpole `id` → `categoryId`.
- `src/search/beforeSync.ts`: zapisuje `categoryId`, dociąga tytuły, gdy kategorie przychodzą
  jako same ID; błędy idą do `payload.logger`.
- Migracja `20261207_120000_search_category_id`: dodaje kolumnę `search_categories.category_id`
  i czyści tabelę (dane pochodne, odbudowują się przy kolejnym zapisie posta).
- `src/payload-types.ts` wygenerowane na nowo.

**Weryfikacja:** test w osobnej bazie, dwa posty z tą samą kategorią.
Przed poprawką: post 2 zwracał `published`, w bazie `draft` (`Value must be unique` na `id`).
Po poprawce i migracji: oba `published`, także dla zapisu z `depth: 0`.

### `554580a` chore(deps): Next.js 16.4.2 → 16.4.6

- `next`, `@next/eslint-plugin-next`, `eslint-config-next` → `16.4.6`; README (Version Info).
- Usuwa wszystkie podatności Next.js z `pnpm audit` (poprawione od 16.4.5); `next build`
  przestał zatrzymywać się na `SecurityFatalError`.
- Wybrano wydanie poprawkowe zamiast 16.5.1 (nowy minor) dla mniejszego ryzyka.
- `AGENTS.md`: blok reguł dla agentów dopisywany automatycznie przez `next dev`.

### `24d9b6d` fix(admin): przycisk seedowania wrócił na dashboard, e2e dostosowany

- `src/payload.config.ts`: przywrócono `beforeDashboard: ['@/components/Payload4Notice', '@/components/BeforeDashboard']`
  (usunięte w `4b92359`); `BeforeLogin` pozostaje usunięty. `importMap.js` wygenerowany na nowo.
- `tests/e2e/app.spec.ts`: sprawdzenie zatwierdzonego komentarza przez REST API idzie jako
  zalogowany admin (anonimowe odczyty REST są zablokowane od `e2b528f`).

### `0c56172` feat(aura): jedno logo zamiast znaku i napisu

- `public/aura/logo-aura.svg` zastępuje `logo-mark.svg` i `logo-wordmark.svg`.
- `AuraLogo.tsx` i `aura.css`: nowe wymiary logo (31 px, 22 px na mobile), większy tekst hero (19 px).

### Weryfikacja całości

- `corepack pnpm test:e2e` (port 3200): **1 passed**.
- `corepack pnpm exec tsc --noEmit`: bez błędów.

---

## 2026-11-25 — `e2b528f` feat: odczyty REST/GraphQL wymagają logowania lub klucza API

Status: na `staging`, czeka na MR do `main`.

- Użytkownicy mogą mieć klucz API (`auth.useAPIKey`); migracja `20261125_084214_users_api_key`.
- Odczyt pages, posts, categories, comments, media, forms, search, redirects oraz globali
  header/footer przez REST i GraphQL wymaga sesji lub nagłówka
  `Authorization: users API-Key <key>`.
- Strona publiczna działa jak wcześniej: renderuje przez Local API (`src/access/localOrAuthenticated.ts`).
- Pliki `/api/media/file/...` pozostają publiczne (tagi `<img>`).
- Anonimowe dodawanie komentarzy i wysyłka formularzy bez zmian.

---

## 2026-11-20 — `3c5925c` feat: motyw strony AURA

Status: na `main` (PR #3).

- Pole `theme` w Pages (`default` | `aura`); migracja `20261120_162228_add_page_theme`.
- Strony z motywem AURA mają własny header, hero, sekcje i footer według projektu w Figmie
  (`src/themes/aura/*`). Bloki Content renderują się jako karty, kroki lub układ tekst/obraz.
- Poprawki przy okazji:
  - serializer RichText renderuje obrazy (upload nodes) w kolumnach Content, wcześniej były pomijane;
  - `ImageMedia` nie łączy już `priority` z `loading="lazy"` (500 w dev na stronach z hero mediumImpact);
  - `importMap` uzupełniony o `UploadFeatureClient`.

---

## Otwarte sprawy

- **Indeks wyszukiwarki po deployu `ddc41d8`:** kategorie w indeksie są puste, dopóki każdy post
  nie zostanie ponownie zapisany.
- **Baza deweloperska** jest prowadzona przez `push` z `pnpm dev` (w `payload_migrations` tylko
  wpis `dev`): nie uruchamiać na niej `payload migrate`. Migracje są dla produkcji
  (`pnpm start` uruchamia je automatycznie).
- **`pnpm audit`:** zostało 25 zgłoszeń w zależnościach pośrednich (undici, cross-spawn,
  dompurify, happy-dom, ws, esbuild, minimatch, postcss-selector-parser).
- **E2E nie testuje synchronizacji wyszukiwarki** (`DISABLE_SEARCH_SYNC=true` w `playwright.config.ts`).
