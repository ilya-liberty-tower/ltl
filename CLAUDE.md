# Grafik dostaw Liberty Tower
Strona do rezerwacji bram, dźwigów i wind na budowie. Właściciel nie programuje: pisz po polsku, prosto.
- `public/app.js` – cały kod strony, `public/index.html` – układ i wygląd (CSS).
- `src/server.js` – serwer Cloudflare: Worker + Durable Object „Budowa" (SQLite, dane w UE). Tu są WSZYSTKIE zasady uprawnień; zmieniając zasadę na stronie, zmień ją też tutaj.
- Role: administrator (hasło), osoba (podała dane), gość (sam link `/g/<klucz>`). Osoba zmienia swoje rezerwacje, z `ok:true` całej firmy.
- Podgląd: `npm install`, `npx wrangler dev`. Każdy push na `main` aktualizuje stronę przez Cloudflare Workers Builds.
- Nie zmieniaj `name`, `migrations` ani nazwy obiektu `liberty-tower`: strona straciłaby dostęp do danych.
- Nie zapisuj w repozytorium haseł ani danych osobowych.
