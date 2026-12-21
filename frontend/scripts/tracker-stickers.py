# Draws the original tracker sticker kit (public/stickers-builtin/kit-*.svg).
# Usage: python3 scripts/tracker-stickers.py public/stickers-builtin
import math, pathlib, sys
OUT = pathlib.Path(sys.argv[1])
INK='#2e2a36'; CREAM='#fff3dc'; PAPER='#fbe9c6'; OX='#8e2f2c'; TOM='#d9583b'; CORAL='#ec8a6a'
MUS='#e5a93b'; BUT='#f6d37a'; SAGE='#8fae7a'; FOR='#3f6e51'; MINT='#bcd8b0'; TEAL='#3f8079'
SKY='#9cc3d6'; NAVY='#2f4a7a'; BLUSH='#f2b8ab'; ROSE='#d9768a'; LIL='#b9a6d6'; TAN='#c99660'; BRN='#7a4a32'
S=f'stroke="{INK}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"'

def svg(h, body, extra_defs=''):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -6 112 {h+12}">
<defs>
<filter id="cut" x="-12%" y="-12%" width="124%" height="124%" color-interpolation-filters="sRGB">
<feMorphology in="SourceAlpha" operator="dilate" radius="3.6" result="edge"/>
<feFlood flood-color="#fffdf7"/><feComposite in2="edge" operator="in" result="white"/>
<feGaussianBlur in="edge" stdDeviation="1.6" result="blur"/><feOffset in="blur" dy="1.6" result="drop"/>
<feFlood flood-color="#3b291b" flood-opacity=".3"/><feComposite in2="drop" operator="in" result="shadow"/>
<feMerge><feMergeNode in="shadow"/><feMergeNode in="white"/><feMergeNode in="SourceGraphic"/></feMerge>
</filter>
<pattern id="grain" width="3" height="3" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r=".55" fill="#2e2a36" opacity=".13"/></pattern>
{extra_defs}
</defs>
<g filter="url(#cut)">
{body}
</g>
</svg>
'''

def grain(d): return f'<path d="{d}" fill="url(#grain)"/>'
def face(x,y,gap=8,size=1,closed=True,cheeks=True):
    e=gap/2; r=3.2*size
    eyes=(f'<path d="M{x-e-r*.9} {y} q{r*.9} {r*.9} {r*1.8} 0 M{x+e-r*.9} {y} q{r*.9} {r*.9} {r*1.8} 0" fill="none" {S}/>' if closed
          else f'<circle cx="{x-e}" cy="{y}" r="{1.4*size}" fill="{INK}"/><circle cx="{x+e}" cy="{y}" r="{1.4*size}" fill="{INK}"/>')
    ch=(f'<ellipse cx="{x-e-2.5*size}" cy="{y+4*size}" rx="{2.6*size}" ry="{1.7*size}" fill="{ROSE}" opacity=".55"/><ellipse cx="{x+e+2.5*size}" cy="{y+4*size}" rx="{2.6*size}" ry="{1.7*size}" fill="{ROSE}" opacity=".55"/>' if cheeks else '')
    mouth=f'<path d="M{x-2.4*size} {y+4*size} q{2.4*size} {2.4*size} {4.8*size} 0" fill="none" {S}/>'
    return ch+eyes+mouth
def sparkle(x,y,r,fill=BUT):
    k=r*.28
    return f'<path d="M{x} {y-r} Q{x+k} {y-k} {x+r} {y} Q{x+k} {y+k} {x} {y+r} Q{x-k} {y+k} {x-r} {y} Q{x-k} {y-k} {x} {y-r}Z" fill="{fill}" {S}/>'
def star(cx,cy,R,r,n=5,rot=-90):
    pts=[]
    for i in range(n*2):
        a=math.radians(rot+i*180/n); rad=R if i%2==0 else r
        pts.append(f'{cx+rad*math.cos(a):.1f} {cy+rad*math.sin(a):.1f}')
    return 'M'+' L'.join(pts)+'Z'

st={}

# 1 Morning sun
rays=''.join(f'<path d="M{50+28*math.cos(math.radians(a)):.1f} {52+28*math.sin(math.radians(a)):.1f} L{50+44*math.cos(math.radians(a-6)):.1f} {52+44*math.sin(math.radians(a-6)):.1f} L{50+44*math.cos(math.radians(a+6)):.1f} {52+44*math.sin(math.radians(a+6)):.1f}Z" fill="{BUT}" {S}/>' for a in range(-180,1,22))
st['kit-sunrise']=(86,f'''{rays}
<circle cx="50" cy="52" r="25" fill="{MUS}" {S}/>{grain("M25 52a25 25 0 1 1 50 0a25 25 0 1 1-50 0")}
<path d="M33 40a19 19 0 0 1 14-9" fill="none" stroke="#fff3dc" stroke-width="3" stroke-linecap="round" opacity=".8"/>
{face(50,48,10,1)}
<path d="M5 62Q28 46 50 58T95 54V80H5Z" fill="{SAGE}" {S}/>
<path d="M5 70Q38 58 66 70T95 66V82H5Z" fill="{FOR}" {S}/>{grain("M5 70Q38 58 66 70T95 66V82H5Z")}
<path d="M20 60l2-5 2 5M30 57l2-5 2 5M76 58l2-5 2 5" fill="none" stroke="{FOR}" stroke-width="1.6" stroke-linecap="round"/>
<path d="M66 22q2-6 8-5 3-5 9-2 6 0 6 6 4 3 0 6H66q-5-2 0-5Z" fill="{CREAM}" {S}/>''')

# 2 Sleepy moon
st['kit-moon']=(100,f'''<mask id="cres"><rect width="100" height="100" fill="#fff"/><circle cx="64" cy="44" r="27" fill="#000"/></mask>
<g mask="url(#cres)"><circle cx="48" cy="56" r="34" fill="{BUT}" {S}/>{grain("M14 56a34 34 0 1 1 68 0a34 34 0 1 1-68 0")}</g>
<path d="M22 48a28 28 0 0 0 10 30" fill="none" stroke="#fff3dc" stroke-width="3" stroke-linecap="round" opacity=".8"/>
<path d="M28 64q4 4 8 0" fill="none" {S}/><ellipse cx="31" cy="71" rx="3" ry="2" fill="{ROSE}" opacity=".55"/>
<path d="M40 80q4 2 7-1" fill="none" {S}/>
<path d="M14 40L40 22Q34 8 12 5Q18 22 14 40Z" fill="{NAVY}" {S}/>
<path d="M16 30L33 18M13 20L25 12" stroke="{CREAM}" stroke-width="2.4" stroke-linecap="round"/>
<path d="M10 42Q26 26 44 24L44 29Q28 30 14 46Z" fill="{CREAM}" {S}/>
<circle cx="11" cy="7" r="5" fill="{CREAM}" {S}/>
{sparkle(80,20,6)}{sparkle(90,52,4)}{sparkle(74,86,5)}
<path d="M66 64h7l-7 7h7M78 72h5l-5 5h5" fill="none" stroke="{NAVY}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>''')

