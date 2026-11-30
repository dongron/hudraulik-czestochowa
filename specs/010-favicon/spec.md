# Spec: Favicon dla hydraulik-czestochowa-24.pl

## Objective

Dostarczyć i wdrożyć komplet faviconów dla strony hydraulik-czestochowa-24.pl
na podstawie znaku zatwierdzonego 2026-11-30 (wariant W1: niebieski kafel
z wykrojoną kroplą). Zakres ograniczony wyłącznie do plików ikon w `frontend/app/`,
bez zmian w nagłówku, hero, treści ani Sanity.

Użytkownik: odwiedzający stronę w przeglądarce oraz crawler Google (favikony
w wynikach wyszukiwania). Sukces: znak czytelny przy 16 px w prawdziwej karcie
przeglądarki na jasnym i ciemnym motywie, pliki zwracają 200 po deployu,
w HTML są linki do ikon.

## Tech Stack

- Next.js 16 (app router), deploy na Cloudflare przez OpenNext
- Rasteryzacja: Chrome przez CDP (antyaliasing jak w przeglądarce, nie downscale)
- Pakowanie ICO: ręczne (`struct.pack`), Python z Pillow
- Znak: czyste ścieżki SVG, bez fontu, bez `<text>`

## Znak (geometria finalna, nie zmieniać)

Kolory: akcent `#2563eb`, kropla `#ffffff`, viewBox `0 0 64 64`.

Wersja podstawowa (32 px i więcej):

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect x="2" y="2" width="60" height="60" rx="6" fill="#2563eb"/>
  <path d="M32 11C32 11 18.5 26.5 18.5 35a13.5 13.5 0 0 0 27 0C45.5 26.5 32 11 32 11Z" fill="#fff"/>
</svg>
```

Wersja favicon (kafel na całą szerokość, kropla scale 1.07):

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="6" fill="#2563eb"/>
  <path transform="translate(32 30) scale(1.07) translate(-32 -30)" d="M32 11C32 11 18.5 26.5 18.5 35a13.5 13.5 0 0 0 27 0C45.5 26.5 32 11 32 11Z" fill="#fff"/>
</svg>
```

Wersja 16 px (tylko do rasteryzacji 16): ten sam kształt z `scale(1.2)`,
kropla ma wtedy 11 px wysokości, czubek przeżywa.

## Pliki do wyprodukowania

| Plik | Zawartość |
|---|---|
| `frontend/app/icon.svg` | wersja favicon, jedna linia, bez deklaracji XML, bez komentarzy, < 400 B |
| `frontend/app/favicon.ico` | dokładnie trzy klatki: 16, 32, 48; istniejący plik domyślny zostaje podmieniony |
| `frontend/app/apple-icon.png` | 180 x 180, w pełni nieprzezroczysty, kafel z `rx="0"` (iOS sam zaokrągla), kropla scale 1.07, ok. 3-6 kB |

Nic więcej. Katalog `public/` nietknięty (pliki z `app/` mają pierwszeństwo).

## Commands

```bash
# Rasteryzacja przez CDP: 16 (wersja 16px), 32 i 48 (wersja favicon), 180 (favicon z rx="0")
# Pakowanie ICO ręcznie (Pillow sizes= gubi dedykowaną szesnastkę):
~/.hermes/installs/6f1435c831a8deb5/environments/08f2e86712514650824bba7cb97afd1b/venv/bin/python3

# Weryfikacja lokalna:
cd frontend && pnpm dev   # /icon.svg i /favicon.ico zwracają 200
file app/favicon.ico && wc -c app/icon.svg app/apple-icon.png

# Deploy (nie pnpm deploy, to komenda workspace i kończy się ERR_PNPM_NOTHING_TO_DEPLOY):
mv .next/cache /tmp/nextcache-favicon-$(date +%s)   # odsunąć, NIE usuwać (cache fetchy Sanity)
pnpm run deploy
```

## Project Structure

