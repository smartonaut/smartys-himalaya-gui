# -*- coding: utf-8 -*-
"""Textwerkzeuge mit KI — der Anbieter ist gewaehlt, nicht vorgegeben.

Wer die Oberflaeche benutzt, bestimmt selbst, was den Text umformuliert:

* **ohne** — ueberhaupt keine KI. Dann arbeitet nur die Rechtschreibpruefung
  aus dem Woerterbuch (Modul `rechtschreibung`), komplett offline.
* **ollama / LM Studio / eigene Adresse** — ein Modell auf dem eigenen Rechner
  oder im eigenen Netzwerk. Die Mail verlaesst das Haus nicht.
* **Claude, ChatGPT, Gemini, OpenRouter** — Cloud-Dienste mit eigenem
  API-Schluessel.

Wichtig fuer alle mit Abo: die Webseiten (claude.ai, chatgpt.com,
gemini.google.com) sprechen eine andere, geschlossene Schnittstelle als die
Entwickler-APIs. Fuer diese Oberflaeche gilt der API-Schluessel aus dem
Kundenkonto, und der wird separat abgerechnet. OpenRouter ist ein Weg, mehrere
Modelle mit einem Schluessel zu erreichen.

Der Schluessel liegt in einer eigenen Datei (``ki.json``, Rechte 0600) und
geht **niemals** an den Browser zurueck — die Oberflaeche sieht nur, dass einer
gesetzt ist, und die letzten vier Zeichen. Alternativ kann der Schluessel aus
der Umgebung kommen (``ANTHROPIC_API_KEY``, ``OPENAI_API_KEY``,
``GEMINI_API_KEY``, ``OPENROUTER_API_KEY``); dann liegt er gar nicht auf der
Festplatte.

Wie in `uebersetzer.py`: nur Standardbibliothek, kein zusäetzliches Paket.
"""
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request

from . import pfade

# Langer Text bleibt draussen: alles darueber wird gekuerzt, damit kein Dienst
# eine Rechnung fuer einen Roman produziert und ein lokales Modell nicht
# minutenlang rechnet.
MAX_ZEICHEN = 12000

# Laenger als das wird eine Antwort nicht uebernommen.
MAX_ANTWORT = 4000

# Cloud-Dienste antworten in Sekunden, ein lokales Modell auf kleiner
# Grafikmaschine braucht schon mal zwei Minuten.
ZEIT_KURZ = 20
ZEIT_LANG = 180


