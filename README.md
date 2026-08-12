# BRA2 Visual Generator

Figma-plugin + lokale Express-backend die een tekst-PDF brandbook uitleest (lokaal of via SharePoint), met Claude analyseert, en daaruit bewerkbare Figma-ontwerpen genereert.

## Wat werkt nu (fase 1)

- Bronkeuze: **lokale PDF** of **SharePoint**
- PDF selecteren/downloaden en tekst uitlezen (geen OCR)
- Brandbook analyseren via Claude (lokale backend)
- Brand Guide genereren
- Website Concept genereren (voorlopig alleen homepage)
- AI-homepage genereren
- Social Media genereren (Instagram 1080×1350)
- Meta Campaign genereren (display 1200×628)
- Business Card (Coming Soon)

**Nog niet:** OCR, AI-beelden, permanente kennisbank, automatische SharePoint-sync op interval, dashboard/projectbeheer.

## Projectstructuur

```
Plugin-BRA2-VisualGenerator/
├── src/                    # Figma plugin (sandbox + UI)
│   ├── plugin/             # Figma sandbox (code.ts, message handlers)
│   ├── ui/                 # Plugin UI (HTML/CSS/TS)
│   ├── features/           # Brandbook + generation UI/flows
│   ├── services/           # PDF, API-client, SharePoint-wrappers, analyse
│   ├── shared/             # Plugin↔UI message types
│   └── config.ts           # Centrale API_BASE_URL
├── backend/                # Express + Claude + SharePoint/Graph
│   └── src/
│       ├── controllers/
│       ├── services/claude/
│       ├── services/sharepoint/
│       ├── validation/
│       └── test/
├── shared/                 # Gedeelde contracts (plugin ↔ backend)
├── scripts/build.mjs       # Plugin build (esbuild)
├── tests/                  # Plugin-side unit tests
├── dist/                   # Gebouwde plugin (code.js, ui.html)
└── manifest.json
```

## Installatie

```bash
npm install
npm install --prefix backend
```

## Backend `.env`

Kopieer `backend/.env.example` naar `backend/.env` en vul in:

```env
ANTHROPIC_API_KEY=your_anthropic_api_key_here
PORT=8787
CLAUDE_MODEL=claude-sonnet-4-5
MAX_BRANDBOOK_TEXT_LENGTH=80000

MICROSOFT_TENANT_ID=
MICROSOFT_CLIENT_ID=
MICROSOFT_CLIENT_SECRET=
SHAREPOINT_SITE_ID=
SHAREPOINT_DRIVE_ID=
SHAREPOINT_ROOT_FOLDER_ID=
# SHAREPOINT_MAX_FILE_SIZE_BYTES=20971520
```

- **Anthropic-key** en **Microsoft-secrets** blijven **alleen** in de backend.
- De Figma-plugin bevat **geen** Microsoft-credentials en praat alleen met onze backend.
- Lokale PDF-upload blijft altijd beschikbaar, ook zonder SharePoint-config.

## SharePoint / Microsoft Graph setup

### 1. Entra ID-appregistratie

