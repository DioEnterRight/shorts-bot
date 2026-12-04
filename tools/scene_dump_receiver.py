"""Local file server for the Blender renderer (kit engine/render/sceneDump.tsx + blenderFrame.tsx).

POST /f<frame>.glb | /f<frame>.json | /scene.glb | /scene.json  -> saved into the folder (the kit's scene dump)
GET  /<name>                                                     -> served from the folder with CORS (Blender's EXRs)

  python tools/scene_dump_receiver.py DIR [PORT]   (serves until killed)
"""

import pathlib
import re
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

NAME = re.compile(r"^(f\d+|scene)\.(glb|json|exr)$")


def handler(root):
    root = pathlib.Path(root)

    class H(BaseHTTPRequestHandler):
        def _name(self):
            n = pathlib.Path(self.path.split("?")[0]).name
            return n if NAME.match(n) else None

        def do_POST(self):
            n = self._name()
            body = self.rfile.read(int(self.headers.get("Content-Length", 0)))
            if n:
                root.mkdir(parents=True, exist_ok=True)
                tmp = root / (n + ".part")
                tmp.write_bytes(body)
                tmp.replace(root / n)
            self.send_response(204 if n else 404)
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()

        def do_GET(self):
            n = self._name()
            p = root / n if n else None
            if not p or not p.exists():
                self.send_response(404)
                self.send_header("Access-Control-Allow-Origin", "*")
                self.end_headers()
                return
            data = p.read_bytes()
            self.send_response(200)
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Content-Type", "application/octet-stream")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def log_message(self, *a):
            pass

    return H


def serve(root, port=8765):
    """start the server in a daemon thread -> the server (call .shutdown() to stop)"""
    srv = ThreadingHTTPServer(("127.0.0.1", port), handler(root))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", int(sys.argv[2]) if len(sys.argv) > 2 else 8765), handler(sys.argv[1])).serve_forever()