ANBIETER = {
    "ohne": {
        "name": "Ohne KI — nur Rechtschreibpruefung",
        "art": "ohne",
        "url": "",
        "modell": "",
        "schluessel": "",
        "modelle": [],
        "hinweis": "Es verlaesst nichts den Rechner. „Glätten“ uebernimmt dann "
                   "das Woerterbuch, Grammatik prueft optional LanguageTool.",
    },
    "ollama": {
        "name": "ollama (lokal oder im eigenen Netz)",
        "art": "ollama",
        "url": "http://127.0.0.1:11434",
        "modell": "",
        "schluessel": "",
        "modelle": [],
        "hinweis": "Das Modell muss geladen sein (ollama pull <name>). Die "
                   "Liste kommt direkt von ollama.",
    },
    "lmstudio": {
        "name": "LM Studio (lokal)",
        "art": "offen",
        "url": "http://127.0.0.1:1234/v1",
        "modell": "",
        "schluessel": "",
        "modelle": [],
        "hinweis": "In LM Studio den Server anlaufen lassen (Developer -> "
                   "Enable Server), dann erscheint die Modelliste.",
    },
    "abacus": {
        "name": "Abacus AI",
        "art": "offen",
        "url": "https://routellm.abacus.ai/v1",
        "modell": "route-llm",
        "schluessel": "ABACUS_AI_API_KEY",
        "modelle": ["route-llm", "route-llm-code", "gpt-6.3-astra", "gpt-6-sol",
                    "gpt-5.6-sol", "gpt-5.4-mini", "claude-fable-5-2",
                    "claude-opus-5-6", "claude-sonnet-5-6", "claude-haiku-5-5",
                    "gemini-4-argon", "gemini-3.8-flash", "grok-4.7",
                    "qwen4-max", "deepseek-v4-pro", "kimi-k3.2-flash",
                    "MiniMaxAI/MiniMax-M4", "abacusai/Smaug-Flash"],
        "hinweis": "Ein Schluessel von abacus.ai, dahinter alle grossen "
                   "Hersteller — ein Rechner, ein Vertrag. Mit „Modell "
                   "laden“ kommt die ganze Liste (ueber 140).",
    },
    "alibaba": {
        "name": "Alibaba (Token-Plan)",
        "art": "offen",
        "url": "https://token-plan.ap-southeast-1.maas.aliyuncs.com/"
               "compatible-mode/v1",
        "modell": "qwen3.8-flash",
        "schluessel": "ALIBABACLOUD_API_KEY_PLAN",
        "modelle": ["auto", "qwen4-max", "qwen3.8-max", "qwen3.8-flash",
                    "qwen3.7-max", "qwen3.7-plus", "qwen3.6-flash",
                    "glm-5.4", "glm-5.3", "deepseek-v4-pro",
                    "deepseek-v4.1-flash"],
        "hinweis": "Der Token-Plan rechnet nach verbrauchten Tokens ab, nicht "
                   "nach Nachrichten. „auto“ sucht sich das Modell selbst. "
                   "Ein normaler Model-Studio-Schluessel braucht die Adresse "
                   "https://dashscope-intl.aliyuncs.com/compatible-mode/v1.",
    },
    "openai": {
        "name": "ChatGPT (OpenAI-API)",
        "art": "offen",
        "url": "https://api.openai.com/v1",
        "modell": "gpt-4o-mini",
        "schluessel": "OPENAI_API_KEY",
        "modelle": ["gpt-6.3-astra", "gpt-6-sol", "gpt-5.6-sol", "gpt-5.4",
                    "gpt-5.4-mini", "gpt-5.3-codex", "gpt-4.1", "gpt-4o-mini"],
        "hinweis": "Schluessel aus platform.openai.com — der Login von "
                   "chatgpt.com gilt hier nicht, die API wird separat "
                   "abgerechnet. Was der Schluessel wirklich freischaltet, "
                   "zeigt „Modelle laden“.",
    },
    "anthropic": {
        "name": "Claude (Anthropic-API)",
        "art": "anthropic",
        "url": "https://api.anthropic.com/v1",
        "modell": "claude-sonnet-4-5",
        "schluessel": "ANTHROPIC_API_KEY",
        "modelle": ["claude-fable-5-2", "claude-opus-5-6", "claude-opus-4-8",
                    "claude-sonnet-5-6", "claude-haiku-5-5",
                    "claude-sonnet-4-5"],
        "hinweis": "Schluessel aus console.anthropic.com — das Claude-Abo auf "
                   "claude.ai gilt hier nicht.",
    },
    "gemini": {
        "name": "Gemini (Google-API)",
        "art": "gemini",
        "url": "https://generativelanguage.googleapis.com/v1beta",
        "modell": "gemini-2.5-flash",
        "schluessel": "GEMINI_API_KEY",
        "modelle": ["gemini-4-argon", "gemini-4-neon", "gemini-3.8-flash",
                    "gemini-3.7-flash", "gemini-3.5-flash",
                    "gemini-3.1-pro-preview", "gemini-2.5-flash"],
        "hinweis": "Schluessel aus aistudio.google.com (Get API key) — der "
                   "Abo-Login von gemini.google.com gilt hier nicht.",
    },
    "openrouter": {
        "name": "OpenRouter (ein Schluessel, viele Modelle)",
        "art": "offen",
        "url": "https://openrouter.ai/api/v1",
        "modell": "",
        "schluessel": "OPENROUTER_API_KEY",
        "modelle": [],
        "hinweis": "Modelle heissen dort wie beim Hersteller, z. B. "
                   "anthropic/claude-sonnet-4-5 oder openai/gpt-4o-mini.",
    },
    "eigene": {
        "name": "Eigene Adresse (OpenAI-kompatibel)",
        "art": "offen",
        "url": "",
        "modell": "",
        "schluessel": "",
        "modelle": [],
        "hinweis": "Passt zu vLLM, Ollama (/v1), Text Generation Inference, "
                   "Groq, Mistral, DeepSeek — ueberall, wo es "
                   "/chat/completions gibt.",
    },
}

