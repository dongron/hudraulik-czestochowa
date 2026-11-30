# Todo: Favicon dla hydraulik-czestochowa-24.pl

Plan: `specs/010-favicon/plan.md`

## Task 1: Dostarcz frontend/app/icon.svg ✅

**Description:** Zapisać wersję favicon znaku W1 (kafel na całą szerokość,
kropla scale 1.07) jako jednoliniowy SVG bez deklaracji XML i bez komentarzy.

**Acceptance criteria:**
- [x] `icon.svg` to dokładnie jedna linia, bez `<?xml`, bez komentarzy, bez `<text>`
- [x] `wc -c frontend/app/icon.svg` < 400 bajtów (277 B)

**Verification:**
- [x] Manual check: `wc -c` i `wc -l` na pliku

**Dependencies:** None
**Files likely touched:** `frontend/app/icon.svg`
**Estimated scope:** XS

## Task 2: Zrasteryzuj cztery PNG przez CDP

**Description:** Wyrenderować przez Chrome CDP: 16 px z wersji scale(1.2),
32 i 48 px z wersji favicon (scale 1.07), 180 px z wersji favicon z rx="0".
Każdy rastr z przezroczystym tłem (`setDefaultBackgroundColorOverride` alfa 0),
kafel wypełnia kwadrat, tło widoczne tylko w narożnikach (180: brak tła w ogóle).

**Acceptance criteria:**
- [x] Cztery PNG: 16x16, 32x32, 48x48 (RGBA), 180x180 (RGBA, kafel rx="0" wypełnia całość)
- [x] Każdy plik ma dokładnie tyle pikseli ile trzeba i kanał alfa
- [x] Antyaliasing z renderera Chrome, nie z downscale'u (CDP evaluate_script + canvas)

**Verification:**
- [x] Manual check: wymiary i tryb piksela każdego PNG, alfa w narożnikach

**Dependencies:** None (równoległy z Task 1)
**Files likely touched:** pliki tymczasowe (poza repo)
**Estimated scope:** S

## Task 3: Spakuj favicon.ico i zainstaluj apple-icon.png

**Description:** Ręcznie spakować ICO (struct.pack, trzy osobne rysunki
PNG RGBA: 16, 32, 48; nie Pillow `sizes=`) i podmienić istniejący
`frontend/app/favicon.ico`. Wyprodukowany 180 x 180 zapisać jako
`frontend/app/apple-icon.png`.

**Acceptance criteria:**
- [x] `file frontend/app/favicon.ico`: trzy ikony 16x16, 32x32, 48x48, każda PNG RGBA
- [x] `frontend/app/apple-icon.png`: 180x180, ok. 3-6 kB (2303 B), w pełni nieprzezroczysty
- [x] Istniejący favicon.ico podmieniony, nie zduplikowany

**Verification:**
- [x] Manual check: `file` + parsowanie nagłówka ICO (3 klatki PNG RGBA, 32 bpp)

**Dependencies:** Task 2
**Files likely touched:** `frontend/app/favicon.ico`, `frontend/app/apple-icon.png`
**Estimated scope:** XS

## Checkpoint: Assets ✅

- [x] Wymiary, klatki i bajty potwierdzone przez `file`/`wc -c`
- [x] `git status --short`: trzy pliki faviconu plus katalog `specs/010-favicon/`
      (workflow spec/plan/todo); katalog `brand/` to praca właściciela, poza zakresem
- [x] Pliki sformatowane Prettierem; Prettier nie ma parsera dla .svg,
      plik bez zmian (jedna linia)

## Task 4: Weryfikacja lokalna przez pnpm dev ✅

**Description:** Odpalić dev server i sprawdzić, że Next serwuje oba pliki
z poprawnym typem i wstawia linki ikon do HTML. Uwaga: middleware
(redirect http→https na apex) wymaga nagłówka `x-forwarded-proto: https`
w curl na localhost, poza matcherem jest tylko favicon.ico.

**Acceptance criteria:**
- [x] `/icon.svg` i `/favicon.ico` zwracają 200 i poprawny Content-Type
- [x] W źródle strony linki `rel="icon"` do obu plików

**Verification:**
- [x] Manual check: curl na localhost:3000 + grep na HTML
      (200, image/svg+xml, image/x-icon, image/png; dwa linki rel="icon"
      plus apple-touch-icon)

**Dependencies:** Task 1, Task 3
**Files likely touched:** None (read-only)
**Estimated scope:** XS

## Checkpoint: Before deploy ✅ (twardy stop)

- [x] Wszystkie acceptance criteria z Tasks 1-4 spełnione
- [x] Twardy stop: review z człowiekiem przed deployem (Open Question 1 z planu)

## Task 5: Commit ✅

**Description:** Jeden commit obejmujący trzy pliki faviconu oraz
specyfikację workflow (specs/010-favicon), bez zmian w nagłówku,
treści, Sanity ani public/.

**Acceptance criteria:**
- [x] Jeden commit, jedna linia: `Ship the plate and drop mark as the site favicon.`
- [x] Bez treści, bez Co-Authored-By

**Verification:**
- [x] Manual check: `git log -1` i `git status --short`

**Dependencies:** Checkpoint Before deploy
**Files likely touched:** `frontend/app/icon.svg`, `frontend/app/favicon.ico`, `frontend/app/apple-icon.png`
**Estimated scope:** XS

## Task 6: Deploy + weryfikacja produkcyjna

**Description:** Odsunąć `.next/cache` (mv do /tmp, nie usuwać), `pnpm run deploy`,
potem zweryfikować realne 200 na produkcji.

**Acceptance criteria:**
- [ ] `curl -sI` zwraca 200 na /favicon.ico, /icon.svg, /apple-icon.png
- [ ] `curl -s /` zawiera dwa linki `rel="icon"`; jeśli brakuje, dopiero wtedy
      dodać `icons` w `generateMetadata` w `app/layout.tsx`
- [ ] `.next/cache` przeniesiony do `/tmp/nextcache-favicon-*`, nie usunięty

**Verification:**
- [ ] Manual check: trzy curl-e + grep na HTML produkcyjnym (świeży profil / bez cache)

**Dependencies:** Task 5
**Files likely touched:** `frontend/app/layout.tsx` (tylko jeśli linki brakują)
**Estimated scope:** XS

## Checkpoint: Complete

- [ ] Trzy URL-e produkcyjne: 200
- [ ] Dwa linki ikon w HTML produkcyjnym
- [ ] Znak czytelny przy 16 px w prawdziwej karcie, jasny i ciemny motyw,
      narożniki przezroczyste, bez białej obwódki
