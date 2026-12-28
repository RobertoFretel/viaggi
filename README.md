# viaggi

**Pianificazione di gruppo per viaggi e vacanze** — una web app mobile-first, minimale, per organizzare tappe, documenti e partecipanti insieme ad amici. Nessuna chat, nessun feed: solo itinerario e documenti condivisi.

L'app è pensata per l'uso via browser su smartphone: header ridotti all'essenziale e comandi principali Comodi per il pollice (barra giorni fissa in fondo all'itinerario, CTA ancorati in basso).

## Screenshot

<table>
  <tr>
    <td align="center"><img src="design/screenshots/itinerario.png" width="300" alt="Itinerario: carosello tappe e selettore giorni fisso in fondo" /><br /><b>Itinerario</b></td>
    <td align="center"><img src="design/screenshots/documenti.png" width="300" alt="Documenti: toggle miei/tutti con sezioni prossimi e passati" /><br /><b>Documenti</b></td>
  </tr>
  <tr>
    <td align="center"><img src="design/screenshots/membri.png" width="300" alt="Membri: invito per username e lista partecipanti" /><br /><b>Membri</b></td>
    <td align="center"><img src="design/screenshots/impostazioni.png" width="300" alt="Impostazioni: date e durata, gestione ruoli, zona pericolosa" /><br /><b>Impostazioni</b></td>
  </tr>
</table>

La cartella `design/` contiene anche gli screenshot di riferimento (Google Stitch) usati come guida visiva durante lo sviluppo.

## Funzionalità

- **Auth e profilo**: registrazione e accesso (email + password, username univoco), foto profilo, sessione a 30 giorni.
- **Viaggi di gruppo**: crea un viaggio con destinazione, date e descrizione; ogni viaggio ha membri con ruolo `admin` o `member`.
- **Inviti**: inviti per username con accetta/rifiuta; protezione dell'ultimo amministratore (non può essere rimosso né auto-rimuoversi).
- **Itinerario a tappe**: carosello continuo di card con cover (e fallback), selettore giorni fisso in fondo con salto alla prima tappa del giorno, dettagli in bottom sheet con i biglietti dell'utente e apertura rapida.
- **Documenti di viaggio**: prenotazioni, voucher e allegati per tappa e per destinatario, con sezioni "Prossimi" e "Passati" e apertura in nuova scheda.
- **Impostazioni**: modifica date e info del viaggio, promozione/rimozione membri, eliminazione del viaggio con conferma.

## Stack tecnico

