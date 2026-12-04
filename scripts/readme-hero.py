"""Compose docs/readme/hero-{light,dark}.png from three 390x844@2x screenshots.
Usage: python3 scripts/readme-hero.py docs/readme/02-home.png docs/readme/04-talk.png docs/readme/05-mychi.png"""
import sys
from PIL import Image, ImageDraw, ImageFilter
shots=[Image.open(p).convert('RGB') for p in sys.argv[1:4]]
W,H=1720,1080; pw,ph=468,1013
for name,bg,alpha,ol in [('light','#ffffff',70,(225,227,232)),('dark','#0d1117',170,(48,54,61))]:
    c=Image.new('RGBA',(W,H),bg); gap=72; x0=(W-(3*pw+2*gap))//2; y0=(H-ph)//2-10
    for i,s in enumerate(shots):
        x=x0+i*(pw+gap)
        sm=Image.new('L',(W,H),0); ImageDraw.Draw(sm).rounded_rectangle((x,y0+16,x+pw,y0+ph+16),52,fill=alpha)
        sh=Image.new('RGBA',(W,H),(0,0,0,0)); sh.putalpha(sm.filter(ImageFilter.GaussianBlur(24))); c=Image.alpha_composite(c,sh)
        m=Image.new('L',(pw,ph),0); ImageDraw.Draw(m).rounded_rectangle((0,0,pw-1,ph-1),52,fill=255)
        c.paste(s.resize((pw,ph),Image.LANCZOS),(x,y0),m)
        ImageDraw.Draw(c).rounded_rectangle((x,y0,x+pw-1,y0+ph-1),52,outline=ol,width=2)
    c.convert('RGB').save(f'docs/readme/hero-{name}.png',optimize=True)
