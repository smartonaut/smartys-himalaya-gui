/* -*- coding: utf-8 -*- */
/* Sprachumschaltung Deutsch / Englisch.
 *
 * Deutsch ist die Ausgangssprache und steht als Schluessel in der Tabelle.
 * Fehlt eine Uebersetzung, bleibt der deutsche Text stehen — es kann also
 * nie etwas leer werden.
 *
 * Grundsatz: uebersetzt wird ausschliesslich die Bedienoberflaeche. Absender,
 * Betreff, Mailinhalt und die Signatur des Nutzers werden NICHT angefasst;
 * ui() wird nur auf Bedienelemente angewandt, nie auf Mailinhalte.
 */
var HG_SPRACHE_KEY = 'hg-sprache';

function hgSprache(){
  try { return localStorage.getItem(HG_SPRACHE_KEY) === 'en' ? 'en' : 'de'; }
  catch(e){ return 'de'; }
}
function hgIstEnglisch(){ return hgSprache() === 'en'; }
function hgSpracheSetzen(code){
  try { localStorage.setItem(HG_SPRACHE_KEY, code === 'en' ? 'en' : 'de'); } catch(e){}
  location.reload();
}
function hgDatumLocale(){ return hgIstEnglisch() ? 'en-GB' : 'de-DE'; }

