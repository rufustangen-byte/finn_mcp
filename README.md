# Finn søk i Claude

Søk på FINN.no og Klarna Prisguide rett fra Claude. Spør på vanlig norsk, så søker Claude for deg.

**Del denne lenken:** https://github.com/rufustangen-byte/finn_mcp

---

## Hva kan den?

| Område | Eksempel på hva du kan spørre om |
|---|---|
| FINN Torget | "Finn en brukt racersykkel under 10 000 kr i Oslo" |
| Biler | "Elbiler under 300 000 kr med under 50 000 km" |
| Båter | "Cabincruisere over 25 fot" |
| Næring (B2B) | "Brukte varebiler til salgs" |
| Fritidsbolig | "Hytter til leie i Lofoten" |
| Klarna Prisguide | "Hvor er Garmin Forerunner 965 billigst nå?" |

Du kan også lime inn en FINN-kode eller lenke og be om detaljer om annonsen.

---

## Slik legger du den til (ca. 5 minutter)

Fungerer i **Claude-appen på Mac eller Windows** (Claude Desktop). Den kjører på din egen maskin, så den virker ikke i Claude i nettleseren eller på mobil alene.

### 1. Installer Node.js

Last ned og installer **LTS-versjonen** fra https://nodejs.org. Bare klikk deg gjennom installasjonen.

### 2. Åpne konfigurasjonsfilen i Claude

I Claude-appen: **Innstillinger → Developer → Edit Config**.

Da åpnes filen `claude_desktop_config.json`.

### 3. Lim inn dette

Hvis filen er tom eller bare har `{}`, erstatt alt med:

```json
{
  "mcpServers": {
    "finn-mcp": {
      "command": "npx",
      "args": ["-y", "github:rufustangen-byte/finn_mcp"]
    }
  }
}
```

Har du allerede andre servere under `"mcpServers"`, legg bare til `"finn-mcp": { ... }`-blokken ved siden av dem (husk komma mellom).

### 4. Start Claude på nytt

Avslutt appen helt (ikke bare lukk vinduet) og åpne den igjen.

### 5. Test

Skriv i en ny chat:

> Søk på FINN etter en brukt Kona-sykkel under 8000 kr

Første gang kan det ta litt tid, fordi den lastes ned i bakgrunnen.

---

## Funker det ikke?

- **Windows:** bytt ut `"command": "npx"` med `"command": "cmd"` og sett `"args"` til `["/c", "npx", "-y", "github:rufustangen-byte/finn_mcp"]`.
- **"npx not found":** Node.js er ikke installert, eller Claude ble ikke startet på nytt etter installasjonen. Start maskinen på nytt.
- **Ser ingen FINN-verktøy:** sjekk at JSON-en er gyldig (komma og klammer), for eksempel på https://jsonlint.com.

---

## Greit å vite

- Henter offentlige sider fra FINN.no og prisguiden.no. Ingen innlogging, ingen API-nøkler.
- FINN kan endre nettsiden sin, og da kan søk slutte å virke til koden oppdateres.
- Bruk det til eget bruk og med måte. Ikke sett opp automatisk masseinnhenting.
- Sjekk alltid annonsen og prisen selv før du kjøper.

---

## Kreditering

Bygger på [viktorfa/finn_mcp](https://github.com/viktorfa/finn_mcp) av Viktor Frede Andersen (MIT-lisens).

Teknisk dokumentasjon (engelsk, inkl. CLI og Claude Code-oppsett): [DOKUMENTASJON.md](DOKUMENTASJON.md)
