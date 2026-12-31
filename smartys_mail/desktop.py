# -*- coding: utf-8 -*-
"""Desktop-Variante: dieselbe Oberflaeche in einem eigenen Fenster.

Drei Wege, je nach Betriebssystem und installierten Bibliotheken:

1. pywebview — traegt unter Windows (Edge WebView2) und Linux (GTK/Qt).
   Bevorzugt, weil es sich wie ein eigenes Programm anfuehlt.
2. GTK/WebKit — unter Linux ueblicherweise vorhanden, ohne Zusatzpaket.
3. Standardbrowser — letzter Ausweg, damit die Anwendung nie tot dasteht.

Der Server laeuft in einem Hintergrund-Thread; nach aussen verhaelt sich das
Programm wie eine normale Anwendung mit eigenem Fenster.
"""
import os
import socket
import sys
import threading
import time

from . import pfade, server


def _warte_auf_server(port, sekunden=12):
    """Kurz warten, bis der interne Server antwortet."""
    ende = time.time() + sekunden
    while time.time() < ende:
        try:
            with socket.create_connection(("127.0.0.1", port), timeout=0.5):
                return True
        except OSError:
            time.sleep(0.15)
    return False


def _server_starten(port):
    threading.Thread(target=server.starten, kwargs={"port": port},
                     daemon=True).start()
    return _warte_auf_server(port)


def _logo_pfad():
    """Pfad zum Logo im Paket (fuer Fenster- und Taskleisten-Symbol)."""
    hier = os.path.dirname(os.path.abspath(__file__))
    for name in ("smartys-himalaya-gui.ico", "logo_256.png"):
        pfad = os.path.join(hier, "..", "assets", "icons", name)
        if os.path.exists(pfad):
            return os.path.abspath(pfad)
    return None


def _mit_pywebview(url, titel):
    import webview  # noqa: PLC0415
    # Ohne eigenes Symbol zeigt Windows in Taskleiste und Fensterleiste ein
    # generisches Python-Symbol — die App waere nicht als Smartys-App
    # erkennbar.
    logo = _logo_pfad()
    fenster = webview.create_window(titel, url, width=1280, height=820,
                                    min_size=(900, 600))

    def rechtschreibung_ein():
        """Rechtschreibpruefung einschalten, soweit die Laufzeit es zulaesst.

        pywebview gibt die Einstellungen der Ansicht nicht portabel frei;
        unter Linux geht es ueber das native WebKitGTK-Widget. WebView2 unter
        Windows prueft ohnehin selbst. Fehler bleiben folgenlos.
        """
        try:
            gui = getattr(fenster, "gui", None)
            if gui is None or not hasattr(gui, "get_settings"):
                return
            einst = gui.get_settings()
            einst.set_property("enable-spell-checking", True)
            einst.set_property("spell-checking-languages",
                               ["de_DE", "de", "en_US"])
        except Exception:  # noqa: BLE001
            pass

    def fenster_wunsch():
        # Gleiches Spiel wie im GTK-Fenster: zweiter Start -> dieses nach vorn.
        while True:
            time.sleep(0.25)
            try:
                if server.fenster_abholen():
                    for methode in ("restore", "show", "focus"):
                        try:
                            getattr(fenster, methode)()
                        except Exception:  # noqa: BLE001 — nicht jede Fassung
                            continue
            except Exception:  # noqa: BLE001 — der Wunsch ist Beiwerk
                pass

    threading.Thread(target=fenster_wunsch, daemon=True).start()

    if logo:
        webview.start(icon=logo, func=rechtschreibung_ein)
    else:
        webview.start(func=rechtschreibung_ein)
    return True


