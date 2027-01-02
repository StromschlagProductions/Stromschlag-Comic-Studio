# Stromschlag Comic Studio 1.5.1

Browser-App für Comicseiten im DIN-A4-Hochformat. Im Projektordner mit `python3 -m http.server 3000` starten. Die statischen Dateien im Hauptverzeichnis laufen auch auf GitHub Pages.

- **Datei → Neues Projekt** öffnet eine leere Seite. Unter Panels die Aufteilung und Abstände wählen. Unten über die Seitenzahl Seiten duplizieren oder löschen.
- Bilder in Panels ziehen, unter Bilder einpassen und verschieben. Während des Ziehens erscheint der Bildüberstand mit 35 % Deckkraft bis zum Rand der Arbeitsfläche. Beim Loslassen verschwindet die Vorschau. Zeichnungen folgen dem Bild auch beim Drehen, Spiegeln und Tauschen. Eine Bildsperre schützt den Ausschnitt und lässt Zeichnen weiter zu.
- Unter Zeichnen eine der zwölf Projektfarben antippen. Im Palettendialog Farben ändern, die aktuelle oder zuletzt benutzte Farbe einem Feld zuweisen und ganze Paletten als JSON sichern oder laden.
- Beim Schreiben einzelne Wörter markieren und über die kleine Leiste fett, kursiv oder farbig setzen. Die Wortfarbe bleibt auch bei späteren Änderungen der Palette erhalten. Effekttexte haben eigene Zeichenwerkzeuge. Der Radierer wirkt ausschließlich auf die Zeichnung.
- Sprechblase aufziehen, schreiben und direkt die nächste aufziehen. Das Werkzeug bleibt aktiv. Gelb bewegt die Spitze, Blau biegt den Schweif. Die Spitze in eine zweite Blase ziehen, um sie zu verbinden. Beide Übergänge sind offen. Schiebe die verbundenen Blasen übereinander, um die innere Kontur verschwinden zu lassen. Der Steg übernimmt die Kontur der Ausgangsblase. Dort lässt er sich über **Steg → Gebogen** und **Krümmung** biegen. Zum Lösen den gelben Griff herausziehen.
- Neue Sprechblasen zentrieren den Dialog anhand der sichtbaren Buchstaben. Bei bestehenden Blasen lässt sich **Text optisch zentrieren** unter **Typografie & Abstände** aktivieren. Mit **Wort** eine Textauswahl auf ganze Wörter erweitern. Mit **Zusammenhalten** einen Namen wie „Dr. Müller“ in einer Zeile halten. **Umbruch erlauben** hebt die Bindung auf. Manuelle Zeilenwechsel bleiben erhalten.
- **Bearbeiten → Font-Mixer** kombiniert eine Grundschrift mit bis zu acht Zusatzschriften. Einzelne Zeichen zuordnen oder bei Wiederholungen, fortlaufend oder nach einem gespeicherten Zufallsmuster wechseln. Die Vorschau ändert den Dialogtext nicht. Zeilenumbrüche verändern das Muster nicht. OpenType und Kerning wirken innerhalb gleich formatierter Abschnitte.
- **Speichern** im Mixer legt eine lokale Vorlage an. **Übernehmen** weist dem ausgewählten Text eine unabhängige Kopie zu. Ohne Auswahl lässt sich der Dialogstandard setzen. **Lettering-Editor → Schriftwechsel** überträgt Vorlagen mit Vorschau auf mehrere Seiten. Die .comic-Datei enthält die verwendeten Mischungen und importierten Schriften, die .stromfonts-Sicherung auch die Vorlagen. Es entstehen keine neuen Fontdateien.
- **Schriften** öffnet die Bibliothek. Mit der Titelleiste verschieben, unten rechts die Größe ändern und per Doppelklick auf die Titelleiste maximieren oder wiederherstellen. Der Browser merkt sich die Fensterposition, Größe und Ansicht. Die Übersicht zeigt mehrere Schriftproben nebeneinander, die Liste den vollständigen Text. Rechts steht das Schriftprofil, bei wenig Platz über **Profil** erreichbar.
- **Schriften → Installierte Schriften** öffnet nach Freigabe die Systemauswahl in Desktop-Chrome und Edge über HTTPS oder localhost. Mit eigenem Text vergleichen, Familien oder einzelne Schnitte markieren und übernehmen. Nur die Auswahl wird als Kopie im Browserprofil gespeichert. Ohne Zugriff auf Systemschriften funktioniert **Dateien importieren** weiter.
- **Schriften → Sicherung** erstellt eine lokale .stromfonts-Datei mit den importierten Schnitten, Studio-Profilen, Sammlungen, Favoriten, Sortierung, zuletzt verwendeten Schriften und der Standardschrift. Am zweiten Gerät über **Sicherung öffnen → Bibliothek ergänzen** laden. Vorhandene Schriften bleiben erhalten. Die Option zur Übernahme der Einstellungen kann bestehende Studio-Profile ändern und damit die Darstellung lokaler Projekte beeinflussen. Projektspezifische Profile liegen weiterhin in der .comic-Datei. Es gibt keine automatische Synchronisierung oder Lizenzprüfung. Nur bei entsprechender Lizenz übertragen.
- In der Schriftbibliothek Dateien importieren, mit Pfeiltasten durchblättern und per Häkchen Kandidaten für den Filter Vergleich auswählen. Schriftprofile ändern alle Verwendungen im Browser. OpenType-Funktionen hängen von Schrift und Browser ab.
- Die Projekte bleiben im lokalen Browserspeicher, soweit verfügbar. Über Datei zusätzlich als .comic sichern. Enthält verwendete importierte Schriften und Bilder. Vor Weitergabe Lizenzen prüfen. Keine Synchronisation zwischen Geräten.
- Browserdruck mit SVG für Lettering und Rahmen über gerastertem Artwork. Die Arbeitsfläche verwendet 1000 Einheiten pro 210 mm. Die ursprünglichen Bilddateien bleiben in der Projektdatei erhalten.

Die Lizenzen für Selawik, DM Sans, Comic Neue, Bangers und Lucide liegen in assets. Die Beispielillustration wurde mit KI erzeugt.

## Projekte und Kompatibilität

Version 1.0 verwendet weiterhin das .comic-Dateiformat der Version 0.9.23. Beim Öffnen einer Datei entsteht ein eigener lokaler Comic. Schlägt das Lesen eines Bildes oder einer Schrift fehl, bleibt das bisherige Projekt geöffnet. Die lokale Sicherung gilt für das aktuelle Browserprofil. Sichere wichtige Arbeiten zusätzlich als .comic-Datei und beachte beim Weitergeben die Schriftlizenzen.

## Arbeitsfläche und Tastatur

Unter **Hilfe → Bedienhinweise** lassen sich kurze Tipps ein- und ausschalten oder zurücksetzen. Die Hinweise zum Verbinden und Überlappen von Sprechblasen erscheinen je einmal pro Sitzung und höchstens zweimal pro Browserprofil. Der Tipp zu **Alt + Ziehen** erscheint beim ersten Duplizieren auf Geräten mit Mausbedienung. Die Einstellungen bleiben unabhängig vom Comic und den erweiterten Werkzeugtipps.

- **Werkzeuge → Tastaturbefehle** zeigt die Standardbelegung. Befehl suchen, Kürzel anklicken und Tasten drücken. Bei einem Konflikt die bisherige Belegung mit dem Kreuz lösen. **Übernehmen** speichert im Browser. Über Exportieren und Importieren lässt sich die Belegung als JSON übertragen. Am Mac funktioniert auch ⌘ für Strg.
- **V** wählt aus, **S** erstellt eine Blase, **C** eine Caption und **T** freien Text. **F2** bearbeitet den ausgewählten Text. **B** wählt den Pinsel, **E** den Radierer, **I** die Pipette und **M** die Rechteckauswahl zum Zeichnen. **D** setzt Schwarz und Weiß, **X** tauscht die beiden Farben.
- **H** oder die gehaltene Leertaste verschiebt die Ansicht. **Z** und Klick vergrößern, Alt-Klick verkleinert. Mit den beiden diagonalen Pfeilen links unten oder **Tab** blendest du die Leisten aus und wieder ein. Dein Werkzeug bleibt aktiv.
- Pfeiltasten verschieben die Auswahl, mit Umschalt in Zehnerschritten. **Alt beim Anpacken** zieht eine Kopie des Textobjekts oder der Gruppe auf. Umschalt beim Ziehen beschränkt die Bewegung auf eine Achse. **Umschalt+T** startet das Transformieren über die vorhandenen Griffe. Mit Enter übernehmen oder mit Esc verwerfen.
- **Alt+←/→** ändert die Laufweite, **Alt+↑/↓** den Zeilenabstand. **Strg+Umschalt+Punkt/Komma** ändert die Schriftgröße um einen halben Punkt. Diese Kürzel wirken auch beim Tippen auf das ganze Textobjekt.
- **Rechtsklick** oder langes Antippen in der Auswahl öffnet die passenden Aktionen für Text oder Panel. Über den **Formatpinsel** Schrift, Blasengestaltung und Schweif einzeln wählen, dann weitere passende Ziele antippen. **Fertig** oder **Esc** beendet den Pinsel.
- **Ansicht → Arbeitsbereiche** bietet Lettering, Layout und Zeichnen. Die aktuelle Anordnung mit Leisten, Werkzeug, Größen und Hilfslinieneinstellungen unter einem Namen speichern. Hier lassen sich auch die Schnellwerkzeuge am Objekt und die Werkzeugtipps anpassen. Arbeitsbereiche und Tastenbelegungen bleiben lokal im Browser.

