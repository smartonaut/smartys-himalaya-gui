# -*- coding: utf-8 -*-
"""Rechtschreibpruefung fuer die Mail-Oberflaeche.

Zwei unabhaengige Pruefer, beide ohne KI:

1. **Woerterbuch** — `enchant-2`, `hunspell` oder `aspell`, so wie es
   Textprozessoren seit jeher machen: ein vorhandenes Programm im
   Ispell-Pipe-Modus fuettern und die Antwort lesen. Läuft vollstaendig
   offline, die Mail verlaesst den Rechner nicht. Das ist die Voreinstellung.

2. **LanguageTool** (optional) — zusaetzlich Grammatik, Zeichensetzung,
   getrennte Zusammensetzungen und Dopplungen. Entweder gegen einen eigenen
   Server (empfohlen, z. B. auf dem Heimserver oder VPS: `languagetool
   --public`) oder gegen die kostenlose oeffentliche Schnittstelle. Beim
   oeffentlichen Dienst wird der Text dorthin uebertragen — deshalb bewusst
   abschaltbar und nicht standardmaessig an.

Ein Wort gilt nur dann als falsch, wenn es in ALLEN gewaehlten Sprachen
unbekannt ist: eine deutsche Mail mit englischen Produkt- oder Kundennamen
wird dadurch nicht rot, und eine englische nicht wegen deutscher Beugung.

Bewusst nicht geprueft: reine Grossbuchstaben (BMW, FAQ, AG), Zahlen,
Betraege, Datumsangaben, Dateinamen, E-Mail-Adressen, Links, technische Namen,
Zitatzeilen ("> ...") und alles hinter der Signaturtrennzeile "-- ".

Alle Fundstellen tragen `offset` und `laenge` bezogen auf den uebergebenen
Text — die Oberflaeche kann sie deshalb exakt im Editor unterstreichen, ohne
selber raten zu muessen.
"""
import json
import os
import re
import shutil
import subprocess
import urllib.error
import urllib.parse
import urllib.request

from . import pfade

# ---------------------------------------------------------------- Grenzen

MAX_WOERTER = 500         # unique Woerter je Pruefung
MAX_ZEICHEN = 60000       # Textgrenze pro LanguageTool-Pruefung
MIN_LAENGE = 3            # kuerzere Gebilde bringen nur Rauschen
MAX_VORSCHLAEGE = 8
ZEIT_LIMIT = 45           # Sekunden je Werkzeugaufruf
LT_ZEIT_LIMIT = 25

WERKZEUGE = ("enchant-2", "enchant", "hunspell", "aspell")
LT_OEFFENTLICH = "https://api.languagetool.org/v2/check"

BUCHNAMEN = {
    "de": ("de_DE", "de_DE_frami", "de-DE", "de"),
    "en": ("en_US", "en_GB", "en-US", "en"),
    "fr": ("fr_FR", "fr"),
    "es": ("es_ES", "es"),
    "it": ("it_IT", "it"),
    "nl": ("nl_NL", "nl"),
    "pl": ("pl_PL", "pl"),
    "ru": ("ru_RU", "ru"),
    "tr": ("tr_TR", "tr"),
}
SPRACHNAMEN = {"de": "Deutsch", "en": "Englisch", "fr": "Französisch",
               "es": "Spanisch", "it": "Italienisch", "nl": "Niederländisch",
               "pl": "Polnisch", "ru": "Russisch", "tr": "Türkisch"}
LT_SPRACHEN = {"de": "de-DE", "en": "en-US", "fr": "fr", "es": "es",
               "it": "it", "nl": "nl", "pl": "pl", "ru": "ru", "tr": "tr"}
GRUNDSPRACHEN = ("de", "en")

_B = ("A-Za-zÄÖÜäöüßàáâãäçèéêëìíîñòóôõöùúûüýÿÀÂÄÇÈÉÊËÌÍÎÏÒÓÔÕÖÙÚÛÜÝŒœÆæ"
      "А-Яа-яЁё")
_WORT = re.compile(rf"[{_B}]+", re.UNICODE)