def _mit_gtk(url, titel):
    try:
        import gi
        gi.require_version("Gtk", "3.0")
        gi.require_version("WebKit2", "4.1")
        from gi.repository import Gtk, WebKit2
    except (ImportError, ValueError):
        return False

    fenster = Gtk.Window(title=titel)
    fenster.set_default_size(1280, 820)
    # Eigenes Logo statt des Themes-Symbols
    logo = _logo_pfad()
    if logo:
        try:
            fenster.set_icon_from_file(logo)
        except Exception:  # noqa: BLE001 — Symbol ist Beiwerk, nie ein Grund zu scheitern
            fenster.set_icon_name("internet-mail")
    else:
        fenster.set_icon_name("internet-mail")
    fenster.connect("destroy", lambda *_: Gtk.main_quit())

    web = WebKit2.WebView()
    einstellungen = web.get_settings()
    # Kein Kontextmenue des Browsers, kein Entwicklerwerkzeug im Alltag
    einstellungen.set_property("enable-developer-extras", False)
    einstellungen.set_property("enable-plugins", False)
    # Rechtschreibpruefung im Verfassen-Fenster. WebKit nutzt dafuer
    # enchant/hunspell; fehlen die Woerterbuecher, bleibt sie einfach aus.
    try:
        einstellungen.set_property("enable-spell-checking", True)
        einstellungen.set_property("spell-checking-languages",
                                    ["de_DE", "de", "en_US"])
    except Exception:  # noqa: BLE001 - fehlende Woerterbuecher sind kein Fehler
        pass
    web.load_uri(url)
    fenster.add(web)
    fenster.show_all()
    # Nach vorn holen: sonst startet das Programm unbemerkt hinter anderen
    # Fenstern und der Nutzer denkt, es sei nicht gestartet.
    fenster.present()
    fenster.set_keep_above(True)
    from gi.repository import GLib
    GLib.timeout_add_seconds(2, lambda: (fenster.set_keep_above(False), False)[1])

    def fenster_wunsch(*_):
        # Ein zweiter Start hat geklopft: dieses Fenster nach vorn holen.
        if server.fenster_abholen():
            fenster.deiconify()
            fenster.present()
        return True                     # alle 250 ms weiter hinschauen

    GLib.timeout_add(250, fenster_wunsch)

    def tastenkürzel(widget, event):
        # F5 aktualisiert, Strg+Q beendet
        from gi.repository import Gdk
        zustand = event.state & Gtk.accelerator_get_default_mod_mask()
        if event.keyval == Gdk.KEY_F5:
            web.reload()
            return True
        if event.keyval in (Gdk.KEY_q, Gdk.KEY_Q) and zustand == Gdk.ModifierType.CONTROL_MASK:
            Gtk.main_quit()
            return True
        return False

    fenster.connect("key-press-event", tastenkürzel)
    Gtk.main()
    return True


def _warte_auf_remote(url, sekunden=15):
    """Pruefen, ob ein entfernter Server antwortet (statt lokal zu starten)."""
    import urllib.request
    ende = time.time() + sekunden
    while time.time() < ende:
        try:
            with urllib.request.urlopen(url, timeout=2):
                return True
        except Exception:
            time.sleep(0.4)
    return False


def _fenster_vorholen(pid=None):
    """Zweiter Weg ueber den Fenstermanager. Scheitern ist erlaubt."""
    if pfade.WINDOWS:
        return
    import subprocess
    for befehl in (["wmctrl", "-a", "Smartys Himalaya GUI"],
                   ["xdotool", "search", "--name", "Smartys Himalaya",
                    "windowactivate", "--sync"]):
        try:
            if subprocess.run(befehl, capture_output=True,
                              timeout=4).returncode == 0:
                return
        except Exception:  # noqa: BLE001 — Werkzeug fehlt, Signal reicht
            continue