## Glyphen und Kerning

Beim Schreiben ein Zeichen markieren und **A⁺** wählen. Über die Eigenschaften oder den Lettering-Editor öffnet **Glyphen & Kerning** dasselbe Fenster. In der Zeichenleiste lässt sich eine einzelne Stelle auswählen. Der Abstand davor wird in Tausendstel Geviert gespeichert und am Zeilenanfang ausgesetzt.

**Varianten** zeigt die Grundform, erkannte OpenType-Einzelersetzungen, Alternativsätze und benannte Varianten. **Alle Glyphen** zeigt auch Formen ohne eigenen Unicode. Suche über Zeichen, Glyphennamen, ID oder U+0041. **Form zuweisen** bewahrt den ursprünglichen Buchstaben. **Dahinter einfügen** ergänzt ein codiertes Zeichen. **Automatisch** löst die Form, **Null** setzt den Abstand zurück. Festgelegte Formen behalten ihre Schrift und ihren Schnitt auch bei projektweitem Schriftwechsel. Die .comic-Datei speichert die benötigten importierten Schriften. Systemschriften ohne lesbare Fontdatei und manche Webfonts erlauben keine Einzelglyphenauswahl.

Die Höhenanpassung im Font-Mixer gilt für die aktuelle Mischung. Die entsprechende Schaltfläche in der Bibliothek verändert das Schriftprofil. Als Maß dient der Median der sichtbaren Höhe mehrerer Großbuchstaben. Prüfe das Ergebnis in deiner Sprechblase. Die Hinweise im Lettering-Editor, bei der Umbruchauswahl und unter **Comic prüfen** sind Empfehlungen und verändern keine Texte.

## Lettering-Editor

Mit **Umschalt+L**, unten über **Lettering-Editor** oder unter **Bearbeiten → Lettering-Editor** öffnet sich die Textübersicht. Das Fenster lässt sich verschieben, unten rechts skalieren und mit einem Doppelklick auf die Titelleiste maximieren. Auf schmalen Bildschirmen stehen die Ansichten als Reiter zur Verfügung.

- Die Liste enthält platzierte Texte in Seiten- und Panelreihenfolge. Innerhalb eines Panels stehen die oberen Texte zuerst. Nach Seite, aktueller Auswahl, Textart oder verknüpfter Skriptrolle filtern. Eine Blase auf der Vorschauseite antippen, mit **Detail** vergrößern und über **Zur Seite** zum Original springen.
- **Text** bearbeitet den Comic direkt. Schriftfamilie mit den Pfeilen durchgehen, Punktgröße, Zeilen-, Wort- und Zeichenabstand einstellen. In normalen Texten einzelne Wörter für Fett, Kursiv oder Farbe markieren. Bei Effekttexten gilt die Gestaltung für den gesamten Schriftzug. **Strg+Enter** springt zum nächsten Treffer, **Strg+Umschalt+Enter** zurück. Die importierten Skriptkarten bleiben unverändert.
- **Ersetzen** sucht wörtlich, auf Wunsch mit Beachtung der Großschreibung oder nur nach ganzen Wörtern. Zum Entfernen das Ersatzfeld leer lassen. **Schriftwechsel** tauscht die Familie im gefilterten Bereich mit dem jeweiligen Schriftprofil. Größe und Schnittwünsche bleiben erhalten.
- Beide Sammelaktionen zeigen vorab die betroffenen Stellen an. Einzelne Texte per Häkchen ausnehmen. Gesperrte und ausgeblendete Objekte werden übersprungen. Auf geänderte Umbrüche, Rahmen und mögliche Beschnittprobleme achten. Hinweise sind Näherungen. Erst **Übernehmen** ändert das Projekt. Der ganze Vorgang lässt sich auf einmal rückgängig machen.

## Dialoge setzen

- **Schriften → A4-Schriftprobe** zeigt den Probelesetext in 7, 8, 9, 10 und 11 Punkt mit 100 und 120 Prozent Zeilenabstand. Markiere bis zu fünf Familien pro Blatt oder verwende die aktuelle Schrift. Der gewählte Schnitt und das jeweilige Profil gelten für alle Größen. Drucke mit 100 Prozent und miss die 50-mm-Linie nach.
- Die Vorschau im Schriftprofil vergleicht Kerning und Zeichenvarianten am eigenen Satz sowie an Buchstabenpaaren. Welche Alternativen funktionieren, hängt vom jeweiligen Schnitt ab. Für automatisch wechselnde Zeichen in Dialogen eignet sich **Browserdruck**. Der PDF-Export als einzelne Zeichenpfade weist bei erkannten kontextabhängigen Varianten auf den Browserdruck hin.
- **Umbrüche vergleichen** zeigt bis zu sechs Blasen mit unterschiedlicher Aufteilung. Feste Zeilenwechsel, Schriftgröße und Hervorhebungen bleiben erhalten. Achte beim Verschieben auf die Hinweise zu knappen Abständen und gekreuzten Schweifen.
- **Blase & Panelrand** verbindet eine Blase mit einer Kante eines rechteckigen Panels. Wähle **Frei**, um sie zu lösen. Für zwei Sprecher gibt es eine zweite Spitze. Bei **Stimme im Off** endet der Schweif an der nächsten Panelkante. **Ausbruch** vergrößert die letzte Zeile eines mehrzeiligen Dialogs am unteren Rand.
- Die automatische Schweifbreite orientiert sich am großen O der Schrift. Deaktiviere **Breite nach Schrift**, um sie von Hand einzustellen. Bei **S-Kurve** steuerst du die Krümmung mit zwei blauen Griffen. Die Sternspitze zeigt zum Beispiel, dass jemand hinter einer Tür spricht.

## Zeichenhilfen und Lettering

- **Zeichnen → Ebenenspalte** zeigt die Ebenen des gewählten Panels auf breiten Bildschirmen separat. Auf schmalen Geräten stehen sie in den Eigenschaften. Ordne Ebenen mit den Pfeilen oder per Ziehen neu. **Sperren** schützt vor Übermalen und Löschen. Mit **Alpha-Sperre** färbst du nur vorhandene Striche um. **Schnittmaske** begrenzt die Ebene auf den sichtbaren Inhalt der nächsten darunterliegenden Basisebene.
- **Auswahl & Füllung** begrenzt Striche, Radierer und Farbfüllungen auf Lasso, Polygon, Rechteck oder Ellipse. Mit **Weiche Kante** den Übergang einstellen. **Als Ebenenmaske** blendet die übrige Zeichnung aus. Die Maske kannst du umkehren, ausschalten, als Auswahl laden oder entfernen. Die .comic-Datei enthält die editierbaren Masken. Beim PSD-Export wird ihre Wirkung in die einzelnen Pixelebenen eingerechnet.
- **Perspektive** unterstützt ein bis drei Fluchtpunkte pro Seite. Die ersten beiden liegen auf einem gemeinsamen Horizont. Mit **Linien führen** wählt die erste Bewegung die Zeichenrichtung. Für freies Zeichnen bei sichtbarem Raster das Häkchen entfernen.
- **Konturpinsel** im Stiftmenü zeichnet mit Füllfarbe, ein oder zwei Konturen und optionalem Schatten. Breite oder Versatz auf null schaltet den jeweiligen Effekt aus.
- **Stilvorlagen** zeigt Sprechblasen und Captions als Vorschau. Wähle vor dem Aufziehen einen Stil oder speichere eine ausgewählte Blase unter eigenem Namen im Browser.
- **Aufhellen** oder **L** hellt die Zeichnung auf. **Referenz** zeigt die aktuelle Seite, eine andere Seite oder ein lokales Bild in einem eigenen beweglichen Fenster. Zoome mit Mausrad oder zwei Fingern. Ein Doppelklick passt das Bild wieder ein. Die Referenz und die Aufhellung sind reine Ansichtshilfen und erscheinen in keinem Export.