# 3 Glass of water
st['kit-water']=(112,f'''<path d="M24 22H76L69 100Q68 106 62 106H38Q32 106 31 100Z" fill="#e8f3f4" {S}/>
<path d="M27 50Q38 45 50 50T73 50L69 100Q68 106 62 106H38Q32 106 31 100Z" fill="{SKY}" {S}/>{grain("M27 50Q38 45 50 50T73 50L69 100Q68 106 62 106H38Q32 106 31 100Z")}
<path d="M31 30L36 96" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".85"/>
<path d="M60 6L48 74" stroke="{INK}" stroke-width="7.4" stroke-linecap="round"/><path d="M60 6L48 74" stroke="{CREAM}" stroke-width="4.6" stroke-linecap="round"/>
<path d="M59.3 10L58 17.5M56.7 25L55.4 32.5M54.1 40L52.8 47.5M51.5 55L50.6 60" stroke="{TOM}" stroke-width="4.6"/>
<circle cx="74" cy="24" r="14" fill="{BUT}" {S}/><circle cx="74" cy="24" r="10" fill="#fbe58a" stroke="{MUS}" stroke-width="1"/>
<path d="M74 14v20M64 24h20M67 17l14 14M81 17L67 31" stroke="{MUS}" stroke-width="1.1"/>
{face(50,78,10,1.05,closed=False)}
<circle cx="40" cy="62" r="2" fill="none" stroke="#fff" stroke-width="1.2"/><circle cx="60" cy="92" r="2.6" fill="none" stroke="#fff" stroke-width="1.2"/><circle cx="44" cy="96" r="1.6" fill="none" stroke="#fff" stroke-width="1.2"/>
<path d="M12 44q-5 8 0 10 5-2 0-10Z" fill="{SKY}" {S}/><path d="M88 66q-4 6 0 8 4-2 0-8Z" fill="{SKY}" {S}/>''')

