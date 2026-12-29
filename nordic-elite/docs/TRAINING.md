# Training

Stand: 29. Dezember 2026. Zu finden unter Spielen, „Training“. Springen und Laufen üben ohne Bewerb, so oft man will.

## Sprungtraining

| Einstellung | Wirkung |
|---|---|
| Ort und Schanze | alle 27 Schanzen, von HS77 in Oberwaldau bis HS235 am Kulm |
| Schwerpunkt | ganzer Sprung, nur Absprung, nur Flug, nur Landung |
| Anlauf | bis acht Luken höher oder tiefer. „Normal“ ist das Gate, von dem dieser Athlet bei Windstille zwischen K-Punkt und Hillsize landet. |
| Wind | 2 m/s Rückenwind bis 3 m/s Aufwind |
| Böen | ruhig, leicht, böig |
| Tempo | Echtzeit, 75 % oder 50 %. Die Uhr läuft langsamer, die Physik bleibt gleich. |
| Wetter | alle zehn Wetterlagen |

Bei einem einzelnen Schwerpunkt fährt oder fliegt zuerst der Trainer, ein fehlerfreier Computerspringer. Das Bild wartet kurz vor der Stelle, nach dem Tippen läuft der Sprung weiter, und die Anzeige sagt die Übergabe an.

| Schwerpunkt | Übergabe |
|---|---|
| Absprung | 2,6 s vor der Tischkante |
| Flug | 0,35 s nach dem Absprung |
| Landung | 2,4 s vor dem Aufsetzen |

Nach dem Sprung steht links die Auswertung, rechts stehen die Einstellungen für den nächsten. Im Hochformat öffnet sie „Ändern“. „Gleicher Wind“ wiederholt genau dieselben Böen, „Ansehen“ zeigt den Sprung in Zeitlupe.

### Wie die Auswertung rechnet

Es gibt keine Noten nach Gefühl. Der aufgezeichnete Sprung wird viermal neu gerechnet, jeweils übernimmt der Trainer ab einer anderen Stelle:

1. von Beginn an: Das ist die Weite eines fehlerfreien Sprungs mit diesem Athleten, diesem Gate und diesem Wind.
2. ab dem Tisch: Der Unterschied zu 1 ging im Anlauf verloren.
3. ab der Kante: Der Unterschied zu 2 ging beim Absprung verloren.
4. ab der Landung: Der Unterschied zu 3 ging im Flug verloren. Der Rest gehört zur Landung.

Dazu kommen gemessene Ursachen: Anteil der Zeit in tiefer Hocke, Zeitpunkt des Absprungs, mittlere Vorlage, seitliche Unruhe, Zeitpunkt der Landung. Alles rechnet in `src/sim/coach.ts`, die Sätze stehen in `src/ui/training/advice.ts`. Die vier Rechnungen dauerten hier zusammen 5 bis 19 ms.

Der Trainer springt fehlerfrei, aber nicht das Maximum. In den Proben lag ein Sprung am Kulm 1,5 m über seiner Weite.

**Haltung des Trainers.** Gemessen wurde das Mittel aus sechs Sprüngen je Vorlage (Können 80, leichter Wind):

| Vorlage | Ramsau K90 | Ruka K120 | Kulm K200 |
|---|---|---|---|
| 0 | 94,2 m, 143,1 P. | 133,8 m, 150,6 P. | 220,7 m, 196,5 P. |
| 0,05 | 93,9 m, 142,6 P. | 133,7 m, 150,3 P. | 221,7 m, 197,8 P. |
| 0,1 | 93,3 m, 140,6 P. | 133,1 m, 149,3 P. | 222,0 m, 198,0 P. |
| 0,2 | 91,9 m, 137,8 P. | 130,8 m, 144,2 P. | 220,0 m, 194,3 P. |
| 0,3 | 89,6 m, 132,3 P. | 127,1 m, 137,0 P. | 214,8 m, 187,8 P. |

Der Trainer springt mit 0,04.

## Langlauftraining

Geübt wird die ganze Runde oder ein Abschnitt, an jedem Ort auf Renn- und Stadionrunde. Ein Abschnitt beginnt mit dem Tempo, das derselbe Athlet dort im Rennen hätte, und endet am Beginn des nächsten.

| Einstellung | Wirkung |
|---|---|
| Gegner | eigene beste Fahrt als Geist, ein Läufer der Weltklasse, oder allein |
| Beine | frisch oder „müde wie im Finale“: 40 % Reserve, Ermüdung 0,45 |

Danach stehen Zeit, Drittelzeiten im Vergleich zur Bestzeit, Schnitt, Spitze, Ausdauer und Anteil der Einsätze im Takt da. „Computer“ ist die Zeit desselben Athleten ohne Spieler. Bestzeiten gelten je Abschnitt, Wetter, Beinen und Athlet und nur für Läufe ohne Weltklasseläufer, weil dessen Windschatten hilft.

## Trainingsbuch

Weiten der letzten 40 Sprünge je Schanze gegen K-Punkt und Hillsize, der mittlere Verlust je Teil des Sprungs über die letzten zehn ganzen Sprünge, dazu Listen aller Sprünge und Läufe. Gespeichert werden die letzten 240 Sprünge, 120 Läufe und 16 Geister. Eine Runde von drei Minuten braucht als Geist 20 kB.

## Verbindung zum übrigen Spiel

- Drei ganze Sprünge des Karriereathleten machen das Training dieser Karrierewoche um 20 % wirksamer. Das galt schon vorher, der Knopf in der Karriere führt jetzt in dieses Training.
- Schanzenrekorde zählen nur ohne zusätzliche Luken, bei höchstens 1 m/s Wind und in Echtzeit.
- „Bestenjagd“ und „Wochenaufgabe“ sind geblieben: gleicher Athlet, gleicher Wind, gleiches Gate für alle.