def _bereits_offen(port):
    """Eine Instanz genug.

    Antwortet auf dem Port schon unsere Oberflaeche, rueckt deren Fenster nach
    vorn und dieser Start endet ohne eigenes Fenster. Ein zweites Fenster ware
    kein Gewinn: beide rufen gleichzeitig dasselbe himalaya auf, und seit dem
    zweiten werden die Mails nicht mehr gelesen.
    """
    import json
    import urllib.request
    grund = f"http://127.0.0.1:{port}"
    try:
        with urllib.request.urlopen(grund + "/api/instanz", timeout=2) as antwort:
            daten = json.loads(antwort.read().decode("utf-8"))
    except Exception:  # noqa: BLE001 — vielleicht ein aelterer Stand ohne die Route
        try:
            seite = urllib.request.urlopen(grund + "/", timeout=2).read(4096)
        except Exception:  # noqa: BLE001 — nichts antwortet, Port ist frei
            return False
        if b"Smartys Himalaya" not in seite:
            print(f"Port {port} ist von einem anderen Programm belegt.",
                  file=sys.stderr)
            return True
        print("Es laeuft schon eine aeltere Oberflaeche auf diesem Port — "
              "das Fenster wird nach vorn geholt. Bitte diese Version "
              "aktualisieren.")
        _fenster_vorholen(None)
        return True
    if daten.get("app") != "smartys-himalaya-gui":
        print(f"Port {port} ist von einem anderen Programm belegt.",
              file=sys.stderr)
        return True
    try:
        urllib.request.urlopen(urllib.request.Request(
            grund + "/api/fenster", data=b"{}", method="POST"),
            timeout=2).read()
    except Exception:  # noqa: BLE001 — Fenstermanager versucht es trotzdem
        pass
    print(f"Die Oberflaeche laeuft bereits (Prozess {daten.get('pid', '?')}) — "
          "das Fenster wird nach vorn geholt.")
    _fenster_vorholen(daten.get("pid"))
    return True


def starten(port=8771):
    titel = "Smartys Himalaya GUI"

    # Zwei Betriebsarten:
    #   1. Server laeuft auf DIESEM Rechner (Standard) — eigener Prozess.
    #   2. Server laeuft auf einem anderen Rechner (SMARTYS_MAIL_REMOTE),
    #      etwa dem Hauptrechner im LAN. Dann wird KEIN lokaler Server
    #      gestartet: die Oberflaeche ist nur das Fenster zur Gegenstelle,
    #      und himalaya muss hier gar nicht installiert sein.
    remote = os.environ.get("SMARTYS_MAIL_REMOTE", "").strip()
    if remote:
        url = remote if remote.startswith("http") else f"http://{remote}"
        if not url.endswith("/"):
            url += "/"
        if not _warte_auf_remote(url):
            print(f"Der entfernte Server antwortet nicht: {url}", file=sys.stderr)
            print("Laeuft dort der Dienst, und ist der Tunnel offen?",
                  file=sys.stderr)
            return 1
    else:
        url = f"http://127.0.0.1:{port}/"
        if _bereits_offen(port):
            return 0
        if not _server_starten(port):
            print(f"Der interne Server antwortet nicht auf Port {port}.",
                  file=sys.stderr)
            return 1

    # Reihenfolge: pywebview (ueberall), dann GTK (Linux), dann Browser
    try:
        return 0 if _mit_pywebview(url, titel) else 1
    except ImportError:
        pass
    except Exception as e:  # noqa: BLE001
        print(f"pywebview nicht nutzbar ({e}) — versuche GTK.", file=sys.stderr)

    if not pfade.WINDOWS:
        try:
            if _mit_gtk(url, titel):
                return 0
        except Exception as e:  # noqa: BLE001
            print(f"GTK nicht nutzbar ({e}) — oeffne den Browser.", file=sys.stderr)

    import webbrowser
    print(f"Oeffne die Oberflaeche im Browser: {url}")
    webbrowser.open(url)
    # Ohne eigenes Fenster muss der Prozess leben bleiben, sonst ist der
    # Server sofort weg.
    try:
        while True:
            time.sleep(3600)
    except KeyboardInterrupt:
        return 0


def main():
    import argparse
    p = argparse.ArgumentParser(prog="smartys-himalaya-gui-desktop",
                                description="Smartys Himalaya GUI als eigenes Fenster")
    p.add_argument("--port", type=int, default=int(os.environ.get("SMARTYS_MAIL_PORT", "8771")))
    args = p.parse_args()
    sys.exit(starten(port=args.port))


if __name__ == "__main__":
    main()
