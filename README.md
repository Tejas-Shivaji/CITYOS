# CITYOS · Bengaluru

[Explore Bengaluru](https://tejas-shivaji.github.io/CITYOS/) · [Namma Metro](https://tejas-shivaji.github.io/CITYOS/?metro=network) · [Brigade Road](https://tejas-shivaji.github.io/CITYOS/?road=Brigade%20Road)

A Bengaluru street and transit atlas built with React, TypeScript, Leaflet and Vite.

- Search 1,931 road names and highlight their mapped segments. Try MG Road or ORR.
- Explore the Purple, Green, Yellow and Pink lines. Search for stations in English or Kannada where names are available.
- Visit eight landmarks, switch between day and night styles, and copy a link to the selected place.

## Run locally

With Node.js 22, open the frontend directory and run

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5195/. Run `npm test` for data checks. With the dev server running and Playwright Chromium installed, run `npm run test:e2e`. Use `npm run build` to generate the static site in `frontend/build`. No API key or backend is needed. Street tiles require an internet connection.

## Map data and scope

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). [Road geometry](frontend/src/bengaluru-roads.json) and [Metro geometry](frontend/src/metro.json) are derived from Overpass extracts dated 28 December 2026 and distributed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Coordinates use latitude, longitude order.

The index combines named roads in central Bengaluru with major roads across the wider metropolitan area. It does not cover every street. Identically named segments may be disconnected. Metro tracks and stops are drawn from relations 1798771, 1798772, 19421944 and 21817260. Interchanges appear under each relevant line. Mapped routes do not establish current service, opening dates or train times. The atlas does not report live traffic.
