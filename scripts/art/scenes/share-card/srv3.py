import http.server,os,sys
R='C:/Users/djwri/Documents/GitHub/daat-data-website';os.chdir(R)
h=open('index.html',encoding='utf-8').read()
def rp(a,b):
    global h
    assert h.count(a)>=1,a
    h=h.replace(a,b,1)
rp('<style>','<script>window.Q=Object.fromEntries([...new URLSearchParams(location.search)].map(([k,v])=>[k,+v]))</script><style>.stage>*:not(#sky){display:none!important}')
rp('Math.min(window.devicePixelRatio || 1, 1.5) * scale','(Q.ss||2)')
rp('var fade = system','if(system){dist=Q.d;} var fade = system')
rp('dist = 4 + ((narrow ? 58 : 40) - 4) * Math.pow(sh, 1.5);','dist = Q.d; spin=Q.sp||0; clock=Q.c||0;')
rp('var el = mix(0.045, 0.24, sh) - mouse[1] * 0.08;','var el = Q.el;')
rp('var yaw = 2.0 - sh * 1.5 + mouse[0] * 0.2 + spin * 0.012;','var yaw = Q.y;')
rp('var roll = mix(0.05, -0.2, sh);','var roll = Q.r;')
rp('shift = narrow ? 0 : mix(0, 0.38, sh);','shift = Q.sx||0;')
rp('shiftY = narrow ? mix(0, -0.12, sh) : mix(0, 0.06, sh);','shiftY = Q.sy||0;')
rp('var tanF = 0.44','var tanF = Q.t||0.44')
rp('rad: 0.62 *','rad: (Q.p||1)*0.62 *')
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
    def do_GET(s):
        if s.path.startswith('/?'):
            b=h.encode();s.send_response(200);s.send_header('Content-Type','text/html');s.send_header('Content-Length',str(len(b)));s.end_headers();s.wfile.write(b)
        else: super().do_GET()
rp('var s = prog;','var s = (Q.s!=null)?Q.s:prog; if(Q.fl!=null){flow=Q.fl;}')
rp('gT = Math.max(gT, kick);','gT = Q.g||0;')
http.server.ThreadingHTTPServer(('127.0.0.1',8012),H).serve_forever()