_AUSSCHLUSS = (
    re.compile(r"(?:https?://|www\.|mailto:|tel:)\S+", re.I),
    re.compile(r"[\w.+\\-]+@[\w.\-]+\.[A-Za-z]{2,}"),
    re.compile(r"\b[\w\-]+(?:\.[\w\-]+\.(?:de|com|net|org|io|eu|info|ch|at|be|nl|"
               r"uk|it|es|fr|se|no|dk|pl|cz|sk|hu|ru|tr|cn|jp|us|ca|au|tech|shop|"
               r"online|site|cloud|app|dev|xyz|edu|gov)\b)", re.I),
    re.compile(r"\b[\w\-]+\.(?:pdf|png|jpe?g|gif|webp|svg|heic|tiff|docx?|xlsx?|"
               r"pptx?|zip|rar|7z|tar|gz|csv|txt|md|xml|json|mp4|mov|avi|mkv|mp3|"
               r"wav|m4a|flac|exe|msi|deb|rpm|iso)\b", re.I),
    re.compile(r"\b[\d][\d.,\-\s]*(?:%|€|EUR|USD|CHF|GBP|ct|Cent)?\b"),
    re.compile(r"(?:€|EUR|USD|CHF|GBP)\b", re.I),
    re.compile(r"\b(?:smtp|imap|pop3|oauth|api|url|uuid|utf-?8|linux|ubuntu|"
               r"windows|macos|ios|android|iphone|ipad|webkit|gtk|qt|python|"
               r"javascript|html|css|json|toml|yaml|himalaya|smartys|whatsapp|"
               r"telegram|discord|slack|teams|zoom|skype|blender|gmail|outlook|"
               r"gmx|web\.?de|freenet|t-online)\b", re.I),
)


def wortliste_pfad():
    """Freigegebene Woerter des Nutzers, eine Zeile je Wort."""
    return os.path.join(pfade.einstellordner(), "woerterbuch.txt")


# ---------------------------------------------------------------- Werkzeug

_Z = {"werkzeug": None, "buecher": {}}


def werkzeug():
    """(name, pfad) des gefundenen Pruefprogramms, (\"\", \"\") ohne Fund."""
    if _Z["werkzeug"] is None:
        for name in WERKZEUGE:
            p = shutil.which(name)
            if p:
                _Z["werkzeug"] = (name, p)
                break
        else:
            _Z["werkzeug"] = ("", "")
    return _Z["werkzeug"]


def neu_suchen():
    """Caches verwerfen — nach installierten Paketen oder neuen Woerterbuechern."""
    _Z["werkzeug"] = None
    _Z["buecher"] = {}


def _befehl(name, bucher, personlich=True):
    """Kommandozeile im Ispell-Pipe-Modus (ein Wort pro Zeile)."""
    bucher = [b for b in bucher if b]
    liste = ",".join(bucher)
    if name in ("enchant-2", "enchant"):
        zeile = [name, "-a", "-d", liste]
        if personlich and os.path.exists(wortliste_pfad()):
            zeile += ["-p", wortliste_pfad()]
        return zeile
    if name == "hunspell":
        zeile = [name, "-a", "-d", liste, "-i", "utf-8", "-o", "utf-8"]
        if personlich and os.path.exists(wortliste_pfad()):
            zeile += ["-p", wortliste_pfad()]
        return zeile
    if name == "aspell":
        return [name, "-a", "-d", liste, "--encoding=utf-8"]
    return [name, "-a", "-d", liste]


def _buch_name(sprache):
    """Der auf diesem Rechner vorhandene Buchname fuer eine Sprache, sonst \"\"."""
    if sprache in _Z["buecher"]:
        return _Z["buecher"][sprache]
    name, pfad = werkzeug()
    gefunden = ""
    if pfad:
        for kandidat in BUCHNAMEN.get(sprache, (sprache,)):
            try:
                p = subprocess.run(_befehl(name, [kandidat], personlich=False),
                                   input="Haus\n", capture_output=True, text=True,
                                   encoding="utf-8", errors="replace",
                                   timeout=ZEIT_LIMIT)
            except Exception:  # noqa: BLE001 - Werkzeug darf hier nicht abstuerzen
                continue
            meldung = (p.stdout or "") + (p.stderr or "")
            if p.returncode != 0:
                continue
            if "can not be opened" in meldung or "No dictionary" in meldung:
                continue
            if "No word lists" in meldung or "no word lists" in meldung:
                continue
            gefunden = kandidat
            break
    _Z["buecher"][sprache] = gefunden
    return gefunden


