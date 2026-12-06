# Bodytracker

Lokale Weight-Tracking-App für iOS und Android mit Expo Router und fünf Bottom Tabs.
Der tägliche Check-in speichert Gewicht, Datum, Uhrzeit, Nüchternstatus und eine
optionale Notiz in SQLite. „Heute“ zeigt die letzte Messung, „Verlauf“ eine Liste
mit nachladbaren Einträgen. Das Dashboard zeigt Start-/Zielgewicht, Veränderung,
Fortschritt und Wochendurchschnitte. Im Ziel-Tab werden Zielgewicht und gewünschte
Wochenabnahme gespeichert; im Profil die optionale Größe für den BMI.
Der Verlauf bietet ein Diagramm mit Zeitraumwahl, Tages-/Wochen-/Monatsmitteln
und optionalem 7-Tage-Trend. Beim Check-in kann ein Progress-Foto ausgewählt oder
aufgenommen werden. „Progress“ zeigt lokal gespeicherte Fotos chronologisch mit
Datum, Gewicht und Zeitraumfilter.

## Installation und Start

Voraussetzung: Node.js 22.20+ (oder eine kompatible neuere LTS-Version), npm und
Expo Go passend zu SDK 57 auf einem Smartphone oder ein eingerichteter Emulator.

```sh
npm ci
npm start
```

QR-Code mit Expo Go öffnen; Rechner und Smartphone müssen sich erreichen können.
`npm start -- --android` öffnet Expo Go auf einem laufenden Android-Emulator.
`npm run android` erstellt und startet einen nativen Entwicklungsbuild.
`npm run ios` benötigt
macOS und den iOS-Simulator. Unter Windows lässt sich iOS über ein physisches
iPhone mit Expo Go testen. Native Builds sind lokal mit `npx expo run:android`
beziehungsweise unter macOS mit `npx expo run:ios` möglich.
Web ist in dieser Phase kein unterstütztes Ziel.

### Eigene Android-Test-App unter Windows

```powershell
npm run build:android:test
```

Das Skript nutzt das Android-SDK aus `ANDROID_HOME` oder
`%LOCALAPPDATA%\Android\Sdk` sowie Java aus `JAVA_HOME` bzw. `PATH`.
Expo erzeugt das native Projekt mit den Datenschutz-Plugins. Gradle erstellt
anschließend eine APK inklusive JavaScript und Assets unter
`dist/bodytracker-test.apk`. Beim ersten Build werden Build-Abhängigkeiten
heruntergeladen; fehlende SDK-Komponenten können eine Installation über den
Android SDK Manager erfordern. Es werden keine Gewichtsdaten oder Fotos hochgeladen.

Für lange Windows-Dateipfade lädt das Skript Ninja 1.13.2 aus dessen offiziellem
GitHub-Release nach `.tools/` und prüft die SHA-256-Prüfsumme. Ein Config-Plugin
übergibt diesen Compiler an den App-Build, ohne die gemeinsamen SDK-Werkzeuge
zu ersetzen. Windows-Unterstützung für lange Pfade muss aktiviert sein.
Gradle nutzt bis zu 4 GiB Heap und 1 GiB Metaspace bei zwei parallelen Workern.

Die APK auf das Android-Handy kopieren und dort öffnen. Falls Android danach fragt,
die Installation für den verwendeten Dateimanager erlauben. Danach Bodytracker
direkt über das App-Symbol starten; Expo Go, QR-Code und Metro sind nicht nötig.
Alternativ bei eingerichtetem USB-Debugging: `adb install -r dist/bodytracker-test.apk`.

Der lokale Android-Testbuild wurde erfolgreich erstellt. APK-Signatur,
eingebettetes JavaScript, App-ID und die kompilierten Backup-Ausschlüsse wurden
geprüft. Die APK unterstützt Android ab API 24 sowie ARM- und x86-Geräte mit
32 oder 64 Bit. Ein Installationstest auf einem echten Gerät steht noch aus.

