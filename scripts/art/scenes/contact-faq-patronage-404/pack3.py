from PIL import Image
import os
D='./assets/props/'
def sv(f,n,q,rgb=False):
    i=Image.open(f);i=i.convert('RGB') if rgb else i;i.save(D+n,'WEBP',quality=q,method=6,alpha_quality=92);print(n,i.size,os.path.getsize(D+n)//1024)
sv('L.png','privacy-letter.webp',86,True)
for k in('sun','moon','bezel'): sv(f'D_{k}.png',f'faq-dial-{k}.webp',86)
for k in('key','saucer','voices'): sv(f'K_{k}.png',f'contact-token-{k}.webp',88)
