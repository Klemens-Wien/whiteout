# Regeln und Quellen

Alle Werte stehen in `src/data/rules.ts` und `src/sim/judge.ts` und lassen sich dort ändern. Stand der Recherche: Dezember 2026. Die Seiten der FIS waren aus der Entwicklungsumgebung nicht direkt abrufbar; die Angaben stammen aus Suchergebnissen zu den verlinkten Seiten. Was nicht bestätigt werden konnte, ist gekennzeichnet.

## Formate

| Format | Umsetzung | Status |
|---|---|---|
| Gundersen | ein Sprung, dann Verfolgung; 1 Punkt = 4 s; 10 km Männer, 5 km Frauen | belegt [1][2] |
| Compact | feste Abstände nach Sprungrang: 0, 6, 12, 17, 22 s; Rang 34 bis 36: 85 s; ab 37: 90 s | Eckwerte belegt [3], dazwischen interpoliert |
| Massenstart | erst Langlauf, dann Sprung | Ablauf belegt [1]; 15 Punkte je Minute Rückstand ist eine Annahme |
| Elimination | 30 Athleten, ein Sprung ohne Haltungsnoten, drei Runden zu 1,5 km, 30, 20, 10; ohne Telemark −5 m, Sturz −10 m | belegt [4][5] |
| Prolog | 3 km Einzelstart alle 15 s in umgekehrter Weltcupreihung, dann ein Sprung | belegt [6]; Umrechnung in Punkte angenommen |
| Team | vier Athleten, 4 x 5 km; 1 Punkt = 1,33 s | belegt [2][7] |
| Team Sprint | zwei Athleten im Wechsel, 2 x 7,5 km | belegt [7][8] |
| Mixed Team | zwei Frauen, zwei Männer; 5, 2,5, 2,5, 5 km | Streckenlängen nicht bestätigt |
| Gundersen, zwei Sprünge | Variante des Spiels | eigene Regel |
| Skispringen, am Kulm Skifliegen | nur die Schanze: zwei Durchgänge, 40 Starter, die besten 30 springen noch einmal in umgekehrter Reihung; es zählt die Punktsumme | eigene Regel, angelehnt an das Spezialspringen |
| Langlauf | nur die Loipe: 40 Starter gemeinsam, 10 km Männer, 5 km Frauen | eigene Regel |

Die letzten zwei gehören nicht zur Nordischen Kombination. Es gibt sie nur im Schnellen Wettbewerb, unter „Spielen“ und in eigenen Turnieren, nicht im Weltcup und nicht in der Karriere.

Kurze und halbe Distanz: Die Startabstände schrumpfen im Verhältnis zur gelaufenen Strecke, damit Sprung und Rennen gleich viel zählen. Auf voller Distanz gelten die echten Abstände. Die Pausen zwischen den Eliminationsrunden sind verkürzt.

## Sprungwertung

- K-Punkt = 60 Punkte. Meterwert 2,2 (K70 bis 79), 2,0 (K80 bis 99), 1,8 (ab K100). [9][10]
- Skifliegen (Hillsize ab 185): K-Punkt = 120 Punkte, Meterwert 1,2. [13]
- Fünf Noten bis 20, höchste und niedrigste gestrichen. [9]
- Abzüge für Flug, Landung und Ausfahrt; ohne Telemark mindestens 2 Punkte je Note. Der Abzug von 7 für einen Sturz ist nicht bestätigt.
- Wind und Gate: Aufwind und längerer Anlauf kosten Punkte, Rückenwind und kürzerer Anlauf bringen welche. Die FIS bewertet Rückenwind mit dem 1,5-fachen Faktor. Das Spiel leitet beide Faktoren aus seiner eigenen Flugphysik ab, damit der Ausgleich zur Simulation passt.

## Weltcup

- Punkte: 100, 90, 80, 70, 60, 55, 52, 49, 46, 43, 40, danach fallend bis 1 für Rang 40. Rang 1 bis 11 und Rang 40 belegt [11], dazwischen nach dem Muster ergänzt.
- Teambewerbe zählen für die Nationenwertung (400, 350, 300 ...). Eigene Festlegung.

## Quellen

1. [Wikipedia: Nordic combined](https://en.wikipedia.org/wiki/Nordic_combined)
2. [NBC Olympics: Nordic combined competition format](https://www.nbcolympics.com/news/nordic-combined-101-competition-format)
3. [FIS: World Cup rules 2024/25, Männer (PDF)](https://assets.fis-ski.com/f/252177/x/417180b3d1/wcnc-m_24-25_rules_e.pdf)
4. [FIS: Elimination race, premiere in Otepää](https://www.fis-ski.com/nordic-combined/news/2026-27/nordic-combined-s-elimination-race-set-for-world-cup-premiere-in-otepaeae)
5. [Nordic Magazine: Elimination race in Otepää](https://www.nordicmag.info/en/nordic-combined-otepaa-world-cup-on-17-january-the-fis-will-trial-the-elimination-race-1214/)
6. [Nordic Magazine: Individual prologue in Lake Placid](https://www.nordicmag.info/en/nordic-combined-a-new-format-the-individual-prologue-is-set-to-make-its-debut-next-winter-at-the-world-cup-in-lake-placid-1003/)
7. [FIS: Team formats explained](https://www.fis-ski.com/nordic-combined/news/2026-27/nordic-combined-101-team-formats-explained)
8. [Wikipedia: Olympia 2026, Team Sprint](https://en.wikipedia.org/wiki/Nordic_combined_at_the_2026_Winter_Olympics_%E2%80%93_Team_large_hill/2_%C3%97_7.5_km)
9. [NBC Olympics: Ski jumping scoring](https://www.nbcolympics.com/news/ski-jumping-101-scoring)
10. [FIS: ICR Ski Jumping 2024 (PDF)](https://assets.fis-ski.com/f/252177/x/c0404a825e/icr-ski-jumping-2024_e_markedup.pdf)
11. [Wikipedia: Weltcup 2023/24](https://en.wikipedia.org/wiki/2023%E2%80%9324_FIS_Nordic_Combined_World_Cup)
12. [FIS: Committee updates 2026/27](https://www.fis-ski.com/nordic-combined/news/2026-27/nordic-combined-committee-approves-key-updates-for-2026-27)
13. [Wikipedia: Ski flying, mit Verweis auf die Wettkampfordnung der FIS](https://en.wikipedia.org/wiki/Ski_flying)
