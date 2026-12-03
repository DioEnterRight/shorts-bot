"""Receiver for the kit's scene dump (engine/render/sceneDump.tsx): saves POSTed /scene.json and /scene.glb into a folder.

  python tools/scene_dump_receiver.py OUT_DIR [PORT]   (serves until killed)
"""
import pathlib
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer

OUT = pathlib.Path(sys.argv[1])


class H(BaseHTTPRequestHandler):
    def do_POST(self):
        name = pathlib.Path(self.path).name
        if name in ("scene.json", "scene.glb"):
            OUT.mkdir(parents=True, exist_ok=True)
            (OUT / name).write_bytes(self.rfile.read(int(self.headers.get("Content-Length", 0))))
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    HTTPServer(("127.0.0.1", int(sys.argv[2]) if len(sys.argv) > 2 else 8765), H).serve_forever()
