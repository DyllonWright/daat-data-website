import re
f='assets/planet-sprite.svg'; s=open(f,encoding='utf8',newline='').read(); nl='\r\n' if '\r\n' in s else '\n'; s=s.replace('\r\n','\n')
s=re.sub(r'\n  <!-- LARGE:BEGIN.*?LARGE:END -->\n','\n',s,flags=re.S)
INK='#2a1006'
def half(rx,ry,irx,iry,front):
    a,b=(1,0) if front else (0,1)
    return f'M {32-rx} 38 A {rx} {ry} 0 0 {b} {32+rx} 38 L {32+irx} 38 A {irx} {iry} 0 0 {a} {32-irx} 38 Z'
def ring(front):
    bands=[(30.6,9.4,28.3,8.3,'sat-r1'),(28.3,8.3,27.4,7.9,'#3b1a08'),(27.4,7.9,24.6,6.6,'sat-r2'),(24.6,6.6,24,6.3,'#5a2c0c'),(24,6.3,22.4,5.6,'sat-r3')]
    o=f'<path d="{half(31.4,10.1,21.7,5.1,front)}" fill="{INK}"/>'
    for rx,ry,ix,iy,c in bands:
        o+=f'<path d="{half(rx,ry,ix,iy,front)}" fill="{"url(#"+c+")" if c.startswith("sat") else c}"/>'
    if front:
        o+='<path d="M 9 42.6 Q 18 45.6 30 45.6" fill="none" stroke="#fffbea" stroke-width="0.7" stroke-linecap="round" opacity="0.95"/><path d="M 38 45 Q 43 44.4 47 43.2" fill="none" stroke="#fffbea" stroke-width="0.5" stroke-linecap="round" opacity="0.6"/>'
        o+='<path d="M 14 43.3 l 2.6 .8 M 22 45 l 3.2 .3 M 43 44.6 l 3 -.6 M 51.6 42 l 2 -1" stroke="#7a3c10" stroke-width="0.45" stroke-linecap="round" opacity="0.7"/>'
    else: o+=f'<path d="{half(30.6,9.4,22.4,5.6,front)}" fill="#2b0f1c" opacity="0.5"/>'
    return f'<g transform="rotate(-15 32 38)">{o}</g>'
