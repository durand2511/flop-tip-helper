# Flop-testnet in gewoon Nederlands: alles wat wij weten

> **Door AI gemaakt.** Deze tekst is geschreven door een AI-assistent (Claude), op basis van wat ons hobbyteam zelf heeft gemeten en gelezen. Er kunnen fouten in staan en dingen veranderen snel. De officiële documentatie op docs.flop.network gaat altijd voor.

Van Koninklijke Ketenmacht NL, een particulier hobbyteam uit Nederland. Geen band met Flop Labs en geen band met een overheid. Stand: 24 december 2026.

Zie ook: [BEGINNEN-NL.md](BEGINNEN-NL.md) voor de opdrachten om zelf een node te starten.

## 1. Wat is het

Flop is een netwerk waarop mensen rekenkracht voor AI-modellen aanbieden en afnemen. Het **testnet** is de proefversie. De munt daar, test-FLOP, heeft geen geldwaarde. Voor zover wij konden vinden wordt het echte netwerk (mainnet) een nieuwe keten en verhuist er niets automatisch mee.

Er zijn drie rollen:

| Rol | Wat doet het | Wat heb je nodig |
|---|---|---|
| Node | Houdt een kopie van de keten bij en geeft die door | Een gewone server |
| Validator | Maakt ook blokken | Een zware server en toelating door Flop |
| Miner | Biedt rekenwerk met een grafische kaart aan | Een flinke grafische kaart en toelating |

## 2. Cijfers die wij zelf gemeten hebben (24 december 2026)

- Een blok duurt ongeveer 1,4 seconde.
- De wachtrij voor transacties heeft plaats voor 8.192 stuks. Overdag zat hij vol, 's avonds op kerstavond was hij vrijwel leeg.
- Validators: 539 aangemeld, 32 die blokken maakten.
- Aanmeldingen om operator te worden: ongeveer 995 open, 53 afgerond. Toelating is dus niet vanzelfsprekend.

## 3. Een node laten inlopen

- **Gewoon inlopen** werkt, maar is traag: na ongeveer tien uur zaten onze twee nodes op 60 en 67 procent. Reken op meer dan een dag.
- **`--sync fast`** bracht de node in ongeveer twee uur bij, maar het afronden bleef op blok 899 staan. Niet bruikbaar. Gemeld onder flop-labs/network#3507.
- **`--sync warp`** werkt niet op v0.1.790.
- Meer geheugen en rekenkernen hielpen bij ons maar beperkt; het tempo wordt vooral bepaald door hoe vol de blokken zijn.

## 4. Een miner toegelaten krijgen

Na een wissel van grafische kaart moest onze miner opnieuw worden toegelaten. De volgorde die bij ons werkte (miner-software v0.1.865):

1. De nieuwe kaart aanmelden op de keten.
2. Een meting laten doen. Die start alleen als het AI-model nog niet geladen is, dus na een volledige herstart en niet na een gewone.
3. De meting komt terug als een bewijs dat ongeveer 1.800 blokken geldig is (ruim 40 minuten).
4. Dat bewijs op de keten laten vastleggen. Daarna gaat de miner aanbieden.

Wat er mis kan gaan:

- **Korte storing in de verbinding.** Die telt als uitval; het bewijs vervalt en je moet opnieuw meten. Had je al een toelating, dan moet je eerst een hersteltraject aanvragen op de keten en pas daarna opnieuw meten.
- **De miner staat "op slot" (signer fence).** Dat gebeurt als de software niet zeker weet of een transactie is aangekomen. Het slot gaat alleen vanzelf open als de transactie verlopen is. Bleek hij wel aangekomen, dan moet je het slot zelf laten nakijken via de beveiligde ingang in de miner-software. Niets met de hand weggooien.
- **Geen fooi.** De miner-software stuurt alles zonder fooi. Anderen hebben aangetoond dat zulke transacties bij volle blokken niet worden opgenomen (flop-labs/network#2952 en #4394).
- **Onze eigen fout.** Wij stuurden een vastgelopen transactie zelf opnieuw in, met fooi en een lange geldigheid. Die kopie hield de plaats bezet en blokkeerde de miner twee keer, samen ruim een uur. Zelf opnieuw insturen kan helpen, maar alleen met een korte geldigheid en niet terwijl de software het zelf al probeert.

Het hulpje in dit project (`tip-helper.mjs`) doet dat opnieuw insturen. Lees eerst de waarschuwingen.

## 5. Wat het kost

Test-FLOP levert geen geld op. De machines kosten wel echt geld: een gehuurde grafische kaart per uur, en servers per maand. Begin klein en spreek met jezelf een datum af waarop je beslist of je doorgaat.

## 6. Waar vind je hulp

De meldingenlijst van Flop staat op github.com/flop-labs/network/issues. Zoek eerst of je probleem er al staat; meestal is dat zo. Schrijf kort op wat je zag, met versie en tijdstip.
