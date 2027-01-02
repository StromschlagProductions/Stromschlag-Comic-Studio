// Add the newest entry first. Its version also labels the logo and help.
const studioReleases = [
  [
    "1.5.1",
    "Bedienhinweise und schnelle Formenerkennung",
    "Beim Verbinden und Überlappen von Sprechblasen zeigt das Studio, wie du die Innenkontur verschwinden lässt. Beim ersten Duplizieren mit der Maus gibt es einen Tipp zu Alt + Ziehen.",
    "Unter Hilfe → Bedienhinweise kannst du die kurzen Tipps abschalten oder zurücksetzen. Jeder Tipp erscheint höchstens zweimal.",
    "Nach dem Verschieben einer Sprechblase weicht die Schnellleiste dem gelben Griff aus.",
    "Formen beim Stillhalten lässt sich direkt unter der Stiftauswahl ein- und ausschalten. Jeder Stift behält seine eigene Einstellung.",
  ],
  [
    "1.5",
    "Wartung und Bedienkomfort",
    "Bei geöffnetem Bereich für einzelne Buchstaben ziehst du im Effekte-Werkzeug wieder das gewünschte Zeichen. Das Textwerkzeug erkennt auch gedrehte Schriftzüge an ihrer sichtbaren Position.",
    "In schmalen Eigenschaftenleisten ordnen sich Stifte, Schriftregler und Effektvorlagen untereinander an. „Bild einfügen“ erscheint nur, wenn du das leere Panel dafür antippen kannst.",
    "Bei mehreren schnellen Bildwechseln im selben Panel hat das zuletzt gewählte Bild Vorrang. Nach dem Speichern kann das Studio ungenutzte Bilder aus dem Arbeitsspeicher freigeben. Rückgängig und Wiederholen bleiben erhalten.",
    "Beim Verschieben von Sprechblasen nutzt das Studio bereits berechnete Zeilenumbrüche erneut. Der PNG-Export arbeitet auf einer eigenen Zeichenfläche.",
  ],
  [
    "1.4.2",
    "Mehr Platz für die Lesereihenfolge",
    "Wenn es über einer Sprechblase oder einem Erzählkasten zu eng ist, sucht die Nummer einen freien Platz am Rand. Die Linie folgt ihr. Die Reihenfolge bleibt gleich.",
  ],
  [
    "1.4.1",
    "Lesereihenfolge besser erkennen",
    "Ein Erzählkasten links oben kommt auch dann zuerst, wenn er etwas tiefer beginnt als die Sprechblase rechts daneben.",
    "Die Verbindungslinie verläuft halbtransparent hinter den Sprechblasen und Erzählkästen. Die Nummern bleiben gut sichtbar.",
  ],
  [
    "1.4",
    "Dialoge teilen und Lettering vergleichen",
    "Wähle eine Sprechblase und dann „Dialog teilen“. Prüfe in der Vorschau, ob zwei oder drei verbundene Blasen besser passen. Die letzte Spitze bleibt beim Sprecher.",
    "Schalte den Textfluss an einer Verbindung ein. Ziehe die erste Blase kleiner oder größer, um Wörter bei gleicher Schriftgröße zwischen den Blasen zu verschieben. Hervorhebungen und einzelne Zeichenanpassungen wandern mit.",
    "Unter Ansicht → Lesereihenfolge anzeigen siehst du einen Vorschlag für die Blickführung. Die Nummern und Linien erscheinen nur im Editor.",
    "Unter Bearbeiten → Lettering vergleichen siehst du Original und Vorschlag nebeneinander. Probiere Schrift und Blasenstil auf der ganzen Seite oder für die Auswahl aus. Der optische Größenabgleich steht auch beim Schriftwechsel im Lettering-Editor zur Verfügung.",
  ],
  [
    "1.3",
    "Druckvorbereitung und Farbauszüge",
    "Unter Exportieren → Druckausgabe & PDF → CMYK & PDF/X-4 kannst du das ICC-Profil deiner Druckerei laden. Schwarzes Lettering landet standardmäßig nur auf der Schwarzplatte. Für geeignete Schriften kannst du auch im CMYK-PDF Vektorpfade wählen.",
    "Vergleiche die Seite mit der Drucksimulation und prüfe Cyan, Magenta, Gelb und Schwarz einzeln. Tippe auf einen Auszug zum Vergrößern.",
    "Für randlose Innenseiten wählst du einen Beschnitt und aktivierst auf der betreffenden Seite „Außenpanels bis in den Beschnitt“. Prüfe den neuen Bildausschnitt in der Doppelseite.",
    "Seitenzahlen lassen sich oben oder unten platzieren, gestalten und auf einzelnen Seiten ausblenden. Die automatische Farbe richtet sich nach dem Untergrund.",
    "Auf Wunsch der Druckerei kannst du Passermarken, Farbfelder und Seiteninfos außerhalb des Beschnitts ergänzen.",
  ],
  [
    "1.2",
    "Lettering und Werkzeugwahl",
    "In der Auswahl markierst du eine Blase mit einem Klick. Entf löscht sie. Doppelklick, Doppeltipp oder F2 öffnet den Text. Ein Klick daneben hebt die Auswahl auf und lässt das Bild an seinem Platz.",
    "Sprechblase, Caption, Text und Effekte bleiben für das nächste Objekt aktiv. Auch beim Blättern behältst du dein Werkzeug.",
    "Neue Sprechblasen berücksichtigen beim Zentrieren die sichtbare Höhe der Buchstaben. Der Umbruch vermeidet nach Möglichkeit einzelne kurze Schlusswörter.",
    "Markiere Text und tippe auf „Wort“, um ganze Wörter zu erfassen. Mit „Zusammenhalten“ bleiben zum Beispiel „Dr. Müller“ oder „12 Uhr“ in einer Zeile.",
    "Wähle die Ausgangsblase einer Verbindung und dann „Steg → Gebogen“. Mit „Krümmung“ bestimmst du Richtung und Stärke der Biegung.",
    "Beim Desktop-Symbol ist der Bereich außerhalb des goldenen Rings transparent.",
  ],
  [
    "1.1.2",
    "Offene Verbindungen und mehrere Sprechblasen hintereinander",
    "Verknüpfte Sprechblasen sind an beiden Enden des Stegs offen. Die Linie ist so fein wie der Rand der Ausgangsblase. Auch beim Überlappen verschwindet die innere Kontur.",
    "Das Sprechblasenwerkzeug bleibt nach dem Schreiben aktiv. Ziehe direkt die nächste Blase über dem Bild auf. Die Griffe zum Vergrößern und Verbinden bleiben bedienbar.",
  ],
  [
    "1.1.1",
    "Hinweis auf neue Versionen",
    "Sobald ein Update bereitsteht, erscheint unten rechts ein Hinweis. Mit „Später“ blendest du ihn aus und arbeitest weiter.",
    "Warte auf „Lokal gesichert“ und schließe alle Comic-Studio-Tabs und App-Fenster. Beim nächsten Start öffnet sich die neue Version mit deinen lokal gesicherten Projekten.",
  ],
  [
    "1.1",
    "Stil & Inspiration und anpassbare Leisten",
    "Unter Ansicht → Arbeitsbereiche → Erweiterungen kannst du Stil & Inspiration einschalten. Im Hilfemenü findest du dann dieselbe Szene in fünf Zeichenstilen mit Übungen zum Zeichnen und Lettern.",
    "Öffne ein Beispiel als schwebende Referenz oder wähle einen passenden Stift und eine Farbe. Die Projektpalette bleibt erhalten.",
    "Unter Ansicht → Arbeitsbereiche kannst du einzelne Knöpfe in der Kopf- und Fußleiste ausblenden und deine Auswahl mit einem Arbeitsbereich speichern.",
  ],
  [
    "1.0.3",
    "Freie Sicht beim Zeichnen",
    "Tippe links unten auf die beiden Pfeile, um alle Leisten auszublenden. Dein Werkzeug bleibt aktiv. Mit einem zweiten Tipp an derselben Stelle holst du die Leisten zurück.",
  ],
  [
    "1.0.2",
    "Mehr Platz für die Comicseite",
    "Unten rechts unter Oberfläche kannst du jetzt auch 50, 60, 70, 75 und 80 % wählen. Der Seitenzoom bleibt dabei erhalten.",
    "Die Knöpfe für Formatpinsel, Duplizieren und Löschen in den Eigenschaften werden nur noch einmal skaliert.",
  ],
  [
    "1.0.1",
    "Fehlende Zeichen erkennen",
    "Datei → Comic prüfen nennt die Schrift und die Zeichen, die darin möglicherweise fehlen. Eine mit A⁺ zugewiesene Ersatzform wird berücksichtigt.",
    "Beim Vektor-PDF und beim Buchrückentitel werden fehlende Zeichen jetzt erkannt, bevor ein Platzhalter gedruckt wird.",
  ],
  [
    "1.0",
    "Stromschlag Comic Studio 1.0",
    "Von der ersten Skizze bis zum fertigen Heft kannst du Panels gestalten, Bilder einsetzen, in Ebenen zeichnen und Dialoge mit eigenen Comic-Schriften setzen. Unter Hilfe findest du einen kurzen Einstieg und das durchsuchbare Handbuch.",
    "Beim Öffnen eines Comics werden Bilder und Schriften erst nach erfolgreicher Übernahme hinzugefügt. Unvollständige Dateien und unbekannte neuere Dateiformate werden frühzeitig erkannt.",
    "Die automatische Sicherung holt Änderungen nach, sobald du mit dem Ziehen fertig bist. Verzögert geladene Bilder landen nach einem Panelwechsel nicht mehr im falschen Rahmen.",
    "Die Werkzeugleiste behält beim Bearbeiten ihre Position. In schmalen Eigenschaftenfenstern bleibt Platz für die Aktionen neben dem Titel.",
  ],
  [
    "0.9.23",
    "Glyphen und Kerning",
    "Markiere einen Buchstaben und wähle A⁺. Vergleiche seine Varianten aus der Schrift und dem Font-Mixer oder suche im gesamten Zeichensatz. Eine fixierte Form gilt nur an dieser Stelle.",
    "Stelle den Abstand zum vorherigen Zeichen fein ein. Schriftbibliothek und Font-Mixer gleichen auf Wunsch die gemessene Höhe der Großbuchstaben an.",
    "Im Lettering-Editor, bei der Umbruchauswahl und unter Comic prüfen findest du Hinweise zu Zeilenform, Textmenge und Abständen.",
  ],
  [
    "0.9.22",
    "Font-Mixer",
    "Wähle eine Sprechblase und öffne den Font-Mixer. Tippe auf einzelne Buchstaben, um etwa das A und das S aus zwei anderen Schriften zu übernehmen.",
    "Lass die Schrift bei Wiederholungen oder von Buchstabe zu Buchstabe wechseln. Vergleiche die Mischung direkt mit dem Original.",
    "Speichere deine Favoriten als Vorlagen und übertrage sie im Lettering-Editor mit Vorschau auf mehrere Seiten. Die Mischung bleibt im Comic erhalten.",
  ],
  [
    "0.9.21",
    "Lettering-Editor",
    "Mit Umschalt+L oder über Bearbeiten → Lettering-Editor siehst du die platzierten Texte aller Seiten. Tippe auf einen Eintrag oder direkt auf die Seitenvorschau.",
    "Bearbeite Dialoge, Captions und Effekte, betone einzelne Wörter und vergleiche die Schrift direkt auf der Seite.",
    "Ersetzen und Schriftwechsel zeigen die Änderungen vorab. Du kannst einzelne Treffer auslassen und eine ganze Änderung in einem Schritt rückgängig machen.",
  ],
  [
    "0.9.20",
    "Tastatur, Formatpinsel und Arbeitsbereiche",
    "Storyboard steht jetzt zwischen Schriften und Exportieren. Der Pfeil am Rand und das Menü Ansicht steuern die Eigenschaften.",
    "Unter Werkzeuge → Tastaturbefehle kannst du Kürzel suchen, ändern und übertragen. H wählt die Hand, M die Rechteckauswahl. Hilfslinien und Einrasten liegen auf Umschalt+H und Umschalt+M.",
    "Rechtsklick oder langes Antippen öffnet die Aktionen zum Objekt. Mit dem Formatpinsel überträgst du Schrift, Blase und Schweif auf weitere Dialoge.",
    "Unter Ansicht → Arbeitsbereiche speicherst du deine Anordnung und passt die Schnellwerkzeuge an. Tab blendet auf der Arbeitsfläche die Leisten aus und wieder ein.",
  ],
  [
    "0.9.19",
    "Blitz-Bleistift als App-Symbol",
    "Wenn du Comic Studio zum Home-Bildschirm hinzufügst, erhält die Verknüpfung das Logo mit dem goldenen Ring. Falls du noch ein S siehst, lege die Verknüpfung neu an.",
  ],
  [
    "0.9.18",
    "Lettering, Geräuschtexte und flüssigere Panelbearbeitung",
    "Vergleiche Zeilenumbrüche direkt an der Blase. Die Schriftbibliothek zeigt OpenType-Varianten und druckt A4-Proben mit fünf Schriftgrößen. Das maximierte Fenster reagiert zuverlässiger auf schnelles Antippen.",
    "Neue Blasen orientieren die Schweifbreite am O der Schrift. Probiere S-Kurven, Sternspitzen, eine zweite Spitze oder eine Stimme im Off aus. Blasen können am Panelrand andocken.",
    "Ziehe Geräuschtexte an der Ecke proportional auf. Mit einem zweiten Finger oder Umschalt kannst du sie frei strecken, außerhalb des Rahmens drehen und Teile hinter dem Bildmotiv verbergen.",
    "Beim Verschieben von Panelgrenzen bleibt das Lettering stehen. Beim Loslassen wird die Seite in voller Arbeitsauflösung neu gezeichnet.",
  ],
  [
    "0.9.17",
    "Zeichnen, Perspektive und Lettering",
    "Die Ebenenspalte zeigt Miniaturen. Du kannst Ebenen verschieben, duplizieren, sperren und mit Masken versehen. Wähle Flächen mit Lasso, Polygon, Rechteck oder Ellipse aus und fülle sie mit Farbe.",
    "Zeichne mit dem Konturpinsel und richte Linien an bis zu drei Fluchtpunkten aus. Das verschiebbare Referenzfenster zeigt die ganze Seite, eine andere Seite oder ein eigenes Bild.",
    "Wähle Sprechblasen per Vorschau und speichere eigene Stile. Mit L hellst du die Zeichnung zum Lettern auf. Die Aufhellung und die Hilfslinien bleiben beim Export unsichtbar.",
  ],
  [
    "0.9.13",
    "Stromscript-Szenen als Caption",
    "Unter Skript und im Storyboard kannst du den Titel einer Szene als Caption für Ort und Zeit ins Panel ziehen. Auch Szenen ohne Dialog haben eine eigene Karte.",
    "Der Titel bleibt im Skript erhalten. Die Caption auf der Seite kannst du frei kürzen. Beim erneuten Laden des Skripts bleiben deine Textänderungen erhalten.",
  ],
  [
    "0.9.12",
    "Storyboard und Seitenplanung",
    "Öffne oben das Storyboard. Ordne Szenen, Seiten und Panelinhalte, skizziere direkt ins Panel und verfolge den Stand mit farbigen Punkten. Doppelseiten zeigen dir den Lesefluss.",
    "Ziehe Dialoge, Captions und Geräusche auf die Seite. Handlung und Regiehinweise bleiben im Plan. Du kannst Sprechblasen teilen und einer Figur einen eigenen Stil geben.",
    "Beim erneuten Laden einer Stromscript-Datei kannst du Änderungen einzeln übernehmen. Eigene Textfassungen auf den Comicseiten bleiben erhalten.",
  ],
  [
    "0.9.11",
    "Einzelne Panels als PNG und Photoshop-Datei",
    "Unter Exportieren kannst du ein Panel in der Vorschau auswählen oder alle Panels der aktuellen Seite als ZIP speichern. PSD erhält die einzelnen Pixelebenen.",
    "Schalte Lettering und Rahmen unabhängig voneinander ein oder aus. Mit transparentem Hintergrund bleiben freie Flächen und die Ecken schräger Panels durchsichtig.",
    "PNG-Dateien enthalten jetzt die Auflösungsangabe von 300 ppi für die richtige Größe beim Platzieren im Drucklayout.",
  ],
  [
    "0.9.10",
    "Installierte Schriften und Bibliothek zum Mitnehmen",
    "Unter Schriften → Installierte Schriften kannst du am Computer in Chrome oder Edge nach der Freigabe mit deinem eigenen Text stöbern. Wähle ganze Schriftfamilien oder einzelne Schnitte aus.",
    "Schriften → Sicherung speichert die importierten Schriften samt Profilen, Favoriten, Sammlungen und Sortierung als .stromfonts. So kannst du deine Bibliothek auch auf dem iPad ergänzen.",
    "Schon vorhandene Schriften bleiben erhalten. Du entscheidest, ob du bestehende Studio-Profile, Sortierung und Standardschrift aus der Sicherung übernehmen möchtest.",
  ],
  [
    "0.9.9",
    "Druckvorbereitung, Comic-Prüfung und Projektarchiv",
    "Unter Druckausgabe kannst du Seitenzahlen einfügen, eine Broschüre für den Duplexdruck erzeugen oder einen ganzen Umschlag mit Rücken gestalten.",
    "Ein lokales CMYK-Druckprofil ermöglicht den Farbvergleich und die PDF/X-4-Ausgabe mit eingebettetem Profil. Vor dem Auflagendruck mit der Druckerei prüfen.",
    "Datei → Comic prüfen sucht im ganzen Heft nach leeren Panels, fehlenden Zeichen, knappen Rändern und möglichen Kollisionen. Ein Klick springt zur Seite.",
    "Objekte lassen sich sperren und ausblenden. A schaltet die reine Artwork-Ansicht im Editor um.",
    "Strg+S speichert eine Projektdatei, Strg+Umschalt+S öffnet das Projektarchiv. Importierte Schriftprofile gelten im jeweiligen Projekt. F1 öffnet das Handbuch.",
  ],
  [
    "0.9.7",
    "Comic-Raster, Aktionslinien und gleiche Abstände",
    "Unter Effekte oder Bilder öffnet „Raster & Aktionslinien“ sechs Vorschauen. Kombiniere pro Panel Punkte, Schraffur oder Kreuzschraffur mit Tempo, Fokus oder Explosion. Den Mittelpunkt kannst du direkt im Panel setzen.",
    "Raster und Linien lassen sich separat einblenden und vor oder hinter das Bild legen. In der Photoshop-Datei erhält jeder Effekt eine eigene Ebene.",
    "Mit M einrasten und gleiche Abstände in Millimetern sehen. Ab drei markierten Objekten oder Gruppen verteilt „Gleiche Abstände“ die Auswahl horizontal oder vertikal.",
    "Beim Ziehen einer Schweifspitze zeigt eine gestrichelte Hilfslinie, wohin sie weist. Sie verschwindet beim Loslassen.",
  ],
  [
    "0.9.6",
    "Objekte gemeinsam auswählen und kopieren",
    "Die Versionsnummer steht jetzt klein neben dem Logo. Ein Klick darauf öffnet die Versionsgeschichte.",
    "Unter Auswahl mit Umschalt-Klick weitere Sprechblasen, Captions, Texte und Effekte markieren. Mit Mehrfachauswahl kannst du sie auch antippen oder einen Rahmen um die Mittelpunkte ziehen.",
    "Eine Auswahl gemeinsam verschieben oder mit Strg+G dauerhaft gruppieren. Strg+Umschalt+G löst die Gruppe. Das Stiftsymbol neben einem Gruppeneintrag öffnet dessen Text.",
    "Unter Bearbeiten oder mit Strg+C, X und V kannst du Objekte im Studio kopieren, ausschneiden und auf einer anderen Seite einfügen. Verbindungen innerhalb der Auswahl bleiben erhalten.",
  ],
  [
    "0.9.5",
    "Schriftbibliothek mit mehr Platz",
    "Ziehe das Fenster an der Titelleiste und ändere die Größe an der Ecke unten rechts. Ein Doppelklick auf die Titelleiste oder die Taste neben dem X maximiert das Fenster und stellt es wieder her.",
    "Die Übersicht zeigt mehrere Schriften nebeneinander. In der Liste siehst du den ganzen Vorschautext und die verfügbaren Schnitte. Das Schriftprofil mit den OpenType-Einstellungen steht rechts. In schmalen Fenstern öffnest du es über Profil.",
    "Unter Hilfe führt ein Link zur Website von Stromschlag Comic Studio mit Bildern und Erklärungen.",
  ],
  [
    "0.9.4",
    "Projektfarben, Bildwerkzeuge und Lettering",
    "Unter Zeichnen stehen zwölf Farben zum Antippen bereit. Über das Palettensymbol kannst du die Farben pro Comic ändern, als Datei sichern oder in einem anderen Projekt laden.",
    "Unter Bilder kannst du ein Motiv drehen, spiegeln, sperren oder mit einem anderen Panel tauschen. Die Zeichnungen folgen dem Motiv. Texte und Panelrahmen bleiben stehen.",
    "Markiere beim Schreiben ein Wort und wähle Fett, Kursiv oder eine Farbe aus deiner Palette. Strg+B und Strg+I funktionieren ebenfalls. Der gebogene Pfeil in der kleinen Leiste entfernt die Hervorhebung.",
  ],
  [
    "0.9.3",
    "Bildausschnitt mit Vorschau",
    "Beim Verschieben eines Bildes siehst du das übrige Motiv mit 35 % Deckkraft außerhalb des Panels. Beim Loslassen verschwindet die Vorschau. Das funktioniert auch bei schrägen Panelkanten.",
  ],
  [
    "0.9.2",
    "Stiftbibliothek und Zeichenhilfen",
    "Unter Zeichnen stehen acht Stifte bereit. Probiere Comic-Tusche für weiche Bögen und feine Spitzen oder schraffiere direkt auf einer eigenen Ebene.",
    "Mit Stift einstellen kannst du im Testfeld zeichnen, die Druckkurve ziehen und denselben Strich mit verschiedenen Einstellungen vergleichen. Eigene Stifte bleiben in diesem Browser gespeichert.",
    "Maus und Stift haben getrennte Glättungsregler. Zusätzlich lassen sich Zittern, Tempo, Neigung, Körnung und Strichenden pro Stift einstellen.",
    "Unter Linie kannst du Formen beim Halten erkennen lassen. Am Ende kurz innehalten und zum Übernehmen loslassen. Weiterziehen bringt die freie Linie zurück.",
  ],
  [
    "0.9.1",
    "Ruhigere Linien mit der Maus",
    "Das Studio glättet neue Mausstriche entlang des Zeichenwegs. Der Anfang und das Ende bleiben am Mauszeiger. Bei engen Richtungswechseln wird weniger geglättet.",
    "Unter Zeichnen hat die Maus einen eigenen Regler mit 45 % als Startwert. Der Browser merkt sich die Einstellung. Auf klassischen Mausrechnern startet der Fineliner mit 4 px.",
    "Bei Fineliner, Bleistift und Pinsel gilt die Deckkraft für den gesamten Mausstrich. Alte Zeichnungen und die Drucksteuerung für Stifte bleiben unverändert.",
  ],
  [
    "0.9.0",
    "Meine Comics, Lesemodus und Hilfslinien",
    "Unter Projekte findest du deine Comics mit Cover und Seitenzahl. Kopiere Projekte oder verschiebe sie in den Papierkorb. Auf Wunsch zeigt das Studio die Übersicht beim Start.",
    "Das Studio speichert Änderungen lokal. Unter Sicherungen kannst du eigene Stände benennen und frühere Fassungen als Kopie öffnen. Für eine unabhängige Sicherung speichere eine .comic-Datei außerhalb des Browsers.",
    "Mit R lesen, mit D zwischen Einzel- und Doppelseiten wechseln. Wische, tippe an den Rand oder nutze die Pfeiltasten zum Blättern.",
    "Unter Raster findest du das Gitter (G), Hilfslinien (H) und Einrasten (M). Setze eigene Linien in Millimetern und verschiebe sie mit dem Auswahlwerkzeug. Alt erlaubt freies Ziehen.",
  ],
  [
    "0.8.1",
    "Seitenvorschau per Pfeil",
    "Oben rechts neben den Schriften öffnet und schließt „Seiten“ die Vorschauleiste. Der Pfeil bleibt auch bei geschlossener Leiste sichtbar. Auf kleinen Bildschirmen siehst du das Seitensymbol mit Pfeil.",
    "Der Projekttitel passt sich an den freien Platz in der Kopfzeile an. So bleiben die Schaltflächen auch bei langen Titeln erreichbar.",
  ],
  [
    "0.8.0",
    "Effekte, Cover und Ebenenexport",
    "Unter Effekte Titel und Geräusche direkt auf die Seite setzen. Farbverlauf, Doppelkontur, Schatten, Tiefe, Perspektive, Bogen, Welle und Explosion kombinieren. Einzelne Buchstaben verschieben, drehen und skalieren. Eigene Vorlagen im Browser speichern.",
    "Panels diagonal teilen und über Eckpunkte frei formen. Das Cover reicht bis zur Blattkante und hat eine eigene Titelfunktion.",
    "Sprechblasen können eine gestrichelte oder gepunktete Kontur, einen Blitzschweif oder keine Spitze haben. Beim Zeichnen gibt es eine Breitfeder, Glättung und eine Druckkurve.",
    "Einzelseiten als PSD mit getrennten Pixelebenen exportieren. Das neue Vektor-PDF erhält Rahmen und unterstützte Schriftzüge als Pfade. Bilder und Zeichnungen bleiben Rastergrafiken.",
  ],
  [
    "0.7.2",
    "Was ist neu?",
    "Die Versionsnummer steht im Browsertab und oben in der Menüleiste. Ein Klick auf die Nummer öffnet diese Chronik.",
    "Unter Hilfe kannst du die Änderungen durchsuchen und die Entwicklung ab der ersten Version nachlesen.",
  ],
  [
    "0.7.1",
    "Mehr Platz zum Zeichnen",
    "Die Höhe der Seitenleiste und die Breite der Eigenschaften lassen sich an den Rändern ändern. Die Miniaturen wachsen mit.",
    "Beide Bereiche lassen sich einzeln ausblenden. Der Browser merkt sich die Aufteilung. Ein Doppelklick auf den Griff stellt die Standardgröße wieder her.",
  ],
  [
    "0.7.0",
    "Einzelseiten und Doppelseiten",
    "Ein Klick auf die Seitenzahl öffnet die Miniaturen. Du kannst Seiten oder ganze Paare verschieben, einfügen, duplizieren und löschen.",
    "Titel und Rückseite stehen in der Paaransicht einzeln, wenn die Seitenfolge dazu passt. Die erste Seite richtet sich nach der Druckeinstellung.",
    "Der Blitzbleistift bekam einen goldenen Ring und das Studio den Goldton von Stromscript.",
  ],
  [
    "0.6.0",
    "Vom Comic zum A4-PDF",
    "Das Studio exportiert einzelne Seiten oder das ganze Heft als RGB-Raster-PDF mit 300 oder 600 ppi. Der Browserdruck verwendet SVG für Schrift und Rahmen.",
    "Beschnitt, Schnittmarken, Sicherheitsrand und gespiegelter Bundversatz lassen sich einstellen. Die Druckprüfung meldet niedrige Bildauflösung und Texte am Rand. Die Vorschau zeigt gegenüberliegende Seiten.",
  ],
  [
    "0.5.0",
    "Vier Schnitte, eine Schriftfamilie",
    "Beim Import ordnet das Studio Normal, Fett, Kursiv und Fett kursiv anhand der Schriftdaten zu. In der Vorschau kannst du den Schnitt für alle Schriften wechseln.",
    "Eigene Sammlungen und nummerierte OpenType-Alternativen ergänzen die Schriftprofile. Die Comicdatei speichert die geladenen Schnitte verwendeter Familien.",
  ],
  [
    "0.4.0",
    "Von Stromscript zur Comicseite",
    "Dialoge, Erzähltexte und Geräusche aus Stromscript, einfachen Fountain-Skripten und Textdateien lassen sich als Karten auf die Seite ziehen oder per Antippen platzieren.",
    "Das Werkzeug „Caption“ erstellt Erzählkästen für Ort und Zeit, Gedanken oder Stimmen aus dem Off. Seiten und Panelrahmen bekamen eigene Farben. Der Blitz wurde zum Bleistift.",
  ],
  [
    "0.3.2",
    "Panelrahmen gestalten",
    "Die Schnittrichtung lässt sich automatisch bestimmen oder auf horizontal oder vertikal festlegen.",
    "Die Rahmenstärke ist unabhängig vom Abstand zwischen Panels. Zur Wahl stehen glatte, doppelte, verblassende und ausgefranste Linien.",
  ],
  [
    "0.3.1",
    "Mehrere Schnitte hintereinander",
    "Das Schneidewerkzeug bleibt nach einem Schnitt aktiv, bis du es beendest. Ein Klick im Panelmodus öffnet nicht mehr versehentlich den Bildimport.",
  ],
  [
    "0.3.0",
    "Panels teilen und Blasen gezielt formen",
    "Ein Panel lässt sich wiederholt unterteilen. Die neuen Stege kannst du anschließend verschieben.",
    "Zusätzliche Griffe in der Mitte der Blasenkanten ändern nur die Breite oder die Höhe.",
  ],
  [
    "0.2.9",
    "Der Dialog bleibt beim Ziehen sichtbar",
    "Beim Verkleinern einer Sprechblase verschwanden Wörter zu früh. Der Text bricht jetzt während des Ziehens neu um. Die Blase wächst bei Bedarf mit.",
    "Das Zoomen mit dem Mausrad läuft gleichmäßiger.",
  ],
  [
    "0.2.8",
    "Zoom am Mauszeiger",
    "Mit Strg und Mausrad kannst du genau die Stelle vergrößern, auf die der Mauszeiger zeigt.",
  ],
  [
    "0.2.7",
    "Feste Schriftgröße in Sprechblasen",
    "Beim Verkleinern einer Blase schrumpfte der Text mit. Ab dieser Version blieb die Schriftgröße erhalten. Überzählige Wörter wurden zunächst ausgeblendet. Mit Version 0.2.9 änderte sich der Umbruch erneut.",
  ],
  [
    "0.2.6",
    "Bis auf den Pixel zoomen",
    "Der Detailzoom reicht bis 6400 Prozent. Bei hoher Vergrößerung werden einzelne Bildpixel sichtbar.",
  ],
  [
    "0.2.5",
    "Lettering für ovale Sprechblasen",
    "Zentrierter Dialog folgt der Form der Blase. Der Abstand zum Rand orientiert sich an der Höhe der Großbuchstaben der gewählten Schrift.",
  ],
  [
    "0.2.4",
    "Benachbarte Panelreihen ändern",
    "Beim Verschieben eines horizontalen Stegs änderten sich auch weiter entfernte Reihen. Seit dieser Korrektur bewegen sich nur die beiden angrenzenden Reihen.",
  ],
  [
    "0.2.3",
    "Ruhigerer Zoom auf dem Tablet",
    "Beim Zoomen mit zwei Fingern flackerten die Bilder. Die Darstellung während der Geste wurde stabilisiert.",
    "Mit Griffen zwischen den Panelreihen lässt sich die Höhe direkt auf der Seite ändern.",
  ],
  [
    "0.2.2",
    "Mit dem Stift zeichnen, mit den Fingern navigieren",
    "Fingergesten zum Verschieben und Zoomen hinterlassen im Stiftmodus keine Striche mehr. Wer ohne Stift arbeitet, kann das Zeichnen mit dem Finger einschalten.",
  ],
  [
    "0.2.1",
    "Zeichenebenen pro Panel",
    "Jedes Panel bekam eigene Zeichenebenen mit Sichtbarkeit, Deckkraft und Mischmodus.",
    "Beim Zeichnen mit dem Stift ergänzt das Studio nur die neuen Strichabschnitte. Das verringert die Verzögerung bei längeren Linien.",
  ],
  [
    "0.2",
    "Die Seite wird zum Arbeitsplatz",
    "Der A4-Editor bekam SVG-Lettering, eine Schriftbibliothek mit OpenType-Erkennung und eine lokale Sitzungssicherung.",
    "Text ließ sich direkt in der Sprechblase bearbeiten. Die Eckgriffe änderten Breite und Höhe zusammen. Panelreihen und die Reihenfolge der Schriften ließen sich individuell anpassen.",
    "Das erste eigene Studiozeichen verband Blitz und Pinsel.",
  ],
  [
    "0.1",
    "Die erste Comicseite",
    "Der erste Browser-Prototyp konnte schon Bilder in Panels einpassen. Auf einer eigenen Zeichenebene ließen sich Details direkt über dem Bild ergänzen und wieder wegradieren.",
    "Sprechblasen passten sich ihrem Text an und ließen sich über ihre Spitzen verbinden. Mehrere Seiten konnten zusammen als .comic-Datei gespeichert werden.",
  ],
];
const studioVersion = "V" + studioReleases[0][0];
const studioTitle = "Stromschlag Comic Studio " + studioVersion;
const versionButton = document.querySelector("#studioVersion");
versionButton.textContent = studioVersion.toLowerCase();
versionButton.setAttribute("aria-label", studioVersion + " · Was ist neu?");
versionButton.title = studioTitle + " · Was ist neu?";
function showReleases() {
  dialog(
    "Was ist neu?",
    `<div id="releaseHistory">
    <div class="historyTools">
      <input id="historySearch" type="search" placeholder="Version oder Stichwort" aria-label="Änderungen durchsuchen">
      <select aria-label="Reihenfolge" id="historyOrder"><option>Neueste zuerst</option><option>Älteste zuerst</option></select>
    </div>
    <div id="historyList" tabindex="0" aria-label="Versionsgeschichte"></div>
  </div>`,
  );
  const list = $("#historyList");
  function renderHistory() {
    const term = $("#historySearch").value.trim().toLocaleLowerCase("de");
    const entries = studioReleases.filter((entry) =>
      ("V" + entry.join(" ")).toLocaleLowerCase("de").includes(term),
    );
    if ($("#historyOrder").selectedIndex) entries.reverse();
    list.innerHTML =
      entries
        .map(
          ([version, title, ...changes]) =>
            `<article><h3><span>V${esc(version)}</span>${esc(title)}</h3>
      <ul>${changes.map((change) => "<li>" + esc(change) + "</li>").join("")}</ul></article>`,
        )
        .join("") || "<p>Keine passende Änderung gefunden.</p>";
    list.scrollTop = 0;
  }
  $("#historySearch").oninput = renderHistory;
  $("#historyOrder").onchange = renderHistory;
  renderHistory();
  modal.scrollTop = 0;
}
