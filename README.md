# iPhone-Orientierungs-App und Drohnenspiel

- `index.html`: zeigt live die Drehung des iPhones um X, Y und Z.
- `drohne/`: 3D-Drohnenspiel über der echten Jungfrauregion, gesteuert durch Neigen des iPhones.
- `werkzeug/welt_erzeugen.py`: erzeugt die Weltdaten in `drohne/welt/` neu.

## Lokal starten

    python3 -m http.server 8000

Dann `http://localhost:8000/drohne/` öffnen. Der Bewegungssensor braucht auf dem iPhone eine HTTPS-Adresse.
Am Computer: Pfeile kippen, A und D drehen, W und S ändern die Leistung.

## Weltdaten neu erzeugen (`werkzeug/`)

1. `welt_erzeugen.py`: Umland und erste Fassung.
2. `swisstopo_laden.py`: lädt Luftbild- und Höhenkacheln in den aktuellen Ordner.
3. `welt_swisstopo.py`: rechnet daraus Höhen, Farben, Normalen, Masken und Licht.
4. `bild_entschatten.py`: mildert die Schatten im Luftbild.

`natur/` enthält die Skripte für Bäume und Bodentexturen.

## Daten und Lizenzen

- Luftbild und Höhen: © swisstopo (SWISSIMAGE, swissALTI3D).
- Umland: [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (Mapzen, AWS Open Data), enthält Daten von EU-DEM/Copernicus, SRTM und weiteren.
- Wald, Orte, Seen: © ESA WorldCover 2021, enthält veränderte Copernicus-Sentinel-Daten, CC BY 4.0.
- Bodentexturen: Poly Haven (CC0).
- Blätter und Rinde: ez-tree von Daniel Greenheck (MIT, siehe `drohne/natur/ez-tree.LICENSE.txt`).
- 3D: three.js 0.170 (MIT, siehe `drohne/three.LICENSE.txt`).