def _antwort_lesen(ausgabe):
    """Ispell-Leitung -> {wort (wie geschrieben): [vorschlaege]} fuer falsch.

    "*"           korrekt
    "& w n o: v1, v2, ..."     falsch, mit Vorschlaegen
    "? w n o: v1, ..."         wie &, aeltere Werkzeuge
    "# w n o"                  falsch, ohne Vorschlaege

    Die Antwortzeilen nennen das gepruefte Wort selbst. Die Reihenfolge muss
    deshalb nicht zur Eingabe passen — das macht die Auswertung robust gegen
    Blankzeilen und aufgesplittete Zusammensetzungen.
    """
    fehler = {}
    for zeile in (ausgabe or "").splitlines():
        if not zeile or zeile[0] not in "&?#":
            continue
        rumpf = zeile[1:].strip()
        vorschlaege = []
        if ":" in rumpf:
            links, rechts = rumpf.split(":", 1)
            vorschlaege = [v.strip() for v in rechts.split(",") if v.strip()]
        else:
            links = rumpf
        teile = links.split()
        if teile:
            fehler.setdefault(teile[0], []).extend(vorschlaege)
    return fehler


# ---------------------------------------------------------------- Textgeruest

def _geruest(text):
    """Gleich langer Text, in dem alles Nicht-Sprachliche durch Leerzeichen steht.

    Leerzeichen statt Loeschung: so bleiben die Positionen der gefundenen
    Woerter exakt die des Originals, und die Oberflaeche kann direkt
    unterstreichen.

    Rueckgabe: (geruest, maske) — maske[i] ist True fuer Zeichen, die nicht
    geprueft werden (Zitat, Signatur, Zahlen, Links, Dateinamen, ...).
    """
    halte = []
    maske = []
    signatur = False
    for zeile in text.splitlines(keepends=True):
        if zeile.rstrip("\r\n").strip() in ("--", "-- "):
            signatur = True            # ab hier Signatur, nicht der Verfasser
        if signatur or zeile.lstrip().startswith((">", "|", "\ufffc")):
            halte.append(" " * len(zeile))
            maske.append(b"\x01" * len(zeile))
            continue
        halte.append(zeile)
        maske.append(b"\x00" * len(zeile))
    geruest = "".join(halte)
    markiert = b"".join(maske)

    def _tilgen(m):
        nonlocal markiert
        return " " * len(m.group(0))

    for muster in _AUSSCHLUSS:
        for m in muster.finditer(geruest):
            markiert = (markiert[:m.start()] + b"\x01" * (m.end() - m.start())
                        + markiert[m.end():])
        geruest = muster.sub(_tilgen, geruest)
    return geruest, markiert


def _vorkommen(text, maske=None, geruest=None):
    """[(wort, offset)] in Reihenfolge, Duplikate entfernt, Muell uebersprungen."""
    if geruest is None or maske is None:
        geruest, maske = _geruest(text)
    gelernt = {w.lower() for w in gelernte()}
    seen, out = set(), []
    for m in _WORT.finditer(geruest):
        wort = m.group(0)
        unt = wort.lower()
        if len(wort) < MIN_LAENGE or unt in gelernt or maske[m.start()]:
            continue
        if wort.isupper():                       # Abkuerzung
            continue
        if wort in seen:
            continue
        seen.add(wort)
        out.append((wort, m.start()))
        if len(out) >= MAX_WOERTER:
            break
    return out


def _liegt_in_maske(maske, offset, laenge):
    """True, wenn die Fundstelle ueberwiegend in einem nicht geprueften Teil liegt."""
    if not maske:
        return False
    ende = min(len(maske), offset + max(1, laenge))
    treff = sum(1 for i in range(offset, ende) if maske[i])
    return treff >= max(1, int((ende - offset) * 0.6))


def _passend(wort, vorschlaege):
    """Vorschlaege entstauben, an die Grossschreibung des Originals anpassen."""
    out, seen = [], set()
    for v in vorschlaege:
        v = (v or "").strip()
        if not v or " " in v or v.startswith(("-", "~", "'")):
            continue                             # Compound-Bausteine, keine Woerter
        if wort[0].isupper() and v[0].islower():
            v = v[0].upper() + v[1:]              # deutsche Substantive bleiben gross
        if v.lower() in seen or v.lower() == wort.lower():
            continue
        seen.add(v.lower())
        out.append(v)
        if len(out) >= MAX_VORSCHLAEGE:
            break
    return out


# ---------------------------------------------------------------- Pruefer