Die App-ID lautet `de.david.bodytracker`. Die Test-App nutzt einen eigenen
Datenspeicher: Einträge aus Expo Go werden nicht automatisch übernommen.
Updates mit gleicher App-ID und Signatur behalten Daten; nicht deinstallieren,
wenn die Daten erhalten bleiben sollen. Diese APK verwendet die Testsignatur
des Expo-Templates und ist nicht für die Store-Veröffentlichung vorgesehen.

Auf dem Handy prüfen: Check-in und Foto speichern, App vollständig schließen,
im Flugmodus erneut öffnen und gespeicherte Daten kontrollieren. Anschließend
Bearbeiten/Löschen, Kamera-Berechtigung und alle Tabs prüfen. Betriebssystem-
Backup-Ausschlüsse müssen zusätzlich auf einem Testgerät geprüft werden.

## Projektstruktur

```text
src/
  app/
    _layout.tsx          SQLite-Provider, Start-/Fehlerzustand, Root-Navigation
    (tabs)/              Heute, Verlauf, Progress, Ziel, Profil
  components/            Wiederverwendbare Screen- und EmptyState-Komponenten
  domain/                UserProfile, WeightEntry, ProgressPhoto; spätere Fachlogik
  database/              SQL-Schema und versionierte, transaktionale Migrationen
  storage/               Lokale Fotodateien
  theme/                 Gemeinsame Farben
plugins/                 Native Backup-Ausschlüsse für eigene Builds
scripts/                 Prüfung der generierten Android-Konfiguration
tests/                   Datenbank-, Fachlogik- und Datenschutztests
assets/                  Lokale App-Icons aus dem Expo-Template
```

UI, Framework-unabhängige Domänentypen und SQL sind getrennt. Datenzugriffe
laufen über Repository-Module in `database/`; Berechnungen gehören nach
`domain/`. Optionales Backup kann später über einen eigenen Adapter, biometrischer
Zugriff vor Freigabe des Datenbank-/Navigationsbaums ergänzt werden.

## Libraries

- Expo SDK 57, React 19 und React Native 0.86 als mobile Laufzeit.
- Expo Router für Dateirouten und Bottom Tabs.
- `expo-sqlite` für die lokale Datenbank.
- `react-native-svg` für das lokale Verlaufsdiagramm (in Expo Go enthalten).
- Expo Image Picker, Image Manipulator, File System und Crypto für lokale
  Fotoauswahl, JPEG-Verkleinerung, Dateispeicherung und zufällige IDs.
- Safe Area Context und Screens für native Navigation und Bildschirmränder.
- Expo Vector Icons und Expo Font für lokal gebündelte Tab-Symbole.
- Expo Status Bar, Constants und Linking für Statusleiste und Router-Integration.
- Reanimated, Worklets und React DOM als SDK-kompatible Router-Peer-Abhängigkeiten.
- TypeScript im Strict Mode sowie ESLint/Expo-Konfiguration für Codeprüfungen.

Die genauen Versionen stehen in `package.json` und `package-lock.json`.

## Datenmodell und Datenschutz

`bodytracker.db` wird beim Start im lokalen SQLite-App-Verzeichnis geöffnet.
Migrationen laufen atomar mit `PRAGMA user_version`; WAL und Fremdschlüssel sind
aktiviert. Neuere unbekannte Datenbankversionen werden nicht verändert.

- `user_profiles`: ein lokales Profil, optionale Größe, Zielgewicht und Wochenziel.
- `weight_entries`: Gewicht in kg, UTC-Messzeit, lokales Messdatum, UTC-Offset,
  Nüchternstatus, optionale Notiz und Verwaltungszeitstempel. Mehrere Messungen pro
  Tag sind möglich. Startgewicht und BMI werden später abgeleitet.
