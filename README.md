# Ocean Live

A live underwater listening room, regional radio tuner, and interactive ocean atlas for exploring **what was reported, where, and when**.

**[Open the live demo](https://ocean-live-listening.sociablebuttercup7.chatgpt.site/)**

| View | What it shows |
| --- | --- |
| Whale and dolphin atlas | Recent research-grade, openly licensed iNaturalist reports across five ocean views. Select a marker for the observation date and attribution. Reports are not the animals’ current positions. |
| Baltic ship traffic | Fintraffic AIS vessel reports from the last 15 minutes, refreshed every minute while the view is open. Select a vessel for its MMSI, last report time, and reported speed. |
| Cruise ship watchlist | Selected cruise ships on a third-party map; this is not a worldwide registry of current vessel positions. |
| Audiobooks | Four public-domain LibriVox classics with chapter playback and browser-local bookmarks. |
| Sleep sounds | Five locally synthesized textures with volume and a fade-out timer. No autoplay or recordings. |
| Radio room | 26 public broadcasts across four regions, with search, local clocks and station links. Plays directly from broadcasters; no recordings or stream proxy. |
| Salish Sea listening room | Two live Orcasound hydrophones with rolling, 80 Hz–4 kHz Web Audio spectrograms. Color represents relative signal strength, not calibrated underwater sound levels or whale identification. |

## Run locally

With Python 3 installed, serve this directory and open [localhost:8000](http://localhost:8000):

```sh
python3 -m http.server 8000
```

The application is static HTML, CSS, and JavaScript. It needs an internet connection to load observations, vessel positions, embeds, and audio. Python serves the files locally; it is not the data pipeline. The project does not require any API keys.

## Data and limitations

- **[iNaturalist](https://www.inaturalist.org/pages/developers):** CC0 / CC BY records, with contributor attribution on selection. The map omits obscured records and the three most recent UTC calendar dates. Coordinates are rounded to 0.5°, so markers near the shore can appear on land. Coverage follows where people observe wildlife; an empty ocean does not mean whales are absent.
- **[Fintraffic / Digitraffic](https://www.digitraffic.fi/en/marine-traffic/):** Baltic vessel positions, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). AIS coverage and update rates vary; not for navigation.
- **[CruiseShipTracking.com](https://www.cruiseshiptracking.com/embed/builder):** Embedded cruise watchlist, about a 30-minute provider refresh cycle.
- **[Orcasound](https://registry.opendata.aws/orcasound/):** Live Haro Strait and Bush Point audio. The audio and derived plots are [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Depending on the station, freshness reflects recording or publication time.
- **[Natural Earth](https://www.naturalearthdata.com/):** Public-domain land outlines.
- **Photographs:** [Southern Resident orca](https://commons.wikimedia.org/wiki/File:OCNMS_-_Southern_Resident_Orca_(27908134611).jpg) by Candice Emmons / NOAA; [aerial photo of orcas](https://commons.wikimedia.org/wiki/File:Aerial_Killer_Whales.jpg) credited to John Durban / NOAA Fisheries, Holly Fearnbach / SR3, and Lance Barrett-Lennard / Vancouver Aquarium. These are archival images, not live sightings. See source pages for their terms.
- **[HLS.js](https://github.com/video-dev/hls.js):** Included with its [license](HLS-LICENSE.txt).