- **Runtime**: [Bun](https://bun.com) — server, bundler e test runner.
- **Backend**: [Elysia](https://elysiajs.com) montato su `/api/*`, SQLite via `bun:sqlite` + [Drizzle ORM](https://orm.drizzle.team), auth con [better-auth](https://better-auth.com) (plugin `username`), upload locali in `uploads/`.
- **Frontend**: React 19 + React Router, UI con [Astryx](https://astryx.dev) (`@astryxdesign/core`, tema `neutral`) e `@heroicons/react`.
- **TypeScript** in `strict` con `noUncheckedIndexedAccess` e `verbatimModuleSyntax`.

## Avvio rapido

Prerequisito: [Bun](https://bun.com) ≥ 1.x.

```bash
bun install        # installa le dipendenze
bun run dev        # server di sviluppo con HMR su http://localhost:3000
```

Script utili:

| Comando                 | Descrizione                                          |
| ----------------------- | ---------------------------------------------------- |
| `bun run dev`           | Server di sviluppo con hot reload                    |
| `bun run build`         | Build di produzione in `dist/`                        |
| `bun run start`         | Serve la build di produzione                          |
| `bun run typecheck`     | Type check (`bun check`)                              |
| `bunx astryx doctor`    | Verifica dell'integrazione Astryx                     |

### Variabili d'ambiente

Bun carica automaticamente i file `.env`, `.env.local` e `.env.production` dalla radice del progetto (esclusi dal repository). Tutte le variabili hanno default pensati per lo sviluppo locale.

| Variabile                   | Default                  | Descrizione                                                                 |
| --------------------------- | ------------------------ | --------------------------------------------------------------------------- |
| `HOST`                      | `0.0.0.0`                | Indirizzo di bind del server (usa `127.0.0.1` dietro un reverse proxy)        |
| `PORT`                      | `3000`                   | Porta del server                                                            |
| `DB_PATH`                   | `data/app.sqlite`        | Percorso del database SQLite (cartella creata automaticamente)               |
| `UPLOADS_DIR`               | `uploads`                | Cartella dei file caricati (creata automaticamente)                          |
| `MAX_UPLOAD_MB`             | `15`                     | Dimensione massima di un upload, lato server                                |
| `BUN_PUBLIC_MAX_UPLOAD_MB`  | `15`                     | Stesso limite lato client: va impostato **in build** per allineare i `FileInput` |
| `BETTER_AUTH_URL`           | `http://localhost:3000`  | Base URL pubblica dell'app (dominio in produzione)                           |
| `BETTER_AUTH_SECRET`        | _(solo dev)_             | Secret delle sessioni better-auth — **obbligatorio in produzione**           |

Esempio di `.env` per un deployment:

```env
HOST=127.0.0.1
PORT=3000
DB_PATH=/var/lib/viaggi/app.sqlite
UPLOADS_DIR=/var/lib/viaggi/uploads
MAX_UPLOAD_MB=25
BUN_PUBLIC_MAX_UPLOAD_MB=25
BETTER_AUTH_URL=https://viaggi.esempio.it
BETTER_AUTH_SECRET=<stringa casuale lunga, es. openssl rand -hex 32>
```

Note per il deployment:

- Con `NODE_ENV=production` il server **rifiuta di partire** se `BETTER_AUTH_SECRET` non è impostato.
- `BETTER_AUTH_URL` deve corrispondere al dominio pubblico: da lì better-auth deduce `trustedOrigins` e il flag `Secure`/`SameSite` dei cookie di sessione. Serviti dietro HTTPS.
- `data/` e `uploads/` contengono i dati viventi: monta volumi persistenti o punta `DB_PATH`/`UPLOADS_DIR` su percorsi persistenti.
- Il limite client (`BUN_PUBLIC_MAX_UPLOAD_MB`) viene inlineato dalla build: se cambi `MAX_UPLOAD_MB` sul server, rigenera la build con lo stesso valore per mantenere coerenti i controlli dei `FileInput`.

Build e avvio di produzione:

```bash
bun run build                 # include le env con prefisso BUN_PUBLIC_*
NODE_ENV=production bun run start
```

## Struttura del progetto

```
src/
  server/          Backend Elysia
    schema.ts      Tabelle Drizzle + SQL di init (createTablesSql)
    db.ts          Connessione bun:sqlite + drizzle, PRAGMA WAL/foreign_keys
    auth.ts        Istanza better-auth (drizzleAdapter, plugin username)
    storage.ts     Upload, whitelist mime, limite 15 MB, serving /uploads
    api.ts         Route /api/*: me, upload, viaggi, membri, inviti,
                   tappe, documenti (scope=mine|all)
  lib/             Tipi condivisi, client API, sessione, formattazione date
  pages/           Auth, home, profilo, nuovo viaggio
    trip/          TripShell + tab Itinerario/Documenti/Membri/Impostazioni
  components/      Marchio e header condivisi
  frontend.tsx     Entry React: theme, reset e stili Astryx
  index.ts         Server Bun: /api, /uploads, fallback SPA
design/            Screenshot di riferimento (Stitch) e screenshot app
```

## Nota sul design

Ogni schermata è costruita esclusivamente con componenti e token del design system Astryx (layout a `Stack`/`Section`/`Card`, semantica di colore e spaziatura dai token del tema `neutral`); la cartella `design/` è solo riferimento visivo.

## Licenza

Distribuito con licenza **PolyForm Noncommercial License 1.0.0** — vedi [LICENSE](LICENSE).