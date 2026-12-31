# -*- coding: utf-8 -*-
"""Absender-Gruppen fuer die Mail-Liste.

Bei 32 Konten und gemischten Postfaelen sagt der Betreff wenig, die Absender-
adresse alles. Hier faengt der Nutzer Adressen in Gruppen wie "Kunden",
"Familie" oder "Behoerden"; die Liste zeigt die Mails gruppenweise und setzt
zwischen zwei Gruppen eine Trennlinie.

Eintrag ist eine Adresse (kunde@firma.de) oder eine ganze Domain (@firma.de,
auch ohne @ geschrieben). Verglichen wird kleingeschrieben. himalaya bleibt
unberuehrt — die Zuordnung liegt nur in dieser Datei und lebt auf dem Rechner,
auf dem die Oberflaeche laeuft.
"""
import json
import os

from . import pfade

DATEI = "gruppen.json"


def _datei():
    return os.path.join(pfade.einstellordner(), DATEI)


def _muster(roh):
    """Eingabe in ein vergleichbares Muster umbauen.

    "firma.de" und "@firma.de" meinen dasselbe: die ganze Domain. Alles andere
    ist eine volle Adresse.
    """
    a = (roh or "").strip().lower().rstrip(",;")
    if not a:
        return ""
    if a.startswith("@"):
        return a
    if "@" not in a and "." in a and " " not in a:
        return "@" + a
    return a


def normal(daten):
    """Rohe Eingabe -> saubere Struktur. Leere Gruppen fallen weg."""
    gruppen = []
    seen = set()
    for g in (daten or {}).get("gruppen") or []:
        name = (g.get("name") or "").strip()
        adressen = []
        for roh in (g.get("adressen") or []):
            muster = _muster(roh if isinstance(roh, str) else
                             (roh.get("adresse") if isinstance(roh, dict) else ""))
            if muster and muster not in adressen:
                adressen.append(muster)
        if name and adressen and name.lower() not in seen:
            seen.add(name.lower())
            gruppen.append({"name": name, "adressen": adressen})
    return {"an": bool((daten or {}).get("an", True)),
            "linien": bool((daten or {}).get("linien", True)),
            "gruppen": gruppen}


def laden():
    try:
        with open(_datei(), encoding="utf-8") as f:
            daten = json.load(f)
    except (FileNotFoundError, json.JSONDecodeError, OSError):
        return {"an": True, "linien": True, "gruppen": []}
    return normal(daten if isinstance(daten, dict) else {})


def speichern(daten):
    sauber = normal(daten)
    ordner = pfade.einstellordner()
    os.makedirs(ordner, exist_ok=True)
    ziel = _datei()
    tmp = ziel + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(sauber, f, indent=2, ensure_ascii=False)
    os.replace(tmp, ziel)
    try:
        os.chmod(ziel, 0o600)
    except OSError:
        pass
    return sauber


def gruppe_von(adresse, stand):
    """Zu dieser Absenderadresse die Gruppenname, oder '' wenn keine paesst."""
    a = _muster(adresse)
    if not a or "@" not in a:
        return ""
    for g in (stand or {}).get("gruppen") or []:
        for muster in g["adressen"]:
            if muster.startswith("@"):
                if a.endswith(muster):
                    return g["name"]
            elif a == muster:
                return g["name"]
    return ""


def zuordnen(stand, adresse, gruppenname):
    """Adresse in eine Gruppe schreiben (neue Gruppe wird angelegt).

    Leerer Gruppenname entfernt die Adresse aus allen Gruppen — so laesst sich
    ein Fehlgriff direkt wieder rueckgaengig machen.
    """
    muster = _muster(adresse)
    if not muster:
        return normal(stand)
    name = (gruppenname or "").strip()
    daten = {"an": (stand or {}).get("an", True),
             "linien": (stand or {}).get("linien", True),
             "gruppen": [dict(g, adressen=list(g["adressen"]))
                         for g in (stand or {}).get("gruppen") or []]}
    for g in daten["gruppen"]:
        if muster in g["adressen"]:
            g["adressen"].remove(muster)
    if name:
        treffer = next((g for g in daten["gruppen"]
                        if g["name"].lower() == name.lower()), None)
        if treffer:
            treffer["adressen"].append(muster)
        else:
            daten["gruppen"].append({"name": name, "adressen": [muster]})
    return normal(daten)
