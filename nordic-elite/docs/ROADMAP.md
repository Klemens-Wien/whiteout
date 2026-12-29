# Stand und nächste Schritte

„Gebaut“ heißt: Code fertig, Logik getestet, im Bild noch nicht abgenommen. Was genau offen ist, steht in [QA.md](QA.md).

| Bereich | Stand |
|---|---|
| Simulation, Regeln, neun Formate der Kombination, dazu Skispringen und Langlauf | fertig und getestet |
| Saison, Turniere, Karriere über mehrere Jahre | fertig und getestet |
| Zehn echte Orte, 15 Schanzen, zehn Rennrunden | gebaut, Daten getestet, Anlagen nach Fotos ([VENUES.md](VENUES.md)) |
| 56 echte Athleten mit Quellen | fertig, mit Wikipedia und Olympedia abgeglichen; FIS-Seiten nur als Suchauszug |
| Anzüge für 15 Nationen, Leibchen | gebaut |
| Steuerung für Touch, Tastatur, Gamepad; neun Lektionen | gebaut, Rechenmodell getestet, mit simulierten Fingern bedient, am Gerät offen |
| Neue Menüs mit lebender 3D-Szene, Galerien, Athletenansicht mit Ausrüstung, Bildschirme vor dem Bewerb, Wettkampfanzeige | gebaut, in Bildern ohne Grafikkarte in vier Bildschirmgrößen geprüft, am iPhone offen ([UI.md](UI.md)) |
| Training für Sprung und Langlauf mit Auswertung | gebaut und getestet ([TRAINING.md](TRAINING.md)) |
| Grafik in vier Qualitätsstufen | gebaut, in Bildern ohne Grafikkarte geprüft, Bildrate offen ([GRAPHICS.md](GRAPHICS.md)) |
| Ton mit Stadionsprecher | gebaut, nicht gehört |
| Online | Dienst und Oberfläche fertig, noch nirgends öffentlich in Betrieb |

## Als Nächstes

1. Auf einem iPhone spielen: Bildrate, Klang, Tastenlage, Rhythmus. Danach Grenzen der Stufe Mittel nachstellen.
2. `npm run film` auf einem Rechner mit Grafikkarte, Bilder gegen die Referenzen halten, Schwächen in [GRAPHICS.md](GRAPHICS.md) abarbeiten.
3. Schanzenmaße mit den FIS-Zertifikaten abgleichen.
4. Rechte an Athletennamen klären, falls das Spiel verkauft oder öffentlich beworben werden soll ([ASSETS.md](ASSETS.md)).
5. Klingenthal, Otepää, Lahti und Oslo ergänzen, damit der Kalender dem echten entspricht.
6. Online-Dienst auf einem Server mit HTTPS betreiben.
7. Mehr Leben: Trainer und Helfer in Bewegung, längere Zwischensequenzen, Geschichten in der Karriere.
