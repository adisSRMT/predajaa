#!/usr/bin/env python3
"""Popravki generiranega Android projekta za Zalogo zdravil: ikona, zagonski zaslon, pokončna usmerjenost, številka različice."""
import os, re, shutil, glob, struct, subprocess, tempfile

ANDROID = 'android'
APP = os.path.join(ANDROID, 'app')
MAIN = os.path.join(APP, 'src', 'main')
NATIVE = os.path.join('zaloga', 'apk', 'native')
run = os.environ.get('RUN_NUMBER', '1')

RSVG = shutil.which('rsvg-convert')
if not RSVG:
    raise SystemExit('OPOZORILO: rsvg-convert ni nameščen. V workflowu mora biti korak "librsvg2-bin".')

# 1) AndroidManifest: pokončna usmerjenost
mp = os.path.join(MAIN, 'AndroidManifest.xml')
m = open(mp, encoding='utf-8').read()
if 'screenOrientation' not in m:
    m2 = re.sub(r'(android:name="\.MainActivity")', r'\1\n            android:screenOrientation="portrait"', m, count=1)
    if m2 == m: print('OPOZORILO: MainActivity ni najden, usmerjenost ni nastavljena')
    m = m2
open(mp, 'w', encoding='utf-8').write(m)
print('Manifest: OK')

# 2) Ikone (ločene od aplikacije Predaja vozil). Vir so SVG datoteke, PNG naredi rsvg-convert.
res = os.path.join(MAIN, 'res')
DENSITIES = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
for d, s in DENSITIES.items():
    folder = os.path.join(res, 'mipmap-' + d)
    os.makedirs(folder, exist_ok=True)
    subprocess.run([RSVG, '-w', str(s), '-h', str(s), os.path.join(NATIVE, 'ic_launcher.svg'), '-o', os.path.join(folder, 'ic_launcher.png')], check=True)
    subprocess.run([RSVG, '-w', str(s), '-h', str(s), os.path.join(NATIVE, 'ic_launcher_round.svg'), '-o', os.path.join(folder, 'ic_launcher_round.png')], check=True)
    fg = round(s * 2.25)  # 108dp pri 48dp = 2.25x
    subprocess.run([RSVG, '-w', str(fg), '-h', str(fg), os.path.join(NATIVE, 'ic_launcher_foreground.svg'), '-o', os.path.join(folder, 'ic_launcher_foreground.png')], check=True)
# XML viri (adaptive icon, barva ozadja)
for root, _, files in os.walk(os.path.join(NATIVE, 'res')):
    for f in files:
        if not f.endswith('.xml'): continue
        src = os.path.join(root, f)
        dst = os.path.join(res, os.path.relpath(src, os.path.join(NATIVE, 'res')))
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copyfile(src, dst)
print('Ikona: OK')

# 3) Zagonski zaslon: vsak obstoječi splash.png zamenjaj z našo zeleno ikono na svetlem ozadju.
GLYPH = '''<g transform="rotate(-45 256 256)"><path d="M256 176 H176 A80 80 0 0 0 176 336 H256 Z" fill="#FFFFFF"/><path d="M256 176 H336 A80 80 0 0 1 336 336 H256 Z" fill="#9FF0DA"/><rect x="252" y="176" width="8" height="160" fill="#0B7A63"/><g fill="#0B7A63" transform="rotate(45 176 256)"><rect x="160" y="204" width="32" height="104" rx="10"/><rect x="124" y="240" width="104" height="32" rx="20"/></g></g>'''

def splash_svg(w, h):
    s = round(min(w, h) * 0.24)
    x = (w - s) / 2.0
    y = (h - s) / 2.0
    f = s / 512.0
    r = 112 * f
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">'
            f'<rect width="{w}" height="{h}" fill="#EDF0F3"/>'
            f'<rect x="{x}" y="{y}" width="{s}" height="{s}" rx="{r}" fill="#0E8570"/>'
            f'<g transform="translate({x} {y}) scale({f})">{GLYPH}</g></svg>')

n = 0
for p in glob.glob(os.path.join(res, '**', 'splash.png'), recursive=True):
    b = open(p, 'rb').read(24)
    w, h = struct.unpack('>II', b[16:24])
    with tempfile.NamedTemporaryFile('w', suffix='.svg', delete=False, encoding='utf-8') as t:
        t.write(splash_svg(w, h))
        tmp = t.name
    try:
        subprocess.run([RSVG, '-w', str(w), '-h', str(h), tmp, '-o', p], check=True)
    finally:
        os.unlink(tmp)
    n += 1
print(f'Zagonski zaslon: OK ({n} mest)')

# 4) Številka različice (vsak nov APK mora imeti večjo številko, da se namesti čez starega)
bg = os.path.join(APP, 'build.gradle')
if not os.path.exists(bg): bg = os.path.join(APP, 'build.gradle.kts')
g = open(bg, encoding='utf-8').read()
g2 = re.sub(r'(versionCode\s*=?\s*)\d+', lambda x: x.group(1) + run, g, count=1)
g2 = re.sub(r'(versionName\s*=?\s*)"[^"]*"', lambda x: x.group(1) + f'"1.{run}"', g2, count=1)
if g2 == g: print('OPOZORILO: versionCode ni najden, ostane 1')
open(bg, 'w', encoding='utf-8').write(g2)
print('Različica: 1.' + run)
