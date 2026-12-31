# Changelog

Alle nennenswerten Änderungen an der Smartys Himalaya GUI. Format orientiert
an [Keep a Changelog](https://keepachangelog.com/de/1.1.0/) und
[Semantic Versioning](https://semver.org/lang/de/).

## [0.8.9] — 2026-12-31

**Neu — Trennlinien einstellbar.** In den Einstellungen gibt es im Block
„Gruppen der Mail-Liste" jetzt zwei Schalter: „Mails nach Gruppen sortieren" und
„Dünne Linie unter jeder Mail". Ausgeschrieben heisst das: entweder die feine
Linie unter jeder einzelnen Mail, oder nur die gestrichelte Trennlinie zwischen
zwei Gruppen — beides zusammen war zu viel Rosterei in der Liste.

**Gefixt — Trenner bei jedem Neuladen.** Beim Umschalten des Ordners blieben die
Gruppenüberschriften der vorigen Liste stehen und wurden ein zweites Mal
gesetzt.

**Geändert — Paketabhängigkeit.** `clamav` ist nur noch *Recommends*: die
Oberflaeche prueft Anhänge, wenn ein Scanner da ist, und sagt sonst
„nicht-geprueft". Ein Mail-Programm, das einen Virenscanner erzwingt, blockiert
die Installation auf Rechnern ohne ihn (Saschas iMac blieb bei 0.4.1 haengen).

**Gefixt — Gruppen-Route.** `gruppen` hiess in `do_GET`/`do_POST` auch lokal
eine Variable; die Antwort war ein `UnboundLocalError`. Alias `mailgruppen`.

**Geändert — Instanzschutz gegen aeltere Staende.** Antwortet auf dem Port eine
Oberflaeche ohne `/api/instanz` (also ein aelterer Build), wird der Port nicht
mehr doppelt belegt: das vorhandene Fenster kommt nach vorn, und in der Konsole
steht ein klarer Hinweis statt `OSError: Address already in use`.

## [0.8.8] — 2026-12-31

**Neu — Absender-Gruppen in der Mail-Liste.** Adressen lassen sich zu Gruppen
zusammenfassen (z. B. *Kunden*, *Familie*, *Behörden*); die Liste sortiert die
Mails gruppenweise und zieht zwischen zwei Gruppen eine Trennlinie. Eintrag ist
eine Adresse genau oder mit `@` davor die ganze Domain (`@firma.de`). Anlegen in
den Einstellungen, oder direkt in der Liste über den kleinen Gruppen-Knopf in
der Mail-Zeile. Die Zuordnung liegt in `gruppen.json` auf dem jeweiligen
Rechner (0600) — himalaya und die Zugangsdaten bleiben unberührt. Über
„Mails nach Gruppen sortieren" ist das Verhalten abgeschaltet.

**Neu — Nur eine Instanz.** Startet man die Oberfläche ein zweites Mal, wird
kein zweiter Server mehr hochgezogen: das offene Fenster kommt nach vorn
(`GET /api/instanz`, `POST /api/fenster`, notfalls `wmctrl`/`xdotool`). Zwei
Instanzen auf demselben Rechner hatten sich die Postfächer zerstritten — die
Liste blieb leer.

**Geändert — himalaya-Aufrufe in einer Reihe.** Alle Zugriffe laufen jetzt
durch eine prozessübergreifende Sperre (`fcntl.flock`, Wartegrenze 90 s), damit
Desktop-Fenster (Port 8771) und Hintergrunddienst (8770) sich nicht gegenseitig
die Ordnerverwaltung zerschießen.

**Gefixt — Ollama-Modelle.** Die Modellauswahl war ein Freitextfeld mit
`datalist`; WebKitGTK zeigt dort nur Treffer mit passendem Textanfang, deshalb
war von 17 geladenen Modellen eines sichtbar. Jetzt ein echtes Auswahlfeld:
lokale Modelle zuerst, Cloud-Modelle erkennbar mit „— rechnet in der Cloud".

## [0.8.7] — 2026-12-31

**Geändert — Einstellungsformular neu gebaut.** Vorher standen bis zu zehn
absatzlange Hinweiskästen zwischen den Feldern, viele davon doppelt, und die
Felder trugen keine Beschriftung. Jetzt:

- Jeder Absatz mit Erklärtext ist ein Klappsatz (`<details>`), zugeklappt ein
  Wort lang — „Wo landet mein Text?“, „Wie wird geprüft?“, „Welcher Schlüssel?“.
- Die Aussage, ob der Mailtext das Haus verlässt, sitzt als kleines Abzeichen an
  der Überschrift und aktualisiert sich beim Tippen (Adresse, Modell, Anbieter).
- Jedes Eingabefeld hat ein Label, Anbieter und Zielsprache stehen nebeneinander,
  „Modelle laden“ und „KI prüfen“ hängen an der Modellzeile.
- `select` und `button` aussehen wie der Rest der Oberfläche (eigener Pfeil,
  gleiche Höhe, gleicher Rand) statt wie Standard-Browser Controls.
- Formularspalte gleich breit (620 px), Absätze mit Trennlinie und einheitlichem
  Abstand.

**Behoben — Häkchen ohne Text.** Beim Sprachenblock der Rechtschreibprüfung
fehlte das `>` nach dem `input`, wodurch „Deutsch/Englisch/Französisch" als
Attribut im Tag landete: zwei nackte Häkchen, kein Wort dazu. Jetzt mit
Gruppenüberschrift „Wörterbücher", und ein Klick auf den Text schaltet mit.

**Behoben — Speichern hat verstellt.** `ki.speichern()` setzte Adresse und
Modell auf die Anbieter-Vorgabe, auch wenn der Anbieter gar nicht gewechselt
war; ein Speichern mit leerem Modellfeld radieren dabei das gemerkte Modell.
Passiert jetzt nur noch bei einem echten Wechsel. Ebenso wird ein Feldwert, der
wie die Maske aussieht (`sk-ab…wxyz`), nicht als neuer API-Schlüssel gespeichert.

## [0.8.6] — 2026-12-31
### Geaendert
- Die zweite KI-Auswahl ist weg. Der Abschnitt „Uebersetzer“ hatte eigenen Dienst,
  eigene Adresse und eigenes Modell — neben der KI unten im Fenster. Jetzt gilt
  **eine** Auswahl (Einstellungen -> KI): sie umformuliert und uebersetzt.
  Zuruck bleibt nur die Zielsprache, und die steht als „Uebersetzen nach“ direkt
  unter der Tonart.
- „Ohne KI“ hebt damit auch das Uebersetzen auf; die Rechtschreibpruefung laeuft
  weiter offline. Die Ueberschrift des Blocks heisst jetzt „KI — Umformulieren und
  Uebersetzen“.
### Behoben
- Die uebersetzte Zeile nennt Zielsprache und benutzten Dienst („Übersetzung nach
  Englisch · Alibaba (Token-Plan)“), statt nur „Übersetzung“.
- Verworfen: `uebersetzer`, `uebersetzer_url`, `uebersetzer_modell` in
  verbindung.json und der ollama-Vorschlag, der sich das Uebersetzer-Modell holte.
  LibreTranslate als eigener Uebersetzungsdienst ist damit raus — wer LibreTranslate
  nutzen will, haengt es als „eigene Adresse“ (OpenAI-kompatibel) an.

## [0.8.5] — 2026-12-31
### Behoben
- Der Abschnitt „Uebersetzer“ widersprach sich: er schrieb, ollama behalte den Text
  auf dem Rechner und LibreTranslate schicke ihn weg. Entscheidend ist die **Adresse**,
  nicht der Dienstname — LibreTranslate auf 127.0.0.1 bleibt genauso im Haus wie ein
  ollama auf dem eigenen Rechner. Unter beiden Adressfeldern steht jetzt die Aussage
  zum eingetragenen Ziel, und sie aendert sich beim Tippen mit.
- Die Warnung fuer `:cloud`-Modelle (ollama rechnet dann auswaerts, obwohl die Adresse
  lokal ist) steht jetzt in derselben Zeile, statt ihr gegenueber.

## [0.8.4] — 2026-12-31
### Neu
- Zwei weitere KI-Anbieter: **Abacus AI** (ein Schluessel, ueber 140 Modelle —
  Claude, GPT, Gemini, Grok, Qwen, DeepSeek) und **Alibaba Token-Plan**
  (Qwen/GLM/DeepSeek, Abrechnung nach Tokens). Die Groessenordnungen der
  grossen Anbieter sind jetzt in den Vorschlagslisten der Modelle enthalten;
  „Modelle laden“ zeigt ohnehin, was der eigene Schluessel freischaltet.
- Die Modelliste des neuen Anbieters erscheint von selbst, sobald man im
  Dropdown umstellt.
### Behoben
- Der API-Schluessel liegt **pro Anbieter** in ki.json. Vorher teilten sich alle
  Anbieter ein Feld: nach einem Wechsel nahm die Einstellung den Schluessel des
  alten Anbieters mit und jede Anfrage lief auf „Unauthorized“. Alte Dateien
  werden beim ersten Lesen eingeordnet.
- Fehlermeldungen der Anbieter kommen auf Deutsch und mit Rat: 401/403
  (Schluessel passt nicht, ein Abo ist kein API-Schluessel), 404 (Modellname),
  429 (Pause oder Guthaben), 402 (kein Guthaben), 5xx (Providerstoerung). Der
  Text des Dienstes wird angehaengt, wenn er mehr sagt.
- Warnung, wenn das gewaehlte ollama-Modell auf `:cloud` oder `-cloud` endet:
  ein solches Modell laeuft nicht auf dem eigenen Rechner.

## [0.8.3] — 2026-12-31
### Behoben
- „Wörterbuch + LanguageTool" ließ LanguageTool schon bei jeder Tipp-Pause
  übers Netz fragen. Jetzt läuft live nur das Wörterbuch, LanguageTool erst auf
  den Knopfdruck „gründlich prüfen" — es wird also nicht halbfertiger Text
  verschickt.
- Ein Anbieter ohne eingetragenes Modell brach die Umformulierung. Jetzt wird
  in dieser Reihenfolge geholfen: das Modell aus der Übersetzung, das größte
  lokal geladene, das erste lokale Modell. Cloud-Modelle werden nicht von
  selbst genommen.
- Die Anweisung an das Modell verbot jetzt erfundene Platzhalter und neue
  Anreden; Modelle setzten sonst gern ein `{KUNDE}` in die Grußformel.

## [0.8.2] — 2026-12-31

Schwerpunkt: schreiben ohne Fremdhilfe. Rechtschreibpruefung und ein
Umformulieren-Knopf im Verfassen-Fenster, dazu die Wahl der KI.

### Neu

- **Rechtschreibpruefung** (`smartys_mail/rechtschreibung.py`). Prueft beim
  Tipfen, unterstreicht wellig wie im Textverarbeitungsprogramm und bietet
  die Vorschlaege unter dem Text an. Ein Wort gilt erst als Fehler, wenn es in
  allen angehakten Sprachen unbekannt ist — deutsche Mails mit englischen
  Kundennamen bleiben ruhig. Zahlen, Betraege, Links, Dateinamen, Zitate und
  die Signatur werden uebersprungen. Arbeitet mit dem, was da ist
  (`enchant-2`, sonst `hunspell`, sonst `aspell`); kein zusaetzliches Python-Paket.
- **LanguageTool optional dazu** fuer Grammatik und Zeichensetzung. Knopf
  „gruendlich pruefen". Adresse frei waehlbar: leer = oeffentlicher Dienst
  (dabei verlaesst der Text den Rechner), eingetragen = eigene Installation.
- **Wort lernen / vergessen** — eigene Wortliste neben der himalaya-Einstellung.
- **KI zum Umformulieren** (`smartys_mail/ki.py`). Waehlbar: ollama, LM Studio,
  ChatGPT, Claude, Gemini, OpenRouter, eigene Adresse — oder ganz ohne KI, dann
  arbeitet nur die Rechtschreibpruefung. Sechs Tonarten (glaetten, freundlich,
  sachlich, kurz, formell, „du") plus freie Zusatzanweisung. Ergebnis kommt
  erst in eine Vorher/Nachher-Ansicht, uebernommen wird per Knopfdruck;
  Signatur und Zitate bleiben unangetastet.
- **API-Schluessel nur auf dem Rechner** (`ki.json`, Rechte 0600) oder aus der
  Umgebungsvariable. An die Oberflaeche gehen ausschliesslich „gesetzt" und die
  letzten vier Zeichen.
- **Knopfe in der Werkzeugleiste** („Rechtschreibung", „KI") und zwei
  Abschnitte in den Einstellungen, inklusive Modell-Auswahl aus der Liste des
  Dienstes und einem Testknopf.

### Geaendert

- Konten lassen sich per Zugriff sortieren; die Reihenfolge bleibt
  gespeichert und ist auch mit den Pfeiltasten zu erreichen.
- `spellcheck` am Editor aus: das eingebaute Webkit-Nachschlagen wuerde ein
  zweites, anderes Bild von der Mail malen.

## [0.8.1] — 2026-11-21

### Geaendert

- **clamav ist Paketabhaengigkeit** (`Depends`/`Requires`). apt und rpm holen
  den Scanner nur, wenn er noch fehlt — ohne ihn wuerden Anhaenge ungeprueft
  ausgeliefert. `clamav-daemon` steht als Empfehlung daneben.
- **Daemon bevorzugt, mit `--stream`.** Der Daemon laeuft als Benutzer
  `clamav` und darf Dateien im Heimatverzeichnis nicht oeffnen: er meldete
  „File path check failure: Permission denied" — mit Rueckgabewert 0. Jetzt
  liest `clamdscan --stream` die Datei selbst und schickt den Inhalt ueber
  den Socket.
- **Fehler nicht mehr als „sauber" verkauft.** Der Rueckgabewert allein
  genuegt nicht (siehe oben); geprueft werden jetzt `FOUND` und `ERROR` in
  der Ausgabe, alles Unklare gilt als `nicht-geprueft`.
- Der Kopf der Antwort nennt das Werkzeug (`X-Virenscan-Werkzeug`).
- `postinst` prueft, was vorhanden ist, startet den Daemon bei Bedarf und
  schreibt den Pruefstand ins Installationsprotokoll.

## [0.8.0] — 2026-11-21

Schwerpunkt: Anhaenge. Sie waren nicht anklickbar, weil der Download den
falschen Teil holte.

### Behoben

- **Anhaenge luden den falschen Teil.** `attachment download` erwartet die
  MIME-Teilposition, die `attachment list` als `id` meldet (1-basiert und mit
  Luecken, etwa 1, 5, 9) — uebergeben wurde die Position in der Liste (0, 1, 2).
  Jetzt wird die `id` durchgereicht.
- Anhaenge stehen als Zeilen mit Symbol, Name, Groesse und Knoepfen; vorher
  liefen die Links ohne Trennung aneinander.

### Neu

- **Vorschaufenster** fuer PDF, Bilder und Text: eigener Rahmen ueber der
  Oberflaeche, mit „Im Browser oeffnen" und „Herunterladen". Word und anderes,
  was der Browser nicht darstellen kann, wird weiterhin nur geladen.
- **Virenpruefung vor der Auslieferung.** Jeder Anhang laeuft durch clamav
  (clamdscan, sonst clamscan); bei einem Fund antwortet der Endpunkt mit 403
  statt der Datei und die Oberflaeche zeigt den Grund. Der Pruefstand steht
  im Kopf der Antwort (`X-Virenscan`) und im Vorschaufenster. Fehlt der
  Scanner, sagt die Oberflaeche das statt still auszuliefern.

## [0.7.1] — 2026-11-21

### Behoben

- **Logo fehlte in der installierten Fassung.** Die Suche nach dem Bild kannte
  nur `assets/icons` neben dem Modul; im Paket liegen die Icons unter
  `/usr/share/icons/hicolor/...`, also antwortete `/icon.png` mit 404 und die
  Kopfzeile blieb leer. Jetzt prueft `pfade.logo_pfad()` beide Orte (und die
  `.ico`-Fassung).

## [0.7.0] — 2026-11-21

### Neu

- **Konto auf- und zuklappen:** ein Klick oeffnet das Konto mit seinen Ordnern,
  ein zweiter Klick auf dasselbe Konto schliesst es wieder (Ordner zu, Liste
  leer, rechts der Hinweis „Konto waehlen"). Mit vielen Konten liess sich die
  aufgeklappte Liste sonst nicht wieder verkuerzen.

## [0.6.0] — 2026-11-21

Schwerpunkt: die Reihenfolge der Gruppen bestimmt der Nutzer.

### Neu

- **Gruppen verschieben** — mit den Pfeilen rechts an der Ueberschrift oder
  durch Ziehen der Ueberschrift auf eine andere Gruppe. Die Reihenfolge wird
  in `konten.json` im Einstellordner abgelegt und gilt beim naechsten Start
  weiter.
- Eine Gruppe, die in der gespeicherten Reihenfolge noch nicht vorkommt (etwa
  nach einer neuen Domain), haengt hinten an, statt zu verschwinden.

## [0.5.0] — 2026-11-21

Schwerpunkt: die Kontenleiste. Mit 32 Postfaechern war eine alphabetische Liste
technischer Kontonamen nicht mehr benutzbar.

### Neu

- **Konten sind gruppiert.** Ueberschrift mit Trennlinie je Gruppe, abgeleitet
  aus der Adressdomain — neue Konten landen automatisch richtig, nichts zu
  pflegen: `dekojuwelen.de` → Dekojuwelen, `smartys.tech` und `smarty.tips` →
  Smartys Tech, `sk-ft.de` und `sk-smarty.de` → Job / SK, alles andere → Privat.
- **Anzeigename und Adresse stehen in der Leiste.** Oben der Name, darunter
  klein die Adresse — sie sagt, wer wirklich schreibt.
- **Konten lassen sich umbenennen.** Stift rechts in der Zeile, Enter speichert,
  Escape bricht ab. Geaendert wird nur `display-name` in der `config.toml`
  (mit Sicherung daneben); der Kontoname als Schluessel bleibt unangetastet,
  damit Signatur-Gruppen und Mailbox-Aliase gueltig bleiben.
- Innerhalb einer Gruppe steht das Standardkonto oben, danach alphabetisch nach
  Anzeigename.

### Behoben

- Der Stern fuer das Standardkonto hing zwischen Name und Adresse statt auf der
  Namenszeile.

## [0.4.1] — 2026-11-01

Schwerpunkt: Gelesen-Markierung reparieren.

### Behoben

- **Gelesene Mails sprangen nach einem Kontowechsel zurück auf ungelesen.**
  Die Oberfläche rief `himalaya flag add ... seen <id>` auf — himalaya 2.x
  verlangt das Flag aber als Option (`--flag seen`). Jeder Aufruf scheiterte
  stillschweigend, die Mail blieb serverseitig ungelesen und erschien nach dem
  Neuladen wieder mit Punkt.
- **Der Knopf „Gelesen" konnte nur lesen, nie ungelesen machen.** Er schickte
  keinen Zielzustand, der Server probierte „add", was bei IMAP auf ein bereits
  gesetztes Flag folgenlos bleibt (idempotent) — der „remove"-Zweig war damit
  unerreichbar. Jetzt schickt die Oberfläche den Zielzustand (`gelesen: true`
  oder `false`), und der Server setzt genau diesen.
- **Nur an `\Seen` erkennbar, ob eine Mail gelesen ist.** Die Liste stufte
  jede Mail mit *irgendeinem* Flag als gelesen ein; eine markierte, aber
  ungelesene Nachricht (`\Flagged` ohne `\Seen`) erschien dadurch falsch.

## [0.4.0] — 2026-10-26

Schwerpunkt: Schreiben und Lesen in fremden Sprachen.

### Neu

- **Oberfläche auf Deutsch und Englisch.** Umschaltbar im Zahnrad unter
  „Sprache der Oberfläche“; die Wahl bleibt gespeichert. Übersetzt wird nur
  die Bedienung — Absender, Betreff, Mailinhalt und Signaturen bleiben
  unangetastet.
- **Rechtschreibprüfung beim Verfassen.** Betreff und Textfeld prüfen mit,
  falsch geschriebene Wörter werden unterstrichen. Im Fenster-Programm wird
  die Prüfung von WebKitGTK ausdrücklich eingeschaltet (braucht
  `hunspell-de` bzw. `hunspell-en`); unter Windows prüft WebView2 von selbst.
  Die Adressfelder sind bewusst ausgenommen.
- **Übersetzer.** In der Nachrichtenansicht gibt es einen Knopf „⇄ Übersetzen“.
  Zwei Wege, beide ohne Zusatzpakete:
  * **ollama** — lokales Sprachmodell, der Text bleibt auf dem Rechner,
  * **LibreTranslate** — selbst betriebener oder fremder Dienst.
  Einzustellen im Zahnrad oben links unter „Übersetzer“.

### Behoben

- Ohne eingerichteten Übersetzer kommt ein verständlicher Hinweis statt einer
  Fehlermeldung aus dem Nichts.
- Sehr lange Nachrichten werden bei 12.000 Zeichen gekürzt, mit Hinweis im
  Ergebnis — statt in eine Zeitüberschreitung zu laufen.

## [0.3.1] — 2026-10-26

Schwerpunkt: Löschen schlug bei manchen Anbietern fehl.

### Behoben

- **„Löschen" scheiterte mit „Destination mailbox does not exist".** himalaya
  verschiebt beim Löschen in den in seiner Konfiguration hinterlegten
  Papierkorb. Heißt der Ordner auf dem Server anders (z. B. `Deleted Items`
  statt `Trash`), blieb die Mail liegen und die Oberfläche zeigte nur den
  rohen Fehlertext.
  Jetzt löst die GUI den Papierkorb selbst auf: zuerst der Alias aus der
  Konfiguration, danach die üblichen Schreibweisen (`Deleted Items`,
  `Papierkorb`, `Trash`, `Gelöschte Elemente`, `Deleted Messages`,
  `INBOX.Trash`, `Deleted`). Findet sich keiner, kommt ein verständlicher
  Hinweis auf `mailbox.alias.trash` statt des Rohfehlers.
- Betrifft Fenster- und Web-Variante gleichermaßen (gemeinsamer Code).

## [0.3.0] — 2026-10-26

Schwerpunkt: Die HTML-Anzeige war zwar da, aber unbrauchbar.

### Behoben

- **HTML-Mails wurden nur als schmaler Streifen angezeigt.** Der Rahmen konnte
  seine Höhe nicht messen (`sandbox` ohne `allow-same-origin` gibt
  `contentDocument` nicht heraus), also blieb er bei den 180 px aus dem
  Stylesheet. Jetzt feste Höhe von 72 % der Fensterhöhe mit eigenem
  Scrollbalken — die automatische Nachmessung war unzuverlässig (3.829 px für
  269 Zeichen Text) und ist wieder entfernt.
- Die Einstellung stand auf `ssh` mit dem eigenen Rechner als Ziel, sodass
  himalaya per SSH auf sich selbst aufgerufen wurde. Jetzt `lokal`.

### Neu

- **Schalter „Bilder aus Mails laden"** in den Einstellungen (Zahnrad neben
  „Konten"). Standard: aus. Der Hinweis darunter erklärt den Grund.
- **HTML-Beispielmail im Demo-Modus.** Ohne sie ließ sich die HTML-Anzeige
  gar nicht prüfen — der Demo-Bestand hatte nur reine Textmails.

---

## [0.2.0] — 2026-10-25

Schwerpunkt: Mails werden so angezeigt, wie sie gedacht sind.

### Neu

- **HTML-Mails werden korrekt dargestellt.** Bisher kam nur der reine
  Text-Teil an — Tabellen, Hervorhebungen, Formatierungen und Links fehlten.
  Jetzt wird die vollständige Nachricht geholt (`--raw`) und der HTML-Teil
  angezeigt, in einem eigenen Rahmen mit eigener Schrift und Zeilenhöhe.
- **Links in Mails sind klickbar** und öffnen im Standardbrowser, nicht im
  Programmfenster.
- **Betreff und Absender lesbar.** Bei vollständig geholten Mails kommen sie
  kodiert an (`=?UTF-8?B?…`); das wird aufgelöst.
- **Fernbetrieb:** Die Oberfläche kann den Dienst eines anderen Rechners
  anzeigen, ohne dort etwas zu installieren. Einstellung über
  `SMARTYS_MAIL_REMOTE`; ohne diese Variable startet wie bisher ein eigener
  Server.

### Sicherheit

- **Skripte in Mails werden entfernt**, bevor sie den Rahmen erreichen —
  zusätzlich zum `sandbox`-Modus, der ohne `allow-scripts` läuft.
- **Externe Bilder sind blockiert.** Ein geladenes Zählpixel verrät dem
  Absender, dass und wann die Mail geöffnet wurde. Das betrifft vor allem
  Newsletter. Eingebettete Bilder werden weiterhin angezeigt.
- Formulare und Passwortfelder aus Mails werden nicht mitgerendert.

### Behoben

- Der Text-Teil einer Mail wurde aus dem HTML erzeugt, wenn ein
  `text/plain`-Teil vorhanden war — Ergebnis waren bis zu 49.000 Zeichen
  statt der tatsächlichen 7.400.
- Die Oberfläche zeigt HTML und Text nie doppelt untereinander.

### Hinweis

Bilder aus Newslettern bleiben durch die Sicherheitsregel leer. Ein
Umschalter „Bilder laden" pro Mail ist vorgesehen, aber noch nicht gebaut.

---

## [0.1.0] — 2026-10-12

Erste veröffentlichte Fassung.

### Neu

- Fenster-Variante (GTK/WebKit, unter Windows Edge WebView2) und
  Web-Oberfläche auf Port 8770 aus einer Codebasis
- Postfachliste mit Absender, Betreff, Zeitangabe in Stufen (heute, gestern,
  Wochentag, Datum), Ordner-Anzeigenamen auf Deutsch
- Mailansicht mit Metadaten, Anhängen und Antworten/Weiterleiten
- Verfassen mit Signaturgruppen
- Konten anlegen mit Anbieter-Erkennung
- Einrichtungsassistent beim ersten Start
- Demo-Modus mit Beispieldaten
- Logo und Fenstersymbol in allen Größen, Eintrag im Anwendungsmenü