```
frontend/app/icon.svg       → ikona SVG serwowana przez Next (file convention)
frontend/app/favicon.ico    → podmieniany, 3 klatki 16/32/48
frontend/app/apple-icon.png → 180 x 180
specs/010-favicon/          → ta specyfikacja
```

## Testing Strategy

Brak testów jednostkowych (zasób graficzny). Weryfikacja:

1. `file frontend/app/favicon.ico` wypisuje trzy klatki 16, 32, 48, każda PNG RGBA.
2. `wc -c`: icon.svg < 400 B, apple-icon.png ok. 3-6 kB.
3. Kontrola rastrów: każdy plik ma dokładnie tyle pikseli ile trzeba i kanał alfa;
   tło widoczne tylko w czterech zaokrąglonych narożnikach.
4. `git status --short` pokazuje wyłącznie trzy pliki faviconu.
5. Lokalnie `pnpm dev`: `/icon.svg` i `/favicon.ico` zwracają 200 i poprawny typ;
   w źródle strony linki `rel="icon"` do obu plików.
6. Po deployu curl z realnym 200 na wszystkie trzy URL-e plus `grep` na `<link rel="icon"`
   w HTML produkcyjnym.

## Boundaries

- **Zawsze:** rasteryzować przez CDP (nie downscale), pakować ICO ręcznie,
  weryfikować curl po deployu przed zgłoszeniem sukcesu.
- **Najpierw zapytaj:** jeśli linki ikon nie pojawią się w HTML po deployu,
  dodać `icons` w `generateMetadata` w `app/layout.tsx` (dopiero wtedy, nie wcześniej).
- **Nigdy:**
  - nie zmieniać kolorów, nie dodawać gradientu, cienia, obrysu ani cyfry 24
  - nie generować znaku modelem dyfuzyjnym (geometria zamknięta)
  - nie ruszać `SiteHeader.tsx` (podmiana logo w nagłówku to osobne zadanie)
  - nie zerować `settings.title` (nazwa prawna do `<title>` i JSON-LD)
  - nie kopiować plików do `public/`
  - nie usuwać `.next/cache`, tylko przenieść
  - nie używać `/usr/local/bin/python3` do obrazów (zepsute TLS, ABI 3.14)

## Success Criteria

- [ ] `favicon.ico` ma trzy klatki 16, 32, 48, każda PNG RGBA
- [ ] `icon.svg`: jedna linia, same ścieżki, bez `<text>` i fontu, < 400 B
- [ ] `apple-icon.png`: 180 x 180, w pełni nieprzezroczysty, ok. 3-6 kB
- [ ] Znak widoczny w prawdziwej karcie przy 16 px, jasny i ciemny motyw,
      narożniki przezroczyste, bez białej obwódki
- [ ] `git status --short`: wyłącznie trzy pliki faviconu
- [ ] Po deployu trzy URL-e zwracają 200, w HTML dwa linki `rel="icon"`
- [ ] Jeden commit, jedna linia: `Ship the plate and drop mark as the site favicon.`
      (bez treści, bez Co-Authored-By)

## Open Questions

1. **Deploy w tym zadaniu czy osobno?** Instrukcja zawiera krok deployu. Potwierdź,
   że wykonuję `pnpm run deploy` w tym samym przebiegu po lokalnej weryfikacji,
   czy zatrzymuję się przed deployem na Twoje zielone światło.
2. **Commit bez push?** Weryfikuję `git status` lokalnie, commituję po potwierdzeniu
   kryteriów odbioru. Czy push do remote mam wykonać od razu po commicie?
3. **Odsunięty cache.** `/tmp/nextcache-favicon-*` zostaje leżeć w /tmp do Twojej
   decyzji, nic nie usuwam samodzielnie.

## Znane pułapki

- Favikony są agresywnie cache'owane: weryfikacja "u mnie działa" po deployu może
  pokazać stary plik, sprawdzać w świeżym profilu lub z wyłączonym cache.
- Google odświeża ikonę w wynikach z opóźnieniem liczonym w dniach; wymaga kwadratu
  będącego wielokrotnością 48 px. Klatka 48 w .ico i icon.svg to pokrywają,
  nic więcej nie trzeba.