1. Ga naar [Microsoft Entra admin center](https://entra.microsoft.com/) → **App registrations** → **New registration**
2. Maak een app (naam vrij te kiezen)
3. Onder **Certificates & secrets** een **client secret** aanmaken
4. Noteer:
   - **Directory (tenant) ID** → `MICROSOFT_TENANT_ID`
   - **Application (client) ID** → `MICROSOFT_CLIENT_ID`
   - **Client secret value** → `MICROSOFT_CLIENT_SECRET`

### 2. Application permissions

Voeg **application permissions** toe (niet delegated), minimaal:

| Permission | Doel |
|------------|------|
| `Sites.Read.All` | Site/drive-items lezen |
| of gerichter: `Sites.Selected` + site-toegang | Alleen specifieke site (aanbevolen in productie) |

Admin consent is vereist.

De backend gebruikt **OAuth 2.0 client credentials** (`grant_type=client_credentials`, scope `https://graph.microsoft.com/.default`).

### 3. SharePoint-IDs in `.env`

Bepaal (via Graph Explorer of Graph API):

| Variabele | Betekenis |
|-----------|-----------|
| `SHAREPOINT_SITE_ID` | Site-ID (context; drive/folder zijn leidend voor browse/download) |
| `SHAREPOINT_DRIVE_ID` | Documentbibliotheek (drive) |
| `SHAREPOINT_ROOT_FOLDER_ID` | Startmap voor navigatie. **Tijdens test:** item-ID van **AAA - Test BRA2 Automation**. **Productie later:** alleen deze waarde wisselen naar **RRO - Accounts**. Nooit echte klantmappen als testroot gebruiken. |

`SHAREPOINT_BRANDBOOK_FOLDER_ID` is verouderd en wordt **niet** stilzwijgend gebruikt.

De gebruiker navigeert zelf: Accounts → klantmap → `04. Branding` → `01. Brandbook` → PDF. Er is geen automatische mapherkenning.

### 4. Verbinding testen

1. Vul `.env` volledig in
2. `npm run backend:dev`
3. `GET http://localhost:8787/api/sharepoint/items` (rootlisting)
4. Optioneel: `GET http://localhost:8787/api/sharepoint/items?folderId=...` voor een submap
5. In de Figma-plugin: bron **SharePoint** → **Open SharePoint-mappen**

`manifest.json` bevat **geen** Microsoft Graph-domeinen. Graph-verkeer loopt uitsluitend server-side.

## Backend starten

```bash
npm run backend:dev
```

Of: `npm run backend:start`

Standaard: `http://localhost:8787`

## Plugin builden

```bash
npm run build
```

Watch-modus: `npm run watch`

### API-base-URL (development vs productie)

De plugin gebruikt **één** centrale base-URL (`src/config.ts`), gezet tijdens de build:

| Omgeving | Waarde |
|----------|--------|
| Development (default) | `http://localhost:8787` |
| Productie | zet `API_BASE_URL` vóór `npm run build` |

**PowerShell (productie-build):**

```powershell
$env:API_BASE_URL="https://jouw-hosted-backend.example.com"
npm run build
```

**bash:**

```bash
API_BASE_URL=https://jouw-hosted-backend.example.com npm run build
```

Voor productie moet die origin ook in `manifest.json` → `networkAccess.allowedDomains` (nu staat alleen localhost in `devAllowedDomains`).

## Plugin in Figma importeren

1. Build de plugin (`npm run build`)
2. Figma Desktop → **Plugins** → **Development** → **Import plugin from manifest…**
3. Selecteer `manifest.json` in deze repo
4. Start de backend lokaal
5. Open de plugin in een Figma-bestand

## Voor collega’s (geen developers)

Collega’s hoeven **geen** terminal, npm of lokale server te gebruiken. Dat vereist een **eenmalige** setup door IT of een developer:

### 1. Backend één keer online hosten

De plugin praat altijd met een backend (Claude + SharePoint). Die moet **centraal** draaien, bijvoorbeeld op Azure App Service, Railway of Render.

- Zet dezelfde variabelen als in `backend/.env` op de server (vooral `ANTHROPIC_API_KEY` en SharePoint).
- Controleer: `GET https://jouw-backend/health` → `{ "ok": true }`.

### 2. Team-plugin bouwen (één keer)

```powershell
$env:API_BASE_URL="https://jouw-backend.azurewebsites.net"
npm run build:team
```

Dit zet `manifest.json` → `allowedDomains` op die URL en bouwt `dist/` met de juiste API-adres.

### 3. Plugin delen in Figma

- **Aanbevolen:** publiceer als **organisatie-plugin** in jullie Figma-team (Plugins → Development → Publish).
- Collega’s installeren de plugin één keer uit jullie org — daarna werkt het direct.

### 4. Wat collega’s wél doen

1. Figma openen → plugin **BRA2 Visual Generator** starten  
2. Brandbook kiezen (lokaal PDF of SharePoint)  
3. **Brandbook analyseren** → generators gebruiken  

Geen `npm run backend:dev`, geen `.env`, geen manifest importeren.

### Fout “service niet bereikbaar”

| Wie | Actie |
|-----|--------|
| Collega | Even wachten en opnieuw proberen; anders IT pingen |
| IT / developer | Controleren of de gehoste backend draait (`/health`) |

## Development-flow

1. `npm install` (+ backend)
2. `backend/.env` instellen (Anthropic; optioneel SharePoint)
3. `npm run backend:dev`
4. `npm run watch` (of `npm run build`)
5. Plugin herladen in Figma na UI/sandbox-wijzigingen
6. Bron kiezen → PDF laden → **Brandbook analyseren** → generator-knop gebruiken

### SharePoint-flow in de plugin

1. Bron: **SharePoint**
2. **Open SharePoint-mappen** (start in `SHAREPOINT_ROOT_FOLDER_ID`, bv. RRO - Accounts)
3. Navigeer via mappen + breadcrumb / **Terug**
4. Selecteer een PDF → **Gebruik dit brandbook** (tijdelijke download via backend → pdf.js)
5. Zelfde extract-info als bij lokale upload
6. **Brandbook analyseren** (bestaande Claude-flow)

Lokale PDF-upload blijft parallel beschikbaar en ongewijzigd in gedrag.

## Beschikbare generators

| Knop | Wat gebeurt er |
|------|----------------|
| Genereer Brand Guide | Eén frame uit analyse (geen Claude) |
| Genereer Website Concept | Vast websiteconcept uit analyse (nu: homepage) |
| Genereer AI-homepage | Claude-plan → Figma-homepage |
| Genereer Social Media | Claude → Instagram-portretpost |
| Genereer Meta Campaign | Claude → display 1200×628 |
| Business Card (Coming Soon) | Nog niet beschikbaar |

## Scripts

```bash
npm run build          # Plugin builden
npm run watch          # Plugin watch
npm run typecheck      # Plugin + backend TypeScript
npm test               # Unit tests (plugin + backend)
npm run check          # typecheck + tests + plugin build
npm run backend:dev    # Backend watch
npm run backend:start  # Backend eenmalig
```

Backend apart:

```bash
npm run typecheck --prefix backend
npm test --prefix backend
```

## Handmatige eindtestchecklist (fase 1)

Voer uit met een echt tekst-PDF-brandbook in de geconfigureerde SharePoint-map. Backend draait lokaal; plugin is opnieuw gebouwd/herladen.

### A. Backend en SharePoint

- [ ] `backend/.env` bevat Anthropic + alle Microsoft/SharePoint-variabelen
- [ ] `npm run backend:dev` start zonder crash
- [ ] `GET http://localhost:8787/health` → `{ "ok": true }`
- [ ] `GET http://localhost:8787/api/sharepoint/items` → JSON met `folder` + `items` (mappen/PDF’s)
- [ ] Logs tonen geen access tokens of client secrets

### B. Plugin openen

- [ ] Plugin herladen in Figma na `npm run build`
- [ ] Bronkeuze zichtbaar: **Lokale PDF** / **SharePoint**
- [ ] Lokale PDF-selectie werkt nog (bestandsnaam, Analyse-knop)

### C. SharePoint-brandbook selecteren

- [ ] Bron **SharePoint** → **Open SharePoint-mappen** → start in RRO - Accounts
- [ ] Klantmap → 04. Branding → 01. Brandbook openen via UI
- [ ] Breadcrumb / **Terug** werken
- [ ] PDF selecteren → **Gebruik dit brandbook** → download + extract
- [ ] Zichtbaar: bestandsnaam, pagina’s, tekens, tekstpreview
- [ ] Wisselen Local ↔ SharePoint wist navigatie, selectie en analyse

### D. Analyse controleren

- [ ] **Brandbook analyseren** → extract + Claude-analyse
- [ ] Overzicht toont merknaam, kleuren, typografie, tone, enz.
- [ ] Generator-knoppen verschijnen na succes
- [ ] Bestandsnaam uit SharePoint blijft zichtbaar/bruikbaar in de sessie

### E. AI-homepage controleren

- [ ] **Genereer AI-homepage** → “wordt bedacht…” → “wordt opgebouwd in Figma…”
- [ ] Frame ~1440 breed, Auto Layout, bewerkbare tekstlagen
- [ ] Font geladen (of Inter-fallback + notitie)
- [ ] Geplaatst naast bestaande content; selectie/zoom zonder crash
- [ ] Interne notities herkenbaar (zie risico: bij AI-homepage onderaan in het page-frame)

### F. Social Media controleren

- [ ] **Genereer Social Media** → frame **1080×1350**
- [ ] Bewerkbare lagen; designframe vs. notities/wrapper gescheiden
- [ ] Fout in Social Media blokkeert latere generators niet

### G. Meta Campaign controleren

- [ ] **Genereer Meta Campaign** → frame **1200×628**
- [ ] Bewerkbare lagen; notities buiten het designframe
- [ ] Onafhankelijk van eerdere generatorresultaten

### H. Foutscenario’s controleren

- [ ] **Backend uit**: SharePoint-ophalen / analyse → NL-melding “niet bereikbaar”
- [ ] **SharePoint-config ontbreekt** (tijdelijk vars leeg): duidelijke “niet geconfigureerd”-fout
- [ ] **Lege map**: melding dat er geen submappen/PDF’s zijn
- [ ] **Te grote PDF** (boven `SHAREPOINT_MAX_FILE_SIZE_BYTES`): te-groot-melding
- [ ] **Navigatie buiten root** (handmatig verkeerde folderId): geweigerd met NL-fout
- [ ] **PDF zonder tekst**: OCR/waarschuwing; analyse niet succesvol afgerond
- [ ] **Claude API-fout** (ongeldige key): NL-fout, geen secrets in UI
- [ ] **Onbekend font**: ontwerp verschijnt met Inter-fallback + notitie
- [ ] **Generatorfout**: foutstatus voor die knop; overige generators blijven bruikbaar

## Bekende beperkingen

- Alleen **tekst-PDF’s** (embedded text); geen OCR voor scans
- Geen AI-gegenereerde beelden (placeholders / image briefs)
- Analyse blijft **binnen de pluginsessie** (geen permanente kennisbank)
- SharePoint-download is **tijdelijk**; geen opslag van bestanden/analyses op de server
- Alleen mappen/PDF’s onder `SHAREPOINT_ROOT_FOLDER_ID` (gebruiker navigeert zelf; geen auto-detectie van Branding/Brandbook)
- Alleen PDF’s downloadbaar; geen permanente serveropslag
- Eén social-formaat en één campagneformaat
- Backend moet bereikbaar zijn vanaf de plugin-UI (localhost in development)

## pdf.js-bundel

De build gebruikt **FakeWorker** (main thread): offline, geen CDN, kleinere UI dan met geïnline de worker.

**Risico / vervolgstap:** bij zeer grote PDF’s kan main-thread extractie de UI kort blokkeren. Eventueel later een lokaal worker-bestand (zonder CDN) of lazy-load van pdf.js.

## Architectuurnotities

- Centrale `API_BASE_URL` + `apiUrl()` — geen losse endpoint-URL’s
- Gedeelde typed API-client (`getJson` / `postJson` / `postBinary`)
- SharePoint/Graph alleen in de backend (token cache in memory)
- Gedeelde Claude tool-pipeline
- Gedeelde AI-generatie-orchestrator in de UI
- Typed message-handlers i.p.v. groeiende switches