def _woerterbuch(text, sprachen, stelle=None):
    """Lokale Woerterpruefung.

    Rueckgabe: {"treffer": [...], "geprueft": n, "bucher": [...],
                "unbekannt": {wort kleingeschrieben}, "warnung": None|Text}

    "unbekannt" braucht die LanguageTool-Auswertung mit: einen Tippfehler, den
    das lokale Woerterbuch fuer korrekt haelt, lasst man besser nicht melden —
    sonst steht in jeder zweiten Mail ein falscher Fund zu einem Eigennamen.
    """
    name, pfad = werkzeug()
    leer = {"treffer": [], "geprueft": 0, "bucher": [], "unbekannt": set()}
    if not pfad:
        return dict(leer, warnung=(
            "Kein Rechtschreibwerkzeug gefunden. Eines der Pakete enchant-2, "
            "hunspell oder aspell installieren "
            "(Ubuntu: sudo apt install enchant-2 hunspell)."))
    bucher = {}
    for sprache in sprachen:
        b = _buch_name(sprache)
        if b:
            bucher[sprache] = b
    if not bucher:
        return dict(leer, warnung=(
            "Kein Woerterbuch fuer die gewaehlten Sprachen gefunden. Ubuntu: "
            "sudo apt install hunspell-de-de-frami hunspell-en-us."))

    if stelle is None:
        stelle = _vorkommen(text)
    liste = [w for w, _ in stelle]
    if not liste:
        return dict(leer, bucher=list(bucher.values()))

    pro_sprache = {}
    for sprache, buch in bucher.items():
        try:
            p = subprocess.run(_befehl(name, [buch]),
                               input="\n".join(liste) + "\n",
                               capture_output=True, text=True,
                               encoding="utf-8", errors="replace",
                               timeout=ZEIT_LIMIT)
        except Exception as e:  # noqa: BLE001
            return dict(leer, geprueft=len(liste), bucher=list(bucher.values()),
                        warnung=f"{name} antwortete nicht ({type(e).__name__}).")
        pro_sprache[sprache] = _antwort_lesen(p.stdout)

    treffer, unbekannt = [], set()
    for wort, offset in stelle:
        # Nur falsch, wenn das Wort in jeder gewaehlten Sprache fehlt.
        if not all(wort in pro or wort.lower() in pro
                   for pro in pro_sprache.values()):
            continue
        unbekannt.add(wort.lower())
        vorschlaege = []
        for pro in pro_sprache.values():
            vorschlaege += pro.get(wort) or pro.get(wort.lower()) or []
        treffer.append({"wort": wort, "offset": offset, "laenge": len(wort),
                        "vorschlaege": _passend(wort, vorschlaege),
                        "meldung": "Unbekanntes Wort", "art": "rechtschreibung"})
    return {"treffer": treffer, "geprueft": len(liste),
            "bucher": list(bucher.values()), "unbekannt": unbekannt,
            "warnung": None}


def _languagetool(text, sprachen, url):
    """LanguageTool-Pruefung (Grammatik, Zeichensetzung, Tippfehler)."""
    adresse = (url or "").strip().rstrip("/") or LT_OEFFENTLICH
    if not adresse.startswith(("http://", "https://")):
        return [], f"Adresse für LanguageTool fehlt oder ist ungültig ({adresse})."
    sprache = LT_SPRACHEN.get(sprachen[0] if sprachen else "de", "auto")
    daten = urllib.parse.urlencode({"language": sprache, "text": text[:MAX_ZEICHEN],
                                    "level": "default"}).encode("utf-8")
    anfrage = urllib.request.Request(adresse, data=daten, method="POST",
                                     headers={"User-Agent": "smartys-mail/1.0",
                                              "Content-Type":
                                              "application/x-www-form-urlencoded"})
    try:
        with urllib.request.urlopen(anfrage, timeout=LT_ZEIT_LIMIT) as antwort:
            roh = antwort.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return [], f"LanguageTool antwortete mit HTTP {e.code}."
    except urllib.error.URLError as e:
        return [], f"LanguageTool ist nicht erreichbar ({e.reason})."
    except Exception as e:  # noqa: BLE001
        return [], f"LanguageTool: {e}"
    try:
        antwort = json.loads(roh)
    except json.JSONDecodeError:
        return [], "LanguageTool antwortete ohne JSON."
    treffer = []
    for m in antwort.get("matches") or []:
        try:
            offset = int(m.get("offset") or 0)
            laenge = int(m.get("length") or 1)
        except (TypeError, ValueError):
            continue
        if offset + laenge > len(text):
            continue
        stelle = text[offset:offset + laenge]
        vorschlaege = [r.get("value", "") for r in (m.get("replacements") or [])]
        vorschlaege = [v.strip() for v in vorschlaege if v.strip()][:MAX_VORSCHLAEGE]
        treffer.append({"wort": stelle.strip() or stelle, "offset": offset,
                        "laenge": laenge, "vorschlaege": vorschlaege,
                        "meldung": (m.get("message") or m.get("shortMessage")
                                    or "Stell im Text").strip(),
                        "art": (m.get("rule") or {}).get("category", {}).get(
                            "id", "").lower() or "grammatik"})
    return treffer, None