# 4 Teacup
st['kit-teacup']=(88,f'''<path d="M40 22q-6-7 0-13t0-12" fill="none" stroke="{INK}" stroke-width="1.6" stroke-linecap="round" opacity=".55" transform="translate(0 6)"/>
<path d="M54 20q-6-7 0-13t0-10" fill="none" stroke="{INK}" stroke-width="1.6" stroke-linecap="round" opacity=".55" transform="translate(0 6)"/>
<ellipse cx="50" cy="74" rx="42" ry="10" fill="{CREAM}" {S}/><ellipse cx="50" cy="73" rx="27" ry="5.5" fill="none" stroke="{ROSE}" stroke-width="1.4"/>
<path d="M78 42Q94 40 91 53Q88 63 74 60" fill="none" stroke="{INK}" stroke-width="8.6" stroke-linecap="round"/>
<path d="M78 42Q94 40 91 53Q88 63 74 60" fill="none" stroke="{CREAM}" stroke-width="5.4" stroke-linecap="round"/>
<path d="M18 36H82Q80 70 50 72Q20 70 18 36Z" fill="{CREAM}" {S}/>{grain("M18 36H82Q80 70 50 72Q20 70 18 36Z")}
<path d="M19.5 46H80.5Q80 52 79 54H21Q20 52 19.5 46Z" fill="{SAGE}" stroke="none"/>
<g fill="{ROSE}" stroke="{INK}" stroke-width="1"><circle cx="30" cy="50" r="3.2"/><circle cx="50" cy="50" r="3.2"/><circle cx="70" cy="50" r="3.2"/></g>
<g fill="{BUT}"><circle cx="30" cy="50" r="1.1"/><circle cx="50" cy="50" r="1.1"/><circle cx="70" cy="50" r="1.1"/></g>
<path d="M41 61q4-5 9 0 5-5 9 0 1 5-9 9-10-4-9-9Z" fill="{ROSE}" {S}/>
<ellipse cx="50" cy="36" rx="32" ry="7.5" fill="{CREAM}" {S}/><ellipse cx="50" cy="37" rx="27" ry="5" fill="{TAN}" stroke="{BRN}" stroke-width="1"/>
<path d="M66 36L72 18" stroke="{INK}" stroke-width="1"/><rect x="66" y="6" width="13" height="12" rx="1.5" fill="{MUS}" {S} transform="rotate(12 72 12)"/>''')

# 5 Running shoe
st['kit-sneaker']=(66,f'''<path d="M4 28h10M2 36h12M6 44h8" stroke="{INK}" stroke-width="1.8" stroke-linecap="round" opacity=".5"/>
<path d="M14 46Q14 58 24 58H88Q97 58 96 49L95 45H16Z" fill="{CREAM}" {S}/>
<path d="M17 52H95" stroke="{TAN}" stroke-width="2"/>
<path d="M16 46Q15 26 28 22L44 13Q51 10 55 17L60 26Q74 30 86 34Q97 38 95 46Z" fill="{TOM}" {S}/>{grain("M16 46Q15 26 28 22L44 13Q51 10 55 17L60 26Q74 30 86 34Q97 38 95 46Z")}
<path d="M72 30Q90 34 95 46H74Q70 38 72 30Z" fill="{CREAM}" {S}/>
<path d="M16 44Q15 28 27 23L30 46Z" fill="{MUS}" {S}/>
<path d="M46 18l10 4M44 23l11 4M42 28l11 4" stroke="{CREAM}" stroke-width="2.4" stroke-linecap="round"/>
<path d="M47 16l6 9M45 21l7 9" stroke="{INK}" stroke-width="1"/>
<circle cx="38" cy="36" r="6" fill="{CREAM}" {S}/><path d="M35.6 35q1.2-1.8 2.4 0 1.2-1.8 2.4 0 .4 1.8-2.4 3.6-2.8-1.8-2.4-3.6Z" fill="{ROSE}" stroke="none"/>''')

# 6 Bicycle
def wheel(cx,cy):
    sp=''.join(f'<path d="M{cx} {cy}L{cx+14*math.cos(math.radians(a)):.1f} {cy+14*math.sin(math.radians(a)):.1f}" stroke="{INK}" stroke-width=".8" opacity=".6"/>' for a in range(0,360,30))
    return f'<circle cx="{cx}" cy="{cy}" r="16" fill="#fff8ea" stroke="{INK}" stroke-width="3.4"/>{sp}<circle cx="{cx}" cy="{cy}" r="2.4" fill="{INK}"/>'
