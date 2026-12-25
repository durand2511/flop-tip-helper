# Beginnen met een Flop-node (testnet) — Nederlandse handleiding

> **Door AI gemaakt.** Geschreven door een AI-assistent (Claude) op basis van wat ons hobbyteam zelf heeft gedaan en gemeten. Er kunnen fouten in staan.

Meer achtergrond: [UITLEG-NL.md](UITLEG-NL.md).

Onofficiële handleiding van een particulier hobbyteam (Koninklijke Ketenmacht NL). Geen band met Flop Labs of met een overheid. De officiële documentatie op docs.flop.network gaat altijd voor. Laatst nagelopen: 24 december 2026, node-versie v0.1.790.

Test-FLOP heeft geen geldwaarde. Een server kost wel echt geld.

## Wat is wat

- **Node**: een computer die een eigen kopie van de keten bijhoudt en doorgeeft. Hij heeft geen sleutels en verdient niets. Meer onafhankelijke nodes maken het netwerk sterker.
- **Validator**: een node die ook blokken mag maken. Daarvoor moet Flop je toelaten; je meldt je aan met bewijs dat je node goed draait.
- **Miner**: een machine met een grafische kaart die rekenwerk voor AI-modellen aanbiedt. Dat is een apart traject met eigen eisen; volg daarvoor de officiële handleiding.

## Wat heb je nodig

Voor een gewone node: een Linux-server met Docker, 8 rekenkernen, 16 GB geheugen en ruim 100 GB snelle schijf, en poort 30333 open.

Voor een validator vraagt Flop meer: 8 eigen fysieke kernen, 32 GB geheugen (64 aanbevolen) en minstens 1,8 TB lokale NVMe-schijf.

## Node starten

```bash
mkdir -p /opt/flop-node && cd /opt/flop-node

# 1. Ketenbestand ophalen en controleren
curl -fsSL -o chain.raw.json \
  https://github.com/flop-labs/network/releases/download/testnet/v0.1.0-early.1/flop_testnet-918abd58fb16306b.raw.json
echo "485ecb44635609ab261ea3002c3c9fdc7a5dab38caf28a86f654cadf443893be  chain.raw.json" | sha256sum -c -

# 2. Node starten (vervang JOUW-IP en JOUW-NAAM)
IMAGE=ghcr.io/flop-labs/flop-core/node-testnet:v0.1.790@sha256:c470c3ee0bf6375d3388cf5b9f686bc9436ef0d991b8d127ab668749a40cf222
docker run -d --name flop-testnet-observer --restart unless-stopped --entrypoint zkv-relay \
  -v flop-testnet-data:/data -v "$PWD/chain.raw.json:/spec/chain.raw.json:ro" \
  -p 127.0.0.1:9944:9944 -p 0.0.0.0:30333:30333 "$IMAGE" \
  --name "JOUW-NAAM" \
  --chain /spec/chain.raw.json --base-path /data \
  --listen-addr /ip4/0.0.0.0/tcp/30333 --public-addr /ip4/JOUW-IP/tcp/30333 \
  --rpc-port 9944 --rpc-external --rpc-methods safe \
  --no-prometheus --no-telemetry --no-mdns \
  --state-pruning 1000 --blocks-pruning 1000 --pool-type single-state \
  --trie-cache-size 1073741824 --db-cache 2048
```

Controleer altijd zelf of versie en controlegetallen nog overeenkomen met de officiële documentatie; die veranderen.

De beheeringang (poort 9944) staat hier alleen open voor de server zelf. Laat dat zo, tenzij je weet wat je doet.

## Kijken hoe ver hij is

```bash
docker logs --tail 5 flop-testnet-observer
```

Je ziet `best` (het nieuwste blok dat je hebt) en `finalized` (definitief afgerond). Je node is bij als beide vlak achter de keten lopen.

## Wat wij onderweg geleerd hebben

- **Inlopen duurt lang.** Bij ons haalde een gewone node na ongeveer tien uur 60 tot 67 procent, en het tempo zakt naarmate de blokken voller worden. Reken vanaf genesis op meer dan een dag.
- **Sneller: de officiële snapshot van Flop.** Flop biedt zelf een ingekorte (pruned) momentopname van de database aan, zodat je niet vanaf blok 0 hoeft te synchroniseren. Zie flop-labs/network#4038. Bij ons bracht het terugzetten daarvan de node in één keer tot vlak bij de keten; de laatste blokken syncen daarna normaal mee. Controleer wel zelf de SHA-256 van elk deel, de genesis-hash en de pruning tegen wat op die pagina staat. Zet de node eerst stil, vervang **alléén** de database-map, en laat de `network`-map (je node-sleutel en daarmee je Peer ID) ongemoeid. Zet de oude database-map opzij in plaats van hem weg te gooien, tot de node met de snapshot aantoonbaar vordert en finaliseert.
- **`--sync fast` is geen oplossing.** Daarmee stond de node in ongeveer twee uur bij, maar het afronden bleef op blok 899 staan. Zo'n node is niet bruikbaar. Gebruik liever de officiële snapshot hierboven. Zie ook de melding bij Flop: flop-labs/network#3507.
- **`--sync warp` werkt niet** op deze versie; de node stopt met "no warp sync provider configured".
- **Een naam wijzigen** kan zonder opnieuw te beginnen: verwijder de container en start hem opnieuw met hetzelfde volume (`flop-testnet-data`). De voortgang blijft bewaard.
- **Zet geen sleutels op een node.** Een gewone node heeft ze niet nodig.

## Aanmelden als validator

Aanmelden gaat via het formulier "operator application" in flop-labs/network. Flop vraagt bewijs: twee waarnemingen van je node, een herstart, weer twee waarnemingen, en een onveranderde Peer ID. Er staan veel aanmeldingen in de wachtrij; toelating is niet gegarandeerd.

## Miner

Volg de officiële handleiding. Loopt je miner vast na een wissel van hardware of een storing, kijk dan in `GUIDE.md` en `README.md` in dit project voor wat bij ons werkte.
