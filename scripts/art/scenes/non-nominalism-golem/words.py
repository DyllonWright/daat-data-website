import subprocess,re,html
R='./'
def vis(s): return re.sub(r'\s+','',html.unescape(re.sub(r'<[^>]+>','',re.sub(r'(?s)<(script|style).*?</\1>|<!--.*?-->','',s))))
for p in('non-nominalism','academia','golem'):
    f=lambda s:s.split('MASTHEAD:END')[1]
    a=subprocess.run(['git','-C',R,'show','HEAD:'+p+'.html'],capture_output=True).stdout.decode('utf8'); b=open(R+p+'.html',encoding='utf8').read(); ids=lambda s:sorted(re.findall(r'(?:\bid|aria-label|alt|href)="([^"]*)"',f(s)))
    print(p,'words same',vis(f(a))==vis(f(b)),'| lost attrs',set(ids(a))-set(ids(b)), '| crlf', b'\r\n' in open(R+p+'.html','rb').read())