st['kit-bicycle']=(72,f'''{wheel(22,52)}{wheel(78,52)}
<path d="M22 52L40 30L46 52L22 52M40 30H68L46 52M68 30L78 52" fill="none" stroke="{INK}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M22 52L40 30L46 52L22 52M40 30H68L46 52M68 30L78 52" fill="none" stroke="{TEAL}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M40 30L38 24M68 30L66 20Q72 16 76 19" fill="none" stroke="{INK}" stroke-width="2" stroke-linecap="round"/>
<ellipse cx="37" cy="22.5" rx="7" ry="3" fill="{BRN}" {S}/>
<circle cx="46" cy="52" r="3.6" fill="{MUS}" {S}/><path d="M46 52l4 6" stroke="{INK}" stroke-width="1.8" stroke-linecap="round"/>
<path d="M72 21H92L89 34H75Z" fill="{MUS}" {S}/><path d="M74 25H91M76 29H90M78 21l-1 13M83 21v13M88 21l1 13" stroke="{BRN}" stroke-width=".9" opacity=".7"/>
<path d="M78 21q-4-8 2-10" fill="none" stroke="{FOR}" stroke-width="1.6"/><ellipse cx="78" cy="13" rx="3" ry="5" fill="{SAGE}" {S} transform="rotate(-30 78 13)"/>
<circle cx="84" cy="15" r="4.4" fill="{ROSE}" {S}/><circle cx="84" cy="15" r="1.5" fill="{BUT}"/>
<circle cx="90" cy="18" r="3.4" fill="{BUT}" {S}/>''')

# 7 Potted plant
def leaf(x,y,ang,len_,w,fill):
    return f'<g transform="translate({x} {y}) rotate({ang})"><path d="M0 0Q{w} {-len_*.45} 0 {-len_}Q{-w} {-len_*.45} 0 0Z" fill="{fill}" {S}/><path d="M0 -2L0 {-len_+4}" stroke="{INK}" stroke-width="1" opacity=".55"/></g>'
st['kit-plant']=(112,f'''{leaf(50,66,-48,40,12,SAGE)}{leaf(50,66,48,40,12,SAGE)}{leaf(50,66,-20,52,13,FOR)}{leaf(50,66,20,50,13,FOR)}{leaf(50,66,0,60,14,SAGE)}{leaf(50,66,-75,28,9,FOR)}{leaf(50,66,75,28,9,FOR)}
<path d="M28 74H72L66 106H34Z" fill="#c9673f" {S}/>{grain("M28 74H72L66 106H34Z")}
<rect x="23" y="64" width="54" height="12" rx="2.5" fill="#dd8456" {S}/>
<path d="M24 70l4-3 4 3 4-3 4 3 4-3 4 3 4-3 4 3 4-3 4 3 4-3 4 3 4-3" fill="none" stroke="{CREAM}" stroke-width="1.4"/>
{face(50,88,10,1)}''')

# 8 Book stack
st['kit-books']=(92,f'''<rect x="8" y="64" width="84" height="20" rx="2" fill="{NAVY}" {S}/><path d="M86 66.5H92V81.5H86" fill="{CREAM}" {S}/><path d="M87 70H92M87 74H92M87 78H92" stroke="{TAN}" stroke-width=".8"/>
<path d="M18 64V84M24 64V84" stroke="{MUS}" stroke-width="2"/>
<g transform="rotate(-3 50 54)"><rect x="14" y="46" width="72" height="18" rx="2" fill="{OX}" {S}/><path d="M80 48.5H86V61.5H80" fill="{CREAM}" {S}/>
<path d="M24 46V64M26.5 46V64" stroke="{BUT}" stroke-width="1.4"/><rect x="34" y="51" width="22" height="8" rx="1" fill="{CREAM}" opacity=".85"/></g>
<path d="M60 58L62 78L65 74L68 78L66 58Z" fill="{TOM}" {S}/>
<g transform="rotate(4 50 38)"><rect x="12" y="32" width="72" height="15" rx="2" fill="{SAGE}" {S}/>{grain("M12 32h72v15H12Z")}<path d="M76 34H84V45H76" fill="{CREAM}" {S}/><path d="M20 32V47M70 32V47" stroke="{FOR}" stroke-width="2"/></g>
<g fill="none" stroke="{INK}" stroke-width="2.2"><circle cx="38" cy="22" r="8" fill="#e8f3f4"/><circle cx="58" cy="22" r="8" fill="#e8f3f4"/><path d="M46 21q2-3 4 0M30 21L24 26M66 21l6 5"/></g>
<path d="M34 18a5 5 0 0 1 4-2M54 18a5 5 0 0 1 4-2" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>''')

