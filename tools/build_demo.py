"""Builds demo/ (the app's real window, running on a pretend tracker) from the app's ui folder.
Run it again whenever the app's window changes:
    python tools/build_demo.py "C:\\path\\to\\TEAMDNGL-Grind-Tracker-App"
"""
import json
import re
import shutil
import sys
from pathlib import Path

app = Path(sys.argv[1] if len(sys.argv) > 1 else "../TEAMDNGL-Grind-Tracker-App")
ui = app / "ui"
site = Path(__file__).resolve().parent.parent
out = site / "demo"
out.mkdir(exist_ok=True)

for name in ("app.css", "app.js", "overlay-designer.js", "overlay.html", "logo.png", "wordmark.png"):
    shutil.copy(ui / name, out / name)
shutil.copy(site / "tools" / "demo-mock.js", out / "demo-mock.js")

furs = json.loads((app / "fur_data.json").read_text(encoding="utf-8"))
(out / "furs.js").write_text("window.__FURS=" + json.dumps(furs, separators=(",", ":"), ensure_ascii=False) + ";\n", encoding="utf-8")

page = (ui / "index.html").read_text(encoding="utf-8")
page = re.sub(r'<div id="gate">.*?\n</div>\n', "", page, count=1, flags=re.S)          # no login in the demo
page = page.replace('<script src="vendor/supabase.js"></script>\n', "")                # nothing goes to a live link
page = page.replace('<script src="gate.js"></script>', "")
page = page.replace('<script src="app.js"></script>',
                    '<script src="furs.js"></script>\n<script src="demo-mock.js"></script>\n<script src="app.js"></script>')
page = page.replace('<link rel="stylesheet" href="app.css">',
                    '<link rel="stylesheet" href="app.css">\n<link rel="stylesheet" href="demo.css">\n<meta name="robots" content="noindex">')
assert "demo-mock.js" in page and "gate.js" not in page
(out / "index.html").write_text(page, encoding="utf-8")
(out / "demo.css").write_text("""/* website demo only */
#who,#logOut,#ovLive{display:none!important}
#demoToast{position:fixed;left:50%;bottom:24px;transform:translate(-50%,20px);opacity:0;transition:.25s;background:#171b18;border:1px solid #ff8c1a;color:#eef1ea;
  padding:12px 18px;border-radius:10px;font:600 15px/1.3 "Segoe UI",system-ui,sans-serif;z-index:99999;pointer-events:none}
#demoToast.on{opacity:1;transform:translate(-50%,0)}
""", encoding="utf-8")
print("demo built in", out)