# Die Knöpfe im Verfassen-Fenster. Die Anweisung ist bewusst kurz und bestimmt:
# Modelle halten sich an klare Grenzen besser als an Bitten.
STILE = {
    "glaetten": {"name": "Glätten",
                 "kurz": "Rechtschreibung, Grammatik und Zeichensetzung "
                         "korrigieren, am Ton nichts aendern"},
    "freundlich": {"name": "Freundlich",
                   "kurz": "höflich und verbindlich formulieren, kurz, ohne "
                           "Floskeln, bittende Töne statt Vorgaben"},
    "sachlich": {"name": "Sachlich",
                 "kurz": "nüchtern und geschäftsmässig formulieren, ohne "
                         "Übertreibungen und ohne Emotionen"},
    "kurz": {"name": "Kürzen",
             "kurz": "auf etwa die halbe Länge kürzen, jede Aussage behält "
                     "ihren Sinn, Füllwörter fallen weg"},
    "formell": {"name": "Formell",
                "kurz": "gehobene Geschäftssprache, durchgehend „Sie“, "
                        "vollständige Sätze"},
    "du": {"name": "Auf „du“",
           "kurz": "vom „Sie“ ins „Du“ wechseln, weiter höflich und "
                   "pluralisch ansprechend"},
}

GRUND_STIL = "glaetten"

ANWEISUNG = (
    "Du bist Redakteur für deutsche Geschäftspost. Aufgabe: {kurz}.\n"
    "Regeln, streng einzuhalten:\n"
    "1. Gib ausschliesslich den fertigen Text zurueck — ohne Einleitung, ohne "
    "Kommentar, ohne Anfuehrungszeichen, ohne Markdown.\n"
    "2. Alles erfinden ist verboten: keine neuen Termine, Zahlen, Namen, "
    "Preise, Versprechen oder Dankesfloskeln, die nicht im Original stehen.\n"
    "3. Absätze bleiben in Zahl und Reihenfolge erhalten; Eigennamen, "
    "Artikelnummern, Beträge und Platzhalter wie {beispiel} bleiben "
    "unverändert.\n"
    "4. Anrede und Grussformel bleiben stehen, wo sie stehen.\n"
    "5. Sprache des Textes beibehalten, ausser die Zusatzanweisung verlangt "
    "ausdrücklich eine andere.\n"
    "6. Zeichensetzung und Grossschreibung nach neuer deutscher "
    "Rechtschreibung.\n"
    "7. Keine Platzhalter erfinden: geschweifte Klammern haben im fertigen Text "
    "nichts verloren. Steht im Original eine Anrede, genau die verwenden.\n"
)


def _datei():
    return os.path.join(pfade.einstellordner(), "ki.json")


def _lesen():
    try:
        with open(_datei(), encoding="utf-8") as datei:
            daten = json.load(datei)
        daten = daten if isinstance(daten, dict) else {}
    except (OSError, json.JSONDecodeError):
        return {}
    _veraltet(daten)          # alten Einzelschluessel einordnen, ohne zu schreiben
    return daten


def _schreiben(daten):
    try:
        os.makedirs(pfade.einstellordner(), exist_ok=True)
        with open(_datei(), "w", encoding="utf-8") as datei:
            json.dump(daten, datei, ensure_ascii=False, indent=1)
        try:
            os.chmod(_datei(), 0o600)
        except OSError:
            pass
        return None
    except OSError as e:
        return f"Speichern fehlgeschlagen: {e}"


# ------------------------------------------------------------ Einstellungen

def anbieter(daten=None):
    return ((daten if daten is not None else _lesen()).get("anbieter")
            or "ohne")


def url(daten=None):
    daten = daten if daten is not None else _lesen()
    eingetragen = (daten.get("url") or "").strip()
    if eingetragen:
        return eingetragen
    return ANBIETER.get(anbieter(daten), ANBIETER["ohne"]).get("url", "")


_VORSCHLAG = {}   # kurzhaltiger Puffer, damit die Modelliste nicht staendigt gefragt wird


def _modell_vom_dienst(daten):
    """Ein Modell vorschlagen, wenn keins eingetragen ist.

    Reihenfolge: das groesste lokal geladene -> das erste lokale aus der Liste.
    Ein zweites uebersetzerModell gab es frueher — es ist weg, uebersetzt wird
    mit derselben KI wie umformuliert. Cloud-Modelle (grosse 0, Name auf ":cloud") bleiben aussen vor,
    die kosten ja wieder etwas.
    """
    adresse = url(daten)
    if not adresse:
        return ""
    art = ANBIETER.get(anbieter(daten), ANBIETER["ohne"])["art"]

    def lokal(name):
        name = str(name or "")
        return bool(name) and not (name.endswith(":cloud")
                                   or name.endswith("-cloud"))

    if art == "ollama":
        try:
            antwort = _holen(adresse.rstrip("/") + "/api/ps")
            geladen = sorted((int(m.get("size") or 0), m.get("name"))
                             for m in antwort.get("models") or []
                             if lokal(m.get("name")))
            if geladen:
                return geladen[-1][1]
        except Exception:  # noqa: BLE001
            pass
    namen = [n for n in modelle().get("modelle", []) if lokal(n)]
    return namen[0] if namen else ""