# 9 Rosette
petals=''.join(f'<circle cx="{50+30*math.cos(math.radians(a)):.1f}" cy="{44+30*math.sin(math.radians(a)):.1f}" r="10.5" fill="{MUS if i%2 else BUT}" {S}/>' for i,a in enumerate(range(0,360,24)))
st['kit-rosette']=(122,f'''<path d="M40 60L26 114L36 106L44 116L54 64Z" fill="{OX}" {S}/><path d="M60 60L74 114L64 106L56 116L46 64Z" fill="{TOM}" {S}/>
<path d="M33 86L39 64M67 86L61 64" stroke="{CREAM}" stroke-width="1.4" opacity=".7"/>
{petals}<circle cx="50" cy="44" r="30" fill="{MUS}" {S}/>{grain("M20 44a30 30 0 1 1 60 0a30 30 0 1 1-60 0")}
<circle cx="50" cy="44" r="21" fill="{CREAM}" {S}/><circle cx="50" cy="44" r="17" fill="none" stroke="{MUS}" stroke-width="1.2" stroke-dasharray="2 2.2"/>
<path d="{star(50,45,12,5.2)}" fill="{OX}" {S}/>''')

# 10 Wax seal
blob=[]
for i in range(0,360,15):
    r=40+(3.5 if i%30==0 else -1.5)+(2 if i in (60,195,300) else 0)
    blob.append(f'{50+r*math.cos(math.radians(i)):.1f} {50+r*math.sin(math.radians(i)):.1f}')
blobd='M'+' L'.join(blob)+'Z'
st['kit-seal']=(104,f'''<path d="M30 78Q18 96 8 98M70 80Q82 96 94 92" fill="none" stroke="{BRN}" stroke-width="3" stroke-linecap="round"/>
<path d="{blobd}" fill="{OX}" {S}/>{grain(blobd)}
<path d="M84 64q4 10 1 16 4-1 4-7" fill="{OX}" {S}/>
<circle cx="50" cy="50" r="27" fill="#7a2522" stroke="#b24c45" stroke-width="2"/>
<circle cx="50" cy="50" r="22" fill="none" stroke="#b24c45" stroke-width="1" stroke-dasharray="1.5 2.5"/>
<path d="M50 64Q34 54 35 44Q36 36 43 36Q48 36 50 41Q52 36 57 36Q64 36 65 44Q66 54 50 64Z" fill="#a8433d" stroke="#5e1b19" stroke-width="1.2"/>
<path d="M39 44q1-4 5-4" fill="none" stroke="#e7a79c" stroke-width="1.6" stroke-linecap="round"/>
<path d="M22 36a30 30 0 0 1 16-16" fill="none" stroke="#e7a79c" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>''')

# 11 Postage stamp
holes=''.join(f'<circle cx="{x}" cy="8" r="3"/><circle cx="{x}" cy="116" r="3"/>' for x in range(14,90,8))+''.join(f'<circle cx="10" cy="{y}" r="3"/><circle cx="90" cy="{y}" r="3"/>' for y in range(16,112,8))
st['kit-stamp']=(124,f'''<mask id="perf"><rect width="100" height="124" fill="#fff"/><g fill="#000">{holes}</g></mask>
<g mask="url(#perf)"><rect x="10" y="8" width="80" height="108" fill="{CREAM}" stroke="{INK}" stroke-width="1.6"/></g>
<rect x="18" y="16" width="64" height="76" fill="{SKY}" {S}/>
<circle cx="62" cy="38" r="10" fill="{MUS}" {S}/>
<path d="M18 74L36 48L48 62L60 46L82 72V92H18Z" fill="{TEAL}" {S}/>{grain("M18 74L36 48L48 62L60 46L82 72V92H18Z")}
<path d="M30 57l6-9 6 7M54 54l6-8 7 9" fill="none" stroke="{CREAM}" stroke-width="2" stroke-linecap="round"/>
<path d="M18 82Q40 74 60 82T82 80V92H18Z" fill="{FOR}" {S}/>
<path d="M28 30q3-3 6 0 3-3 6 0" fill="none" stroke="{INK}" stroke-width="1.4"/>
<rect x="18" y="96" width="64" height="12" fill="{OX}" {S}/>
<path d="M46.5 100q1.75-2.5 3.5 0 1.75-2.5 3.5 0 .5 2.5-3.5 5-4-2.5-3.5-5Z" fill="{CREAM}"/>
<g fill="none" stroke="{INK}" stroke-width="1.4" opacity=".55"><circle cx="76" cy="30" r="16"/><circle cx="76" cy="30" r="12"/><path d="M48 16q8-4 16 0t16 0 16 0M48 22q8-4 16 0t16 0 16 0M48 28q8-4 16 0t16 0"/></g>''')