var HG_EN = {
  /* --- Rahmen (index.html) --- */
  'Fehler: ': 'Error: ',
  'Standardkonto': 'Default account',
  'Konten': 'Accounts',
  'Posteingang': 'Inbox',
  '+ Neu': '+ New',
  'Suchen…': 'Search…',
  'Konto wählen': 'Choose an account',
  'Signatur bearbeiten': 'Edit signature',
  'Wo läuft himalaya?': 'Where does himalaya run?',
  'lade…': 'loading…',
  'kopiert': 'copied',
  '(unbekannt)': '(unknown)',
  '(ohne Betreff)': '(no subject)',
  'gestern': 'yesterday',
  ' Uhr': '',
  'Keine Nachrichten': 'No messages',
  'Nichts gefunden': 'Nothing found',
  'Gelöscht.': 'Deleted.',
  'Nachricht löschen?': 'Delete this message?',
  'Erst ein Konto wählen': 'Choose an account first',
  'Adresse (https://…):': 'Address (https://…):',

  /* --- Einstellungen --- */
  'Die Oberfläche kann himalaya auf diesem Rechner benutzen — oder auf einem anderen, auf dem deine Postfächer eingerichtet sind.': 'The interface can use himalaya on this computer — or on another one where your mailboxes are set up.',
  'Im zweiten Fall bleiben die Zugangsdaten dort, und hier wird nur ein SSH-Zugang gebraucht.': 'In the second case the credentials stay there and only an SSH account is needed here.',
  'Auf diesem Rechner': 'On this computer',
  'Auf einem anderen Rechner (SSH)': 'On another computer (SSH)',
  'benutzer@rechner, z.B. benutzer@192.0.2.10': 'user@host, e.g. user@192.0.2.10',
  'Pfad zu himalaya dort (Standard: himalaya)': 'Path to himalaya there (default: himalaya)',
  'Der öffentliche SSH-Schlüssel dieses Rechners muss dort hinterlegt sein — sonst kommt keine Verbindung zustande.': "This computer's public SSH key must be stored there — otherwise no connection can be made.",
  'Bilder aus Mails laden': 'Load images in mails',
  'Aus: fremde Bilder bleiben gesperrt. Ein eingebundenes Zählpixel verrät dem Absender sonst, dass und wann du die Mail geöffnet hast — bei Newslettern passiert genau das.': 'Off: external images stay blocked. Otherwise an embedded tracking pixel tells the sender that and when you opened the mail — which is exactly what newsletters do.',
  'Übersetzer': 'Translator',
  'Sprache der Oberfläche': 'Interface language',
  'Deutsch': 'German',
  'Englisch': 'English',
  '— aus —': '— off —',
  'Adresse, z.B. http://127.0.0.1:11434': 'Address, e.g. http://127.0.0.1:11434',
  'Speichern und prüfen': 'Save and test',
  'prüfe…': 'checking…',
  'Gespeichert, aber keine Verbindung: ': 'Saved, but no connection: ',

  /* --- Konto einrichten --- */
  'Konto einrichten': 'Set up account',
  'Trag deine E-Mail-Adresse und das Passwort ein — die Servereinstellungen erkennt die App meist selbst. Nichts hiervon verlässt deinen Rechner.': 'Enter your email address and password — the app usually detects the server settings itself. None of this leaves your computer.',
  'E-Mail-Adresse': 'Email address',
  'Passwort': 'Password',
  'Anzeigename (optional)': 'Display name (optional)',
  'Server selbst eintragen': 'Enter server manually',
  'IMAP-Server (z.B. imap.gmx.net)': 'IMAP server (e.g. imap.gmx.net)',
  'IMAP-Port (993)': 'IMAP port (993)',
  'SMTP-Server (z.B. mail.gmx.net)': 'SMTP server (e.g. mail.gmx.net)',
  'SMTP-Port (465)': 'SMTP port (465)',
  'Konto hinzufügen': 'Add account',
  'E-Mail und Passwort sind nötig.': 'Email and password are required.',
  'prüfe Zugangsdaten…': 'checking credentials…',

  /* --- Nachrichtenansicht --- */
  'Antworten': 'Reply',
  'Antworten (A)': 'Reply (A)',
  'Weiterleiten': 'Forward',
  'Weiterleiten (W)': 'Forward (W)',
  'Gelesen': 'Read',
  'Als gelesen oder ungelesen markieren': 'Mark as read or unread',
  'Löschen': 'Delete',
  'In den Papierkorb (Entf)': 'Move to trash (Del)',
  'Übersetzen': 'Translate',
  'Nachricht übersetzen': 'Translate message',
  'Anhänge': 'Attachments',
  'Anhang ': 'Attachment ',
  'Adresse kopieren': 'Copy address',
  ' · Suche': ' · Search',

  /* --- Verfassen --- */
  'Neue Nachricht': 'New message',
  'An (mehrere mit Komma trennen)': 'To (separate addresses with commas)',
  'Cc (optional)': 'Cc (optional)',
  'Betreff': 'Subject',
  'Fett': 'Bold',
  'Kursiv': 'Italic',
  'Unterstrichen': 'Underline',
  'Durchgestrichen': 'Strikethrough',
  'Größe': 'Size',
  'klein': 'small',
  'normal': 'normal',
  'groß': 'large',
  'sehr groß': 'very large',
  'Schrift': 'Font',
  'Schriftfarbe': 'Text colour',
  'Textmarker': 'Highlight',
  'Aufzählung': 'Bulleted list',
  'Nummerierung': 'Numbered list',
  'Formatierung entfernen': 'Remove formatting',
  'Senden': 'Send',
  'sende…': 'sending…',
  'Gesendet.': 'Sent.',
  'Empfänger fehlt': 'Recipient missing',
  '----- Ursprüngliche Nachricht -----': '----- Original message -----',

  /* --- Signaturen --- */
  'Signaturen': 'Signatures',
  'Eine Signatur gilt für alle Konten einer Gruppe — die Gruppen ergeben sich aus dem Namensanfang (dekohuwelen-*, smartystech-* …).': 'One signature applies to all accounts in a group — groups are formed from the name prefix (dekohuwelen-*, smartystech-* …).',
  'Keine Konten gefunden.': 'No accounts found.',
  'Signatur gesetzt': 'Signature set',
  'keine Signatur': 'no signature',
  ' Konto: ': ' account: ',
  ' Konten: ': ' accounts: ',
  'Signatur: ': 'Signature: ',
  'Gilt für: ': 'Applies to: ',
  '. Feld leeren und speichern = keine Signatur für diese Gruppe.': '. Clear the field and save = no signature for this group.',
  'Speichern': 'Save',
  'Vorschau': 'Preview',
  'speichere…': 'saving…',
  'Gespeichert — gilt für alle Konten dieser Gruppe.': 'Saved — applies to all accounts in this group.',

  /* --- Übersetzungskasten --- */
  'Kein Text zum Übersetzen gefunden.': 'No text found to translate.',
  'übersetze…': 'translating…',
  'Der Dienst antwortet nicht.': 'The service is not responding.',
  'Übersetzung': 'Translation',
  'schließen': 'close',

  /* --- Rechtschreibpruefung und KI --- */
  'Rechtschreibung': 'Spelling',
  'Rechtschreibung prüfen': 'Check spelling',
  'Rechtschreibprüfung': 'Spelling check',
  'gründlich prüfen': 'Check thoroughly',
  'auch Grammatik und Zeichensetzung prüfen': 'also check grammar and punctuation',
  'prüfe…': 'checking…',
  'kein Vorschlag': 'no suggestion',
  'lernen': 'learn',
  'Wort künftig nicht mehr melden': 'do not report this word again',
  'Wort nicht mehr gefunden': 'Word no longer found',
  'geprüfte Wörter': 'words checked',
  'Fundstelle': 'finding',
  'Fundstellen': 'findings',
  'Die Pruefung ist nicht erreichbar.': 'The checker cannot be reached.',
  'Die Rechtschreibprüfung ist abgeschaltet — unter Einstellungen kann sie wieder angegangen werden.':
    'The spelling check is switched off — you can turn it back on under Settings.',
  'Kein Prüfwerkzeug gefunden.': 'No spell-checking tool found.',
  'Kein Wörterbuch installiert.': 'No dictionary installed.',
  'Kein Wörterbuch gefunden.': 'No dictionary found.',
  'Werkzeug: ': 'Tool: ',
  ' · Wörterbücher: ': ' · dictionaries: ',
  'gelernte Wörter': 'learned words',
  'keine': 'none',
  'Wörterbuch (offline)': 'Dictionary (offline)',
  'Wörterbuch + LanguageTool': 'Dictionary + LanguageTool',
  'nur LanguageTool': 'LanguageTool only',
  'keine Prüfung': 'no check',
  'LanguageTool-Adresse (optional)': 'LanguageTool address (optional)',
  'KI zum Umformulieren': 'AI for rewording',
  'Text mit der gewählten KI umformulieren': 'Reword the text with the chosen AI',
  'Einstellungen öffnen': 'Open settings',
  'Es ist keine KI gewählt — Unter Einstellungen kann eines der lokalen Modelle oder ein Dienst wie Claude, ChatGPT oder Gemini eingetragen werden. Ohne KI arbeitet nur die Rechtschreibprüfung.':
    'No AI is selected — under Settings you can add a local model or a service such as Claude, ChatGPT or Gemini. Without an AI only the spelling check runs.',
  'Die KI-Einstellung ist nicht erreichbar.': 'The AI settings cannot be reached.',
  'Die KI-Einstellung konnte nicht gelesen werden.': 'The AI settings could not be read.',
  'Zusatz, z.B. „bitte kürzer und ohne Fachwörter“': 'Extra instruction, e.g. “shorter and without jargon”',
  'umformulieren': 'reword',
  'die KI schreibt…': 'the AI is writing…',
  'Es steht nichts im Text.': 'There is nothing in the text.',
  'Neuer Text': 'New text',
  'erst lesen, dann übernehmen': 'read first, then apply',
  'Übernehmen': 'Apply',
  'Verwerfen': 'Discard',
  'nochmal': 'again',
  'Modelle laden': 'Load models',
  'Modelle geladen: ': 'Models loaded: ',
  'KI prüfen': 'Test AI',
  'KI wird geprüft…': 'Testing the AI…',
  'Die KI antwortet': 'The AI answers',
  'Die KI antwortet nicht': 'The AI does not answer',
  'Adresse, z.B. http://127.0.0.1:11434': 'Address, e.g. http://127.0.0.1:11434',
  'Modell, z.B. qwen3:8b': 'Model, e.g. qwen3:8b',
  'API-Schlüssel (nur wenn nötig)': 'API key (only if needed)',
  'Schlüssel gespeichert: ': 'Key saved: ',
  '— zum Behalten nichts tippen': '— leave empty to keep it',
  'kein Schlüssel nötig': 'no key needed',
  'Tonart als Voreinstellung': 'Tone as default',
  'noch nicht einsatzbereit': 'not ready yet',
  'Noch keine Adresse eingetragen — erst sie entscheidet, wohin der Text geht.': 'No address entered yet — the address is what decides where the text goes.',
  'Diese Adresse ist dein eigener Rechner oder dein Netz: der Mailtext bleibt im Haus.': 'This address is your own machine or network: the mail text stays in the house.',
  'Diese Adresse ist ausserhalb: für jede KI-Anfrage verlässt der Mailtext den Rechner.': 'This address is elsewhere: every AI request sends the mail text off this machine.',
  'Die Adresse ist dein Rechner — aber das gewählte Modell rechnet bei ollama in der Cloud.': "The address is your machine — but the chosen model computes in ollama's cloud.",
  'KI — Umformulieren und Übersetzen': 'AI — rewording and translating',
  'bleibt im Haus': 'stays at home',
  ' gelernter Wörter': ' learned words',
  ' gelernte Wörter': ' learned words',
  ' — zum Behalten nichts tippen': ' — type nothing to keep it',
  'Anzeigename ändern': 'Rename',
  'Gruppe nach oben': 'Move group up',
  'Gruppe nach unten': 'Move group down',
  'Fehler: Speichern nicht möglich': 'Error: could not save',
  'Wörterbücher': 'Dictionaries',
  'Gruppen der Mail-Liste': 'Groups in the mail list',
  'Mails nach Gruppen sortieren': 'Group the mails by sender',
  'Gruppe anlegen': 'Add group',
  'Gruppe löschen': 'Delete group',
  'Wie werden Adressen erkannt?': 'How are addresses matched?',
  'Eine Adresse genau, mit @ davor die ganze Domain: @firma.de zählt für alle bei firma.de. Die Zuordnung speichert nur dieser Rechner.': 'An exact address, or a whole domain with @ in front: @firma.de covers everyone at firma.de. This assignment is stored on this computer only.',
  'Absender einer Gruppe zuordnen': 'Assign the sender to a group',
  'Gruppe für': 'Group for',
  'Gruppe': 'Group',
  'Ohne Gruppe': 'Ungrouped',
  'Zugeordnet: ': 'Assigned: ',
  'Aus allen Gruppen genommen: ': 'Removed from all groups: ',
  'vorhanden: ': 'existing: ',
  'Diese Mail hat keine Absenderadresse': 'This mail has no sender address',
  'Dünne Linie unter jeder Mail': 'Thin line under every mail',
  'Name': 'Name',
'Modell auswählen': 'Choose a model',
'rechnet in der Cloud': 'computes in the cloud',
  'Anbieter': 'Provider',
  'Adresse': 'Address',
  'Modell': 'Model',
  'API-Schlüssel': 'API key',
  'Tonart': 'Tone',
  'Prüfen mit': 'Check with',
  'LanguageTool-Adresse': 'LanguageTool address',
  'leer = öffentlicher Dienst': 'empty = public service',
  'SSH-Ziel': 'SSH target',
  'Pfad zu himalaya': 'Path to himalaya',
  'auf diesem Rechner': 'on this computer',
  'kein Werkzeug': 'no tool',
  'ohne KI': 'no AI',
  'kein Ziel gesetzt': 'no target set',
  'geht nach außen': 'leaves this machine',
  'Modell rechnet in der Cloud': 'model computes in the cloud',
  'Wo landet mein Text?': 'Where does my text go?',
  'Wie wird geprüft?': 'How is it checked?',
  'gespeichert: ': 'stored: ',
  'nur wenn der Anbieter einen will': 'only if the provider wants one',
  'z.B. qwen3:8b': 'e.g. qwen3:8b',
  'Ohne KI wird nichts umformuliert und nichts übersetzt.': 'Without AI nothing is reworded and nothing is translated.',
  'Wie wird geprüft?': 'How is it checked?',
  'Diese eine Auswahl gilt für beides: den Umformel-Knopf im Verfassen-Fenster und das Übersetzen einer Nachricht. Ohne KI wird nicht übersetzt, die Rechtschreibprüfung arbeitet trotzdem.': 'This one choice covers both: the reword button in the compose window and translating a message. Without AI nothing is translated; the spell checker keeps working.',
  'Die Adresse entscheidet, nicht der Dienstname: 127.0.0.1, 10.x, 192.168.x und 172.16–31.x bedeuten „bleibt im Haus“, alles andere schickt den Mailtext hinaus.': 'The address decides, not the service name: 127.0.0.1, 10.x, 192.168.x and 172.16–31.x mean “stays at home”; anything else sends the mail text out.',
  'Ein Modell, das auf :cloud oder -cloud endet, rechnet bei ollama auswärts — auch wenn die Adresse dein eigener Rechner ist.': 'A model ending in :cloud or -cloud is computed remotely by ollama — even when the address is your own machine.',
  'Für Claude, ChatGPT oder Gemini zählt der Schlüssel aus dem Entwicklerkonto — das Abo auf der Webseite allein reicht nicht und wird getrennt abgerechnet. Der Schlüssel liegt nur auf diesem Rechner (Datei ki.json, nur für dich lesbar) und geht nie an die Oberfläche; er kann auch in einer Umgebungsvariable stehen:': 'For Claude, ChatGPT or Gemini you need the key from the developer account — a web subscription alone is not enough and is billed separately. The key stays on this machine only (file ki.json, readable just by you) and never reaches the interface; it may also live in an environment variable:',
  'Ein Wort wird nur gemeldet, wenn es in allen angehakten Sprachen unbekannt ist — eine deutsche Mail mit englischen Kundennamen bleibt deshalb ruhig.': 'A word is reported only when it is unknown in every checked language — a German mail with English customer names stays quiet.',
  'Die Adresse leer zu lassen (die Vorgabe) fragt den kostenlosen öffentlichen Dienst; dabei verlässt der Text der Mail den Rechner. Eine eigene Adresse hält alles im Haus, LanguageTool läuft als kleines Programm auf dem Rechner.': 'Leaving the address empty (the default) asks the free public service, and the mail text leaves this machine. Your own address keeps everything at home; LanguageTool runs as a small program on the machine.',
  'Übersetzen nach': 'Translate into',
  'Der Schlüssel liegt nur auf diesem Rechner (Datei ki.json, nur für dich lesbar) und geht nie an die Oberfläche. Er kann auch in einer Umgebungsvariable stehen: ':
    'The key stays on this computer (file ki.json, readable only by you) and is never sent to the interface. It may also come from an environment variable: '
};

