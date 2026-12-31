# -*- coding: utf-8 -*-
"""Uebersetzung von Mailtexten — durch die gewaehlte KI.

Frueher stand hier eine zweite KI-Auswahl (eigener Dienst, eigene Adresse,
eigenes Modell). Das war doppelt gemoppelt und hat widerspruechliche Angaben
erzeugt: unten im Fenster wurde eine KI gewaehlt, oben eine zweite zum
Uebersetzen. Jetzt gilt genau eine Auswahl — die unter „KI“ — und hier steht
nur noch die Zielsprache.

Der Weg fuehrt uber ki.frage(), also ueber ollama, LM Studio, Abacus, Alibaba,
ChatGPT, Claude, Gemini, OpenRouter oder eine eigene Adresse. Ist dort
“ohne KI” gewaehlt, gibt es keine Uebersetzung; die Rechtschreibpruefung
arbeitet dann weiter offline.
"""
import json
import urllib.error  # noqa: F401 - bleibt wegen der Signatur von ki.frage()

from . import ki, verbindung

# Wie die Zielsprache im Auftrag heisst. Ein Modell versteht "nach Polnisch",
# schoener ist aber "ins Polnische" — und diese Formen lassen sich nicht
# ableiten, also stehen sie da.
ZIELE = {
    "Deutsch": "ins Deutsche",
    "Englisch": "ins Englische",
    "Franzoesisch": "ins Franzoesische",
    "Französisch": "ins Französische",
    "Spanisch": "ins Spanische",
    "Italienisch": "ins Italienische",
    "Polnisch": "ins Polnische",
    "Tuerkisch": "ins Tuerkische",
    "Türkisch": "ins Türkische",
    "Niederlaendisch": "ins Niederlaendische",
    "Niederländisch": "ins Niederländische",
    "Russisch": "ins Russische",
    "Ukrainisch": "ins Ukrainische",
}

GRUND_ZIEL = "Deutsch"

# Sehr lange Mails sprengen jedes Modell. Der Rest wird abgeschnitten, der
# Hinweis dazu kommt unter die Uebersetzung.
MAX_ZEICHEN = ki.MAX_ZEICHEN


def einstellungen():
    """Was zum Uebersetzen feststeht — die KI-Auswahl plus die Zielsprache."""
    einst = verbindung.laden()
    zustand = ki.status()
    return {
        "ziel": (einst.get("uebersetzer_ziel") or GRUND_ZIEL).strip(),
        "anbieter": zustand.get("anbieter", ""),
        "name": zustand.get("name", ""),
        "modell": zustand.get("modell", ""),
        "url": zustand.get("url", ""),
        "bereit": bool(zustand.get("bereit")),
        "cloud": bool(zustand.get("cloud")),
    }


def bereit():
    """Uebersetzen geht genau dann, wenn die gewaehlte KI geht."""
    return ki.bereit()


def uebersetzen(text, ziel=None):
    """Uebersetzt text. Rueckgabe (ergebnis, fehler) — genau eines ist None."""
    text = (text or "").strip()
    if not text:
        return None, "Es ist kein Text zum Uebersetzen da."

    e = einstellungen()
    ziel = (ziel or e["ziel"] or GRUND_ZIEL).strip()
    wohin = ZIELE.get(ziel) or f"nach {ziel}"

    hinweis = ""
    if len(text) > MAX_ZEICHEN:
        text = text[:MAX_ZEICHEN]
        hinweis = ("\n\n[Hinweis: Der Text war länger als "
                   f"{MAX_ZEICHEN} Zeichen und wurde gekürzt.]")

    # Derselbe Auftragstext wie beim Umformeln: nur der reine Text zurueck,
    # keine Einleitung, Gliederung behalten.
    vorgabe = (
        f"Uebersetze den folgenden Text {wohin}. Gib ausschliesslich die "
        "Uebersetzung aus, ohne Einleitung, ohne Anfuehrungszeichen und ohne "
        "Kommentar. Behalte Absaetze, Zeilenumbrüche, Anrede, Grussformel und "
        "Signatur genau bei. Zahlen, Namen, Adressen und Bestellnummern bleiben "
        "unveraendert. Wenn der Text bereits in dieser Sprache ist, gib ihn "
        "unveraendert zurueck."
    )
    ergebnis, fehler = ki.frage(vorgabe, text)
    if fehler:
        return None, fehler
    ergebnis = (ergebnis or "").strip()
    if not ergebnis:
        return None, (f"{e['name']} hat nichts zurueckgegeben — ein anderes "
                      "Modell oder eine kuerzere Mail versuchen.")
    return ergebnis + hinweis, None


def zielsprachen():
    """Die Sprachen, die im Dropdown angeboten werden."""
    return list(ZIELE.keys())