# 12 Toadstool
st['kit-mushroom']=(100,f'''<path d="M4 92Q12 84 16 92Q20 82 26 92M76 92Q80 82 86 92Q90 84 96 92" fill="none" stroke="{FOR}" stroke-width="2.2" stroke-linecap="round"/>
<path d="M38 58Q36 86 32 92H68Q64 86 62 58Z" fill="{CREAM}" {S}/>{face(50,72,9,.95)}
<path d="M10 58Q12 16 50 14Q88 16 90 58Q50 68 10 58Z" fill="{TOM}" {S}/>{grain("M10 58Q12 16 50 14Q88 16 90 58Q50 68 10 58Z")}
<path d="M14 56Q50 64 86 56Q50 70 14 56Z" fill="{TAN}" {S}/>
<g fill="{CREAM}" {S}><ellipse cx="30" cy="34" rx="6" ry="5"/><ellipse cx="54" cy="25" rx="7" ry="5"/><ellipse cx="72" cy="40" rx="5" ry="4.4"/><ellipse cx="45" cy="45" rx="4" ry="3.5"/><ellipse cx="20" cy="50" rx="3" ry="2.6"/></g>
<path d="M24 28a28 28 0 0 1 14-9" fill="none" stroke="#fff3dc" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>
<path d="M80 92Q80 82 78 76H86Q84 82 84 92Z" fill="{CREAM}" {S}/><path d="M72 78Q74 66 82 66Q90 66 92 78Z" fill="{OX}" {S}/><circle cx="80" cy="72" r="1.6" fill="{CREAM}"/><circle cx="86" cy="73" r="1.3" fill="{CREAM}"/>''')

# 13 Sleepy cat
st['kit-cat']=(80,f'''<path d="M30 52Q30 24 58 22Q88 22 92 48Q94 70 60 72Q30 72 30 52Z" fill="#e39a5a" {S}/>{grain("M30 52Q30 24 58 22Q88 22 92 48Q94 70 60 72Q30 72 30 52Z")}
<path d="M56 26q6 8 2 16M70 26q5 8 0 16M82 32q2 8-3 14" fill="none" stroke="#b8672f" stroke-width="2.6" stroke-linecap="round"/>
<path d="M90 56Q94 76 64 74Q36 74 26 66Q38 70 60 68Q86 66 84 54Z" fill="#e39a5a" {S}/><path d="M74 69q3-3 6-1" fill="none" stroke="#b8672f" stroke-width="2"/>
<path d="M14 40L12 20L26 30Z" fill="#e39a5a" {S}/><path d="M15 36L14 25L22 31Z" fill="{BLUSH}"/>
<path d="M38 32L44 14L50 30Z" fill="#e39a5a" {S}/><path d="M41 29L44 19L47 28Z" fill="{BLUSH}"/>
<circle cx="31" cy="48" r="20" fill="#e39a5a" {S}/>
<path d="M20 46q4 3 8 0M34 46q4 3 8 0" fill="none" {S}/>
<path d="M29.5 52.5h3l-1.5 2Z" fill="{ROSE}" stroke="{INK}" stroke-width="1"/><path d="M31 54.5q-2 3-4 1M31 54.5q2 3 4 1" fill="none" stroke="{INK}" stroke-width="1.1"/>
<ellipse cx="20" cy="54" rx="3.2" ry="2" fill="{ROSE}" opacity=".55"/><ellipse cx="42" cy="54" rx="3.2" ry="2" fill="{ROSE}" opacity=".55"/>
<path d="M14 54H4M14 57L5 60M48 54h10M48 57l9 3" stroke="{INK}" stroke-width="1" opacity=".7"/>
<path d="M62 8h7l-7 7h7M74 2h5l-5 5h5" fill="none" stroke="{NAVY}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>''')

# 14 Strawberry
seeds=''.join(f'<ellipse cx="{x}" cy="{y}" rx="1.4" ry="2.2" fill="{BUT}" transform="rotate({r} {x} {y})"/>' for x,y,r in [(28,48,-20),(40,44,0),(62,44,0),(72,50,20),(30,64,-15),(70,64,15),(38,78,-10),(62,78,10),(50,88,0),(46,58,0),(56,60,0)])
st['kit-strawberry']=(104,f'''<path d="M50 98Q16 80 14 50Q14 28 34 28Q44 28 50 34Q56 28 66 28Q86 28 86 50Q84 80 50 98Z" fill="{TOM}" {S}/>{grain("M50 98Q16 80 14 50Q14 28 34 28Q44 28 50 34Q56 28 66 28Q86 28 86 50Q84 80 50 98Z")}
{seeds}
<path d="M22 44a18 18 0 0 1 10-10" fill="none" stroke="#fff3dc" stroke-width="2.6" stroke-linecap="round" opacity=".75"/>
<path d="M50 32L36 22L44 30L28 30L42 35L34 40L50 36L66 40L58 35L72 30L56 30L64 22Z" fill="{FOR}" {S}/>
<path d="M50 30Q50 14 58 8" fill="none" stroke="{FOR}" stroke-width="3" stroke-linecap="round"/>
{face(50,62,12,1.1,closed=False)}''')

