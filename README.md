# aranganrishikesh.github.io

My portfolio site: <https://aranganrishikesh.github.io>

Plain HTML, CSS and JavaScript with no build step, served by GitHub Pages from `main`.

| File | What it is |
|---|---|
| `index.html` | All the content |
| `styles.css` | Styles, light and dark themes |
| `script.js` | Single-line diagram, theme switch, command palette, contact form |
| `assets/fonts/` | Big Shoulders, Instrument Sans and JetBrains Mono (SIL Open Font Licence), self-hosted |
| `assets/repos.json` | Version, stars and last update for each tool. Written daily by `.github/workflows/repo-meta.yml` |
| `assets/og.png` | Link-preview image, 1200 x 630 |

To change the site, edit the files, commit and push. GitHub Pages republishes in a minute or two.

To preview locally, run `python -m http.server` in this folder and open <http://localhost:8000>.

The contact form posts to [Web3Forms](https://web3forms.com). The access key in `index.html` is designed to be public.
