"""README banner (docs/readme/banner-{light,dark}.png) from docs/readme/03-mix.png. Run from the repo root:
   python3 scripts/readme-banner.py   (needs Pillow; Inter comes from node_modules/@fontsource/inter)"""
from PIL import Image, ImageDraw, ImageFilter, ImageFont
WEIGHT={'Regular':400,'SemiBold':600,'Bold':700}
def font(sz,w): return ImageFont.truetype(f'node_modules/@fontsource/inter/files/inter-latin-{WEIGHT[w]}-normal.woff',sz)
shot=Image.open('docs/readme/03-mix.png').convert('RGB')
W,H=1720,780; S=3
def phone(pw):
    # screen = status bar + screenshot, inside a bezel with a Dynamic Island
    sb=int(pw*0.11); scr_h=int(pw*shot.height/shot.width)
    top=shot.getpixel((5,5))
    screen=Image.new('RGB',(pw,sb+scr_h),top)
    screen.paste(shot.resize((pw,scr_h),Image.LANCZOS),(0,sb))
    d=ImageDraw.Draw(screen)
    d.text((int(pw*0.09),int(sb*0.36)),"9:41",font=font(int(pw*0.042),'SemiBold'),fill=(17,17,17))
    # signal bars, wifi-ish dots, battery
    bx=pw-int(pw*0.25); by=int(sb*0.42); u=int(pw*0.008)
    for i in range(4): d.rectangle((bx+i*3*u, by+(3-i)*u+u, bx+i*3*u+2*u, by+4*u+u), fill=(17,17,17))
    bx2=pw-int(pw*0.12); d.rounded_rectangle((bx2,by,bx2+int(pw*0.06),by+5*u),radius=u,outline=(17,17,17),width=max(1,u//2+1))
    d.rectangle((bx2+u,by+u,bx2+int(pw*0.06)-2*u,by+4*u),fill=(17,17,17))
    b=int(pw*0.035); R=int(pw*0.13)
    fw,fh=pw+2*b, screen.height+2*b
    frame=Image.new('RGBA',(fw*S,fh*S),(0,0,0,0)); fd=ImageDraw.Draw(frame)
    fd.rounded_rectangle((0,0,fw*S-1,fh*S-1),radius=(R+b)*S,fill=(28,28,30,255))
    fd.rounded_rectangle((S*1,S*1,fw*S-S*2,fh*S-S*2),radius=(R+b)*S,outline=(80,80,86,255),width=S*2)
    frame=frame.resize((fw,fh),Image.LANCZOS)
    m=Image.new('L',(pw*S,screen.height*S),0); ImageDraw.Draw(m).rounded_rectangle((0,0,pw*S-1,screen.height*S-1),radius=R*S,fill=255)
    m=m.resize((pw,screen.height),Image.LANCZOS)
    frame.paste(screen,(b,b),m)
    # Dynamic Island
    isl=Image.new('RGBA',(fw*S,fh*S),(0,0,0,0)); idr=ImageDraw.Draw(isl)
    iw,ih=int(pw*0.30),int(pw*0.085); ix=(fw-iw)//2; iy=b+int(sb*0.18)
    idr.rounded_rectangle((ix*S,iy*S,(ix+iw)*S,(iy+ih)*S),radius=ih*S//2,fill=(0,0,0,255))
    frame=Image.alpha_composite(frame,isl.resize((fw,fh),Image.LANCZOS))
    return frame
def banner(bg,fg,mute,alpha,fname):
    c=Image.new('RGBA',(W,H),bg)
    big=Image.new('RGBA',(W*S,H*S),(0,0,0,0)); bd=ImageDraw.Draw(big)
    cx,cy,r,wd=170,190,70,9
    bd.arc(((cx-r)*S,(cy-r)*S,(cx+r)*S,(cy+r)*S),180,360,fill=fg,width=wd*S)
    c=Image.alpha_composite(c,big.resize((W,H),Image.LANCZOS))
    d=ImageDraw.Draw(c)
    d.text((100,245),"Start with your question.",font=font(76,'Bold'),fill=fg)
    d.text((100,341),"Find your CHI.",font=font(76,'Bold'),fill=fg)
    d.text((100,467),"The talks, the people and the plan",font=font(38,'Regular'),fill=mute)
    d.text((100,519),"that matter to the question you bring.",font=font(38,'Regular'),fill=mute)
    # entry label: thin rule + tracked small caps
    d.line((100,648,140,648),fill=mute,width=2)
    lab="ENTRY  ·  ACM CHI 2027 DIGITAL EXPERIENCE COMPETITION"
    f=font(20,'SemiBold'); x0=158
    for ch in lab:
        d.text((x0,636),ch,font=f,fill=mute); x0+=f.getlength(ch)+2.2
    p=phone(430); x=W-p.width-140; y=40
    sm=Image.new('L',(W,H),0); ImageDraw.Draw(sm).rounded_rectangle((x,y+18,x+p.width,y+p.height+18),70,fill=alpha)
    sh=Image.new('RGBA',(W,H),(0,0,0,0)); sh.putalpha(sm.filter(ImageFilter.GaussianBlur(28))); c=Image.alpha_composite(c,sh)
    c.alpha_composite(p,(x,y)) if y+p.height<=H else c.alpha_composite(p.crop((0,0,p.width,H-y)),(x,y))
    c.convert('RGB').save(fname)
banner('#ffffff','#1f2328','#59636e',60,'docs/readme/banner-light.png')
banner('#0d1117','#f0f6fc','#9198a1',170,'docs/readme/banner-dark.png')