# 15 Rainbow
st['kit-rainbow']=(74,f'''<g fill="none" stroke-linecap="butt">
<path d="M22 62A28 28 0 0 1 78 62" stroke="{INK}" stroke-width="35.2"/>
<path d="M10 62A40 40 0 0 1 90 62" stroke="{ROSE}" stroke-width="8"/>
<path d="M18 62A32 32 0 0 1 82 62" stroke="{MUS}" stroke-width="8"/>
<path d="M26 62A24 24 0 0 1 74 62" stroke="{SAGE}" stroke-width="8"/>
<path d="M34 62A16 16 0 0 1 66 62" stroke="{SKY}" stroke-width="8"/></g>
<path d="M38 62A12 12 0 0 1 62 62Z" fill="#fff8ea" {S}/>
<path d="M2 64q0-8 8-8 2-8 10-7 6-4 11 2 7 0 7 7 3 6-3 8H6q-4-1-4-2Z" fill="{CREAM}" {S}/>
<path d="M62 66q0-8 8-8 2-8 10-7 6-4 11 2 7 0 7 7 3 6-3 8H66q-4-1-4-2Z" fill="{CREAM}" {S}/>
{face(20,62,7,.7,cheeks=True)}''')

# 16 Love letter
dashes=''.join(f'<path d="M{x} 14h4" stroke="{TOM if (x//8)%2 else NAVY}" stroke-width="3"/><path d="M{x} 70h4" stroke="{TOM if (x//8)%2 else NAVY}" stroke-width="3"/>' for x in range(12,88,8))
st['kit-letter']=(80,f'''<rect x="8" y="12" width="84" height="60" rx="3" fill="{CREAM}" {S}/>{grain("M8 12h84v60H8Z")}
{dashes}
<path d="M9 70L42 42M91 70L58 42" fill="none" stroke="{INK}" stroke-width="1.2" opacity=".6"/>
<path d="M9 14L50 48L91 14" fill="{PAPER}" {S}/>
<rect x="72" y="18" width="14" height="17" fill="{SKY}" stroke="{INK}" stroke-width="1.2" stroke-dasharray="1.6 1.2"/><circle cx="79" cy="25" r="3.4" fill="{MUS}"/><path d="M72 32l5-4 4 3 5-3v7H72Z" fill="{FOR}"/>
<circle cx="50" cy="48" r="11" fill="{OX}" {S}/><path d="M50 55Q42 50 42.6 45.5Q43.5 41.5 47 41.8Q49.2 42 50 44.5Q50.8 42 53 41.8Q56.5 41.5 57.4 45.5Q58 50 50 55Z" fill="#b24c45" stroke="#5e1b19" stroke-width="1"/>
<path d="M30 4q2 4 6 3M64 4q-1 4-5 4" fill="none" stroke="{ROSE}" stroke-width="1.8" stroke-linecap="round"/>
<path d="M44 2q3-3 6 0 3-3 6 0 1 3-6 7-7-4-6-7Z" fill="{ROSE}" {S}/>''')

