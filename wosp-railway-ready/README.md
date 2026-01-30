# 🎺 Zaplecze WOŚP - Aplikacja do zarządzania sztabami

## 📁 Struktura plików

```
wosp-app/
├── server.js          # Serwer Node.js z API
├── package.json       # Konfiguracja projektu
├── wosp.db           # Baza danych SQLite (tworzy się automatycznie)
├── README.md          # Ta instrukcja
└── public/
    ├── index.html     # Główna aplikacja (użytkownicy)
    └── admin.html     # Panel administratora
```

## 🚀 Szybki start

### 1. Wymagania
- Node.js (wersja 18 lub nowsza)
- npm (instaluje się z Node.js)

### 2. Instalacja

```bash
# Wejdź do folderu
cd wosp-app

# Zainstaluj zależności
npm install
```

### 3. Uruchomienie

```bash
npm start
```

Po uruchomieniu zobaczysz:
```
╔═══════════════════════════════════════════════════════════╗
║   🎺  ZAPLECZE WOŚP - SERWER URUCHOMIONY  🎺              ║
║                                                           ║
║   📱 Aplikacja:    http://localhost:3000                  ║
║   🔧 Panel Admin:  http://localhost:3000/admin            ║
╚═══════════════════════════════════════════════════════════╝
```

## 🌐 Udostępnienie w internecie

### Opcja A: W sieci lokalnej (WiFi)

1. Sprawdź swoje IP:
   - Windows: `ipconfig`
   - Mac/Linux: `ifconfig` lub `ip addr`

2. Podaj innym adres: `http://TWOJE_IP:3000`

### Opcja B: Hosting w internecie (dla wszystkich)

**Render.com (darmowy):**
1. Utwórz konto na render.com
2. New → Web Service
3. Połącz z repozytorium GitHub
4. Build Command: `npm install`
5. Start Command: `npm start`

**Railway.app (darmowy):**
1. Utwórz konto na railway.app
2. New Project → Deploy from GitHub
3. Wybierz repozytorium
4. Działa automatycznie!

**VPS (DigitalOcean, Hetzner):**
```bash
# Na serwerze
git clone <repo>
cd wosp-app
npm install
npm install -g pm2
pm2 start server.js --name wosp
```

## 📱 Jak korzystać

### Dla administratora:
1. Otwórz `/admin`
2. Dodaj sztab z listy (przycisk +)
3. Skopiuj **kod dostępu** i wyślij członkom
4. Zachowaj **kod admina** dla siebie

### Dla członków sztabu:
1. Otwórz aplikację
2. Wybierz swój sztab
3. Wpisz kod dostępu (od administratora)
4. Zarejestruj się (imię + zdjęcie/emotka)
5. Dodawaj produkty, komentuj!

### Aby zostać administratorem sztabu:
1. W aplikacji: Menu → wpisz kod admina
2. Zyskujesz możliwość: dodawania ogłoszeń, usuwania produktów

## 🔄 Odświeżanie danych

Dane odświeżają się automatycznie co **2 sekundy**.
Wszyscy użytkownicy widzą zmiany w czasie rzeczywistym!

## 🛡️ Bezpieczeństwo

- Kody dostępu są przechowywane w bazie SQLite
- Każdy sztab ma osobny kod dostępu i kod admina
- Zdjęcia są konwertowane na base64 (nie wymagają osobnego hostingu)

## 🔧 Zmiana portu

Domyślnie port 3000. Aby zmienić:

```bash
PORT=8080 npm start
```

lub na stałe w pliku `.env`:
```
PORT=8080
```

## 📊 API Endpoints

```
GET  /api/sztaby              - lista sztabów
POST /api/sztaby              - dodaj sztab
GET  /api/sztaby/:id          - szczegóły sztabu
DELETE /api/sztaby/:id        - usuń sztab

POST /api/sztaby/:id/verify       - weryfikuj kod dostępu
POST /api/sztaby/:id/verify-admin - weryfikuj kod admina
POST /api/sztaby/:id/generate-code - generuj nowy kod

POST /api/users               - rejestracja użytkownika
PUT  /api/users/:id/make-admin - ustaw jako admina

GET  /api/sztaby/:id/products - produkty sztabu
POST /api/products            - dodaj produkt
DELETE /api/products/:id      - usuń produkt

POST /api/comments            - dodaj komentarz
DELETE /api/comments/:id      - usuń komentarz

GET  /api/sztaby/:id/announces - ogłoszenia sztabu
POST /api/announces           - dodaj ogłoszenie
DELETE /api/announces/:id     - usuń ogłoszenie

GET  /api/stats               - statystyki globalne
GET  /api/admin/sztaby        - wszystkie sztaby (dla admina)
```

## ❤️ Wsparcie

Aplikacja stworzona dla Wielkiej Orkiestry Świątecznej Pomocy.
Grajmy razem! 🎺


## Deploy online (Railway) — bez instalacji na komputerze w pracy

Ten projekt można wdrożyć 1:1 na Railway (Express + statyczne HTML + SQLite na wolumenie).

### 1) Wrzuć repo na GitHub
- Utwórz nowe repo
- Wgraj pliki: `server.js`, `package.json`, folder `public/` (z `index.html` i `admin.html`)

### 2) Railway
- New Project → Deploy from GitHub Repo
- Railway wykryje Node.js automatycznie

**Ustaw zmienne środowiskowe:**
- `DB_PATH=/data/wosp.db`

**Dodaj Volume (persistent storage):**
- Volumes → Add Volume
- Mount path: `/data`

### 3) URL
Po deployu otwierasz:
- `https://<twoj-projekt>.up.railway.app/` (apka)
- `https://<twoj-projekt>.up.railway.app/admin` (panel admin)

Test:
- `https://<twoj-projekt>.up.railway.app/api/ping`