def modell(daten=None):
    daten = daten if daten is not None else _lesen()
    eingetragen = (daten.get("modell") or "").strip()
    if eingetragen:
        return eingetragen
    a = anbieter(daten)
    info = ANBIETER.get(a, ANBIETER["ohne"])
    if info.get("modell"):
        return info["modell"]
    if a == "ohne":
        return ""
    jetzt = time.time()
    gepuffert = _VORSCHLAG.get(a)
    if gepuffert and jetzt - gepuffert[0] < 300:
        return gepuffert[1]
    gefunden = _modell_vom_dienst(daten)
    _VORSCHLAG[a] = (jetzt, gefunden)
    return gefunden


def stil(daten=None):
    return ((daten if daten is not None else _lesen()).get("stil")
            or GRUND_STIL)


def schluessel(daten=None):
    """Der API-Schluessel des gewaehlten Anbieters: erst aus der Datei, dann
    aus der Umgebung. Die Schluessel liegen pro Anbieter ab — sonst nimmt ein
    Wechsel im Dropdown den alten Schluessel mit und jede Anfrage scheitert
    mit „Unauthorized“, ohne dass jemand etwas falsch gemacht hat."""
    daten = daten if daten is not None else _lesen()
    a = anbieter(daten)
    key = str((daten.get("schluessel_pro") or {}).get(a) or "").strip()
    if key:
        return key
    umgebung = ANBIETER.get(a, ANBIETER["ohne"]).get("schluessel")
    return (os.environ.get(umgebung) or "").strip() if umgebung else ""


def _veraltet(daten):
    """Ein einzelner Schluessel aus einer alten ki.json dem Anbieter zuordnen."""
    alt = (daten.get("schluessel") or "").strip()
    if not alt:
        daten.pop("schluessel", None)
        return
    pro = daten.get("schluessel_pro") or {}
    pro.setdefault(anbieter(daten), alt)
    daten["schluessel_pro"] = pro
    daten.pop("schluessel", None)


def schluessel_kurz(key=None):
    key = schluessel() if key is None else key
    if not key:
        return ""
    return "•" * 6 + key[-4:] if len(key) > 8 else "•" * len(key)


def speichern(anbieter_neu=None, url_neu=None, modell_neu=None, stil_neu=None,
              schluessel_neu=None):
    """Teile der Einstellung aendern; ein None laesst das Feld in Ruhe."""
    daten = _lesen()
    if anbieter_neu is not None:
        if anbieter_neu not in ANBIETER:
            return {"ok": False, "error": f"Unbekannter Anbieter: {anbieter_neu}"}
        vorgabe = ANBIETER[anbieter_neu]
        # Die Vorgaben nur bei einem ECHTEN Wechsel: derselbe Anbieter wurde
        # schon einmal mitsendet, und dann stand das Modell des ollama (leer)
        # statt des getippten Namens in der Datei.
        gewechselt = anbieter_neu != (daten.get("anbieter") or "ohne")
        daten["anbieter"] = anbieter_neu
        if gewechselt:
            daten["url"] = "" if anbieter_neu == "eigene" else vorgabe.get("url", "")
            daten["modell"] = vorgabe.get("modell", "")
    if url_neu is not None:
        daten["url"] = url_neu.strip()
    if modell_neu is not None:
        daten["modell"] = modell_neu.strip()
    if stil_neu is not None and stil_neu in STILE:
        daten["stil"] = stil_neu
    if schluessel_neu is not None:
        neuer = schluessel_neu.strip()
        # Eine Maske ist kein Schluessel: "sk-ab...wxyz" ist nur der Blickfang im
        # Feld. Wuerde man sie speichern, stuende sie statt des echten Schluessels
        # in der Datei — also gar nichts aendern, wenn der Wert so aussieht.
        if "..." in neuer:
            pass
        else:
            pro = daten.get("schluessel_pro") or {}
            if neuer:
                pro[daten.get("anbieter") or "ohne"] = neuer
            else:
                pro.pop(daten.get("anbieter") or "ohne", None)
            daten["schluessel_pro"] = pro
            daten.pop("schluessel", None)
    fehler = _schreiben(daten)
    if fehler:
        return {"ok": False, "error": fehler}
    return {"ok": True, "status": status()}