## Handbuch, Objektschutz und Archiv

Unter **Hilfe → Handbuch** oder mit **F1** stehen neun durchsuchbare Kapitel mit Zeichnungen bereit. Das Handbuch funktioniert auch offline.

Mit **Objekte** oder **Ansicht → Textobjekte verwalten** lassen sich Sprechblasen, Captions und Schriftzüge sperren und ausblenden. Bei Gruppen gilt das für alle Mitglieder. Gesperrte Objekte lassen sich weiterhin drucken und als Referenz für das Einrasten verwenden. Ausgeblendete Texte fehlen in der Leseansicht, im PDF und im PNG. Die PSD enthält sie als ausgeschaltete Ebenen. Mit **A** wechselst du kurz zur reinen Zeichnung, ohne den Export zu verändern.

**Strg+S** speichert eine .comic-Datei. **Strg+Umschalt+S** oder **Datei → Projektarchiv** zeigt vor dem Download eine Übersicht der benötigten Ressourcen. Das Archiv enthält zusätzlich die benutzten Beispielmotive als eigenständige Bilder. Beim Öffnen in einem anderen Browser bleiben die mitgebrachten Schriftprofile dem importierten Projekt zugeordnet. Andere Projekte behalten ihre Einstellungen. Systemschriften, lokale Sicherungsstände, unbenutzte Schriftfamilien, globale Werkzeugvoreinstellungen und das Druckereiprofil werden nicht mitgegeben. Beim Weitergeben die Lizenz aller enthaltenen Schriftschnitte beachten. Verwende nur vertrauenswürdige Projektdateien und Druckprofile.

## Objekte auswählen, gruppieren und kopieren

Unter **Auswahl** mit Umschalt-Klick Objekte hinzufügen oder abwählen. Auf dem iPad **Mehrfachauswahl** aktivieren und Sprechblasen, Captions, Texte oder Effekte auf der Seite oder in der Liste antippen. Ziehe einen Rahmen über die Mittelpunkte der gewünschten Objekte. Mit Umschalt erweitert der Rahmen die bestehende Auswahl. Escape hebt die Auswahl auf.

Ziehe ein markiertes Objekt, um die Auswahl samt Schweifspitzen zu bewegen. Bei einer einzelnen Blase bleibt die Spitze wie bisher verankert. **Gruppieren** hält die Auswahl im Projekt zusammen. Beim Zusammenfassen mehrerer Gruppen entsteht eine gemeinsame Gruppe. Das Stiftsymbol neben einem Eintrag öffnet den einzelnen Text.

Unter **Bearbeiten** findest du die Befehle auch ohne Tastatur. Außerhalb der Texteingabe gelten Strg+A für alle Textobjekte der Seite, Strg+G zum Gruppieren, Strg+Umschalt+G zum Lösen, Strg+D zum Duplizieren und Strg+C/X/V zum Kopieren, Ausschneiden und Einfügen. Auf dem Mac funktioniert auch die Befehlstaste. Die Objektablage gilt im aktuellen Studio-Tab bis zum Neuladen. Auf anderen Seiten bleiben die Positionen erhalten, Kopien auf derselben Seite erscheinen versetzt. Verbindungen zwischen mitkopierten Blasen bleiben innerhalb der Kopie. Bilder, Panels und Zeichenebenen haben eigene Werkzeuge.

## Projektübersicht und Sicherungen

Unten links auf **Projekte** oder auf **Datei → Meine Comics** klicken. Die erste Seite dient als Cover. Auf ein Cover tippen, um das Heft zu öffnen. Die Übersicht kann beim Start erscheinen, wenn **Beim Start zeigen** aktiviert ist. Standardmäßig setzt das Studio die letzte Sitzung fort. Eine bisherige Sitzung aus V0.8.1 übernimmt es beim ersten Start. Beim Wechsel wird der aktuelle Comic lokal gespeichert. Das Öffnen einer .comic-Datei legt ein separates Projekt an. Rückgängig und Wiederholen gelten jeweils für das gerade geöffnete Projekt.

Du kannst Projekte kopieren, das geöffnete Heft umbenennen und andere Hefte in den Papierkorb legen. Dort kannst du sie zurückholen oder mit ihren Sicherungen endgültig löschen.

- Das Studio speichert Änderungen nach einer kurzen Pause automatisch in IndexedDB. Bei längerer Eingabe erfolgt auch zwischendurch eine Sicherung. Ein laufender Stiftstrich wird erst abgeschlossen. Auf **Lokal gesichert** achten, bevor du den Tab schließt.
- **Sicherungen** zeigt den ersten Stand und später bei Änderungen etwa alle fünf Minuten einen weiteren Stand. Die letzten acht automatischen Stände bleiben erhalten. Benannte Stände werden separat aufbewahrt. **Als Kopie öffnen** erhält das bisherige Projekt. Unveränderte Bilddateien teilen sich innerhalb eines Hefts den Speicherplatz über mehrere Stände. Die Schriftbibliothek und Schriftprofile gelten browserweit.
- Bearbeite Comics möglichst in einem Tab. Wenn ein anderes Fenster inzwischen gespeichert hat, verhindert das Studio das Überschreiben des neueren Stands. Die Änderungen im älteren Tab als .comic-Datei sichern, dann neu laden.
- **Wichtig** Die lokalen Sicherungen liegen im selben Browserprofil wie das Projekt. Das Löschen der Websitedaten, Speichermangel oder ein Geräteverlust kann alle lokalen Stände betreffen. Regelmäßig über **Projekte → Aktuellen Comic als Datei sichern** eine unabhängige .comic-Datei speichern. Sie enthält das aktuelle Heft samt Hilfslinien, Bildern und verwendeten importierten Schriften, ohne die Versionshistorie. Zugriff auf einem anderen Gerät erfolgt über diese Datei.

## Lesemodus

**Lesen** unten links oder **R** öffnet die aktuelle Seite ohne Werkzeuge, Hilfslinien oder Auswahlmarkierungen. Mit **D** zwischen Einzel- und Doppelseiten wechseln. Die Einstellung zur ersten linken oder rechten Seite entspricht der Druckausgabe. Blättern per Wischen, Tippen am Rand, Pfeiltasten oder Bild auf/ab. Pos1 und Ende springen an den Anfang und Schluss. In die Mitte tippen, um die Bedienelemente umzuschalten. Vollbild steht in unterstützten Browsern zur Verfügung. Mit **Esc** oder **R** zur bisherigen Bearbeitung zurückkehren. **Bearbeiten** öffnet die aktuelle Leseposition im Editor.

## Comic-Raster und Aktionslinien

Über **Effekte → Raster & Aktionslinien** oder **Bilder** ein Panel auswählen. Die obere Reihe zeigt Punkte, Schraffur und Kreuzschraffur. Die untere zeigt die Aktionslinien. Pro Panel können gleichzeitig ein Raster und ein Linieneffekt aktiv sein. Die goldene Fläche markiert den bearbeiteten Effekt, der goldene Rand den zweiten. Tippe auf die Vorschau, um wieder zu seinen Einstellungen zu wechseln. Die Wahl eines anderen Stils derselben Reihe ersetzt den bisherigen Effekt. Über das Auge kannst du ihn ausblenden, über den Papierkorb entfernen.