# 17 Pressed daisy
def daisy(cx,cy,r,n=12):
    p=''.join(f'<ellipse cx="{cx+r*.62*math.cos(math.radians(a)):.1f}" cy="{cy+r*.62*math.sin(math.radians(a)):.1f}" rx="{r*.44:.1f}" ry="{r*.18:.1f}" transform="rotate({a} {cx+r*.62*math.cos(math.radians(a)):.1f} {cy+r*.62*math.sin(math.radians(a)):.1f})" fill="{CREAM}" stroke="{INK}" stroke-width="1.2"/>' for a in range(0,360,360//n))
    return p+f'<circle cx="{cx}" cy="{cy}" r="{r*.26:.1f}" fill="{MUS}" {S}/><circle cx="{cx}" cy="{cy}" r="{r*.26:.1f}" fill="url(#grain)"/>'
st['kit-daisy']=(124,f'''<path d="M50 118Q46 80 54 52Q58 36 52 22" fill="none" stroke="{FOR}" stroke-width="2.6" stroke-linecap="round"/>
<path d="M50 90Q36 80 58 64" fill="none" stroke="{FOR}" stroke-width="2" stroke-linecap="round" transform="translate(-4 0)"/>
{leaf(50,104,-58,26,8,SAGE)}{leaf(51,92,52,24,8,SAGE)}{leaf(53,70,-40,18,6,FOR)}
<path d="M66 62Q72 52 70 44" fill="none" stroke="{FOR}" stroke-width="2"/><ellipse cx="70" cy="40" rx="5" ry="7" fill="{BLUSH}" {S}/><path d="M66 44q4 4 8 0" fill="none" stroke="{FOR}" stroke-width="2"/>
{daisy(52,24,22)}{daisy(32,58,15,10)}
<path d="M28 56L44 70" stroke="{FOR}" stroke-width="2"/>
<g transform="rotate(-18 50 86)"><rect x="18" y="78" width="64" height="16" fill="{BLUSH}" opacity=".82" stroke="{INK}" stroke-width="1"/>
<path d="M18 78l-3 4 3 4-3 4 3 4M82 78l3 4-3 4 3 4-3 4" fill="none" stroke="{INK}" stroke-width="1"/>
<path d="M26 78v16M38 78v16M50 78v16M62 78v16M74 78v16" stroke="#fff" stroke-width="2.4" opacity=".55"/></g>''')

# 18 Lucky clover with ladybug
def heartleaf(ang,fill):
    return f'<g transform="rotate({ang} 50 50)"><path d="M50 48Q34 44 32 30Q32 18 42 18Q49 18 50 26Q51 18 58 18Q68 18 68 30Q66 44 50 48Z" fill="{fill}" {S}/><path d="M50 46V26" stroke="{INK}" stroke-width="1" opacity=".5"/><path d="M50 40l-8-6M50 34l6-5" stroke="#fff3dc" stroke-width="1.2" opacity=".6"/></g>'
st['kit-clover']=(104,f'''<path d="M50 52Q52 76 42 98" fill="none" stroke="{FOR}" stroke-width="3.4" stroke-linecap="round"/>
{heartleaf(0,SAGE)}{heartleaf(90,FOR)}{heartleaf(180,SAGE)}{heartleaf(270,FOR)}
<circle cx="50" cy="50" r="3" fill="{MINT}" {S}/>
<g transform="rotate(25 70 30)"><ellipse cx="70" cy="30" rx="8.5" ry="10" fill="{TOM}" {S}/><path d="M70 20V40" stroke="{INK}" stroke-width="1.2"/>
<circle cx="70" cy="20" r="4.4" fill="{INK}"/><circle cx="66" cy="28" r="1.8" fill="{INK}"/><circle cx="74" cy="28" r="1.8" fill="{INK}"/><circle cx="66" cy="35" r="1.5" fill="{INK}"/><circle cx="74" cy="35" r="1.5" fill="{INK}"/>
<path d="M68 16l-2-4M72 16l2-4" stroke="{INK}" stroke-width="1"/></g>''')

# 19 Gold star
st['kit-goldstar']=(96,f'''<path d="{star(50,52,42,20)}" fill="{MUS}" {S}/>{grain(star(50,52,42,20))}
<path d="{star(50,52,32,15)}" fill="{BUT}" stroke="none"/>
<path d="M30 34L40 36" stroke="#fff3dc" stroke-width="2.4" stroke-linecap="round" opacity=".85"/>
{face(50,52,11,1.1)}
{sparkle(88,14,6,CREAM)}{sparkle(12,18,4.5,CREAM)}{sparkle(90,82,4,BUT)}''')

# 20 Dumbbells
def bell(y,col):
    return f'''<rect x="16" y="{y-3}" width="68" height="6" rx="3" fill="{TAN}" {S}/>
<rect x="12" y="{y-14}" width="10" height="28" rx="3" fill="{col}" {S}/><rect x="4" y="{y-10}" width="9" height="20" rx="3" fill="{col}" {S}/>
<rect x="78" y="{y-14}" width="10" height="28" rx="3" fill="{col}" {S}/><rect x="87" y="{y-10}" width="9" height="20" rx="3" fill="{col}" {S}/>
<path d="M15 {y-10}v6M81 {y-10}v6" stroke="#fff3dc" stroke-width="1.8" stroke-linecap="round" opacity=".7"/>'''
st['kit-dumbbell']=(74,f'''<g transform="rotate(-8 50 26)">{bell(26,NAVY)}</g><g transform="rotate(5 50 54)">{bell(54,TOM)}</g>
''')

for k,(h,body) in st.items():
    (OUT/(k+'.svg')).write_text(svg(h,body))
print(len(st))
