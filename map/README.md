# Map background

`australia_states.geojson` holds Australian state and territory outlines for the dashboard map. It works offline: no map tiles are needed.

- **Source:** Australian Bureau of Statistics, ASGS Edition 3 (2021), States and Territories (STE), taken from the ABS ArcGIS service `geo.abs.gov.au/arcgis/rest/services/ASGS2021/STE`.
- **Licence:** © Australian Bureau of Statistics, CC BY 4.0. Credit "Source: ABS, ASGS Edition 3" on the map.
- **Processing:** simplified on the ABS server (about 3 km tolerance, 3 decimal places), WGS84 (EPSG:4326). 546 KB, 9 features with geometry. Properties: `state_name_2021`, `state_code_2021`. The "Outside Australia" feature has no geometry.

## How to use it

- Draw the states as a plain grey background. Plot the synthetic communities on top as points from `communities.csv` (`lat`, `lon`), sized by testing volume.
- Never colour real boundaries by synthetic results, and never add real Indigenous areas or real community names. The communities are invented; putting their numbers on real places would describe real communities with made-up data.
- Add a caption on screen: "Locations are approximate and synthetic."
