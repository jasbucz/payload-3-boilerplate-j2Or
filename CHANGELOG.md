# Changelog

Zmiany wprowadzone w projekcie wraz z uzasadnieniem, migracjami i sposobem weryfikacji.
Najnowsze na górze. Hash commita prowadzi do pełnego opisu w `git show <hash>`.

Gałąź produkcyjna: `main`. Zmiany trafiają przez `staging` i merge request `staging → main`,
który merguje człowiek (zob. `AGENTS.md`).

---

## 2026-12-07 (3) — linki wewnętrzne w treści posta

Status: lokalnie, do wypchnięcia na `staging`.

### fix(richtext): publikacja posta z linkiem wewnętrznym

**Objaw:** po dodaniu w treści linku do innego posta/strony zmiany nie dawały się opublikować;
w konsoli `400` na `/api/posts/<id>`. Linki zewnętrzne działały, drafty się zapisywały.

**Przyczyna:** w `src/fields/defaultLexical.ts` pole `url` linku miało `required: true` i było
tylko ukrywane (`admin.condition`) dla linków wewnętrznych. Walidacja węzłów Lexical nie
uwzględnia warunków widoczności, więc przy publikacji (drafty nie są walidowane) wymagała
pustego `url`: `link node failed to validate: The following fields are invalid: url`.

**Zmiana:** własna walidacja `url`: dla `linkType === 'internal'` zawsze poprawna, w innym
przypadku URL wymagany. Warunek widoczności korzysta z `siblingData`.

**Weryfikacja:** nowy test e2e `publishes a post with an internal link` (publikacja tym samym
żądaniem co panel + sprawdzenie `href` na stronie publicznej). Z poprawką `test:e2e` **3 passed**;
na kodzie sprzed poprawki test dostaje `400`.

**Uwagi do innych komunikatów z konsoli:**
- `423 Locked` — Payload blokuje dokument otwarty do edycji przez innego użytkownika lub sesję
  (np. druga karta, inny admin). Blokada wygasa sama; jeśli wraca, zamknąć inne karty z tym postem.
- `Cannot prefetch 'https://'` — na stronie jest link z niedokończonym adresem `https://`;
  ostrzeżenie Next.js, nie blokuje zapisu.
- `iframe ... allow-scripts and allow-same-origin` — ostrzeżenie przeglądarki o osadzonej ramce
  (np. live preview / embed), nie blokuje zapisu.

---

## 2026-12-07 (2) — test e2e dla kategorii, Payload 3.94.2, audyt zależności

Status: na `staging` (MR #4).

### test(e2e): publikacja postów ze wspólną kategorią

- Nowy test `publishes posts that share a category` w `tests/e2e/app.spec.ts`: tworzy kategorię
  i dwa posty, publikuje je tym samym żądaniem co „Publish changes” w panelu, potem sprawdza
  status w bazie, stronę publiczną i wpisy w indeksie wyszukiwarki (`categoryId`).
- Synchronizacja wyszukiwarki jest teraz włączona w e2e (`DISABLE_SEARCH_SYNC: 'false'` w
  `playwright.config.ts` i `tests/e2e/web-server.mjs`). Seed nadal wyłącza ją na czas seedowania.
- **Weryfikacja:** z poprawką `ddc41d8` test przechodzi; na kodzie sprzed poprawki nie przechodzi
  (`Expected: "published"`, `Received: "draft"`).

### chore(deps): Payload 3.91.0 → 3.94.2 i odświeżenie zależności pośrednich

- Cała rodzina `payload` i `@payloadcms/*` → `3.94.2` (wymaga `next >=16.4.5`, mamy 16.4.6); README.
- Lockfile odświeżony przez `pnpm update` w ramach zakresów deklarowanych przez pakiety,
  bez `pnpm.overrides`: undici 7.30.1, cross-spawn, ws, typescript-eslint / minimatch 11.
- `pnpm audit`: **25 → 11** zgłoszeń. Usunięte wszystkie krytyczne i wysokie dla undici,
  cross-spawn i ws oraz minimatch.
- Payload 3.94.2 nie wymaga migracji schematu (`migrate:create --skip-empty` bez różnic);
  typy i importMap bez zmian.
- **Weryfikacja:** `tsc --noEmit` OK, `pnpm lint` 0 błędów (3 wcześniejsze ostrzeżenia w plikach
  konfiguracyjnych), `corepack pnpm test:e2e` **2 passed**.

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
- **`pnpm audit`: 11 zgłoszeń zablokowanych po stronie upstream** (nie da się ich usunąć
  aktualizacją bezpośrednich zależności; nie używamy overrides):
  - `dompurify` 3.4.15 (7×, do high): przez `@payloadcms/ui` → `@monaco-editor/react` → `monaco-editor`.
    Nawet najnowszy `monaco-editor` 0.58.0 przypina 3.4.17, a poprawka wymaga >=3.5.0.
  - `happy-dom` 20.14.6 (2×, high): przez `@payloadcms/richtext-lexical` → `@lexical/headless` 0.50.0
    (`happy-dom ^20.9.0`); poprawka jest w 21.x.
  - `esbuild` 0.18.20 (moderate): przez `@payloadcms/db-postgres` → `drizzle-kit` → `@esbuild-kit/*`;
    tylko narzędzie do generowania migracji, nie runtime.
  - `postcss-selector-parser` 6.0.10 (moderate): `@tailwindcss/typography` (także najnowszy 0.5.20)
    przypina tę wersję; tylko build CSS.
  - Sprawdzać przy kolejnych aktualizacjach Payload i Tailwind.
