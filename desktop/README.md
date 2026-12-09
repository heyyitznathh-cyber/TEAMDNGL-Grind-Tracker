# #TEAMDNGL: Grind Tracker – desktop app

The Windows app. It carries its own copy of the tracker (the website files from the `gh-pages` branch) and runs them on a private address on your PC, so it works without the website and your LIVE Studio overlay link points at the app.

## Working on it in Visual Studio Code

You need **Node.js** (nodejs.org, LTS) and **Git** installed once.

1. Open the whole repo folder in VS Code.
2. Press **F5** (or Run › Start Debugging and pick **Run Grind Tracker**).
   The first time, it installs the app tools and puts the tracker in a `site/` folder at the top of the repo. That takes a few minutes.
3. The app opens. Edit **`site/index.html`**, then press **F5** inside the app (or Tracker › Reload) to see your change.

`site/` is the `gh-pages` branch, so you commit and push your tracker changes from that folder as normal. The app's own code (window, picker, updates) is in **`desktop/src/`**. Restart the app to see changes there.

Other jobs (Terminal › Run Task):
- **Get latest tracker** – pulls the newest tracker into `site/`.
- **Build installer** – makes `desktop/dist/TEAMDNGL.Grind.Tracker.Setup.exe` to test on your PC.

## Releasing an update

1. Bump `"version"` in `desktop/package.json` (e.g. `2.0.1`) and push.
2. Push a matching tag: `git tag v2.0.1` then `git push origin v2.0.1`.
3. GitHub builds the installer with the latest tracker and publishes it as a release. Everyone's app offers the update by itself.
