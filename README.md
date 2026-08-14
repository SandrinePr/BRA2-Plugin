# BRA2 Visual Generator

Figma-plugin die een brandbook-PDF analyseert (tekst + pagina-beelden via Claude) en daaruit bewerkbare Figma-ontwerpen genereert.

**Bron:** lokale PDF-upload of SharePoint (via centrale backend).

---

## Voor wie is deze README?

| Rol | Start hier |
|-----|------------|
| **Colleague / designer** | [Gebruik als collega](#gebruik-als-collega-geen-terminal) |
| **IT / deployment** | [Productie deployen](#productie-deployen) |
| **Developer** | [Lokaal ontwikkelen](#lokaal-ontwikkelen) |

---

## Wat doet de plugin?

1. Brandbook laden (PDF van je computer of SharePoint)
2. **Brandbook analyseren** — kleuren, typografie, tone of voice, logo’s, enz.
3. Generators gebruiken om Figma-frames te maken

### Generators

| Generator | Output |
|-----------|--------|
| **Brand Guide** | Overzichtsframe uit de analyse (geen extra Claude-call) |
| **Website Concept** | Meerdere pagina’s (homepage, over ons, contact, …) |
| **Social Media** | Pack van 3–5 posts (Instagram feed/story, LinkedIn, …) |
| **Meta Campaign** | 3 advertentie-varianten (A/B/C), conversion-focused |
| **Business Card** | Visitekaartje (voor- en achterkant) |

### Wat nog niet kan

- OCR voor gescande PDF’s (alleen embedded tekst)
- AI-gegenereerde foto’s (wel placeholders en image briefs)
- Permanente opslag van analyses (sessie-gebaseerd)
- Automatische SharePoint-sync op interval

---

## Gebruik als collega (geen terminal)

Je hebt **alleen Figma** nodig. Geen npm, geen `.env`, geen lokale server.

### Stappen

1. Open Figma → **Plugins** → **BRA2 Visual Generator**
2. Kies een brandbook:
   - **Lokale PDF** — bestand van je computer, of
   - **SharePoint** — navigeer naar `04. Branding` → `01. Brandbook`
3. Klik **Brandbook analyseren** en **wacht 2–5 minuten** (eerste keer kan langer duren)
4. Kies een generator (Brand Guide, Website Concept, …)

### Verwachte wachttijden

| Actie | Duur |
|-------|------|
| Brandbook analyseren | 2–5 min (18 pagina-beelden + Claude) |
| Website / Social / Campaign / Business Card | 1–3 min per generator |

**Tip:** klik niet opnieuw tijdens het laden — dan begint alles opnieuw.

### Veelvoorkomende meldingen

| Melding | Oorzaak | Wat doen |
|---------|---------|----------|
| *De aanvraag duurde te lang* | Analyse duurde langer dan verwacht | Opnieuw proberen; 3–5 min wachten |
| *De analyse-service is tijdelijk niet bereikbaar* | Backend offline of cold start (Render) | 1 min wachten, opnieuw proberen; anders IT |
| *Deze PDF bevat geen uitleesbare tekst* | Gescande PDF zonder tekstlaag | Andere PDF proberen (tekst-PDF) |

---

## Productie deployen

De plugin praat altijd met een **centrale backend** (Claude + SharePoint). Collega’s verbinden nooit rechtstreeks met Anthropic of Microsoft.

### Architectuur

```
Figma-plugin  →  Express-backend (Render/Azure)  →  Claude API
                              ↓
                        SharePoint / Graph
```

**Productie-backend:** `https://bra2-visual-api.onrender.com`

### 1. Backend hosten (eenmalig)

Deploy de **hele repo** (backend importeert `shared/` uit de root).

| Platform | Build command | Start command |
|----------|---------------|---------------|
| **Render** (huidige setup) | `npm install --prefix backend` | `npm run start --prefix backend` |

**Environment variables** (zelfde als `backend/.env.example`):

```env
ANTHROPIC_API_KEY=...
PORT=10000
CLAUDE_MODEL=claude-sonnet-4-5
MAX_BRANDBOOK_TEXT_LENGTH=80000

MICROSOFT_TENANT_ID=...
MICROSOFT_CLIENT_ID=...
MICROSOFT_CLIENT_SECRET=...
SHAREPOINT_SITE_ID=...
SHAREPOINT_DRIVE_ID=...
SHAREPOINT_ROOT_FOLDER_ID=...
```

Controleer na deploy:

```text
GET https://jouw-backend/health  →  { "ok": true }
```

> **Render gratis plan:** de server slaapt na inactiviteit. De eerste request kan ~1 minuut extra duren. Overweeg een betaald plan of een cron die `/health` elke 10 min aanroept.

### 2. Team-plugin bouwen (eenmalig)

```powershell
$env:API_BASE_URL="https://bra2-visual-api.onrender.com"
npm run build:team
```

Dit zet `manifest.json` → `allowedDomains` op de backend-URL en bouwt `dist/`.

### 3. Plugin publiceren in Figma

1. Figma Desktop → **Plugins** → **Development** → **Publish**
2. Publiceer als **organisatie-plugin** in jullie Figma-team
3. Collega’s installeren de plugin één keer — klaar

---

## Lokaal ontwikkelen

### Vereisten

- Node.js 20+
- Figma Desktop
- Anthropic API-key (in `backend/.env`)

### Installatie

```bash
npm install
npm install --prefix backend
cp backend/.env.example backend/.env   # vul ANTHROPIC_API_KEY in
```

### Backend starten

```bash
npm run backend:dev
```

Standaard: `http://localhost:8787` — test met `GET /health`.

### Plugin bouwen en importeren

```bash
npm run build          # eenmalig
npm run watch          # bij codewijzigingen
```

Figma → **Plugins** → **Development** → **Import plugin from manifest…** → kies `manifest.json`.

### Development-flow

1. `npm run backend:dev` (terminal 1)
2. `npm run watch` (terminal 2)
3. Plugin herladen in Figma na wijzigingen
4. Brandbook laden → **Brandbook analyseren** → generator testen

### Nuttige scripts

```bash
npm run build          # Plugin build (localhost API)
npm run build:team     # Productie-build (API_BASE_URL verplicht)
npm run watch          # Plugin watch-modus
npm run typecheck      # TypeScript plugin + backend
npm test               # Unit tests (plugin + backend)
npm run check          # typecheck + tests + build
npm run backend:dev    # Backend met hot reload
npm run backend:start  # Backend eenmalig
```

### API-base-URL

| Omgeving | Hoe instellen |
|----------|---------------|
| Lokaal (default) | `http://localhost:8787` — geen extra config |
| Productie | `$env:API_BASE_URL="https://..."; npm run build:team` |

De URL wordt ingebakken in `dist/` via `src/config.ts`. Secrets staan **nooit** in de plugin.

---

## SharePoint instellen

SharePoint is **optioneel**. Lokale PDF-upload werkt altijd, ook zonder Microsoft-config.

### Overzicht

- Microsoft-credentials staan **alleen** in de backend (`.env` / Render environment)
- De plugin praat **niet** rechtstreeks met Graph — alles via onze API
- Gebruiker navigeert zelf: Accounts → klantmap → `04. Branding` → `01. Brandbook`

### 1. Entra ID-appregistratie

1. [Microsoft Entra admin center](https://entra.microsoft.com/) → **App registrations** → **New registration**
2. **Certificates & secrets** → client secret aanmaken
3. Noteer:
   - Directory (tenant) ID → `MICROSOFT_TENANT_ID`
   - Application (client) ID → `MICROSOFT_CLIENT_ID`
   - Secret value → `MICROSOFT_CLIENT_SECRET`

### 2. Application permissions

Voeg **application permissions** toe (niet delegated):

| Permission | Doel |
|------------|------|
| `Sites.Read.All` | Site/drive-items lezen |
| of `Sites.Selected` + site-toegang | Alleen specifieke site (aanbevolen productie) |

Admin consent is vereist. De backend gebruikt OAuth 2.0 client credentials.

### 3. SharePoint-IDs

| Variabele | Betekenis |
|-----------|-----------|
| `SHAREPOINT_SITE_ID` | Site-ID |
| `SHAREPOINT_DRIVE_ID` | Documentbibliotheek (drive) |
| `SHAREPOINT_ROOT_FOLDER_ID` | Startmap voor browse |

**Root folder:**

| Omgeving | Map |
|----------|-----|
| Test | `AAA - Test BRA2 Automation` |
| Productie | `RRO - Accounts` |

> `SHAREPOINT_BRANDBOOK_FOLDER_ID` is verouderd en wordt genegeerd.

### 4. Testen

```bash
npm run backend:dev
curl http://localhost:8787/api/sharepoint/items
```

In Figma: bron **SharePoint** → **Open SharePoint-mappen**.

---

## Projectstructuur

```
Plugin-BRA2-VisualGenerator/
├── src/                    # Figma plugin (sandbox + UI)
│   ├── plugin/             # Figma sandbox
│   ├── ui/                 # Plugin UI
│   ├── features/           # Brandbook + generators
│   └── services/           # PDF, API-client, SharePoint
├── backend/                # Express + Claude + SharePoint
│   └── src/
│       ├── controllers/
│       ├── services/claude/
│       ├── services/sharepoint/
│       └── validation/
├── shared/                 # Gedeelde types (plugin ↔ backend)
├── scripts/                # build.mjs, build-team.mjs
├── tests/                  # Plugin unit tests
├── dist/                   # Gebouwde plugin (code.js, ui.html)
└── manifest.json
```

Elke generator heeft een **eigen Claude-prompt en Figma-builder**. Alleen gedeelde helpers (kleuren, buttons, theme) worden hergebruikt. Brand Guide gebruikt een aparte pipeline (`frame-builder.ts`).

---

## Bekende beperkingen

- Alleen **tekst-PDF’s** — geen OCR voor scans
- Geen AI-beelden — placeholders en briefs wel
- Analyse blijft in de **pluginsessie** (geen database)
- SharePoint-download is **tijdelijk** (geen serveropslag)
- Browse/download alleen onder `SHAREPOINT_ROOT_FOLDER_ID`
- Backend moet bereikbaar zijn vanaf Figma (localhost in dev, HTTPS in productie)

---

## Troubleshooting

### Backend bereikbaar?

```text
GET https://bra2-visual-api.onrender.com/health
```

Verwacht: `{ "ok": true }`

### Plugin kan backend niet bereiken

- Controleer `manifest.json` → `networkAccess.allowedDomains` (moet backend-URL bevatten)
- Herbouw met `npm run build:team` na URL-wijziging
- Collega’s moeten de **gepubliceerde** org-plugin gebruiken, niet een oude dev-import

### Analyse duurt lang of time-out

Normaal voor brandbooks met veel pagina’s. De plugin wacht tot 6 minuten. Eerste request na Render cold start duurt extra lang.

### SharePoint werkt niet

- Alle zes Microsoft/SharePoint-vars ingevuld op de server?
- Admin consent gegeven voor Graph-permissions?
- `SHAREPOINT_ROOT_FOLDER_ID` wijst naar de juiste map?

### Claude-fouten

- `ANTHROPIC_API_KEY` geldig en ingesteld op de **server** (niet in de plugin)
- Check Render-logs voor details — fouten in de UI zijn bewust generiek

---

## Licentie & repo

- GitHub: [SandrinePr/BRA2-Plugin](https://github.com/SandrinePr/BRA2-Plugin)
- Backend productie: `https://bra2-visual-api.onrender.com`
