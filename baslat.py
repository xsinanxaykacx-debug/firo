import threading
import time
import webbrowser
import os
from http.server import BaseHTTPRequestHandler, HTTPServer, SimpleHTTPRequestHandler
import urllib.request, urllib.parse
import socketserver

# --- AYARLAR ---
PROXY_PORT = 8765
WEB_PORT = 8000

# 1. MACKOLIK PROXY SUNUCUSU
class Proxy(BaseHTTPRequestHandler):
    def do_GET(self):
        qs = urllib.parse.urlparse(self.path).query
        params = urllib.parse.parse_qs(qs)
        target = params.get("url", [None])[0]
        if not target:
            self.send_response(400)
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            return
        try:
            req = urllib.request.Request(target, headers={
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                "Accept-Language": "tr-TR,tr;q=0.9,en;q=0.8",
            })
            with urllib.request.urlopen(req, timeout=20) as r:
                data = r.read()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(data)
        except Exception as e:
            self.send_response(500)
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(str(e).encode())

def run_proxy():
    server = HTTPServer(("localhost", PROXY_PORT), Proxy)
    print(f"Proxy çalışıyor: http://localhost:{PROXY_PORT}")
    server.serve_forever()

# 2. WEB SUNUCUSU (HTML ve CSV için)
class WebHandler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass # Konsolu kirletmemek için logları gizle

def run_web():
    os.chdir(os.path.dirname(os.path.abspath(__file__))) # Dosyanın olduğu yere odaklan
    with socketserver.TCPServer(("", WEB_PORT), WebHandler) as httpd:
        print(f"Web sunucusu çalışıyor: http://localhost:{WEB_PORT}/oran.html")
        httpd.serve_forever()

if __name__ == "__main__":
    # Proxy'yi arka planda başlat
    proxy_thread = threading.Thread(target=run_proxy, daemon=True)
    proxy_thread.start()

    # Web sunucusunu arka planda başlat
    web_thread = threading.Thread(target=run_web, daemon=True)
    web_thread.start()

    # Tarayıcıyı otomatik aç
    time.sleep(1) # Sunucuların açılması için 1 saniye bekle
    webbrowser.open(f"http://localhost:{WEB_PORT}/oran.html")

    print("\n=== SİSTEM HAZIR ===")
    print("Uygulamayı kapatmak için bu pencereyi kapatabilirsiniz.")
    
    # Programın kapanmaması için sonsuz döngü
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        print("Kapatılıyor...")