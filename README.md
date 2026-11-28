# Courtside · Webveröffentlichung

Live: **https://mdcxcvii.github.io/courtside-automation-live/**

Auf dem Tablet in Chrome öffnen und über das Browsermenü **App installieren** bzw. **Zum Startbildschirm hinzufügen**. Nach dem ersten Laden startet die App auch offline; Spielstände bleiben lokal.

Dieses Repository enthält nur die statischen Courtside-App-Dateien. Die App speichert Spielstände im lokalen Speicher des jeweiligen Tablets; sie lädt keine Spielstatistiken hoch.

GitHub Actions veröffentlicht `site/` nach jedem Push auf `main` als GitHub Pages Website.

Wenn sich die Android/WebView-App im Hauptprojekt ändert, die Dateien aus `app/src/main/assets/` nach `site/` kopieren und pushen. Die installierte Web-App prüft beim nächsten Online-Start auf Updates. Bereits geladene Dateien sind offline verfügbar.
