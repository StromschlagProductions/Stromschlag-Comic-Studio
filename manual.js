// Self-contained help, including the diagrams in the offline edition.
function manualDialog() {
  const diagram = (label, content) =>
    `<svg role="img" aria-label="${label}" viewBox="0 0 360 112" fill="#fffdf7" stroke="#262832" stroke-width="2">${content}</svg>`;
  const text = (x, y, s) =>
    `<text x="${x}" y="${y}" text-anchor="middle" fill="#25272f" stroke="none" font-family="DM,sans-serif" font-size="12" font-weight="700">${s}</text>`;
  const chapters = [
    [
      "Die erste Seite",
      diagram(
        "Drei Panels mit unterschiedlicher Aufteilung",
        '<path d="M12 9h146v94H12zM165 9h183v43H165zM165 59h183v44H165z"/><path stroke="#b57e27" stroke-dasharray="4 3" d="M85 9v34m0 22v38"/>' +
          text(85, 57, "Teilen") +
          text(257, 34, "Bild hineinziehen") +
          text(257, 86, "Ausschnitt wählen"),
      ),
      "Gehe zu <b>Datei → Neues Projekt</b>. Wähle unter Panels ein Layout. Verschiebe die Griffe zwischen zwei Feldern. Mit <b>Panel teilen</b> kannst du mehrere Schnitte nacheinander ziehen. Esc beendet das Schneiden.",
      "Ziehe Bilder aus dem Datei-Explorer direkt in die Panels. Auf dem iPad tippe mit dem Bilder-Werkzeug ins Panel. Bei <b>Ausfüllen</b> bleiben die Proportionen erhalten. Ziehe das Motiv, bis der gewünschte Ausschnitt im Rahmen liegt. Mit <b>Einpassen</b> siehst du das ganze Bild. Freie Flächen zeigen die Seitenfarbe.",
    ],
    [
      "Zeichnen und Effekte",
      "",
      "Wähle <b>Zeichnen</b> und prüfe in der Ebenenspalte oder auf kleineren Bildschirmen unten in den Eigenschaften die Nummer des Panels und die aktive Ebene. Lege mit + eine Ebene für Korrekturen an. Das Auge blendet sie aus. Der Radierer bearbeitet nur die gewählte Ebene. Zeichnungen bewegen sich beim Verschieben des Bildes mit.",
      "Ziehe Ebenen in die gewünschte Reihenfolge oder verwende die Pfeile. <b>Sperren</b> verhindert Übermalen und Löschen. Mit der <b>Alpha-Sperre</b> kannst du vorhandene Striche umfärben. Eine <b>Schnittmaske</b> zeigt die Farbe nur über der Zeichnung der Basisebene darunter.",
      "Unter <b>Auswahl &amp; Füllung</b> ziehst du ein Rechteck, eine Ellipse oder ein Lasso auf. Beim Polygon tippst du die Ecken an und schließt es am Startpunkt. Stelle eine weiche Kante ein und fülle die Auswahl oder zeichne hinein. Esc hebt die Auswahl auf. Mit <b>Als Ebenenmaske</b> blendest du alles außerhalb aus. Die Maske bleibt in der .comic-Datei bearbeitbar. Beim PSD-Export wird sie in die Pixelebene eingerechnet.",
      "Unter <b>Perspektive</b> wählst du ein bis drei Fluchtpunkte. Mit <b>Fluchtpunkte verschieben</b> kannst du sie auf der Seite ziehen. Tippe danach auf <b>Punkte fertig</b>. Bei aktiver Linienführung bestimmt die erste Strichbewegung die Richtung. Ohne Häkchen kannst du frei über das Raster zeichnen.",
      "Wähle im Stiftmenü den <b>Konturpinsel</b>. Die Palette bestimmt die Füllfarbe. Stelle darunter die Farben und Breiten der beiden Konturen und den Schattenversatz ein. Null schaltet den jeweiligen Effekt aus.",
      "Aktiviere <b>Formen beim Stillhalten</b> direkt unter der Stiftauswahl. Halte den Stift am Ende eines Strichs kurz still. Loslassen übernimmt die Form, Weiterzeichnen stellt den freien Strich wieder her.",
      "Beim Zeichnen mit Stift lasse „Nur Stift und Maus zum Zeichnen“ aktiv. Zwei Finger zoomen, ein Finger bewegt die Ansicht. Am PC zoomst du mit <b>Strg + Mausrad</b>. Die Prozentzahl passt die ganze Seite wieder ein.",
      "Ziehe Geräuschtexte an einer Ecke proportional größer. Halte zum freien Strecken einen zweiten Finger auf der Arbeitsfläche oder am PC Umschalt gedrückt. Die Seitengriffe ändern nur Breite oder Höhe. Drehe am goldenen Griff oder knapp außerhalb einer Ecke. Mit Umschalt rastet der Winkel in 15-Grad-Schritten ein.",
      "Soll ein Teil des Schriftzugs hinter einer Figur liegen? Wähle <b>Vordergrund nachzeichnen</b> und umfahre den Bereich auf der Seite. Mit <b>Letzte Abdeckung lösen</b> holst du den Text wieder nach vorne.",
      "Unter <b>Effekte → Raster &amp; Aktionslinien</b> kannst du pro Panel ein Raster und Linien übereinanderlegen. Bei Fokus und Explosion versetzt ein Tipp den Mittelpunkt. Nimm bei deckenden Bildern „Hinter das Bild legen“ heraus. Das Auge blendet einen Effekt aus.",
    ],
    [
      "Blasen und Dialog",
      diagram(
        "Die gestrichelte Verlängerung des Schweifs zeigt auf den Mund",
        '<path d="M169 66Q217 94 242 81Q213 75 199 58Z"/><ellipse cx="117" cy="45" rx="98" ry="35"/><circle cx="301" cy="61" r="36" fill="#efbf72"/><path d="M284 55h6m16 0h6M283 74q10 6 22 0"/><path stroke="#b52b72" stroke-dasharray="4 3" d="M243 81L293 76"/><circle cx="242" cy="81" r="5" fill="#ecb050"/>' +
          text(117, 49, "Alles bereit?"),
      ),
      "Ziehe eine Sprechblase von Ecke zu Ecke auf und tippe den Text direkt ein. Das Werkzeug bleibt aktiv. Ziehe die nächste Blase auf einer freien Stelle über dem Bild auf. Die Seitengriffe verändern nur eine Richtung. Ziehe am gelben Punkt die Spitze zum Sprecher. Die Verlängerung soll auf den Mund weisen, bei Gedanken auf den Kopf. Der blaue Griff biegt den Schweif. Zum Verbinden ziehe die gelbe Spitze in eine zweite Blase. Schiebe die verbundenen Blasen übereinander, damit die Innenkontur verschwindet. Beide Texte bleiben einzeln bearbeitbar. Für eine gebogene Verbindung wähle an der Ausgangsblase <b>Steg → Gebogen</b>. Mit <b>Krümmung</b> bestimmst du, wie weit und in welche Richtung sich der Steg biegt. Ziehe zum Lösen den gelben Griff aus dem Steg heraus.",
      "Mit <b>Dialog teilen</b> verteilst du einen längeren Text auf zwei oder drei verbundene Blasen. Die Vorschau berücksichtigt Satzzeichen und zusammengehaltene Wörter. Wähle die Anordnung und entscheide, ob beim Ziehen Text mitwandern soll.",
      "Bei vorhandenen Stegen kannst du an der ersten Blase <b>Textfluss einschalten</b>. Ziehe den Rahmen kleiner, um Wörter weiterzugeben, oder größer, um sie zurückzuholen. Jede Blase behält mindestens eine Wortgruppe. Eine gesperrte oder ausgeblendete Blase unterbricht den Textfluss.",
      "Mit <b>Ansicht → Lesereihenfolge anzeigen</b> prüfst du den Weg durch deine Seite. Der Vorschlag folgt den Panels und darin von oben nach unten, bei ähnlicher Höhe von links nach rechts. Ein Erzählkasten links oben kann dabei etwas tiefer beginnen als die erste Sprechblase rechts daneben. Die Linie verläuft hinter den Blasen. Linie und Nummern erscheinen nur im Editor.",
      "Unter <b>Hilfe → Bedienhinweise</b> kannst du die kurzen Tipps ausschalten oder zurücksetzen.",
      "Mit <b>Auswahl</b> markierst du die Blase mit einem Tipp. <b>Entf</b> löscht sie. Doppeltippen, Doppelklicken oder <b>F2</b> öffnet den Text. Tippe daneben, um die Auswahl aufzuheben. Für den Bildausschnitt wählst du <b>Bilder</b>.",
      "Beim Schreiben kannst du eine Markierung mit <b>Wort</b> auf ganze Wörter erweitern. Markiere etwa „Dr. Müller“ und tippe auf <b>Zusammenhalten</b>. Der Name bleibt in einer Zeile. Mit <b>Umbruch erlauben</b> löst du die Bindung wieder.",
      "Neue Blasen richten den Dialog an den sichtbaren Ober- und Unterkanten der Buchstaben aus. Bei älteren Blasen kannst du unter <b>Typografie &amp; Abstände</b> die Option <b>Text optisch zentrieren</b> einschalten.",
      "Unter <b>Umbrüche vergleichen</b> siehst du verschiedene Aufteilungen bei gleicher Schriftgröße. Stelle lange Wörter möglichst in die Mitte der Blase. Erzwungene Zeilenwechsel bleiben erhalten. Beim Verschieben siehst du Hinweise auf knappe Abstände und gekreuzte Schweife.",
      "Unter <b>Blase &amp; Panelrand</b> kannst du die Blase oben, unten oder seitlich an ein rechteckiges Panel setzen. Mit <b>Frei</b> löst du sie. Für zwei Sprecher gibt es eine zweite Spitze. Bei einer Stimme im Off ziehst du die Spitze an die gewünschte Panelkante.",
      "Die Breite des Schweifs orientiert sich bei neuen Blasen am großen O der Schrift. Schalte <b>Breite nach Schrift</b> aus, um sie selbst einzustellen. Bei der S-Kurve ziehst du an zwei blauen Punkten. <b>Ausbruch</b> hebt die letzte Zeile eines mehrzeiligen Dialogs über den unteren Blasenrand.",
      "Mit <b>Stilvorlagen</b> wählst du einen Blasentyp vor dem Aufziehen oder änderst eine ausgewählte Blase. Speichere eigene Vorlagen mit einem Namen. Sie bleiben in diesem Browser.",
      "Unten öffnet <b>Referenz</b> eine zweite Ansicht oder ein eigenes Bild. Ziehe die Titelleiste zum Verschieben und die untere rechte Ecke zum Vergrößern. <b>Aufhellen</b> oder L hellt die Zeichnung unter dem Text auf. Beide Hilfen bleiben beim Export unsichtbar.",
      "Für Erzählertexte eignet sich <b>Caption</b>, für Soundwords und Titel <b>Effekte</b>. Über <b>Skript</b> kannst du Dialogkarten laden und in eine Blase ziehen. Markiere beim Schreiben einzelne Wörter für Fett, Kursiv oder Farbe.",
    ],
    [
      "Glyphen & Kerning",
      "",
      "Markiere beim Schreiben einen Buchstaben und tippe auf <b>A⁺</b>. Oder öffne <b>Glyphen &amp; Kerning</b> in den Eigenschaften oder im Lettering-Editor. Tippe in der Zeichenleiste zum Beispiel auf das zweite M.",
      "Wähle unter <b>Varianten</b> eine Form aus der verwendeten Schrift oder vergleiche eine weitere Familie. Welche Formen angezeigt werden, hängt von den OpenType-Tabellen und den Glyphennamen ab. Bei reinen Systemschriften hilft der Import als OTF oder TTF.",
      "Über <b>Alle Glyphen</b> findest du Formen auch per Name, Buchstabe oder Unicode wie U+0041. <b>Form zuweisen</b> ändert nur das Aussehen. Über <b>Dahinter einfügen</b> ergänzt du einen Buchstaben mit eigenem Zeichencode. Die Schriftbibliothek bietet eine reine Übersicht zum Kopieren.",
      "Mit dem Regler änderst du den Abstand vor dem ausgewählten Buchstaben relativ zur Schriftgröße. Am Zeilenanfang entfällt die Korrektur. Mit <b>Null</b> setzt du den Abstand zurück. <b>Automatisch</b> hebt die fixierte Form auf. Sonst bleibt sie auch bei einem Schriftwechsel erhalten.",
      "Wenn zwei Schriften unterschiedlich groß wirken, nutze <b>Buchstabenhöhe angleichen</b> im Font-Mixer. Das Studio misst mehrere Großbuchstaben. In der Schriftbibliothek verändert der Höhenabgleich das Profil für alle Texte, die es verwenden.",
      "Der Lettering-Editor und <b>Comic prüfen</b> geben Hinweise zu Textmenge, Zeilenform und Abständen. Vergleiche bei einer kurzen Schlusszeile die Vorschläge unter <b>Umbruch wählen</b>. Die Entscheidung bleibt bei dir.",
    ],
    [
      "Font-Mixer",
      "",
      "Wähle eine Blase und öffne <b>Font-Mixer</b> in den Eigenschaften oder unter <b>Bearbeiten</b>. Wähle die Grundschrift und eine Zusatzschrift. Der Testtext dient nur der Vorschau. Mit <b>Original</b> vergleichst du das Ergebnis mit dem bisherigen Lettering.",
      "Wähle <b>Nur feste Zeichen</b>. Tippe auf das A, um es aus der zweiten Schrift zu nehmen. Füge mit <b>+ Schrift</b> eine weitere hinzu und tippe zweimal auf das S. Der farbige Rand passt zur jeweiligen Schrift. Du kannst die Zeichen auch direkt eintragen. Größe und Laufweite gleichen Unterschiede aus.",
      "Bei <b>Wiederholte Buchstaben</b> wechselt jedes weitere M im selben Textobjekt zur nächsten Schrift. <b>Abwechselnd</b> wechselt bei jedem Buchstaben und jeder Ziffer. Das Zufallsmuster bleibt bis zum erneuten Mischen stabil. Feste Zeichen und <b>Immer Grundschrift</b> haben Vorrang. Kerning und kontextabhängige Varianten greifen innerhalb zusammenhängender Schriftabschnitte.",
      "<b>Speichern</b> legt eine benannte Vorlage in diesem Browser ab. <b>Übernehmen</b> speichert eine Kopie am Text. Ohne Auswahl legst du den Standard für neue Sprechblasen fest. Über <b>Mix lösen</b> kehrst du zur Grundschrift zurück.",
      "Im <b>Lettering-Editor</b> findest du beim Schriftwechsel deine Vorlagen unter <b>Meine Mischungen</b>. Die Schriften-Sicherung nimmt die Vorlagen mit. Die Originalschriften bleiben unverändert.",
    ],
    [
      "Lettering-Editor",
      "",
      "Über <b>Bearbeiten → Lettering vergleichen</b> kannst du auf der aktuellen Seite Schrift und Blasenstil testen. Zoome in eine Vorschau und verschiebe den Ausschnitt, um beide Fassungen an derselben Stelle zu prüfen. Erst <b>Übernehmen</b> ändert die Seite.",
      "Beim Vergleichen und beim Schriftwechsel im Editor gleicht <b>Buchstabenhöhe angleichen</b> die Höhe typischer Großbuchstaben über die Punktgröße an. Die Breite und damit der Umbruch können sich trotzdem ändern.",
      "Öffne <b>Bearbeiten → Lettering-Editor</b> oder drücke <b>Umschalt + L</b>. Wähle einen Text in der Liste oder auf der Vorschauseite. <b>Detail</b> vergrößert den Ausschnitt. Über <b>Zur Seite</b> kommst du zur Platzierung im Comic.",
      "Im Reiter <b>Text</b> änderst du den Comic direkt. Der Skripttext bleibt erhalten. Markiere ein Wort für Fett, Kursiv oder Farbe. Ohne Markierung gelten die Einstellungen für den ganzen Text. Die Pfeile neben dem Schriftnamen wechseln die Familie. <b>Strg + Enter</b> springt zum nächsten Text, mit Umschalt zum vorherigen.",
      "Bei <b>Ersetzen</b> oder <b>Schriftwechsel</b> wählst du den Umfang über die Filter nach Seite, Auswahl, Textart und gegebenenfalls Rolle. Prüfe die Vorschau und entferne bei Bedarf einzelne Häkchen. Gesperrte und ausgeblendete Texte bleiben erhalten. Erst <b>Übernehmen</b> ändert den Comic. Der linke Rückgängig-Pfeil nimmt den ganzen Vorgang zurück.",
      "Auf kleinen Bildschirmen wechselst du über <b>Texte</b>, <b>Seite</b> und <b>Bearbeiten</b> die Ansicht. Ziehe das Fenster an der Überschrift oder ändere die Größe an der Ecke unten rechts.",
    ],
    [
      "Storyboard und Seitenplanung",
      "",
      "Öffne oben <b>Storyboard</b>. Wähle <b>Skript laden</b> oder lege über <b>+ Karte</b> eine eigene Idee an. Ziehe eine Karte ins Panel oder tippe erst die Karte und dann das Panel an. Auf schmalen Bildschirmen wechselst du oben zwischen Karten, Seiten und Panel.",
      "Das Format <b>Szene</b> aus Stromscript gliedert deine Karten. Für Ort und Zeit kannst du den Szenentitel als <b>Caption</b> (Erzählkasten) ins Panel ziehen. Kürze den Text direkt im Comic. Für eine Szene ohne sichtbaren Titel lass die Karte einfach in der Liste.",
      "Dialoge, Captions und Soundeffekte erscheinen im Comic. Hinweise bleiben im Plan. Unter <b>Lettering</b> kannst du den Dialog kürzen oder den Cursor zwischen zwei Wörter setzen und <b>Teilen</b> wählen. Mit <b>Rollenstil</b> wird die Blase zur Stilvorlage für die Figur.",
      "Mit dem Buchsymbol siehst du Doppelseiten. Die Pfeile neben dem Layout verschieben die Seite, die Pfeile neben der Panelnummer tauschen Panelinhalte. Jeder Farbpunkt zeigt den Stand eines Panels.",
      "Über <b>Skizze</b> zeichnest du auf einer eigenen Ebene. Blende sie vor der Ausgabe aus, wenn sie nur als Entwurf dient. <b>Bild</b> fügt eine Illustration hinter der Skizze ein.",
      "Lade dieselbe Stromscript-Datei erneut, um Änderungen anhand der Absatz-IDs einzeln auszuwählen. Bereits umgeschriebene Comictexte bleiben erhalten. Ausgewählte Notizen und ungenutzte Karten werden in der Projektdatei gespeichert.",
    ],
    [
      "Schriften und OpenType",
      "",
      "Öffne oben <b>Schriften</b>. Wähle beim Import die Regular-, Bold- und Italic-Dateien gemeinsam aus. Das Studio ordnet zusammengehörige Schnitte nach den Angaben der Schriftfamilie zu. Doppelklick auf die Titelleiste vergrößert die Bibliothek.",
      "Mit <b>Installierte Schriften</b> kannst du in Chrome oder Edge am Computer nach Freigabe die Geräteschriften durchsuchen. Gib deinen eigenen Satz ein. Das Häkchen neben dem Familiennamen wählt alle Schnitte. Mit <b>Nur Auswahl</b> vergleichst du deine Favoriten vor dem Übernehmen.",
      "<b>Sicherung</b> speichert alle importierten Schriftdateien und deine Studio-Profile in einer .stromfonts-Datei. Auf dem iPad unter <b>Sicherung → Sicherung öffnen</b> diese Datei auswählen und auf <b>Bibliothek ergänzen</b> tippen. Prüfe vorher die Lizenzen. Die Bibliothek bleibt lokal im jeweiligen Browserprofil.",
      "Probiere im Vergleich einen eigenen Satz aus. Prüfe dabei Umlaute und wiederholte Buchstaben. Im Profil regelst du Größe, Laufweite, Zeilenabstand und die von der Schrift angebotenen OpenType-Varianten. Bei importierten Projekten bleiben mitgebrachte Profile projektbezogen.",
      "Unter <b>A4-Schriftprobe</b> vergleichst du 7 bis 11 Punkt mit zwei Zeilenabständen. Setze Häkchen bei den Schriften, die du nebeneinander prüfen möchtest. Ohne Häkchen siehst du die aktuelle Schrift. Drucke bei 100 Prozent und prüfe die 50-mm-Linie mit einem Lineal.",
      "Für unterwegs eine .comic-Datei speichern. Systemschriften wie Arial können auf einem anderen Gerät abweichen. Weitergabe importierter Fonts setzt passende Rechte voraus.",
    ],
    [
      "Ausrichten und schützen",
      diagram(
        "Drei Objekte mit den gleichen Lücken",
        [22, 149, 276]
          .map((x) => `<rect x="${x}" y="22" width="62" height="51" rx="20"/>`)
          .join("") +
          '<path stroke="#b52b72" d="M84 87H149M211 87H276M84 80v14M149 80v14M211 80v14M276 80v14"/>' +
          text(116, 78, "8 mm") +
          text(243, 78, "8 mm"),
      ),
      "Halte <b>Umschalt</b> beim Anklicken mehrerer Texte oder aktiviere <b>Mehrfachauswahl</b> und ziehe einen Rahmen über ihre Mittelpunkte. Ab drei Objekten kannst du gleiche Abstände herstellen. Eine Gruppe zählt dabei als Einheit.",
      "<b>G</b> zeigt das Raster, <b>Umschalt + H</b> die Hilfslinien und <b>Umschalt + M</b> aktiviert Einrasten. Halte Alt erst nach dem Anpacken für freie Bewegung. Unter <b>Ansicht → Textobjekte verwalten</b> schützt das Schloss vor Bearbeitung. Das Auge wirkt auch auf PDF und PNG. PSD behält ausgeblendete Texte als unsichtbare Ebenen. <b>A</b> versteckt alle Texte nur im Editor.",
    ],
    [
      "Seiten und Sicherungen",
      "",
      "Die Seitenleiste öffnest du über <b>Seiten</b>. Mit + kommt eine leere Seite hinzu. Ziehe am Griff unter der Vorschau, um die Reihenfolge zu ändern. Im Lesemodus wechselst du mit <b>R</b> zurück und mit <b>D</b> zwischen Einzel- und Doppelseiten.",
      "Die lokale Sicherung gilt nur für diesen Browser auf diesem Gerät. Lege vor größeren Änderungen unter <b>Datei → Sicherungen</b> einen Stand an. Über <b>Meine Comics</b> kommst du zu den gespeicherten Projekten und zum Papierkorb.",
      "Speichere regelmäßig eine .comic-Datei außerhalb des Browsers. Für den Gerätewechsel zeigt <b>Datei → Projektarchiv</b> die enthaltenen Schriften und Bilder. Öffne die Datei auf dem Zielgerät über <b>Datei → Projekt öffnen</b>. Das erzeugt ein eigenes Projekt. Änderungen werden nicht zwischen Geräten synchronisiert.",
    ],
    [
      "Druck und Farbe",
      "",
      "Gehe zuerst zu <b>Datei → Comic prüfen</b>. Tippe Hinweise an, um die Fundstelle anzusehen. Absichtliche Überlagerungen kannst du ignorieren. Prüfe den Lesefluss zusätzlich im Lesemodus.",
      "Unter <b>Exportieren → Druckausgabe &amp; PDF</b> stellst du Beschnitt, Bundversatz, Sicherheitsabstand und Seitenzahlen ein. Wähle die Werte deiner Druckerei. 300 ppi sind ein typischer Ausgangspunkt. Eine höhere Ausgabeauflösung erzeugt keine verlorenen Bilddetails.",
      "Das Standard-PDF enthält RGB-Bildseiten. Pfade eignen sich für unterstütztes Lettering im Vektor-PDF. Kontrolliere komplexe Schriften in der PDF-Datei. Für eine einzelne Seite mit Ebenen wähle PSD.",
      "Unter <b>Exportieren</b> kannst du die aktuelle Seite als PNG oder als PSD mit Pixelebenen speichern. Unter <b>Panels als PNG oder PSD</b> auf ein Vorschaubild tippen oder alle Panels dieser Seite als ZIP laden. Rahmen, Lettering und Papier lassen sich separat weglassen. Texte werden am Panelrand abgeschnitten.",
      "Für <b>CMYK</b> das ICC-Ausgabeprofil der Druckerei in diesem Tab laden. Vergleiche die aktuelle Seite mit der Simulation. Sie zeigt die angenäherte Farbwiedergabe ohne Papierweiß. Für eine verbindliche Beurteilung braucht es einen kalibrierten Monitor oder einen Andruck.",
      "Prüfe vor dem Download, dass der Knopf <b>PDF/X-4 · CMYK</b> anzeigt. Das ICC-Profil wird eingebettet. Für unterstützte Schriften kannst du Vektorpfade wählen. Bei speziellen Zeichenvarianten ist das CMYK-PDF mit gerasterter Schrift oft die bessere Wahl.",
      "Mit <b>Schwarzes Lettering nur auf der Schwarzplatte</b> bleiben schwarze Schrift und Konturen auf weißem Grund frei von Buntfarben. Öffne <b>Farbvergleich &amp; Farbauszüge</b>. Tippe nacheinander Cyan, Magenta und Gelb an. Die schwarze Schrift in einer weißen Blase sollte dort verschwinden und unter Schwarz deutlich zu sehen sein. Tippe zum Vergrößern auf den Auszug.",
      "Für ein randloses Bild gib den Beschnitt in Millimetern ein. Schalte <b>Außenpanels bis in den Beschnitt</b> auf der gewünschten Seite ein. Prüfe den Ausschnitt in der Doppelseitenansicht. Freie Panelkonturen behalten ihre Form. Bei einem ungeteilten Cover wächst das Bild automatisch mit.",
      "Unter <b>Seitenzahlen, Umschlag &amp; Broschüre</b> kannst du die Nummer auf einer Seite ausblenden, ohne die weiteren Seiten umzunummerieren. Die automatische Farbe folgt der Bildhelligkeit an der Zahl.",
      "Den <b>Druckkontrollstreifen</b> und die Schnittmarken nur auf Wunsch der Druckerei zuschalten. Vor der Auflage PDF/X-Konformität, Farbauftrag und Passer mit der Druckerei prüfen.",
    ],
    [
      "Umschlag und Broschüre",
      diagram(
        "Umschlag mit Rückseite links, Buchrücken und Titelseite rechts",
        '<path d="M38 7H322V105H38Z"/><rect x="171" y="7" width="18" height="98" fill="#efbf72"/>' +
          text(105, 59, "Rückseite") +
          text(255, 59, "Titelseite") +
          '<g transform="translate(176 56) rotate(90)">' +
          text(0, 0, "Rücken") +
          "</g>",
      ),
      "Gestalte die Vorderseite auf der ersten und die Rückseite auf der letzten Seite mit dem Coverlayout. Für Bilder im Beschnitt nutze ein ungeteiltes Cover. Die Breite des Buchrückens hängt von Papier und Bindung ab. Übernimm sie von der Druckerei. Für eine einfache Falz ohne Rücken wähle 0 mm und lasse den Titel leer.",
      "Das Umschlag-PDF enthält nur die beiden Außenseiten und den Rücken. Für das Innere wähle den Umfang ohne Umschlag. Der Bundversatz richtet sich nach der eingestellten Seitenlage.",
      "Für ein kleines Probeheft drucke das Broschüren-PDF auf A4 quer, beidseitig, an der kurzen Kante gewendet. Schalte die Broschürenfunktion des Druckers aus. Das Studio hat die Seiten schon sortiert. Falte die Bögen zusammen in der Mitte.",
    ],
    [
      "Arbeitsbereiche und Formatpinsel",
      "",
      "Tippe auf die <b>diagonalen Pfeile links unten</b> oder drücke <b>Tab</b>, um die Leisten auszublenden. Du kannst direkt mit dem gewählten Werkzeug weiterarbeiten. Tippe noch einmal an dieselbe Stelle, um die Leisten zurückzuholen.",
      "Mit <b>Oberfläche</b> unten rechts stellst du Menüs und Werkzeuge auf 50 bis 140 % ein. Probiere auf dem iPad 75 % für mehr Platz. Mit 100 % kehrst du zur Standardgröße zurück. Die Zoomstufe der Seite bleibt erhalten.",
      "Unter <b>Ansicht → Arbeitsbereiche</b> wählst du Lettering, Zeichnen oder Layout. Speichere deine aktuelle Anordnung unter einem eigenen Namen. Dort lassen sich auch die Schnellwerkzeuge nach dem Verschieben und die erklärenden Werkzeugtipps anpassen. Die Einstellungen bleiben in diesem Browser.",
      "Unter <b>Knöpfe in Kopf- und Fußleiste</b> bestimmst du, welche Befehle du direkt im Blick hast. Du kannst diese Auswahl mit einem eigenen Arbeitsbereich speichern.",
      "Öffne <b>Ansicht → Arbeitsbereiche → Erweiterungen</b>, um <b>Stil &amp; Inspiration</b> ein- oder auszuschalten. Unter <b>Hilfe → Stil &amp; Inspiration</b> kannst du fünf Zeichnungen vergleichen, ein Beispiel als Referenz öffnen oder einen Stift samt Farbe ausprobieren.",
      "Klicke mit der rechten Maustaste auf eine Blase oder halte in der Auswahl den Finger kurz darauf. Wähle <b>Formatpinsel</b> und entscheide, ob du Schrift, Blase und Kontur oder den Schweif übernehmen möchtest. Tippe auf weitere Blasen und beende den Vorgang mit <b>Fertig</b> oder <b>Esc</b>. Text und Position bleiben am Ziel erhalten.",
    ],
    [
      "Tastenkürzel",
      "",
      "Unter <b>Werkzeuge → Tastaturbefehle</b> suchst du einen Befehl, klickst rechts auf das Kürzel und drückst deine Kombination. Mit dem Kreuz löst du eine Belegung. Mit <b>Übernehmen</b> speicherst du sie in diesem Browser. Über Exportieren und Importieren kannst du sie auf andere Geräte übertragen.",
      "Standardbelegung auf der Arbeitsfläche · <b>V</b> Auswahl · <b>S</b> Sprechblase · <b>C</b> Caption · <b>T</b> Text · <b>F2</b> ausgewählten Text bearbeiten · <b>B</b> Pinsel · <b>E</b> Radierer · <b>I</b> Pipette · <b>M</b> Rechteckauswahl für Zeichnungen.",
      "<b>H</b> Hand · <b>Leertaste</b> halten und ziehen zum Verschieben der Ansicht · <b>Z</b> Lupe, mit Alt verkleinern · <b>Tab</b> Leisten ein- oder ausblenden.",
      "<b>Alt</b> schon beim Anpacken und Ziehen kopiert ein Textobjekt. <b>Umschalt</b> beim Ziehen beschränkt die Bewegung auf eine Achse. Mit <b>Umschalt + T</b> kannst du Änderungen an den Griffen mit Enter bestätigen oder mit Esc verwerfen.",
      "<b>Alt + ← / →</b> ändert die Laufweite, <b>Alt + ↑ / ↓</b> den Zeilenabstand. <b>Strg + Umschalt + Punkt / Komma</b> ändert die Schriftgröße um einen halben Punkt.",
      "<b>Strg + S</b> Projekt speichern · <b>Strg + Umschalt + S</b> Archiv · <b>Strg + Z</b> Rückgängig · <b>Strg + Umschalt + Z</b> Wiederholen",
      "<b>Strg + A</b> alle bearbeitbaren Texte · <b>Strg + G</b> gruppieren · <b>Strg + Umschalt + G</b> Gruppe lösen · <b>Strg + D</b> duplizieren · <b>Strg + C / X / V</b> kopieren, ausschneiden, einfügen.",
      "Auf dem Mac geht auch die Befehlstaste. Objektkürzel gelten außerhalb der Texteingabe. Die Zwischenablage für Comic-Objekte gilt innerhalb des aktuellen Tabs. <b>Esc</b> beendet die aktuelle Aktion. <b>F1</b> öffnet dieses Handbuch.",
    ],
  ];
  dialog(
    "Handbuch",
    `<div id="bookHelp"><input type="search" aria-label="Handbuch durchsuchen" placeholder="Suchen, z. B. Schrift, Panel, CMYK"><div class="chapters"></div><article></article></div>`,
  );
  const links = $("#bookHelp .chapters"),
    article = $("#bookHelp article");
  function open(chapter) {
    article.innerHTML = chapter
      ? "<h3>" +
        chapter[0] +
        "</h3>" +
        chapter[1] +
        chapter
          .slice(2)
          .map((s) => "<p>" + s + "</p>")
          .join("")
      : "<p>Kein Kapitel gefunden.</p>";
    article.scrollTop = 0;
    for (const btn of links.children)
      btn.setAttribute(
        "aria-current",
        String(chapter && btn.textContent === chapter[0]),
      );
  }
  function filter(q) {
    const found = chapters.filter((c) =>
      [c[0], ...c.slice(2)]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
    );
    links.replaceChildren();
    found.forEach((c) => {
      const b = document.createElement("button");
      b.textContent = c[0];
      b.onclick = () => open(c);
      links.append(b);
    });
    open(found[0]);
  }
  $("#bookHelp input").oninput = (e) => filter(e.target.value);
  filter("");
}