- `progress_photos`: vorbereitete 1:n-Beziehung mit relativen lokalen Dateipfaden
  und Perspektive (`unspecified`, `front`, `side`, `back`). Der Check-in speichert
  zunächst ein Foto mit Perspektive `unspecified`. JPEGs liegen im privaten
  dauerhaften App-Dokumentverzeichnis unter `progress/`; keine Bilder in SQLite.
  Beim Löschen werden zugehörige Dateien über eine dauerhafte Löschwarteschlange
  bereinigt. Schema-Version 2 ergänzt diese Tabelle ohne vorhandene Daten zu ändern.

Die Anwendung enthält keine Analytics, Cloud-Synchronisation oder Übertragung
persönlicher Daten. Alle Icons sind lokal. Das lokale Config-Plugin deaktiviert
Android-App-Backup und schließt App-Daten von Cloud-Backup und Geräteübertragung
aus. Unter iOS markiert es das Dokumentverzeichnis einschließlich SQLite und
Fotos vor dem App-Start als vom Backup ausgeschlossen. Kann diese Markierung
nicht gesetzt und geprüft werden, startet die native iOS-App nicht weiter.
In Expo Go werden diese nativen Einstellungen nicht angewendet; das Profil zeigt
einen entsprechenden Hinweis. Bereits vorhandene Backups und Originalbilder in
der Mediathek werden nicht verändert. SQLite und Fotos sind derzeit nicht
zusätzlich verschlüsselt. Kein Cloud-Build nötig. Ohne eigenes Backup können
Daten bei Deinstallation oder Geräteverlust verloren gehen.

## Prüfungen

```sh
npm run typecheck
npm run lint
npm run test:database
npm test
npx expo install --check
npx expo-doctor
npx expo export --platform all
node scripts/check-native-config.cjs
```

Die Datenbanktests verwenden Nodes eingebautes SQLite (experimentelle Node-Warnung
möglich). Sie prüfen Schema, Constraints, Fremdschlüssel, Fotometadaten und Rollback.
Ein Bundle-Export prüft beide mobilen Plattformen, ersetzt aber keinen Gerätetest:
Tabs durchschalten, App neu starten und lokale SQLite-Initialisierung prüfen.

Die native Konfigurationsprüfung erzeugt ein Android-Projekt im temporären
Verzeichnis und prüft Manifest und Backup-XML. Das Workspace-Projekt bleibt
unverändert; für das Expo-Template kann ein Download nötig sein. Diese Prüfung
kompiliert keine native App. Die iOS-Anpassung wird automatisiert am Swift-Code
geprüft; ein nativer iOS-Build und Backup-/Wiederherstellungstests auf beiden
Plattformen stehen vor einer Veröffentlichung noch aus.

Stand der Einrichtung: Typecheck, Lint, automatisierte Tests, 21/21 Expo-Doctor-Checks
und Android-/iOS-Bundle-Export erfolgreich. Ein nativer Gerätetest steht aus.
`npm audit` meldet nach kompatiblen Updates noch 28 Befunde (10 moderat, 18 hoch)
in Abhängigkeiten, unter anderem Metro/Expo-Tooling und der Router-Abhängigkeit
`decode-uri-component`. Die angebotenen erzwungenen Versionswechsel passen nicht
zum SDK; vor einer Veröffentlichung erneut prüfen und kompatible Updates einspielen.

### Check-in auf dem Smartphone prüfen

1. „Heute → Gewicht eintragen“ öffnen, z. B. `82,4` eingeben und speichern.
2. Letzte Messung und Verlauf kontrollieren; auch einen älteren Eintrag erfassen.
3. Expo Go vollständig schließen und dasselbe Projekt wieder öffnen. Die Einträge
   müssen erhalten bleiben (App-Daten nicht löschen/Expo Go nicht deinstallieren).
4. Ungültige Eingaben wie `0` oder `31.02.2026` prüfen: keine Speicherung.

Datum/Uhrzeit werden in Gerätezeit vorbelegt und können bearbeitet werden.
Gewichte erlauben Komma oder Punkt und maximal zwei Nachkommastellen (größer 0,
maximal 1.000 kg); Notizen maximal 1.000 Zeichen. Mehrere Messungen pro Tag bleiben
möglich. Doppeltippen während des Speicherns wird abgefangen. Tests prüfen
zusätzlich Validierung, Sortierung, gebundene SQL-Parameter und Persistenz nach
erneutem Öffnen einer echten SQLite-Datei; der Gerätetest bleibt manuell.

