"""README "What it does" phones: docs/readme/phone-{ask,people,plan,home}.png from the 390x844@2x screens, in the
banner's phone frame (scripts/readme-banner.py), on a transparent ground so they sit on GitHub's light and dark pages.
Run from the repo root: python3 scripts/readme-phones.py   (needs Pillow; Inter from node_modules/@fontsource/inter)"""
from PIL import Image, ImageDraw, ImageFont

SHOTS = {'ask': 'docs/readme/02-home.png', 'people': 'docs/readme/04-talk.png', 'plan': 'docs/readme/05-mychi.png', 'home': 'docs/readme/07-after.png'}
PW, S = 420, 3  # screen width in px (shown at 200 px: sharp on a 2x display), supersampling for round edges
font = lambda sz: ImageFont.truetype('node_modules/@fontsource/inter/files/inter-latin-600-normal.woff', sz)

def phone(shot, pw):
    sb = int(pw * 0.11); scr_h = int(pw * shot.height / shot.width)
    screen = Image.new('RGB', (pw, sb + scr_h), shot.getpixel((5, 5)))
    screen.paste(shot.resize((pw, scr_h), Image.LANCZOS), (0, sb))
    d = ImageDraw.Draw(screen)
    d.text((int(pw * 0.09), int(sb * 0.36)), '9:41', font=font(int(pw * 0.042)), fill=(17, 17, 17))
    bx = pw - int(pw * 0.25); by = int(sb * 0.42); u = max(1, int(pw * 0.008))
    for i in range(4): d.rectangle((bx + i * 3 * u, by + (3 - i) * u + u, bx + i * 3 * u + 2 * u, by + 4 * u + u), fill=(17, 17, 17))
    bx2 = pw - int(pw * 0.12); d.rounded_rectangle((bx2, by, bx2 + int(pw * 0.06), by + 5 * u), radius=u, outline=(17, 17, 17), width=max(1, u // 2 + 1))
    d.rectangle((bx2 + u, by + u, bx2 + int(pw * 0.06) - 2 * u, by + 4 * u), fill=(17, 17, 17))
    b = int(pw * 0.035); R = int(pw * 0.13)
    fw, fh = pw + 2 * b, screen.height + 2 * b
    frame = Image.new('RGBA', (fw * S, fh * S), (0, 0, 0, 0)); fd = ImageDraw.Draw(frame)
    fd.rounded_rectangle((0, 0, fw * S - 1, fh * S - 1), radius=(R + b) * S, fill=(28, 28, 30, 255))
    fd.rounded_rectangle((S, S, fw * S - S * 2, fh * S - S * 2), radius=(R + b) * S, outline=(80, 80, 86, 255), width=S * 2)
    frame = frame.resize((fw, fh), Image.LANCZOS)
    m = Image.new('L', (pw * S, screen.height * S), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, pw * S - 1, screen.height * S - 1), radius=R * S, fill=255)
    frame.paste(screen, (b, b), m.resize((pw, screen.height), Image.LANCZOS))
    isl = Image.new('RGBA', (fw * S, fh * S), (0, 0, 0, 0)); idr = ImageDraw.Draw(isl)
    iw, ih = int(pw * 0.30), int(pw * 0.085); ix = (fw - iw) // 2; iy = b + int(sb * 0.18)
    idr.rounded_rectangle((ix * S, iy * S, (ix + iw) * S, (iy + ih) * S), radius=ih * S // 2, fill=(0, 0, 0, 255))
    return Image.alpha_composite(frame, isl.resize((fw, fh), Image.LANCZOS))

for name, path in SHOTS.items():
    phone(Image.open(path).convert('RGB'), PW).save(f'docs/readme/phone-{name}.png', optimize=True)
