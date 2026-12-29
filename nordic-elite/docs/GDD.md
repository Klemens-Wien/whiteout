# Game Design

## Leitidee

Ein Wettkampf der Nordischen Kombination entsteht aus zwei sehr verschiedenen Könnensproben: ein Sprung von wenigen Sekunden, in dem der Moment zählt, und ein Rennen, in dem Einteilung zählt. Beides wird gespielt, nicht nur angeschaut. Jedes Ergebnis folgt aus Physik, Athletenwerten, Bedingungen und Eingaben.

Grundsätze:

- Spieler und Gegner laufen durch dieselbe Simulation. Es gibt keinen versteckten Bonus und keinen feststehenden Sieger.
- Zufall (Böen, Tagesform, Gegnerverhalten) kommt aus einem Startwert. Gleicher Startwert und gleiche Eingaben ergeben dasselbe Ergebnis.
- Hilfen sind sichtbar und abschaltbar (Einstellungen, Steuerung).

## Skispringen

Ablauf: Balken, Ampel, Anlauf, Absprung, Flug, Landung, Ausfahrt, Wertung, Wiederholung.

| Phase | Was der Spieler tut | Was es bewirkt |
|---|---|---|
| Anlauf | bei Grün drücken und gedrückt halten, Hocke ruhig ausbalancieren | Anlaufgeschwindigkeit |
| Absprung | an der Tischkante loslassen (umstellbar auf Tippen) | Absprungimpuls; zu früh oder zu spät kostet Weite |
| Flug | Vorlage und seitliche Balance | Auftrieb gegen Widerstand; zu viel Vorlage führt zum Sturz |
| Landung | Telemark oder parallel, rechtzeitig | Haltungsnoten; knapp gesetzter Telemark ist riskant |

Wind wirkt an mehreren Stellen des Hangs auf den Flug. Die Jury wählt das Gate nach Wind, Schnee und Feld. Wertung: [RULES.md](RULES.md).

## Langlauf

Grundlage ist ein Leistungsmodell: Dauerleistung, begrenzte Reserve, Ermüdung. Steigung, Schnee, Wachs, Luft, Windschatten und Kurven bestimmen, was aus der Leistung wird.

- Jeder Druck ist ein Abstoß. Der Abstand zwischen den Abstößen bestimmt das Tempo, von „Locker“ bis „Sprint“. Über der Dauerleistung leert sich die Reserve, darunter füllt sie sich.
- Gleichmäßige Abstöße in der zur Steigung passenden Länge machen jeden Schritt wirksamer. Schnelles Hämmern kostet Kraft und bringt kein Tempo. Vergleich der drei erprobten Steuerungen: [CONTROLS.md](CONTROLS.md).
- Zu schnell in die Kurve heißt rutschen, im schlimmsten Fall stürzen. Hocke und Bremse sind Entscheidungen.
- Gegner haben eigene Stärken und Taktiken: einteilen, Windschatten suchen, am Berg angreifen, spät sprinten. Sie weichen aus, überholen und reagieren auf Angriffe.

## Wettbewerbe

Gundersen, Gundersen mit zwei Sprüngen, Compact, Massenstart, Prolog, Elimination, Team, Team Sprint, Mixed Team. Dazu zwei Bewerbe außerhalb der Kombination: Skispringen (am Kulm Skifliegen) und Langlauf. Renndistanzen in drei Längen: kurz, halb, voll. Größere Rahmen sind Weltcupsaison, Seefeld-Triple, Weltmeisterschaft und frei zusammengestellte Turniere.

Jeder Bewerb zeigt sich mit eigenem Bild, Eckdaten und Wertungsregel, bevor man ihn wählt ([UI.md](UI.md)).

## Training

Einzelne Teile eines Sprungs oder Abschnitte einer Runde beliebig oft üben, mit verstellbarem Anlauf und Wind. Die Auswertung rechnet in Metern aus, wo die Weite verloren ging. Einzelheiten: [TRAINING.md](TRAINING.md).

## Karriere

Athlet erstellen (Name, Nation, Gesicht, Haar, Statur, Verein, Nummer), dann Woche für Woche planen.

- Weg: Juniorencup, Continental Cup, Weltcup. Nationale Meisterschaften und in geraden Jahren die Weltmeisterschaft kommen dazu.
- Training: acht Bereiche, drei je Woche. Belastung erzeugt Ermüdung, Erholung bringt Form. Wiederholung desselben Bereichs bringt weniger.
- Zehn Werte beeinflussen die Simulation direkt, zum Beispiel Sprungkraft den Absprungimpuls und Ausdauer die Reserve.
- Saisonziele, langfristige Ziele, Ehrungen, Bestleistungen, Verlauf über die Jahre.
- Das Feld altert, entwickelt sich und wird jedes Jahr teilweise erneuert.

## Schauplätze

Zehn echte Weltcuporte auf gemessenem Gelände: Ruka, Trondheim, Lillehammer, Ramsau, Seefeld, Val di Fiemme, Oberstdorf, Schonach, Lake Placid und der Kulm mit seiner Flugschanze, zusammen 15 Schanzen. Jeder Ort hat eine Rennrunde auf kartierten Loipen und eine Stadionrunde. Was belegt und was ergänzt ist, steht in [VENUES.md](VENUES.md).

Dazu sechs erfundene Orte für Continental Cup, Juniorencup und nationale Bewerbe.

## Athleten

56 echte Athleten, 37 aktive und 19 ehemalige, mit Quellen. Die aktiven bilden den Kern des Weltcupfelds, die übrigen Startplätze füllen erfundene Athleten. Aussehen und Spielstärke sind auch bei echten Namen erfunden. Einzelheiten, Anzüge und Leibchen: [ATHLETES.md](ATHLETES.md).

## Online

- Ranglisten je Schanze und Strecke, Wochenaufgabe, Saisonwertung
- Geist jeder eingetragenen Leistung zum Dagegenfahren
- Freundesturnier per fünfstelligem Code
- Live-Rennen im Raum per Code