- Unter **Verlauf** stehen ein gleichmäßiger, ein linearer und zwei radiale Verläufe zur Wahl. Der Verlauf verändert die Punktgröße bzw. Strichstärke. Abstand und Winkel bestimmen die Ausrichtung des Rasters.
- **Tempo** zeichnet parallele Bewegungslinien. **Fokus** lässt Linien nach innen spitz zulaufen. **Explosion** richtet die Spitzen nach außen. Der Regler **Freie Mitte** schafft Platz für das Motiv. **Neu mischen** ändert nur die Verteilung der Striche.
- Tippe oder ziehe im aktiven Panel, um den Mittelpunkt von Verlauf oder Linien zu verschieben. Ein Tipp auf ein anderes Panel wechselt zunächst das Panel. **Zentrieren** setzt die Position zurück. **Esc** wechselt zur Auswahl.
- Die Effekte bleiben innerhalb der Panelform und liegen unter den Zeichenebenen und dem Lettering. **Hinter das Bild legen** eignet sich für freigestellte Motive mit transparentem Hintergrund. Bei einem deckenden Foto kannst du die Effekte über das Bild legen und mit der Deckkraft abschwächen.
- Die Projektdatei speichert die Einstellungen. Bei der Ausgabe werden die Effekte in der Auflösung der Bilddaten berechnet, auch beim PDF mit Vektorpfaden. PSD enthält pro Effekt eine eigene Pixelebene, einschließlich ausgeblendeter Effekte. Prüfe feine Raster vor dem Auflagendruck mit einem Ausdruck in Originalgröße auf Moiré.