# ---------------------------------------------------------------- API

def pruefen(text, sprachen=None, modus="buch", lt_url=""):
    """Text pruefen.

    modus: "buch" (nur Woerterbuch), "lt" (nur LanguageTool),
           "beide", "aus".
    Rueckgabe: {"treffer": [{"wort", "offset", "laenge", "vorschlaege",
              "meldung", "art"}], "geprueft": n, "werkzeug": ...,
              "sprachen": [...], "warnungen": [..]}
    Fundstellen sind nach Position sortiert; LanguageTool-Funde gewinnen,
    wenn ein Woerterbuch-Fund in ihnen liegt (sonst doppelte Markierung).
    """
    text = (text or "").replace("\r\n", "\n").replace("\r", "\n")[:MAX_ZEICHEN]
    sprachen = [s for s in (sprachen or list(GRUNDSPRACHEN)) if s in SPRACHNAMEN] \
        or list(GRUNDSPRACHEN)
    warnungen, bucher, geprueft = [], [], 0
    name = werkzeug()[0]
    geruest, maske = _geruest(text)

    lt = []
    if modus in ("lt", "beide"):
        lt, lt_warnung = _languagetool(text, sprachen, lt_url)
        if lt_warnung:
            warnungen.append(lt_warnung)
        # Was absichtlich nicht geprueft wird (Signatur, Zitat, Zahlen),
        # kann auch LanguageTool nicht melden — die Treffer bleiben aus.
        lt = [t for t in lt if not _liegt_in_maske(maske, t["offset"], t["laenge"])]

    stelle = _vorkommen(text, maske, geruest)
    buch = {}
    if modus in ("buch", "beide", "lt"):
        # "lt" braucht das Woerterbuch trotzdem: nur als Gegencheck gegen
        # Eigennamen, die LanguageTool in jeder Mail als Tippfehler meldet.
        buch = _woerterbuch(text, sprachen, stelle)
        if buch.get("warnung"):
            warnungen.append(buch["warnung"])
        bucher = buch.get("bucher") or []
        geprueft = buch.get("geprueft") or len(stelle)

    if lt and modus == "lt":
        # Einen Tippfehler-Fund, fuer den das lokale Woerterbuch das Wort kennt,
        # loescht man besser: fast immer ist es ein Eigenname (Kunde, Produkt,
        # Ort), den nur die oeffentliche LanguageTool-Statistik nicht kennt.
        unbekannt = buch.get("unbekannt") or set()
        halte = []
        for t in lt:
            if t["art"] != "typos":
                halte.append(t)
                continue
            woerter = _WORT.findall(t["wort"])
            if not woerter or any(w.lower() in unbekannt for w in woerter):
                halte.append(t)
        lt = halte

    treffer_buch = (buch.get("treffer") or []) if modus in ("buch", "beide") else []

    # Uberlappende Woerterbuch-Funde unter LT-Funden ausblenden.
    if lt and treffer_buch:
        halte = []
        for t in treffer_buch:
            versteckt = any(l["offset"] <= t["offset"]
                            and t["offset"] + t["laenge"] <= l["offset"] + l["laenge"]
                            for l in lt)
            if not versteckt:
                halte.append(t)
        treffer_buch = halte

    treffer = sorted(lt + treffer_buch, key=lambda t: (t["offset"], -t["laenge"]))
    return {"treffer": treffer, "geprueft": geprueft,
            "werkzeug": ("languagetool+" if lt else "") + (name or ""),
            "sprachen": bucher, "warnungen": warnungen}


def vorschlaege(wort, sprachen=None):
    """Korrekturvorschlaege fuer ein einzelnes Wort."""
    wort = (wort or "").strip()
    if not wort:
        return []
    for t in pruefen(wort, sprachen=sprachen).get("treffer", []):
        if t["wort"].lower() == wort.lower():
            return t["vorschlaege"]
    return []


