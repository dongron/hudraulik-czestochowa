# Implementation Plan: Favicon dla hydraulik-czestochowa-24.pl

Spec: `specs/010-favicon/spec.md`. Zadanie traktowane jako jedna capability:
produkcja trzech plików ikon z zamkniętej geometrii znaku W1, weryfikacja
lokalna, commit, deploy. Task list: `specs/010-favicon/todo.md`
(konwencja projektu: wszystko w `specs/`, jak w spec 009).

## Architecture Decisions

- **Rasteryzacja przez CDP, nie downscale.** Antyaliasing ma być identyczny
  jak w przeglądarce: każda wielkość (16, 32, 48, 180) renderowana osobno
  z odpowiedniej wersji SVG (16 px z wersji scale(1.2), 32/48/180 z wersji
  favicon, 180 z rx="0").
- **ICO pakowane ręcznie przez struct.pack.** Pillow z `sizes=` przeskalowuje
  jeden obraz i gubi dedykowaną szesnastkę. Trzy osobne rysunki PNG RGBA
  składane w jednym pliku ICO.
- **Zero zmian w kodzie aplikacji.** Konwencje plikowe Next.js app router
  (`icon.svg`, `favicon.ico`, `apple-icon.png` w `app/`) generują linki
  `rel="icon"` automatycznie. `layout.tsx` ruszamy tylko wtedy, gdy po deployu
  linków zabraknie (decyzja odroczona, nie domyślna).
- **`public/` nietknięte.** Pliki z `app/` mają pierwszeństwo, druga kopia
  wprowadza zamieszanie.

## Task List

### Phase 1: Asset production

- [ ] Task 1: Dostarcz `frontend/app/icon.svg`
- [ ] Task 2: Zrasteryzuj cztery PNG przez CDP (16, 32, 48, 180)
- [ ] Task 3: Spakuj `frontend/app/favicon.ico` (3 klatki) i zainstaluj `apple-icon.png`

### Checkpoint: Assets

- [ ] `file`/`wc -c` potwierdzają rozmiary i liczbę klatek
- [ ] Kontrola rastrów: dokładne wymiary pikseli, kanał alfa, tło tylko w narożnikach
- [ ] `git status --short` pokazuje wyłącznie trzy pliki faviconu

### Phase 2: Local verification

- [ ] Task 4: Weryfikacja lokalna przez `pnpm dev`

### Checkpoint: Before deploy

- [ ] `/icon.svg` i `/favicon.ico` zwracają 200 i poprawny typ
- [ ] W źródle strony linki `rel="icon"` do obu plików
- [ ] Review z człowiekiem przed deployem (otwarte pytanie 1 ze specu)

### Phase 3: Ship

- [ ] Task 5: Commit
- [ ] Task 6: Deploy + weryfikacja produkcyjna

## Checkpoint: Complete

- [ ] Trzy URL-e produkcyjne zwracają 200, w HTML dwa linki ikon
- [ ] Jeden commit: `Ship the plate and drop mark as the site favicon.`

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Prettier może przeformatować `icon.svg` na wiele linii | Wysoki (łamie wymóg "jedna linia < 400 B") | Po `pnpm exec prettier --write` sprawdzić bajty i liczbę linii; jeśli Prettier rozbije plik, wymóg specu wygrywa i plik zostaje jednoliniowy (zasób ręcznie autorski, nie kod źródłowy) |
| Stary favicon w cache przeglądarki po deployu | Średni | Weryfikacja curl z `Cache-Control`/świeżym profilem, nie "u mnie działa" |
| CDP screenshot z domyślnym tłem zamiast przezroczystym | Wysoki (biała obwódka) | `Emulation.setDefaultBackgroundColorOverride` z alfa 0 przed każdym `captureScreenshot`; kontrola kanału alfa każdego rastra |
| `pnpm deploy` zamiast `pnpm run deploy` | Niski | Komenda workspace kończy się ERR_PNPM_NOTHING_TO_DEPLOY; w planie tylko `pnpm run deploy` |
| `.next/cache` usunięty zamiast przeniesiony | Wysoki (cache fetchy Sanity) | `mv` do `/tmp/nextcache-favicon-$(date +%s)`, nigdy `rm` |

## Open Questions

1. Czy deploy (Task 6) wykonuję bezpośrednio po lokalnej weryfikacji,
   czy checkpoint przed deployem jest twardym stopem na Twoje potwierdzenie?
   Plan zakłada twardy stop.
2. Czy push do remote od razu po commicie (Task 5)? Plan zakłada: commit lokalnie,
   push po Twoim potwierdzeniu wyników deployu.