Zum Weiterlesen gibt es Anwendungsbeispiele für [Rasterfolien](https://help.clip-studio.com/en-us/manual_en/540_comic/Screentones.htm), [Bewegung und Fokus](https://help.clip-studio.com/en-us/manual_en/540_comic/Speed_lines_and_Focus_lines.htm) und [Halbtonmuster](https://docs.krita.org/en/reference_manual/filters/artistic.html#halftone).

## Raster und Hilfslinien

Unter **Raster** unten links oder **Ansicht → Raster & Hilfslinien** die Hilfen einzeln aktivieren. Außerhalb von Textfeldern stehen folgende Tastenkürzel zur Verfügung.

- **G** zeigt ein Gitter mit einstellbarem Abstand zwischen 2 und 50 mm.
- **Umschalt+H** zeigt die Seiten- und Panelmitten, Innenränder sowie eigene horizontale und vertikale Linien. Bei schrägen Panels beziehen sich Mitte und Innenrand auf das umschließende Rechteck. Die Linien enden an der Panelform.
- **Umschalt+M** lässt Sprechblasen und Schriftzüge an Mittelpunkten, Kanten, Innenrändern, anderen Textobjekten sowie sichtbaren Hilfslinien und Rasterpunkten einrasten. Pink markiert das jeweilige Ziel. Drücke **Alt** erst nach dem Anpacken für freie Bewegung.

Mit **Umschalt+M** erkennt das Studio beim Verschieben einer Blase, eines Textobjekts oder einer Auswahl gleiche Lücken zwischen benachbarten Objekten in derselben Reihe oder Spalte. Zwei pinke Maßlinien zeigen den Abstand in Millimetern an. Bei drei oder mehr markierten Objekten unter **Gleiche Abstände** horizontal oder vertikal verteilen. Eine Gruppe zählt als Einheit. Die beiden äußeren Objekte bleiben an Ort und Stelle. Gemessen wird zwischen den umschließenden Rechtecken ohne Schweife.

Beim Ziehen einer Schweifspitze oder des Kurvengriffs zeigt eine gestrichelte Verlängerung die Zielrichtung. Als Orientierung empfiehlt [Blambot](https://blambot.com/pages/comic-book-grammar-tradition), den Schweif auf den Mund auszurichten und etwa auf halbem Weg dorthin enden zu lassen. Bei einer Gedankenblase ist der Kopf das Ziel.

Die Position eigener Linien in Millimetern von links bzw. von oben eintragen und auf **+** drücken. Mit der Auswahl an einem freien Abschnitt verschieben oder den Wert in der Liste bearbeiten. **Linien sperren** verhindert versehentliches Verschieben. Eigene Linien gehören zur jeweiligen Seite und unterstützen Rückgängig. Die Anzeigeoptionen bleiben auf dem Gerät. In den Exporten, im Lesemodus und in der Seitenvorschau erscheinen keine Bearbeitungshilfen.

## Titel und Soundeffekte

**Effekte** wählen, einen Stil antippen, auf die Seite klicken und direkt schreiben. Esc oder ein Klick außerhalb zeigt den gestalteten Schriftzug. Auf einem vorhandenen freien Text geht das auch über **Effekte hinzufügen**. Rechts lassen sich Farbverlauf, Doppelkontur, räumliche Tiefe, Schlagschatten, Bogen, Welle, Perspektive und Explosionsform einstellen.

**Schriftzug auswählen** und eine Ecke ziehen, um die Proportionen zu erhalten. Halte einen zweiten Finger auf der Arbeitsfläche oder am PC die Umschalttaste gedrückt, um Breite und Höhe unabhängig zu ändern. Seitengriffe strecken nur eine Achse. Ziehe am goldenen Drehgriff oder außerhalb einer Ecke zum Drehen. Umschalt rastet dabei in 15-Grad-Schritten ein.

Mit **Vordergrund nachzeichnen** umrundest du einen Teil des Motivs, etwa die Hand einer Figur. Der Schriftzug verschwindet innerhalb der Fläche und bleibt bearbeitbar. Die Fläche bleibt an ihrer Position auf der Seite. Mit **Letzte Abdeckung lösen** entfernst du sie wieder.

**Einzelne Buchstaben** aufklappen. Ein Zeichen direkt auf der Seite ziehen oder rechts auswählen und drehen, verschieben oder skalieren. Die Anpassungen gehören zur Zeichenposition ohne Leerzeichen. **Speichern** im Effektbereich merkt sich den Stil lokal ohne Text und Einzelpositionen. Die angewandten Effekte bleiben in der Projektdatei editierbar. Der Zeichenmodus für Effekte behandelt Buchstaben einzeln. Für fortlaufenden Text mit kontextabhängigen Alternativen die normalen Text- und Sprechblasenwerkzeuge verwenden.

## Panels, Cover und Zeichnen

- **Panels → Panel teilen → Diagonal** wählen und eine Linie durch das Panel ziehen. Nach dem Schneiden lässt sich der Steg verschieben.
- Unter **Panel frei formen** die goldenen Ecken bewegen und blaue Mittelpunkte zu weiteren Ecken ziehen. Bis zu 24 Punkte sind möglich. Die Form beschneidet Bild und Zeichnung innerhalb des Panelbereichs. Vor einem weiteren Schnitt in diesem Panel die freie Form zurücksetzen.
- **Cover · Bild bis zum Rand** verwendet die ganze Seite. Wenn belegte Panels dabei verschwinden würden oder das erste Panel geteilt oder frei geformt ist, fügt das Studio vorher eine leere Seite ein. Bild einsetzen und unter Panels **Covertitel einfügen** wählen.
- Bei Sprechblasen sind zusätzliche Linienarten, ein Blitzschweif, eine Variante ohne Spitze und die Deckkraft einstellbar. Unter **Zeichnen** gibt es eine Breitfeder mit verstellbarem Winkel, Glättung und eine Druckkurve für Stifte.

### Maus und Stift

Unter **Zeichnen → Mausglättung** stellst du die Stabilisierung von 0 bis 100 % ein. Der Startwert beträgt 45 %. Für kleine Details eignet sich eine niedrigere Einstellung, für weite Bögen eine höhere. Auch bei 0 % verbindet das Studio die Punkte zu einer durchgehenden Kurve. Anfang und Ende folgen der Maus. Zum Zeichnen feiner Details am besten vor dem Strich hineinzoomen. Der Fineliner startet auf Geräten mit präzisem Hauptzeiger ohne Touchscreen bei 4 px.

Unter **Zeichnen** stehen Fineliner, Bleistift, Pinsel, Breitfeder, Comic-Tusche, Manga-Feder, Marker und Schraffierstift zur Wahl. Die vier Symbole dienen der Schnellauswahl. Der Farbwähler gilt für alle Stifte. Für die druckabhängigen Funktionen brauchst du einen Stift und einen Browser, der die entsprechenden Messwerte liefert.

### Stift einstellen

Wähle **Comic-Tusche → Stift einstellen** und zeichne im Testfeld. Die Regler berechnen auch bereits gezeichnete Testlinien neu. **Beispiel** simuliert einen druckempfindlichen Stift. **Übernehmen** ändert das gewählte Profil. **Kopie speichern** legt unter einem neuen Namen einen eigenen Stift an. Die Profile bleiben im aktuellen Browser. Die fertigen Striche gehören zur Seite und behalten beim Öffnen ab Version 0.9.2 ihre Form, auch ohne das ursprüngliche Stiftprofil. Frühere Zeichnungen werden unverändert mit ihrem bisherigen Verfahren wiedergegeben.

- **Linie** regelt Glättung je Eingabegerät, zusätzliche Stabilisierung bei schnellen Strichen und den Filter für kleine Ausreißer. „Ausdruck erhalten“ reduziert den Filter an engen Richtungswechseln.
- **Formen beim Stillhalten** ist direkt unter der Stiftauswahl und in **Stift einstellen** pro Stift zuschaltbar. Am Strichende gut eine halbe Sekunde stillhalten. Loslassen übernimmt die erkannte Form, Weiterziehen bringt den Freihandstrich zurück. Die Erkennung unterstützt Geraden, Bögen, Linienzüge, Kreise, achsenparallele Ellipsen und einfache Drei- und Vierecke. Das Ergebnis ist ein Strich auf der Zeichenebene.
- **Druck** trennt Mindestbreite und Deckkraft. Die drei weißen Punkte in der Kurve kannst du nach oben oder unten ziehen. Weiter oben reagiert der Stift stärker. „Linear“ setzt die Kurve zurück.
- **Spitze** bestimmt Breite, Deckkraft, Verjüngung an beiden Enden, Geschwindigkeit, Neigung, Körnung und Schraffur. Beim Zeichnen mit der Maus funktionieren auch Verjüngung und die Geschwindigkeitssteuerung.

`python3 tests/brushes.py` prüft Profile, Testfeld, Druckkurve, Formen, Ebenen und erneutes Öffnen in Chromium.

`python3 tests/mouse_ink.py` prüft unter anderem stufige Mausbewegungen, unterschiedlich gebündelte Eingaben, Ecken, Deckkraft, Radieren und die Übereinstimmung nach dem erneuten Öffnen.

## Seiten und Panels exportieren

**Exportieren → Aktuelle Seite als PNG** speichert die ausgewählte Seite mit sichtbarem Lettering als flaches Bild. **Aktuelle Seite als PSD mit Ebenen** erstellt die aktuelle Seite in RGB mit 2480 × 3508 Pixeln und 300 ppi. Bilder, bemalte Zeichenebenen, Panelrahmen und einzelne Schriftobjekte liegen auf Pixelebenen. Die Bilder sind auf die sichtbaren Panelbereiche zugeschnitten. Die .comic-Datei für spätere Textänderungen, Effekte und andere Bildausschnitte aufheben. Große Seiten mit vielen Ebenen benötigen viel Arbeitsspeicher.

**Exportieren → Panels als PNG oder PSD** zeigt alle Panels der aktuellen Seite mit Vorschau und Pixelmaßen. Tippe auf ein Panel oder wähle **Alle als ZIP** für eine nummerierte Datei pro Panel. Beide Formate verwenden die Größe des Panels auf der A4-Seite mit 300 ppi.

- **Lettering** umfasst Sprechblasen, Captions, Text und Soundeffekte. Überstehende Teile werden an der Panelkontur beschnitten. Für vollständige panelübergreifende Motive die ganze Seite speichern.
- **Rahmen** schließt die Außenkante des Rahmens ein. Ohne Rahmen erhältst du nur den Bildausschnitt.
- **Transparenter Hintergrund** lässt das Papier weg. So bleiben freie Flächen und die Ecken schräger Panels transparent. Die Funktion entfernt keinen Hintergrund aus einer Bilddatei.
- Die PSD enthält die zugehörigen Pixelebenen einschließlich ausgeblendeter Zeichenebenen. Die PNG zeigt das sichtbare Ergebnis.

## Versionsgeschichte

**Hilfe → Was ist neu?** oder die Versionsnummer neben dem Logo öffnet die durchsuchbare Chronik. Für neue Versionen den neuesten Eintrag oben in `history.js` ergänzen. Das Logo und die Hilfe verwenden dessen Versionsnummer. Bei der Veröffentlichung die Cache-Version in `index.html` aktualisieren, anschließend `python3 update_manifest.py` ausführen und die erzeugte `sw-manifest.js` mit veröffentlichen. Mit `python3 update_manifest.py --check` lässt sich der Stand prüfen.

Die Web-App lädt neue Versionen im Hintergrund. Sobald alle Programmdateien geprüft und gespeichert sind, erscheint unten rechts der Hinweis mit **Später**. Warte vor dem Schließen auf **Lokal gesichert**. Bei einer Speicherwarnung sichere zuerst eine .comic-Datei. Schließe alle Comic-Studio-Tabs und App-Fenster. Der nächste Start verwendet die neue Version. Der Dienst arbeitet nur mit Programmdateien und lässt den Projektspeicher unangetastet. Die einzelne Offline-HTML-Datei bleibt eigenständig.

## Stil & Inspiration

Unter **Ansicht → Arbeitsbereiche → Erweiterungen** lässt sich die standardmäßig ausgeschaltete Erweiterung aktivieren. **Hilfe → Stil & Inspiration** zeigt ein Fischerboot am Leuchtturm in fünf Zeichenstilen. Vergleiche Konturen, Licht und Bildaufbau, öffne ein Motiv als Referenz oder probiere eine Übung zu Zeichnung und Lettering. Erst die Stiftauswahl übernimmt Werkzeug und Farbe. Die Beispiele liegen lokal in der App. Die Erweiterung analysiert keine Projektbilder und erzeugt keine Bilder.

Unter **Ansicht → Arbeitsbereiche → Knöpfe in Kopf- und Fußleiste** lassen sich einzelne Knöpfe ausblenden. Die Auswahl wird auch in eigenen Arbeitsbereichen gespeichert. Die Erweiterung bleibt unabhängig vom gewählten Arbeitsbereich im jeweiligen Browser ein- oder ausgeschaltet.

## Arbeitsfläche einstellen

Unter **Oberfläche** unten rechts wählst du eine Größe von 50 bis 140 %. Die Auswahl bleibt selbst bei 50 % gut erreichbar. Mit 100 % stellst du die Standardgröße wieder her. Der Zoom der Comicseite ist davon unabhängig.

Der Pfeil bei **Seiten** oben rechts blendet die Seitenleiste ein und aus. Auf schmalen Bildschirmen bleibt das Seitensymbol mit Pfeil sichtbar. Auch die Seitenzahl unten schaltet die Leiste um. An ihrer Unterkante ziehen, um die Höhe und die Größe der Vorschaubilder zu ändern. Der Pfeil am rechten Rand öffnet oder schließt die Eigenschaften. Ihre Breite lässt sich an der linken Kante einstellen. Auf schmalen Bildschirmen sitzt das Menü unten und hat einen Griff an der Oberkante.

Ein Doppelklick auf einen Griff stellt die Standardgröße wieder her. Mit der Tastatur den Griff per Tab auswählen, mit den Pfeiltasten verschieben oder mit Enter zurücksetzen. Der Browser merkt sich die Aufteilung lokal und unabhängig von der Comicdatei.

## Seitenverwaltung

Oben auf **Seiten** oder unten auf die Seitenzahl tippen. Alternativ **Ansicht → Seitenleiste ein-/ausblenden** wählen. Über die Vorschaubilder horizontal wischen oder mit dem Mausrad blättern. Antippen öffnet die Seite. Zum Sortieren mit der Maus die Miniatur oder mit dem Finger die Beschriftung darunter ziehen. Die Pfeile rechts verschieben die Auswahl. Das Plus unten hängt eine Seite an, das Blattsymbol oben fügt sie nach der Auswahl ein.

Über **Einzelseiten** zu **Doppelseiten** wechseln. Mit Seite 1 rechts steht der Titel einzeln. Dann folgen die Paare 2 und 3, 4 und 5 usw. Eine letzte linke Seite steht als Rückseite einzeln. Die erste Seite kann unter Druckausgabe auch links beginnen. Die Paare ergeben sich aus der Reihenfolge. Zum Ändern der Zuordnung in der Einzelansicht Seiten verschieben oder eine Leerseite einfügen.

Vollständige Paare lassen sich gemeinsam verschieben, duplizieren und löschen. Eine neue Doppelseite wird vor einer einzelnen Rückseite eingefügt, wenn diese ausgewählt ist. Beim Zeichnen und im PDF bleiben es einzelne A4-Seiten. Rückgängig und Wiederholen gelten auch für die Seitenverwaltung.

## Druckausgabe

Unter **Exportieren → Druckausgabe & PDF** die aktuelle Seite oder alle Seiten auswählen. Die Einstellungen bleiben im Projekt. Die Standardeinstellung ist A4 ohne Beschnitt und Marken, mit 5 mm Sicherheitsrand und ohne Bundversatz.

- **PDF herunterladen** erzeugt lokal verlustfrei komprimierte RGB-Rasterseiten mit 300 oder 600 ppi. Das A4-Endformat entspricht 2480 × 3508 oder 4961 × 7016 Pixeln. Bei vielen Seiten können große Dateien entstehen. Für den direkten Export braucht der Browser CompressionStream. Der Text ist hier Teil des Bildes.
- **PDF mit Vektorpfaden** zeichnet Rahmen, Sprechblasen, Effekte und unterstützte Schriftzeichen als Pfade. Fotos und Zeichnungen bleiben Rasterbilder in der gewählten Auflösung. Der Text ist im PDF nicht durchsuchbar. Systemschriften, nachgebildete Schnitte, WOFF2 und spezielle OpenType-Varianten können den Browserdruck oder das Raster-PDF erfordern. Bei komplexer Schriftgestaltung die Ausgabe mit der Vorschau vergleichen.
- **Browserdruck** nutzt SVG für Lettering und Rahmen über 300-ppi-Bilddaten. Für eine PDF im Druckdialog 100 % Maßstab, keine Ränder und keine Kopf- oder Fußzeilen wählen. Die Vektorerhaltung und die Unterstützung benutzerdefinierter Papiergrößen hängen vom Browser und Druckertreiber ab.
- **Beschnitt** erweitert das Blatt mit der Seitenfarbe. Beim ungeteilten, unverformten Cover vergrößert das Studio das Bild samt Zeichnung zentriert bis in den Beschnitt. Schrift und Seitenformat bleiben gleich. Für Cover entfällt der Bundversatz. Für Innenseiten lässt sich **Außenpanels bis in den Beschnitt** pro Seite aktivieren. Bei positivem Beschnitt wachsen die rechteckigen Außenpanels mit ihren Zeichnungen proportional über den Rand. Stege und Text bleiben an Ort und Stelle. Unregelmäßige Panels bleiben unverändert. Hinweise der Druckprüfung und die Doppelseitenansicht beachten. Das direkte PDF enthält TrimBox und BleedBox. Schnittmarken belegen zusätzlich 6 mm je Seite. Bei 3 mm Beschnitt ergibt sich ohne Marken 216 × 303 mm, mit Marken 228 × 315 mm. Vor der Abgabe die Vorgaben der Druckerei prüfen.
- **Bundversatz** verschiebt das Motiv auf rechten Seiten nach rechts und auf linken nach links. Das Motiv behält seine Größe. Am Außenrand kann Inhalt abgeschnitten werden. Die Doppelseitenvorschau zeigt das beschnittene Ergebnis in Lesereihenfolge. Der Export enthält weiterhin Einzelseiten.
- **Druckprüfung** warnt bei zu geringer effektiver Bildauflösung und bei Textobjekten nahe dem Seitenrand. Auf einen Hinweis klicken, um zur Seite zu springen. Hilfslinien erscheinen nur im Editor. Die Prüfung umfasst keine Schweifspitzen. Hochrechnen erzeugt keine zusätzlichen Bilddetails.

Mit laufendem Server prüft `python3 tests/press.py` mit Playwright und PyMuPDF unter anderem die Seitenmaße, die Auflösung und den Bundversatz der erzeugten PDFs.

## Vom Heft zum Druckbogen

- **Datei → Comic prüfen** durchsucht das ganze Heft. Neben der bisherigen Druckprüfung gibt es Hinweise auf leere Panels, mögliche Textverluste, fehlende Schriftzeichen, fehlende Schnitte, fast berührende Konturen und sich kreuzende Schweife. Ein Klick öffnet die Seite. Gezackte Konturen und gebogene Schweife prüft das Studio näherungsweise. Systemschriften und nicht auslesbare Fonts erfordern eine Sichtprüfung.
- Unter **Exportieren → Druckausgabe & PDF → Seitenzahlen, Umschlag & Broschüre** kannst du die Seitenzahl unten mittig oder am Außenrand platzieren. Oben oder unten platzieren, DM Sans, Comic Neue oder Bangers wählen, Größe, Randabstände und Farbe einstellen. Automatisch richtet sich nach der Helligkeit des Bildes an der Nummer. Die erste Seite und die erste Nummer sind getrennt einstellbar. Eine ausgeblendete Nummer zählt mit. Cover bleiben ohne Zahl, zählen aber bei der Nummerierung mit. Die Zahlen erscheinen in der Druckausgabe, nicht in der Projektzeichnung.
- Für den **Umschlag** liegt die letzte Seite links, die erste rechts. Das Endformat beträgt 420 mm zuzüglich Rückenbreite mal 297 mm. Den Rücken kannst du einfärben und ab 4 mm Breite beschriften. Für ein Bild im Beschnitt wähle auf beiden Seiten das ungeteilte Coverlayout. Für den separaten Buchblock gibt es ab drei Seiten den Umfang „Innenteil ohne Umschlag“.
- Die **Broschüre** verkleinert alle Seiten auf einen A4-Querbogen mit 5 mm Druckrand, fügt am Ende bei Bedarf Leerseiten ein und sortiert die Blätter für die Mittelfalz. Beidseitig an der kurzen Kante wenden. Keine weitere Broschürenmontage im Treiber wählen. Die Datei enthält RGB-Seiten.
- Unter **CMYK & PDF/X-4** ein freigegebenes ICC-Ausgabeprofil der Druckerei laden (CMYK, Klasse prtr, v2/v4, maximal 12 MB). Little CMS rechnet die sRGB-Seiten lokal relativ farbmetrisch mit Tiefenkompensation um. Die Simulation nutzt eine Rücktransformation zum Bildschirm ohne Papierweiß und ersetzt keinen verbindlichen Andruck. Das Profil wird nur für diesen Tab geladen. Der aktive Exportknopf nennt CMYK ausdrücklich.
- Der **PDF/X-4-Export** erstellt PDF 1.6 mit CMYK-Bilddaten, eingebettetem OutputIntent, XMP, TrimBox und BleedBox. Es gibt ein Raster-PDF und für unterstützte Schriften ein PDF mit Vektorpfaden. Das aktivierte ICC-Profil gilt für beide sowie den Umschlag. Der Browserdruck und die Broschüre bleiben RGB.
- **Schwarzes Lettering nur auf der Schwarzplatte** ist bei CMYK voreingestellt. Voll deckendes Schwarz und die beiden Standardtöne `#101012` und `#101014` werden in Texten, Blasen und Rahmen als 100 % K ausgegeben. Fotos, Zeichnungen und andere Vollfarben durchlaufen weiter das Profil. Bei Transparenz oder Kantenglättung über farbigem Untergrund tragen die darunterliegenden Farben anteilig zum Ergebnis bei. Die Rastervorschau zeigt die Drucksimulation und vier einzeln vergrößerbare Farbauszüge der aktuellen Seite vor dem Hinzufügen von Druckmarken.
- **Druckkontrollstreifen** ist optional für direkt erzeugte PDFs und Umschläge. Passermarken, Farbfelder, Graustufen, Projektname, Seite, Farbmodus, Auflösung und Datum stehen im 10 mm breiten Zusatzrand außerhalb des Beschnitts. Der Zusatzrand schließt den Platz für die separat wählbaren Schnittmarken ein. Nur nach Druckereivorgabe einschalten.
- Das Studio ist kein PDF/X-Prüfprogramm. Vor der Produktion die Datei extern auf Normkonformität, Farbauszüge, Passer, Gesamtfarbauftrag und Druckereivorgaben prüfen.
- Der Browser lädt Little CMS 2.16 über lcms-wasm 1.0.5 erst beim Profilimport aus den lokalen Assets. Lizenzen in assets/lcms-license.txt. Die Offline-Ausgabe bettet JS und WebAssembly ein.

`python3 tests/plates.py` prüft Seitenzahlen, Anschnitt, Kontrollmarken und mit dem Ghostscript-Profil die tatsächlichen CMYK-Werte im PDF. `python3 tests/prepress.py` prüft die Anordnung der Seiten und den Umschlag, mit einem lokalen Ghostscript-Profil auch Farbvergleich, CMYK-Daten und Profil-Einbettung. `python3 tests/review.py` prüft die Comic-Prüfung, den Objektschutz und die Archivübernahme in einem frischen Browserkontext.

## Schriftfamilien

Unter **Schriften → Importieren** alle vier Dateien gemeinsam auswählen. Bei OTF und TTF liest das Studio Familiennamen und Schnitt aus den Schriftdaten. Bei Webfonts dienen Dateinamen wie `Beispiel-BoldItalic.woff2` als Hinweis. Ältere Einträge bleiben einzeln erhalten. In der Vorschau oben den Schnitt wechseln. „Ersatz“ bedeutet, dass der Browser auf einen verfügbaren Schnitt zurückgreift und gegebenenfalls Fett oder Kursiv nachbildet.

Unter **Schriftprofil & OpenType** eine eigene Sammlung eintippen und das Feld verlassen. Die Sammlung steht anschließend im Filter zur Verfügung. Kontextvarianten (calt) hängen von den Regeln der Schrift ab. Nummerierte Alternativen (salt, cv) wählen vorhandene Varianten aus. Die Liste erkannter Merkmale umfasst alle Schnitte der Familie.

Eine .comic-Datei enthält alle geladenen Schnitte jeder verwendeten Familie. Vor der Weitergabe die Einbettungs- und Weitergaberechte prüfen.

## Storyboard und Seitenplanung

**Storyboard** öffnet einen verschiebbaren Planer. An der unteren rechten Ecke die Größe verändern oder per Doppelklick auf die Titelleiste maximieren. Auf schmalen Geräten zwischen **Karten**, **Seiten** und **Panel** wechseln.

- Mit **+ Karte** Ideen sammeln oder über **Skript laden** eine lokale Datei auswählen. Szenen mit den Pfeilen sortieren. Eine Karte ins Panel ziehen oder Karte und Ziel nacheinander antippen.
- Dialoge, Captions und Soundeffekte werden zu editierbaren Textobjekten. Handlung, Atmosphäre, Musik, Übergänge, Anweisungen und ausgewählte Notizblöcke bleiben im Plan. Das separate Idea Lab wird nicht importiert.
- Unter **Lettering** den Dialog für den Comic kürzen. Zum Teilen einer Sprechblase den Cursor zwischen zwei Wörter setzen und **Teilen** wählen. **Rollenstil** übernimmt die Gestaltung der ausgewählten Blase für ungesperrte Dialoge und künftige Platzierungen derselben Figur. Die Blase dient als Vorlage, solange sie mit der Rolle verknüpft bleibt.
- Das Buchsymbol zeigt Doppelseiten. Seiten per Ziehen oder mit den Pfeilen neben dem Layout verschieben. Die Pfeile neben der Panelnummer tauschen Inhalte einschließlich der Texte, deren Mittelpunkt im Panel liegt. Rahmen bleiben an ihrer Position.
- Perspektive, Figuren, Bildbeschreibung und Notizen pro Panel festhalten. Farbpunkte in der Seitenleiste zeigen den Bearbeitungsstand. **Skizze** zeichnet mit Maus oder Stift auf einer eigenen Ebene. Bilder direkt ins Panel ziehen oder über **Bild** einfügen. Sichtbare Skizzen werden mit ausgegeben.
- Für den Abgleich die .stromscript-Datei erneut laden und Änderungen anhand der Absatz-IDs auswählen. Eigene Comicfassungen und gesperrte Texte bleiben erhalten. Das Entfernen einer entfallenen Karte lässt die platzierten Texte stehen. TXT und Fountain ergänzen neue Karten ohne automatischen Textabgleich.

## Vom Skript zur Seite

Unter **Skript → Skript laden** eine lokale Stromscript-Datei (Version 1 oder 2) auswählen. Jede **Szene** gliedert die Liste. Ihren Titel kannst du als **Caption** für Ort und Zeit ins Panel ziehen, etwa „EXT. LAGERHALLE – NACHT“. Du entscheidest, ob und wo er erscheint. Auf der Seite kannst du ihn unabhängig vom Skript umformulieren. Auch Szenen ohne Dialog werden übernommen. Ältere Projekte erhalten die neuen Karten beim erneuten Laden des Skripts. Die bisherige Schreibweise `CAPTION:` in Handlungstexten bleibt lesbar. Die Quelldatei bleibt unverändert. Für spätere Änderungen den manuellen Abgleich im Storyboard verwenden.

Eine Karte auf die Seite ziehen oder erst die Karte und dann die gewünschte Stelle antippen. Auf einem vorhandenen Text wird dessen Inhalt ersetzt. Über die Seitenzahl an der Karte zur Platzierung springen. **Caption** erstellt auch ohne Skript einen Erzählkasten. Unter **Panels** lassen sich Seitenfarbe und Rahmenfarbe pro Seite ändern.

Alternativ sind einfache Fountain-Dialoge oder TXT-Dateien möglich. In TXT steht jede Karte auf einer eigenen Zeile, zum Beispiel `SZENE: Landung`, `CAPTION: Am nächsten Morgen`, `MIA: Hallo!` und `SFX: KRACH!`.

Die .comic-Datei enthält auch unbenutzte Karten. Vor dem Teilen bei Bedarf unter **Skript → Liste entfernen** löschen und erneut exportieren. Bereits platzierte Texte bleiben erhalten.

## Testen

Bei laufendem lokalem Server im Projektordner `python3 tests/smoke.py` ausführen. Erfordert Python Playwright und Chromium unter `/usr/bin/chromium`. Der Test verwendet einen neuen Browserkontext und temporäre Projektdateien.

## Direkte Bearbeitung

Mit **Auswahl** einmal auf eine Blase tippen, um sie zu markieren. **Entf** löscht die Auswahl. Doppeltippen, Doppelklicken oder **F2** öffnet den Text. Ein Klick daneben hebt die Auswahl auf. Für den Bildausschnitt **Bilder** wählen. Escape oder ein Klick außerhalb beendet die Bearbeitung. Eine Ecke verändert beide Maße bei feststehender Gegenecke. Beim Verkleinern der Sprechblase bleibt die Schriftgröße erhalten. Die Schweifspitze bleibt stehen.

Unter Panels lassen sich die gelben Trenner der Reihen unabhängig bewegen. Spiegeln vertauscht die Positionen der Panels samt Inhalt, ohne die Bilder selbst umzudrehen.

In der Schriftbibliothek am Punktgriff ziehen. Die Reihenfolge bleibt auf dem Gerät. Zusätzlich gibt es alphabetische Sortierung und die zuletzt ausgewählten Schriften zuerst. Das Feld für die Schriftgröße akzeptiert Punktwerte.

`python3 tests/editing.py` prüft die direkte Bearbeitung mit Maus und simulierter Touch-Eingabe im lokalen Server.

## 0.2.1 · Stift und Zeichenebenen

Unter Zeichnen und Radierer hat jedes Panel einen eigenen Ebenenstapel. Das Plus legt eine Ebene oberhalb der Auswahl an. Pfeile ändern die Reihenfolge. Das Auge steuert die Sichtbarkeit. Deckkraft und Mischmodus gelten für die gesamte Ebene. Frühere Zeichnungen liegen auf Ebene 1. Bei Bedarf lässt sich die Fingereingabe für Zeichnen und Radieren sperren.

Der aktive Zeichenbereich verarbeitet zusätzliche Stiftpunkte aus Pointer Events direkt auf der betreffenden Ebene. Der Browser mischt die Ebenen über dem Bild. Beim Export werden die sichtbaren Ebenen in Reihenfolge in das Seitenbild gerechnet. Projektdateien erhalten alle Ebenen.

`python3 tests/pencil.py` simuliert Stifteingabe in Chromium und prüft Verschieben, Druckwerte, inkrementelles Zeichnen, Radieren, Ebenen und Wiederöffnen. Physische Stiftlatenz und iPadOS erfordern separate Gerätetests.

## 0.2.2 · Fingergesten

Auf der Arbeitsfläche mit zwei Fingern zoomen und verschieben. Im Zeichen- und Radiermodus verschiebt ein Finger standardmäßig die vergrößerte Seite. Wer mit dem Finger zeichnen möchte, kann „Nur Stift und Maus zum Zeichnen“ ausschalten. Diese Wahl wird lokal gespeichert. Beim Wechsel auf 0.2.2 wird die Stiftoption einmalig aktiviert.

`python3 tests/gestures.py` prüft Mehrfingergesten, Zoom und Stiftdruck nach dem Verschieben in Chromium.

## 0.2.3 · Zoom und Panelhöhen

Beim Zoomen mit zwei Fingern wird die gesamte Seite als Vorschau skaliert. Beim Loslassen übernimmt die App die neue Seitengröße und Scrollposition.

Unter Panels lassen sich die gelben Griffe zwischen den Reihen hoch und runter ziehen. Seit Version 0.2.4 ändern sich dabei nur die beiden angrenzenden Reihen. Die andere Trennlinie und die Spaltenbreiten bleiben stehen. Der Regler „Höhe Mitte“ verschiebt die untere Kante der mittleren Reihe. Jede Reihe behält mindestens 12 % der verfügbaren Höhe.

## 0.2.5 · Comic-Lettering

Bei neuen Blasen ist „Comic-Lettering“ unter „Typografie & Abstände“ aktiv. Bestehende Blasen behalten ihre bisherige Aufteilung, bis du die Option einschaltest. 110 % entsprechen als Richtwert etwas mehr als der Höhe eines Großbuchstabens, gemessen ab der Innenseite der Kontur. Bei großen aufgezogenen Blasen kann mehr Platz bleiben. Ohne Unterstützung für die CSS-Einheit `cap` schätzt das Studio die Versalhöhe auf 70 % der Schriftgröße.

Nach der Eingabe verteilt das Studio zentrierten Dialog in ovalen, gezackten und Gedankenblasen möglichst breit in der Mitte. Es bevorzugt Umbrüche an Satzzeichen und lässt lange Wörter ganz. Bei Bedarf wächst die Blase über die gewählte Breite hinaus. Enter bleibt ein fester Umbruch. Absätze mit mehr als 48 Wörtern verwenden aus Leistungsgründen den einfachen Wortumbruch. Den Zeilenabstand kannst du pro Schriftprofil einstellen.

Die Faustregeln stammen aus [Blambot, Better Letterer Nr. 5, 7 und 14](https://blambot.com/pages/lettering-tips) und [Comicraft, Word Arrangement](https://balloontales.com/word-arrangement/). Die genaue Prozentzahl ist eine Voreinstellung des Studios. Beim Platzieren selbst auf klare Leserichtung, freie Gesichter und kurze, sich nicht kreuzende Schweife achten. [Blambot erklärt auch, warum sich Konturen nicht knapp berühren sollten](https://blambot.com/pages/comic-book-grammar-tradition#tangents).

## 0.2.6 · Detailzoom

Mit zwei Fingern oder mit Plus und Minus von 50 % bis 6.400 % zoomen. Die Tasten halten die Mitte des sichtbaren Ausschnitts fest. Ein Tipp auf die Prozentzahl passt die ganze Seite wieder ein. Sobald ein Pixel der Arbeitsfläche mindestens zwei CSS-Pixel breit ist, zeigt das Studio Bilder und Zeichenebenen pixelig an. Die Arbeitsfläche bleibt 1600 × 2263 Pixel groß. Die Ansicht ändert weder Originaldateien noch Exportauflösung.

## 0.2.7 · Sprechblasen mit fester Schriftgröße

Neue Dialoge beginnen mit 9 pt auf DIN A4. Bereits gesetzte Texte behalten ihre Größe.

## 0.2.8 · Strg + Mausrad

Auf der Arbeitsfläche den Mauszeiger über das gewünschte Detail bewegen und mit gedrückter Strg-Taste zoomen. Die Seite bleibt zentriert, solange sie in die Ansicht passt. Ohne Strg scrollt das Mausrad wie gewohnt. Ein Klick auf die Prozentzahl zeigt wieder die ganze Seite.

## 0.2.9 · Text beim Ziehen neu umbrechen

Beim Ziehen einer Ecke bleibt die Schriftgröße erhalten. Die Breite bestimmt den Zeilenumbruch, die Höhe wächst bei Bedarf mit. Feste Umbrüche bleiben bestehen und das längste Wort begrenzt die Mindestbreite. Auch früher ausgeblendeter Text erscheint vollständig. Bei älteren Projekten vor dem Drucken die Position der Blasen prüfen.

Auf der Arbeitsfläche werden größere vertikale Mausradschritte und Strg + Mausrad geglättet. Bei aktivierter Einstellung für reduzierte Bewegung entfallen die zusätzlichen Animationen.

## 0.3.0 · Einzelne Kanten und eigene Panelteilungen

Die vier mittleren Griffe von Sprechblasen ändern nur Breite oder Höhe. Die gegenüberliegende Kante bleibt stehen. Der Rand darf dabei kleiner werden, die Schrift bleibt gleich groß. Wenn der Text sonst keinen Platz mehr hätte, stoppt der Griff. Ziehen an den Ecken erlaubt weiterhin, dass die Blase bei einem neuen Zeilenumbruch höher wird.

Unter **Panels → Panel teilen** waagerecht oder senkrecht durch das gewünschte Panel ziehen. Alternativ im Panelmodus Umschalt beim Ziehen halten. Nur das Panel am Startpunkt wird geteilt. Gelb zeigt die künftige Fuge, Rot einen zu kleinen Teil. Loslassen setzt den Schnitt. Seit Version 0.3.1 bleibt „Panel teilen“ aktiv, bis du mit „Schneiden beenden“ oder Esc zu den gelben Griffen zurückkehrst oder das Werkzeug bzw. die Seite wechselst. Umschalt + Ziehen setzt weiterhin einen einzelnen Schnitt. Zum Laden von Bildern über den Dateidialog wähle „Bilder“.

Das vorhandene Bild und seine Zeichenebenen bleiben links oder oben und werden an den neuen Rahmen angepasst. Rechts oder unten entsteht ein leeres Panel. Sprechblasen bleiben an ihrer Position auf der Seite. Teilungen können wiederholt, verschoben, gespiegelt, rückgängig gemacht und in der Projektdatei gespeichert werden. Projekte mit zusätzlichen Panels benötigen zum Öffnen mindestens Version 0.3.0.

## 0.3.2 · Schnittrichtung und Panelrahmen

Unter **Panels → Panel teilen → Schnittrichtung** folgt „Automatisch“ der Zugrichtung. Bei „Horizontal“ und „Vertikal“ zeigt der Mauszeiger schon vor dem Klick die Position. Klicken oder tippen setzt den Steg. Die Position lässt sich bis zum Loslassen korrigieren. Umschalt + Ziehen bei ausgeschaltetem Werkzeug bleibt automatisch.

Unter **Panels → Rahmenstärke** die Kontur für die aktuelle Seite von 0 bis 20 px einstellen. 0 blendet die Rahmen aus. Der Panelabstand und die Bildausschnitte bleiben dabei unverändert. „Glatt“, „Doppelstrich“, „Verlauf“ und „Ausgefranst“ erscheinen auch im Druck und im PNG. Bestehende Seiten behalten ohne eigene Einstellung den glatten Rahmen mit 6 px.

## Lokale Bibliotheken und Prüfungen

Die statische App lädt keine externen Skripte. Das mitgelieferte `assets/io.js` enthält opentype.js, svgpath und ag-psd. Die Lizenztexte liegen in `assets/io-licenses.txt`. Bei Bedarf mit `npm ci --prefix tools/io` und `npm run build --prefix tools/io` neu erzeugen. Bei Bibliotheksupdates die Lizenztexte mit aktualisieren. `python3 bundle.py /tmp/studio.html` erzeugt eine einzelne HTML-Datei.

Bei laufendem Server auf Port 3000 prüft `python3 tests/creative.py` die neuen Werkzeuge und das erneute Öffnen eines Projekts. `python3 tests/artwork_export.py` prüft die PSD-Ebenen, Vektorpfade, Transparenz und den Coverbeschnitt. Die Tests verwenden Python mit Playwright, Chromium unter `/usr/bin/chromium`, PyMuPDF und psd-tools.

Die Prüfungen in `tests/projects.py` und `tests/reader_guides.py` decken alte Sitzungen, Sicherungen, Wiederherstellung, parallele Tabs, Hilfslinien, Einrasten und Lesen per Touch oder Tastatur ab.

`python3 tests/book_workflow.py` prüft einen dreiseitigen Comic vom Bildimport über zwei Zeichenebenen und verkettete Sprechblasen bis zum Speichern, erneuten Öffnen und Export als PNG, PSD und A4-PDF. Für die PNG-Prüfung wird Pillow benötigt. `python3 tests/project_safety.py` simuliert unter anderem zwei Bildimporte, die in umgekehrter Reihenfolge fertig werden, und einen fehlgeschlagenen Speichervorgang.