def schluessel_loeschen():
    """Den Schluessel des aktuellen Anbieters entfernen; einer aus der
    Umgebung bleibt wirksam."""
    daten = _lesen()
    pro = daten.get("schluessel_pro") or {}
    pro.pop(daten.get("anbieter") or "ohne", None)
    daten["schluessel_pro"] = pro
    daten.pop("schluessel", None)
    fehler = _schreiben(daten)
    if fehler:
        return {"ok": False, "error": fehler}
    return {"ok": True, "status": status()}


# ------------------------------------------------------------ Auskunft

def bereit(daten=None):
    daten = daten if daten is not None else _lesen()
    a = anbieter(daten)
    if a == "ohne":
        return False
    if not url(daten):
        return False
    if ANBIETER[a].get("schluessel") and not schluessel(daten):
        return False
    if a != "eigene" and not modell(daten) and ANBIETER[a]["art"] in (
            "anthropic", "gemini"):
        return False
    return True


def status(daten=None):
    """Was die Oberflaeche zeigen darf — ohne Schluessel, nur maskiert."""
    daten = daten if daten is not None else _lesen()
    a = anbieter(daten)
    info = ANBIETER.get(a, ANBIETER["ohne"])
    return {"anbieter": a, "name": info["name"], "art": info["art"],
            "url": url(daten), "modell": modell(daten), "stil": stil(daten),
            "hinweis": info.get("hinweis", ""),
            "schluessel_noetig": bool(info.get("schluessel")),
            "schluessel_umgebung": info.get("schluessel", ""),
            "schluessel_kurz": schluessel_kurz(schluessel(daten)),
            "bereit": bereit(daten), "ohne_ki": a == "ohne",
            # Ein Modell, das auf ":cloud" endet, laeuft NICHT auf dem eigenen
            # Rechner — der Text geht dabei nach auswaerts. Vor so etwas warnt
            # die Oberflaeche, weil sonst alle von "local" ausgehen.
            "cloud": str(modell(daten)).endswith(":cloud") or
                     str(modell(daten)).endswith("-cloud"),
            "modelle_vorgabe": info.get("modelle") or []}


def anbieter_liste():
    return [{"id": schluessel_id, "name": info["name"], "url": info.get("url", ""),
             "modell": info.get("modell", ""), "art": info["art"],
             "schluessel_umgebung": info.get("schluessel", ""),
             "schluessel_noetig": bool(info.get("schluessel")),
             "hinweis": info.get("hinweis", "")}
            for schluessel_id, info in ANBIETER.items()]


def stile_liste():
    return [{"id": k, "name": v["name"]} for k, v in STILE.items()]


# ------------------------------------------------------------ Modelle

def modelle():
    """Modelle des aktuellen Anbieters — zuerst vom Dienst, sonst die Liste hier."""
    daten = _lesen()
    a = anbieter(daten)
    info = ANBIETER.get(a, ANBIETER["ohne"])
    if a == "ohne":
        return {"modelle": [], "quelle": "ohne", "fehler": None}
    try:
        if info["art"] == "ollama":
            antwort = _holen(url(daten).rstrip("/") + "/api/tags")
            namen = [m.get("name") for m in antwort.get("models") or []
                     if m.get("name")]
        elif info["art"] == "anthropic":
            antwort = _holen(info["url"].rstrip("/") + "/models",
                             _koepfe_anthropic(daten))
            namen = [m.get("id") for m in antwort.get("data") or [] if m.get("id")]
        elif info["art"] == "gemini":
            key = schluessel(daten)
            antwort = _holen(info["url"].rstrip("/") + "/models" +
                             (f"?key={urllib.parse.quote(key)}" if key else ""))
            namen = [(m.get("name") or "").replace("models/", "")
                     for m in antwort.get("models") or [] if m.get("name")]
            namen = [n for n in namen if "embedding" not in n.lower()]
        else:
            antwort = _holen(url(daten).rstrip("/") + "/models",
                             _koepfe_offen(daten))
            liste = antwort.get("data") or antwort.get("models") or []
            namen = [d.get("id") or d.get("name") for d in liste]
            namen = [n for n in namen if n]
        if namen:
            return {"modelle": sorted(namen, key=str.lower), "quelle": "dienst",
                    "fehler": None}
        return {"modelle": info.get("modelle") or [], "quelle": "liste",
                "fehler": "Der Dienst hat keine Modelliste geliefert."}
    except Exception as e:  # noqa: BLE001 - Liste ist optional, nie abstuerzen
        return {"modelle": info.get("modelle") or [], "quelle": "liste",
                "fehler": f"Modelle lassen sich nicht laden: {_kurz(e)}"}


