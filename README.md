# iPhone-Orientierungs-App und Drohnenspiel

- `index.html`: zeigt live die Drehung des iPhones um X, Y und Z.
- `drohne/`: 3D-Drohnenspiel über der echten Jungfrauregion, gesteuert durch Neigen des iPhones.
- `werkzeug/welt_erzeugen.py`: erzeugt die Weltdaten in `drohne/welt/` neu.

## Lokal starten

    python3 -m http.server 8000

Dann `http://localhost:8000/drohne/` öffnen. Der Bewegungssensor braucht auf dem iPhone eine HTTPS-Adresse.
Am Computer: WASD oder Pfeile, Leertaste/Q für hoch/runter, Umschalt für Turbo, V für die Kamera.

## Daten und Lizenzen

- Höhen: [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (Mapzen, AWS Open Data), enthält Daten von EU-DEM/Copernicus, SRTM und weiteren.
- Wald, Orte, Seen: © ESA WorldCover 2021, enthält veränderte Copernicus-Sentinel-Daten, CC BY 4.0.
- Farben: enthält veränderte Copernicus-Sentinel-Daten 2022.
- 3D: three.js 0.170 (MIT, siehe `drohne/three.LICENSE.txt`).
