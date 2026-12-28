# Architektur

## Schichten

```
src/sim      Simulation: reines TypeScript, ohne DOM, React und Three.js
src/data     Regeln, Schanzen, Orte, Nationen, Athleten (nur Daten)
src/game     Ablauf eines Bewerbs, spielbare Szenen, Vorführbühne
src/render   Three.js: Orte, Athleten, Wetter, Kamera
src/ui       React: Menüs, Anzeigen, Touch-Steuerung
src/audio    Klangmischung mit Howler
src/net      Zugriff auf den Online-Dienst
src/state    Spielstand und Zustand-Store
server       Online-Dienst mit derselben Simulation
tools        Asset-Erzeugung, Balance-Messungen, Testfahrer
```

Abhängigkeiten zeigen nur nach unten: `sim` und `data` kennen keine andere Schicht.

## Simulation

- Feste Schritte: Sprung 1/120 s, Rennen 1/60 s, Rennen ohne Bild 1/10 s. Das Bild wird zwischen zwei Schritten interpoliert.
- `Competition` steuert ein Format durch Sprünge und Rennen. Spielerische und simulierte Teile lassen sich beliebig mischen.
- Eingaben werden gerastert aufgezeichnet (`replay.ts`). Aus der Aufzeichnung lassen sich Wiederholung, Geist und Server-Prüfung ableiten.
- `player` unterscheidet sich im Modell nur durch die gewählten Hilfen. Ein Test vergleicht beide Wege.

## Darstellung

- Ein `Stage` in der React-Three-Fiber-Schleife. Auf wenige Zeichenaufrufe ausgelegt: Instanzen für Wald und Publikum, zusammengefasste Geometrie, Baumbilder in der Ferne, drei Detailstufen je Athlet.
- Drei Qualitätsstufen, automatisch gewählt. Fällt die Bildrate, sinkt zuerst die Auflösung.
- Oberfläche als DOM über der Leinwand. Die Anzeigen lesen ihre Werte je Bild direkt aus der Szene, ohne React neu zu zeichnen.

## Speicher

Ein versionierter Spielstand im Browser (`state/save.ts`). `migrate` ergänzt fehlende Felder und verwirft Beschädigtes, ohne den Rest zu verlieren. Übertragung auf ein anderes Gerät per Code. Der Online-Zugang wird dabei nicht mitgegeben.

## Online-Dienst

Node ohne Framework, SQLite aus der Standardbibliothek.

- Der Browser schickt Eingaben, keine Ergebnisse. Der Server spielt sie nach und speichert seinen eigenen Wert. Mitgeschickte Zahlen werden ignoriert.
- Zugang über ein zufälliges Token, gespeichert nur als Hash. Kein Passwort, keine E-Mail.
- Begrenzte Anfragen je Adresse, begrenzte Größe, geprüfte Namen und Codes.
- Live-Rennen: Positionen laufen über einen dauerhaft offenen Antwortstrom. Sie dienen nur der Anzeige. Gewertet wird die nachgerechnete Aufzeichnung.

Grenze der Prüfung: Safari und Chrome dürfen Winkelfunktionen in der letzten Stelle verschieden runden. Der Wert des Servers kann deshalb minimal von der Anzeige abweichen. Der Server lässt nach dem Ende der Aufzeichnung 1,5 Sekunden Nachlauf im Rennen (90 Schritte) zu. Wer Eingaben von einem Programm erzeugen lässt, wird so nicht erkannt; unmögliche Ergebnisse sind ausgeschlossen.

## Entscheidungen

| Thema | Entscheidung | Grund |
|---|---|---|
| Rapier | nicht verwendet | Flug und Langlauf brauchen eigene Kraftmodelle. Eine Starrkörper-Engine brächte Ladezeit und erschwerte die Nachrechnung auf dem Server. |
| GSAP | nicht verwendet | Übergänge laufen über CSS, Bewegungen der Athleten über eigene Posen. |
| Drei, @react-three/postprocessing | nicht verwendet | Nichts davon wurde gebraucht. Die Nachbearbeitung nutzt `postprocessing` direkt. |
| WHITEOUT | nur als Anschauung | Das Repository enthält keine Lizenz. Es wurde kein Code und kein Asset übernommen. |
| Eigener Ordner | `nordic-elite/` | Der übrige Inhalt des Repositorys bleibt unberührt. |