# ------------------------------------------------------------ HTTP

def _kurz(fehler):
    """Eine HTTP-Fehlermeldung in Deutsch, damit niemand raten muss. Der Grund
    eines HTTPError ist englisch („Too Many Requests“) und sagt niemandem,
    was er tun soll."""
    code = getattr(fehler, "code", None)
    if code in (401, 403):
        return ("Schluessel abgelehnt (401/403) — fuer diesen Anbieter passt kein "
                "gespeicherter Schluessel. Im Abo gezahlt ist nicht automatisch ein "
                "API-Schluessel vorhanden.")
    if code == 404:
        return ("Modell oder Adresse nicht gefunden (404) — Modellname mit "
                "„Modelle laden“ nachsehen.")
    if code == 429:
        return ("Der Anbieter legt gerade eine Pause ein (429): zu viele Anfragen "
                "oder das Guthaben reicht nicht. Spaeter nochmal versuchen.")
    if code == 402:
        return ("Kein Guthaben mehr (402) — das Konto beim Anbieter aufladen.")
    if code and code >= 500:
        return f"Der Anbieter meldet einen Fehler ({code}) — spaeter erneut versuchen."
    return str(getattr(fehler, "reason", None) or fehler or "")[:180]


def _koepfe_offen(daten=None):
    koepfe = {"Content-Type": "application/json", "User-Agent": "smartys-mail/1.0"}
    if schluessel(daten):
        koepfe["Authorization"] = "Bearer " + schluessel(daten)
    return koepfe


def _koepfe_anthropic(daten=None):
    return {"Content-Type": "application/json", "x-api-key": schluessel(daten),
            "anthropic-version": "2023-06-01", "User-Agent": "smartys-mail/1.0"}


def _holen(adresse, koepfe=None, zeit=ZEIT_KURZ):
    anfrage = urllib.request.Request(adresse, headers=koepfe or {})
    with urllib.request.urlopen(anfrage, timeout=zeit) as antwort:
        return json.loads(antwort.read().decode("utf-8", "replace"))


def _posten(adresse, daten, koepfe, zeit=ZEIT_LANG):
    koerper = json.dumps(daten).encode("utf-8")
    anfrage = urllib.request.Request(adresse, data=koerper, method="POST",
                                     headers=koepfe)
    with urllib.request.urlopen(anfrage, timeout=zeit) as antwort:
        return json.loads(antwort.read().decode("utf-8", "replace"))


# ------------------------------------------------------------ Umformulieren

def anweisung(stil_id, zusatz=""):
    info = STILE.get(stil_id) or STILE[GRUND_STIL]
    text = ANWEISUNG.replace("{kurz}", info["kurz"]).replace("{beispiel}",
                                                             "{BESTELLNUMMER}")
    zusatz = (zusatz or "").strip()
    if zusatz:
        text += ("\nZusätzliche Anweisung des Verfassers; sie gilt vor allen "
                 "anderen Regeln, soweit sie den Text selbst betrifft: "
                 + zusatz[:600])
    return text


def sauber(antwort):
    """Rohe Modellantwort auf den reinen Text bringen."""
    text = (antwort or "").strip()
    if text.startswith("```"):
        stuecke = text.split("```")
        if len(stuecke) > 1:
            text = stuecke[1]
            zeile, _, rest = text.partition("\n")
            # Die erste Zeile im Block ist oft nur die Sprachangabe ("text").
            text = rest if 0 < len(zeile.strip()) <= 12 else text
            text = text.strip("` \n")
    einleitungen = ("hier ist", "hier der", "der text", "gerne", "klar",
                    "selbstverständlich", "natürlich", "gerne doch")
    erste, _, rest = text.partition("\n")
    if rest and any(erste.strip().lower().startswith(w) for w in einleitungen) \
            and len(erste) < 80:
        text = rest.lstrip()
    if len(text) > 2 and text[0] in "\"'„" and text[-1] in "\"“'":
        text = text[1:-1].strip()
    # Platzhalter, die das Modell aus der Anweisung abgeschrieben hat, sind kein
    # Mailtext: sie fallen weg, bevor jemand "{KUNDE}" ans Kunden schickt.
    for marke in ("{KUNDE}", "{GRUSS}", "{NAME}"):
        text = text.replace(marke, "")
    # Ein weggenommenes Wort darf keine abgehängte Zeichensetzung hinterlassen.
    while "  " in text:
        text = text.replace("  ", " ")
    text = text.replace(" ,", ",").replace(" :", ":")
    text = "\n".join(l.rstrip() for l in text.splitlines())
    zeilen = [l.rstrip() for l in text.splitlines()]
    while zeilen and not zeilen[0]:
        zeilen.pop(0)
    while zeilen and not zeilen[-1]:
        zeilen.pop()
    knapp, vorher = [], object()
    for z in zeilen:                      # doppelte Leerzeilen auf eine glatten
        if z == "" and vorher == "":
            continue
        knapp.append(z)
        vorher = z
    return "\n".join(knapp)[:MAX_ANTWORT].strip()