BODY='M 32 8.6 C 43.8 8.2 52.6 17 52.7 28.6 C 52.8 40.8 43.6 49.4 32 49.4 C 20.4 49.4 11.2 40.9 11.3 28.8 C 11.4 17.2 20.6 8.9 32 8.6 Z'
d='''  <!-- LARGE:BEGIN The same planet drawn again for sizes past about 40 pixels, where
       the small one shows its shortcuts: a ring with real width and divisions,
       brushed cloud bands, soft colour in the cheeks, wetter eyes, and two small
       hands holding the ring up. The head leans one way and the ring the other. -->
  <linearGradient id="sat-r1" x1="0" x2="1" y1="0" y2="0.1"><stop offset="0" stop-color="#8a4a14"/><stop offset="0.2" stop-color="#ffe9b0"/><stop offset="0.42" stop-color="#e9a743"/><stop offset="0.7" stop-color="#f7cf7c"/><stop offset="1" stop-color="#7b3c2c"/></linearGradient>
  <linearGradient id="sat-r2" x1="0" x2="1" y1="0" y2="0.1"><stop offset="0" stop-color="#6b3410"/><stop offset="0.24" stop-color="#f5c264"/><stop offset="0.5" stop-color="#c27a25"/><stop offset="0.76" stop-color="#e3a043"/><stop offset="1" stop-color="#5c2a2a"/></linearGradient>
  <linearGradient id="sat-r3" x1="0" x2="1" y1="0" y2="0.1"><stop offset="0" stop-color="#5a2a0d"/><stop offset="0.3" stop-color="#d99a45"/><stop offset="1" stop-color="#4c2226"/></linearGradient>
  <radialGradient id="sat-skin" cx="35%" cy="26%" r="82%"><stop offset="0" stop-color="#fff3cf"/><stop offset="0.24" stop-color="#ffd98c"/><stop offset="0.52" stop-color="#f6b04a"/><stop offset="0.76" stop-color="#d97a2c"/><stop offset="0.92" stop-color="#8f3d33"/><stop offset="1" stop-color="#5a2340"/></radialGradient>
  <radialGradient id="sat-blush"><stop offset="0" stop-color="#ff4d3a" stop-opacity="0.62"/><stop offset="0.55" stop-color="#ff5a3c" stop-opacity="0.28"/><stop offset="1" stop-color="#ff5a3c" stop-opacity="0"/></radialGradient>
  <linearGradient id="sat-iris-lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#180704"/><stop offset="0.42" stop-color="#3a1608"/><stop offset="0.78" stop-color="#a44e14"/><stop offset="1" stop-color="#f0a13c"/></linearGradient>
  <filter id="sat-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1"/></filter>
  <clipPath id="sat-lg-clip"><path d="BODY"/></clipPath>
  <clipPath id="sat-lg-lids"><path d="M 12 27.6 Q 24 27 32 27 T 52 27 V 42 H 12 Z"/></clipPath>
  <g id="sat-lg-base">
    RB
    <g transform="rotate(5 32 30)">
      <path d="BODY" fill="INK" stroke="INK" stroke-width="2.3" stroke-linejoin="round"/>
      <path d="BODY" fill="url(#sat-skin)"/>
      <g clip-path="url(#sat-lg-clip)">
        <g filter="url(#sat-soft)" fill="none" stroke-linecap="round">
          <path d="M 13 17.4 C 24 12.6 38 17.6 52 11.6" stroke="#c9641d" stroke-width="2.6" opacity="0.55"/>
          <path d="M 9 22 C 22 18 40 22.4 56 16.6" stroke="#fff0c4" stroke-width="1.7" opacity="0.6"/>
          <path d="M 9 41.4 C 24 44.6 40 42.4 55 36.6" stroke="#b34c1c" stroke-width="3" opacity="0.55"/>
          <path d="M 14 46.4 C 28 49 42 47 52 41.4" stroke="#ffcf86" stroke-width="1.5" opacity="0.45"/>
        </g>
        <g fill="none" stroke="#8f3d12" stroke-linecap="round" stroke-width="0.55" opacity="0.55">
          <path d="M 18 16.6 Q 24 14.7 30 15.6 M 33 16.2 Q 38 16.4 42 15 M 45 14.6 Q 47.4 13.8 49 12.8"/>
          <path d="M 13.4 41 Q 19 43.2 24 43.3 M 41 42.4 Q 46.6 41 51 38.2"/>
          <path d="M 45.2 20.4 q 2.1 -1.5 4 -.4 q .7 1.6 -1.3 2.1 q -1.9 .2 -1.6 -1"/>
        </g>
        <path d="M 1 41.6 A 30 9.4 0 0 0 63 41.6" fill="none" stroke="#43152a" stroke-width="5" opacity="0.42" transform="rotate(-20 32 38)" filter="url(#sat-soft)"/>
        <path d="M 51.6 26 C 52 39.6 43.4 48.2 32.6 48.4" fill="none" stroke="#b7cdff" stroke-width="1.1" stroke-linecap="round" opacity="0.75"/>
        <circle cx="18.6" cy="35.2" r="4.6" fill="url(#sat-blush)"/><circle cx="45.4" cy="35.2" r="4.6" fill="url(#sat-blush)"/>
        <path d="M 17 35.8 l 1 -1.6 M 19.2 36 l 1 -1.6 M 43.8 36 l 1 -1.6 M 46 35.8 l 1 -1.6" stroke="#d8402c" stroke-width="0.55" stroke-linecap="round" opacity="0.65"/>
      </g>
      <path d="M 15.8 20.6 C 18 15.4 21.8 12.3 26.2 11.3 C 23 13.9 19.6 16.6 17.6 21.2 C 17 22.2 15.4 21.8 15.8 20.6 Z" fill="#fffdf4" opacity="0.92"/>
      <ellipse cx="15.2" cy="25" rx="0.8" ry="1.2" fill="#fffdf4" opacity="0.8"/>
    </g>
  </g>
  <g id="sat-lg-hold">
    RF
    <g fill="url(#sat-skin)" stroke="INK" stroke-width="1.15" stroke-linejoin="round" stroke-linecap="round">
      <path d="M 13.2 43.6 C 12.2 41.6 13.6 39.8 15.5 40.1 C 16.2 38.9 18.2 39.1 18.6 40.5 C 20.2 40.7 20.7 42.4 19.7 43.5 C 19.5 45.6 17.8 46.6 16 46.2 C 14.3 46.3 13.2 45.2 13.2 43.6 Z"/>
      <path d="M 45.8 37.2 C 44.9 35.4 46.2 33.7 48 33.9 C 48.6 32.6 50.5 32.7 51 34 C 52.6 34.1 53.2 35.8 52.2 37 C 52.1 39 50.4 40 48.7 39.7 C 47 39.8 45.8 38.8 45.8 37.2 Z"/>
      <path d="M 15.6 40.2 l .4 1.7 M 18.3 40.6 l -.2 1.5 M 48.1 34 l .4 1.7 M 50.8 34.2 l -.2 1.5" fill="none" stroke-width="0.75"/>
    </g>
  </g>
  <g id="sat-lg-eye">
    <ellipse rx="4.6" ry="5.9" fill="#180704"/>
    <ellipse cy="0.35" rx="3.9" ry="5.2" fill="url(#sat-iris-lg)"/>
    <ellipse cy="0.5" rx="2" ry="2.9" fill="#140503"/>
    <path d="M -2.7 2.9 Q 0 5.6 2.7 2.9 Q 1.8 4.9 0 5 Q -1.8 4.9 -2.7 2.9 Z" fill="#ffd183" opacity="0.8"/>
    <ellipse cx="-1.5" cy="-2.4" rx="1.75" ry="2.1" fill="#fffef9"/>
    <circle cx="1.8" cy="1.3" r="0.95" fill="#fffef9" opacity="0.95"/>
    <circle cx="1.5" cy="-3.1" r="0.5" fill="#fffef9" opacity="0.8"/>
    <path d="M -4.7 -2.4 C -3.6 -5.6 -1.8 -6.7 0.3 -6.6 C 2.4 -6.5 4 -5.2 4.7 -2.6" fill="none" stroke="#180704" stroke-width="1.15" stroke-linecap="round"/>
  </g>
'''.replace('BODY',BODY).replace('RB',ring(False)).replace('RF',ring(True)).replace('INK',INK)
E=lambda x,y,m='':f'<use href="#sat-lg-eye" transform="translate({x} {y}){m}"/>'
two=E(24,28.2)+E(40,28.2)
st=f'fill="none" stroke="{INK}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"'
br=f'fill="none" stroke="#7a3210" stroke-width="1.15" stroke-linecap="round"'
soft=f'<path d="M 21 19.6 Q 23.4 17.9 26 18.6 M 38 18.6 Q 40.6 17.9 43 19.6" {br}/>'
grin=f'<path d="M 28.2 34.4 Q 32 35.7 35.8 34.4 Q 35.6 39.6 32 39.7 Q 28.4 39.6 28.2 34.4 Z" fill="#5d1219" stroke="{INK}" stroke-width="1.05" stroke-linejoin="round"/><path d="M 29.4 38 Q 32 36.2 34.6 38 Q 33.6 39.3 32 39.3 Q 30.4 39.3 29.4 38 Z" fill="#ff8270"/><path d="M 29.2 35.1 Q 32 36 34.8 35.1 L 34.6 35.9 Q 32 36.7 29.4 35.9 Z" fill="#fffaf0"/>'
F={'smile':soft+two+grin,
'wink':soft+f'<path d="M 19.8 29.6 Q 24 23.8 28.2 29.6" {st}/>'+E(40,28.2)+grin,
'devil':f'<path d="M 17 16.6 C 11.6 12.2 11.6 5.4 15.4 1.6 C 16 6.8 19.2 9 24.6 10.6 C 21.4 12 18.8 14 17 16.6 Z M 47 16.6 C 52.4 12.2 52.4 5.4 48.6 1.6 C 48 6.8 44.8 9 39.4 10.6 C 42.6 12 45.2 14 47 16.6 Z" fill="#d93419" stroke="{INK}" stroke-width="1.3" stroke-linejoin="round"/><path d="M 14.8 6 C 15 9.4 16.6 12 18.6 13.4 M 49.6 5.6 C 49.6 8.6 48.6 10.8 47 12.4" fill="none" stroke="#ffa487" stroke-width="1" stroke-linecap="round"/><path d="M 13.6 9.6 l 2 -.5 M 15 12 l 2 -1 M 50.4 9.6 l -1.6 -.6" stroke="#7d1408" stroke-width=".6" stroke-linecap="round"/>'+two+f'<path d="M 18.4 17 L 27.8 21.2 M 36.2 21.2 L 45.6 17" {st}/><path d="M 26.8 34.4 Q 32 36.6 37.8 33.4 Q 37 39.8 32 39.9 Q 27.6 39.7 26.8 34.4 Z" fill="#5d1219" stroke="{INK}" stroke-width="1.05" stroke-linejoin="round"/><path d="M 28.8 35.3 L 30.1 37.8 L 31.5 35.8 Z M 33.6 35.5 L 35.1 37.5 L 36.1 34.5 Z" fill="#fffaf0"/>',
'halo':f'<g transform="rotate(-8 32 4)"><ellipse cx="33" cy="3.8" rx="10.4" ry="2.7" fill="none" stroke="#ffb63c" stroke-opacity=".35" stroke-width="4.4"/><ellipse cx="33" cy="3.8" rx="10.4" ry="2.7" fill="none" stroke="#f6bd4f" stroke-width="2"/><ellipse cx="33" cy="3.6" rx="10.4" ry="2.6" fill="none" stroke="#fffbe8" stroke-width=".9"/></g>'+soft+two+grin,
'sleepy':f'<path d="M 19.8 28 Q 24 32.6 28.2 28 M 35.8 28 Q 40 32.6 44.2 28" {st}/><path d="M 20 29.4 l -1.3 1 M 44 29.4 l 1.3 1" {st.replace("1.7","1.1")}/><ellipse cx="32.2" cy="36.2" rx="1.9" ry="2.3" fill="#5d1219" stroke="{INK}" stroke-width="1"/><path d="M 48.6 9 H 53.4 L 48.6 14.4 H 53.8 M 55.4 2.6 H 58.6 L 55.4 6.2 H 59" fill="none" stroke="#f7ecd4" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>',
'shock':f'<path d="M 20.4 17.6 Q 23.4 15 26.6 16.4 M 37.4 16.4 Q 40.6 15 43.6 17.6" {br}/>'+E(23.6,28,' scale(1.1)')+E(40.4,28,' scale(1.1)')+f'<ellipse cx="32" cy="37.2" rx="2.2" ry="2.8" fill="#5d1219" stroke="{INK}" stroke-width="1.05"/><ellipse cx="32" cy="38.8" rx="1.2" ry="0.8" fill="#ff8270"/>',
'smug':f'<g clip-path="url(#sat-lg-lids)">{two}</g><path d="M 18.8 28.4 Q 24 26.2 28.8 27.4 M 35.2 27.4 Q 40 26.2 45.2 28.4" {st}/><path d="M 20.2 21.6 Q 23.6 20.6 27 21.8 M 37 19.4 Q 40.4 17.6 43.8 19.2" {br}/><path d="M 27.8 36.4 Q 32.6 38.8 37 34 M 36.4 33.2 l 1.4 1.2" {st.replace("1.7","1.35")}/>',
'cool':f'<path d="M 20.6 18.4 Q 23.6 16.6 26.8 17.6 M 37.6 16.4 Q 40.8 14.6 43.8 16.4" {br}/><path d="M 27.8 36.6 Q 32.6 38.9 37 34.3 M 36.4 33.5 l 1.4 1.2" {st.replace("1.7","1.35")}/><path d="M 12.6 22.6 L 51.4 22.6 L 51 25.2 H 50.2 C 50 31.6 46.4 34.2 41.8 34.2 C 37.2 34.2 34.8 31 34 26.6 C 33 25.6 31 25.6 30 26.6 C 29.2 31 26.8 34.2 22.2 34.2 C 17.6 34.2 14 31.6 13.8 25.2 H 13 Z" fill="#0d0912" stroke="{INK}" stroke-width="0.9" stroke-linejoin="round"/><path d="M 15.6 25 H 28.4 C 28 29.4 25.8 32.6 22.2 32.6 C 18.2 32.6 15.8 30.4 15.6 25 Z M 35.6 25 H 48.4 C 48.2 30.4 45.8 32.6 41.8 32.6 C 38.2 32.6 36 29.4 35.6 25 Z" fill="#2a2140"/><path d="M 16.6 25.4 H 22.6 L 18.6 31 C 17.2 29.8 16.6 27.8 16.6 25.4 Z M 36.6 25.4 H 42 L 38.4 30.6 C 37.2 29.2 36.7 27.4 36.6 25.4 Z" fill="#8fb0ff" opacity="0.75"/><path d="M 24.4 25.4 H 25.8 L 20.8 32 L 19.8 31.6 Z M 43.8 25.4 H 45 L 40.4 31.8 L 39.6 31.4 Z" fill="#8fb0ff" opacity="0.4"/><path d="M 13 23.4 H 51" stroke="#b9a7d8" stroke-width="0.5" stroke-linecap="round" opacity="0.7"/>',
'done-for':f'<path d="M 20.8 24.8 L 27.4 31.8 M 27.4 24.8 L 20.8 31.8 M 36.6 24.8 L 43.2 31.8 M 43.2 24.8 L 36.6 31.8" {st.replace("1.7","2")}/><path d="M 27.8 38 Q 29.6 35.4 31.6 36.6 T 36.4 36.2" {st.replace("1.7","1.4")}/><path d="M 46.4 14.6 C 48.4 17.4 48.2 19.6 46.4 19.6 C 44.6 19.6 44.4 17.4 46.4 14.6 Z" fill="#a9d4ff" stroke="{INK}" stroke-width=".7"/>'}
for k,v in F.items(): d+=f'  <symbol id="sat-{k}-lg" viewBox="0 -1 64 64">\n    <use href="#sat-lg-base"/>\n    <g transform="rotate(5 32 30)">{v}</g>\n    <use href="#sat-lg-hold"/>\n  </symbol>\n'
d+='  <!-- LARGE:END -->\n'
j=s.rindex('</defs>'); s=s[:j].rstrip('\n')+'\n\n'+d+'\n'+s[j:]
open(f,'w',encoding='utf8',newline='').write(s.replace('\n',nl))
import xml.dom.minidom as m; m.parse(f); print(len(s))
