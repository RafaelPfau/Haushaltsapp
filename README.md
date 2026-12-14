# Kochbuch-App (GitHub Pages)

Dateien: index.html, style.css, app.js, sw.js, manifest.json, icon-*.png, rezepte.json (deine 100 Rezepte), data.json (geteilter Zustand).
Optional: Ordner `Bilder/` mit deinen Rezeptbildern (gleiche Dateinamen wie in rezepte.json) mit hochladen, dann erscheinen sie automatisch.

## Einrichten
1. Neues GitHub-Repo anlegen, alle Dateien (inkl. Bilder/) in den Hauptordner hochladen.
2. Settings > Pages > Branch main, Ordner / (root) > Save. Die App liegt dann unter https://BENUTZER.github.io/REPO/
3. Token erstellen: GitHub > Settings > Developer settings > Fine-grained tokens > nur dieses Repo, Berechtigung "Contents: Read and write".
4. App auf dem iPhone in Safari öffnen > Teilen > "Zum Home-Bildschirm". Zahnrad oben rechts > Token einfügen > Speichern.
   Jeder, der Änderungen machen soll, trägt denselben (oder einen eigenen) Token einmal ein. Ohne Token kann man nur lesen.

## Wie das Teilen funktioniert
Alle Änderungen (eigene Rezepte, Plan, Einkauf, Vorrat) landen als Commit in data.json. Beim Speichern wird zuerst der neueste Stand geholt und deine Änderung darauf angewendet, so gehen Änderungen anderer nicht verloren. Alle 25 s und beim Öffnen wird neu geladen.
Hinweis: Wer den Token hat, kann in das Repo schreiben. Token nur an Leute geben, denen du vertraust.