def _ausruestung(anbieter_id=None, modell_name=None):
    """Was feststeht, bevor ein Auftrag rausgeht: (info, base, name, daten).

    Ein Fehler ist als erster Text zurueckgegeben, dann sind die anderen None.
    Diese Weiche gibt es einmal, weil Uebersetzen und Umformeln exakt dieselbe
    KI benutzen sollen — die eine unten im Fenster gewaehlte."""
    daten = _lesen()
    a = anbieter_id or anbieter(daten)
    info = ANBIETER.get(a)
    if not info:
        return f"Unbekannter KI-Anbieter: {a}", None, None, None
    if info["art"] == "ohne":
        return ("Es ist keine KI gewaehlt (Einstellungen -> KI). Ohne KI "
                "arbeitet nur die Rechtschreibpruefung.", None, None, None)
    base = (url(daten) if anbieter_id is None else info.get("url", "")).strip().rstrip("/")
    if not base:
        return "Die Adresse des KI-Dienstes fehlt (Einstellungen -> KI).", None, None, None
    name = modell_name or (modell(daten) if anbieter_id is None
                           else info.get("modell", ""))
    if not name and info["art"] in ("anthropic", "gemini", "offen"):
        return "Es ist kein Modell gewaehlt (Einstellungen -> KI).", None, None, None
    return None, info, base, (name, daten)


def frage(vorgabe, text, anbieter_id=None, modell_name=None):
    """Einen Auftrag an die gewaehlte KI schicken. Gibt (text, fehler) zurueck.

    `vorgabe` ist die vollstaendige Anweisung (ohne den Mailtext); der Text wird
    wie bei umformen() angehaengt. Uebersetzer und Umformler rufen das hier auf,
    damit es genau eine KI-Auswahl im Programm gibt."""
    fehler, info, base, rest = _ausruestung(anbieter_id, modell_name)
    if fehler:
        return "", fehler
    name, daten = rest
    try:
        if info["art"] == "ollama":
            return _ollama(base, name, vorgabe, text)
        if info["art"] == "anthropic":
            return _anthropic(base, name, vorgabe, text, daten)
        if info["art"] == "gemini":
            return _gemini(base, name, vorgabe, text, daten)
        return _offen(base, name, vorgabe, text, daten)
    except urllib.error.HTTPError as e:
        meldung = _kurz(e)
        if not meldung.startswith(("Schluessel", "Modell", "Der Anbieter", "Kein")):
            meldung = f"{info['name']} antwortete mit HTTP {e.code}."
        text_fehler = _fehler_kurz(e)
        if text_fehler:
            meldung += " " + text_fehler
        return "", meldung.strip()
    except urllib.error.URLError as e:
        return "", f"{info['name']} ist nicht erreichbar ({_kurz(e)})."
    except Exception as e:  # noqa: BLE001 - die Oberflaeche darf nie abstuerzen
        return "", f"{info['name']}: {_kurz(e)}"


def umformen(text, stil_id=None, zusatz="", anbieter_id=None, modell_name=None):
    """Text umformulieren. Gibt (text, fehler) zurueck — nie beides."""
    text = (text or "").strip()
    if not text:
        return "", "Es steht nichts im Text, das umformuliert werden koennte."
    if len(text) > MAX_ZEICHEN:
        return "", (f"Der Text ist {len(text)} Zeichen lang, die KI nimmt "
                    f"maximal {MAX_ZEICHEN}. Bitte kuerzen oder in Teilen "
                    "arbeiten.")
    # Die gespeicherte Stilart gilt, wenn der Aufrufer keine nennt — sonst würde
    # jede Umformung auf der Grundart landen.
    return frage(anweisung(stil_id or stil(), zusatz), text,
                 anbieter_id=anbieter_id, modell_name=modell_name)


