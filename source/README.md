# SofDev Notes — source (keep this folder!)

Notes are stored separately in `Documents\SofDev Notes` (.md files). Reinstalling/upgrading the app never touches them.

## Upgrade workflow
1. `npm install`            (only needed if `node_modules` was deleted)
2. Edit `index.html` (UI), `server.js` (file API), `main.js` (window/menu)
3. `npm start`              (try it)
4. Bump `"version"` in package.json, then `npm run dist`
5. Installer appears in `dist\` — run it; it upgrades in place.

To save disk space you may delete `node_modules\` and `dist\` (~500 MB); never delete the other files.

## Diagrams (v1.2.0)
Fenced ```` ```mermaid ```` blocks render as flowcharts / ER diagrams (Mermaid, bundled offline).