def gelernte():
    """Die freigegebenen Woerter, sortiert."""
    p = wortliste_pfad()
    if not os.path.exists(p):
        return []
    try:
        with open(p, encoding="utf-8", errors="replace") as datei:
            inhalt = datei.read().splitlines()
    except OSError:
        return []
    worte = [z.strip() for z in inhalt
             if z.strip() and not z.startswith(("WS ", "OB ", "ST ", "TC ", "#"))]
    return sorted(set(worte), key=str.lower)


def lernen(wort):
    """Ein Wort dauerhaft freigeben. Gibt eine Fehlermeldung zurueck oder None."""
    wort = (wort or "").strip()
    if not wort or len(wort) > 64 or any(c in wort for c in "\n\t\x00"):
        return "Ungueltiges Wort."
    try:
        os.makedirs(pfade.einstellordner(), exist_ok=True)
        p = wortliste_pfad()
        if wort.lower() in {w.lower() for w in gelernte()}:
            return None
        with open(p, "a", encoding="utf-8") as datei:
            datei.write(wort + "\n")
        try:
            os.chmod(p, 0o600)
        except OSError:
            pass
    except OSError as e:
        return f"Speichern fehlgeschlagen: {e}"
    return None


def vergessen(wort):
    """Freigabe eines Wortes zuruecknehmen."""
    wort = (wort or "").strip().lower()
    p = wortliste_pfad()
    if not wort or not os.path.exists(p):
        return {"ok": False, "error": "Wort ist nicht in der Liste."}
    try:
        with open(p, encoding="utf-8", errors="replace") as datei:
            zeilen = datei.read().splitlines()
    except OSError as e:
        return {"ok": False, "error": f"Lesen fehlgeschlagen: {e}"}
    halte = [z for z in zeilen if z.strip() and z.strip().lower() != wort]
    if len(halte) == len(zeilen):
        return {"ok": False, "error": "Wort ist nicht in der Liste."}
    try:
        with open(p, "w", encoding="utf-8") as datei:
            datei.write("\n".join(halte) + ("\n" if halte else ""))
    except OSError as e:
        return {"ok": False, "error": f"Schreiben fehlgeschlagen: {e}"}
    return {"ok": True, "gelernt": len(gelernte())}


def status(sprachen=None):
    """Alles, was die Oberflaeche ueber die Pruefung wissen muss."""
    name, pfad = werkzeug()
    wunsch = [s for s in (sprachen or list(GRUNDSPRACHEN)) if s] or list(GRUNDSPRACHEN)
    aktiv = [{"kuerzel": s, "name": SPRACHNAMEN.get(s, s), "buch": b}
             for s, b in ((s, _buch_name(s)) for s in wunsch) if b]
    vorhanden = [{"kuerzel": s, "name": SPRACHNAMEN.get(s, s), "buch": b}
                 for s, b in ((s, _buch_name(s)) for s in SPRACHNAMEN) if b]
    return {"bereit": bool(pfad and aktiv), "werkzeug": name or "", "pfad": pfad or "",
            "sprachen": aktiv, "vorhandene_sprachen": vorhanden,
            "gelernt": len(gelernte()),
            "hinweis": (None if (pfad and aktiv) else
                        ("Kein Rechtschreibwerkzeug gefunden — bitte enchant-2, "
                         "hunspell oder aspell installieren.") if not pfad else
                        "Kein Woerterbuch der gewaehlten Sprachen installiert.")}


def sprachen_aus_text(text):
    """Grob erkennen, in welcher Sprache der Text ist (de/en)."""
    text = (text or "").lower()
    if not text.strip():
        return list(GRUNDSPRACHEN)
    de = len(re.findall(r"\b(?:und|oder|nicht|die|der|das|bitte|gru|grü|mit|von|"
                        r"sie|ich|wir|für|fuer|auch|noch|schon|mal|sehr|guten|"
                        r"tage|frage|anfrage|angebot|rechnung|termin)\b", text))
    en = len(re.findall(r"\b(?:the|and|or|not|please|with|from|this|that|have|"
                        r"would|could|regards|thanks|order|invoice|meeting|"
                        r"delivery|available|question)\b", text))
    if en > de * 2 and en >= 2:
        return ["en"]
    return list(GRUNDSPRACHEN)
