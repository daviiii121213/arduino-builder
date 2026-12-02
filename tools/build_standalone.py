"""Inline frontend CSS/JS into one HTML file (demo mode, no backend). Usage: python3 tools/build_standalone.py out.html"""
import re, sys, pathlib
root = pathlib.Path(__file__).resolve().parent.parent / "frontend"
html = (root / "index.html").read_text()
html = html.replace('<link rel="stylesheet" href="css/style.css">', "<style>\n" + (root / "css/style.css").read_text() + "\n</style>")
html = re.sub(r'<script src="(js/[^"]+)"></script>', lambda m: "<script>\n" + (root / m.group(1)).read_text().replace("</script", "<\\/script") + "\n</script>", html)
pathlib.Path(sys.argv[1]).write_text(html)