def _fehler_kurz(fehler):
    try:
        roh = fehler.read().decode("utf-8", "replace")
    except Exception:  # noqa: BLE001
        return ""
    try:
        daten = json.loads(roh)
    except json.JSONDecodeError:
        return roh[:180]
    teil = daten.get("error")
    if isinstance(teil, dict):
        return str(teil.get("message") or "")[:180]
    if teil:
        return str(teil)[:180]
    return ""


def _ollama(base, name, anweisung_text, text):
    koerper = {"model": name, "prompt": text, "system": anweisung_text,
               "stream": False,
               "options": {"temperature": 0.25, "num_predict": 900}}
    # "think": false haltet Denkmodelle (qwen3, deepseek-r1) kurz: sie antworten
    # direkt, statt erst einen Monolog zu schieben. Aeltere ollama-Staende kennen
    # das Feld nicht und antworten mit HTTP-Fehler - dann laeuft der Versuch
    # ohne es noch einmal.
    try:
        ergebnis = _posten(base + "/api/generate", dict(koerper, think=False),
                           {"Content-Type": "application/json"})
    except urllib.error.HTTPError:
        ergebnis = _posten(base + "/api/generate", koerper,
                           {"Content-Type": "application/json"})
    antwort = (ergebnis.get("response") or "").strip()
    if not antwort:
        return "", "Das Modell hat nichts zurueckgegeben. Bei Denkmodellen kann "+            "ein groesseres Tokenlimit noetig sein."
    return sauber(antwort), None


def _offen(base, name, anweisung_text, text, daten):
    koerper = {"temperature": 0.25, "messages": [
        {"role": "system", "content": anweisung_text},
        {"role": "user", "content": text}]}
    if name:
        koerper["model"] = name
    ergebnis = _posten(base + "/chat/completions", koerper, _koepfe_offen(daten))
    try:
        antwort = ergebnis["choices"][0]["message"]["content"]
    except (KeyError, IndexError, TypeError):
        return "", "Unerwartete Antwort des Dienstes (kein choices-Teil)."
    antwort = (antwort or "").strip()
    if not antwort:
        return "", "Der Dienst hat nichts zurueckgegeben."
    return sauber(antwort), None


def _anthropic(base, name, anweisung_text, text, daten):
    if not schluessel(daten):
        return "", ("Kein API-Schluessel fuer Claude. Einen anlegen auf "
                    "console.anthropic.com und unter Einstellungen -> KI "
                    "eintragen.")
    ergebnis = _posten(base + "/messages",
                       {"model": name, "max_tokens": 2000,
                        "system": anweisung_text, "temperature": 0.25,
                        "messages": [{"role": "user", "content": text}]},
                       _koepfe_anthropic(daten))
    brocken = [b.get("text", "") for b in ergebnis.get("content") or []
               if isinstance(b, dict) and b.get("type") == "text"]
    antwort = "\n\n".join(x for x in brocken if x.strip()).strip()
    if not antwort:
        return "", "Claude hat nichts zurueckgegeben."
    return sauber(antwort), None


def _gemini(base, name, anweisung_text, text, daten):
    key = schluessel(daten)
    if not key:
        return "", ("Kein API-Schluessel fuer Gemini. Einen holen auf "
                    "aistudio.google.com und unter Einstellungen -> KI "
                    "eintragen.")
    adresse = (f"{base}/models/{urllib.parse.quote(name)}:generateContent"
               f"?key={urllib.parse.quote(key)}")
    ergebnis = _posten(adresse,
                       {"contents": [{"parts": [{"text": text}]}],
                        "systemInstruction": {"parts": [{"text": anweisung_text}]},
                        "generationConfig": {"temperature": 0.25}},
                       {"Content-Type": "application/json"})
    teile = []
    for treffer in ergebnis.get("candidates") or []:
        for brocken in ((treffer.get("content") or {}).get("parts") or []):
            if isinstance(brocken, dict) and brocken.get("text"):
                teile.append(brocken["text"])
    antwort = "\n".join(teile).strip()
    if not antwort:
        grund = (ergebnis.get("promptFeedback") or {}).get("blockReason") or \
            (ergebnis.get("candidates") or [{}])[0].get("finishReason", "")
        return "", f"Gemini hat nichts zurückgegeben" + (
            f" ({grund})." if grund else ".")
    return sauber(antwort), None


def testen():
    """Kleine Anfrage, damit man sieht, ob die Einstellung wirklich passt."""
    antwort, fehler = umformen("Test.", stil_id="glaetten")
    if fehler:
        return {"ok": False, "meldung": fehler}
    return {"ok": True,
            "meldung": f"{status()['name']} antwortet: {antwort[:60]}"}