/* Nach Laenge absteigend ersetzen: sonst wuerde "Konto" das laengere
   "Konten" zerschneiden. */
var HG_PAARE = Object.keys(HG_EN)
  .map(function(de){ return [de, HG_EN[de]]; })
  .sort(function(a, b){ return b[0].length - a[0].length; });

function t(text){
  if(!hgIstEnglisch()) return text;
  var s = String(text == null ? '' : text);
  return HG_EN[s] !== undefined ? HG_EN[s] : s;
}

function ui(html){
  if(!hgIstEnglisch()) return html;
  var s = String(html == null ? '' : html);
  for(var i = 0; i < HG_PAARE.length; i++){
    var de = HG_PAARE[i][0];
    if(s.indexOf(de) !== -1) s = s.split(de).join(HG_PAARE[i][1]);
  }
  return s;
}

/* Feste Texte aus index.html uebersetzen (die stehen nicht in app.js). */
function hgRahmenUebersetzen(){
  if(!hgIstEnglisch()) return;
  document.documentElement.lang = 'en';
  var kopf = document.querySelectorAll('.kopf .markentext');
  for(var i = 0; i < kopf.length; i++) kopf[i].textContent = t('Konten');
  var liste = document.getElementById('listenkopf');
  if(liste && liste.textContent.trim() === 'Posteingang') liste.textContent = 'Inbox';
  var neu = document.querySelectorAll('.kopf .neu');
  for(var j = 0; j < neu.length; j++){
    if(neu[j].textContent.trim() === '+ Neu') neu[j].textContent = '+ New';
  }
  var suche = document.getElementById('suche');
  if(suche) suche.placeholder = t('Suchen…');
  var titel = document.querySelectorAll('[title]');
  for(var k = 0; k < titel.length; k++){
    var tt = titel[k].getAttribute('title');
    if(HG_EN[tt]) titel[k].setAttribute('title', HG_EN[tt]);
  }
}

document.addEventListener('DOMContentLoaded', hgRahmenUebersetzen);