### Dashboard, Ziel und BMI

- Aktuelles/Startgewicht: chronologisch letzte/erste Messung; nachgetragene
  Messungen werden entsprechend berücksichtigt. Veränderung = aktuell minus Start.
- Fortschritt für Abnahmeziele: `(Start − aktuell) / (Start − Ziel)`, auf 0–100 %
  begrenzt. Bei erreichtem/unterschrittenem Ziel 100 %, ohne Basis keine Prozentzahl.
- Wochenmittel: heute und sechs Tage davor, verglichen mit den sieben Tagen davor.
  Zuerst Tagesmittel bei mehreren Messungen, dann Mittel der vorhandenen Tage;
  fehlende Tage werden ausgelassen. Anzahl der Messtage wird angezeigt.
- Prognose: verbleibende kg / gewünschte kg pro Woche, auf volle Tage aufgerundet,
  gerechnet ab dem Datum der letzten Messung. Ausschließlich eine Schätzung;
  keine medizinische Bewertung. Ziele oberhalb des aktuellen Gewichts gelten
  bei dieser auf Abnahme ausgerichteten App bereits als erreicht.
- BMI: kg / (cm / 100)², mit der aktuellen Profilgröße auch für ältere Messungen.
  Ohne Größe keine BMI-Anzeige. Im Profil wird der aktuelle BMI farbig eingeordnet:
  unter 18,5 Untergewicht (blau), 18,5 bis unter 25 Normalgewicht (grün),
  25 bis unter 30 Übergewicht (gelb), ab 30 Adipositas (rot).
  Die Kategorie verwendet den ungerundeten Wert und wird zusätzlich als Text
  angezeigt. Grundlage ist die [WHO-Einteilung für Erwachsene](https://www.who.int/data/nutrition/nlis/info/malnutrition-in-women),
  die für Frauen und Männer identisch ist. Keine Anwendung auf Kinder/Jugendliche
  oder Schwangerschaft; keine Unterscheidung von Muskel- und Fettmasse.
- Ziel und Größe speichern, Tabs wechseln und App neu öffnen, um Persistenz und
  Aktualisierung auf dem Gerät zu prüfen. Leere Eingaben entfernen die Werte.

### Verlaufsdiagramm

„Verlauf“ unterstützt 7/30 Tage (einschließlich heute), 3/6 Kalendermonate,
ein Kalenderjahr, alles und eigene inklusive Datumsgrenzen. Bei Monatsrückblicken
wird der Tag bei Bedarf auf das Monatsende begrenzt. Eigene Daten werden erst
mit „Zeitraum anwenden“ übernommen und dürfen nicht in der Zukunft liegen.
Diagramm und Eintragsliste verwenden denselben Zeitraum.

Tagespunkte mitteln die Messungen eines Tages. Wochen (Montag–Sonntag) und Monate
mitteln die vorhandenen Tagesmittel. Randperioden enthalten nur Daten des Filters.
Der zuschaltbare Trend mittelt den jeweiligen Messtag und die sechs Kalendertage
davor – inklusive Daten vor dem Filterbeginn. Keine Nullwerte für fehlende Tage,
keine erfundenen Trendpunkte an Tagen ohne Messung. Linien verbinden vorhandene
Punkte; die Zeitachse berücksichtigt tatsächliche zeitliche Abstände.

Unter dem Diagramm lassen sich alle aggregierten Werte mit „Vorheriger/Nächster
Wert“ lesen. Bei bis zu 100 Punkten sind diese auch antippbar. Tests decken
Schaltjahre, Monatsenden, Filtergrenzen, Wochenwechsel, Tagesgewichtung und
Trendfenster ab. Auf dem Gerät: leere/einzelne Messreihen, alle Zeiträume,
eigene ungültige Daten, Gruppierung und Trend-Schalter prüfen.

### Progress-Fotos

Fotos werden erst beim Speichern des Check-ins in den dauerhaften App-Speicher
übernommen, als JPEG mit maximal 1.600 Pixeln an der langen Kante. Das Original
bleibt unverändert. Gewicht und Fotometadaten werden in einer SQLite-Transaktion
gespeichert; bei Fehlern wird die neue Fotodatei nach Möglichkeit entfernt.
Ein Prozessabbruch zwischen Dateikopie und Transaktion kann eine verwaiste lokale
Datei hinterlassen. Beim nächsten App-Start werden zuerst alle Dateiverweise aus
SQLite gelesen. Erst danach werden nicht zugeordnete JPEGs im eigenen Fotoordner
entfernt. Die Oberfläche bleibt während der Initialisierung gesperrt, damit die
Bereinigung nicht mit dem Speichern kollidiert. Andere Dateien und zugeordnete
Fotos bleiben erhalten; fehlgeschlagene Löschungen werden beim nächsten Start
erneut versucht.

Keine Uploads, Bild-URLs oder Speicherung in der öffentlichen Galerie. Kamera wird
nur auf Nutzeraktion freigegeben; die Bildauswahl nutzt den Systemdialog, keine
pauschale Freigabe der gesamten Mediathek. Mikrofonzugriff ist für eigene Builds
deaktiviert. Bereits cloudgespeicherte Originale und Betriebssystem-Backups sind
von der rein lokalen Verarbeitung durch Bodytracker getrennt.

Auf dem Gerät prüfen: Auswahl/Abbruch, verweigerte Kamera, Foto entfernen,
Check-in speichern, App neu starten, Progress-Zeitraum ändern. Eine fehlende Datei
zeigt einen Platzhalter. Vor dem Speichern kann das ausgewählte Foto entfernt
werden. Gespeicherte Fotos können im Eintragseditor entfernt/ergänzt oder direkt
in „Progress“ gelöscht werden. Mehrere Perspektiven, Before/After und Timelapse
folgen später.

### Bearbeiten und Löschen

„Bearbeiten / Löschen“ auf einer Gewichtskarte öffnet den vorausgefüllten Editor.
Gewicht, Datum/Uhrzeit, Nüchternstatus und Notiz sind änderbar. Unveränderte
Datums-/Uhrzeitfelder erhalten den ursprünglichen Zeitstempel und UTC-Offset,
auch nach einem Zeitzonenwechsel. Änderungen am Zeitpunkt gelten in Gerätezeit.
Vorhandene Fotos bleiben erhalten, sofern sie nicht explizit zur Entfernung
markiert werden; ein neues Foto kann ergänzt werden. Abbrechen verwirft Änderungen.

Gewichtsänderung, neue Fotometadaten und vorgemerkte Fotoentfernungen werden
transaktional gespeichert. Das Löschen einer Messung entfernt alle zugehörigen
Fotometadaten und merkt die Dateien in derselben Transaktion zur Löschung vor.
Die Dateien werden danach entfernt. Fehlgeschlagene Dateilöschungen bleiben in
`pending_photo_deletions` und werden beim nächsten Start/weiteren Aktionen erneut
versucht; die App zeigt hierfür einen Hinweis. Originale in der Mediathek bleiben
unberührt. Ein Foto allein zu löschen erhält den Gewichtseintrag.

Gerätetest: App nach diesem Schema-Update vollständig neu starten; Eintrag
korrigieren, abbrechen, Foto ersetzen, einzelnes Foto löschen und Testeintrag
inklusive Fotos löschen. Danach Dashboard, Diagramm, Progress und Neustart prüfen.
Endgültiges Löschen und das Speichern mit Fotoentfernung verlangen Bestätigung.

Grundlage: [Expo Router](https://docs.expo.dev/router/installation/) und
[Expo SQLite für SDK 57](https://docs.expo.dev/versions/v57.0.0/sdk/sqlite/).
