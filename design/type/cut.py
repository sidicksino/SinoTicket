"""
Cuts the variable font Anybody (weight 900) into eleven fixed widths that React Native can load, and
measures every letter, so the app can choose the width that makes a line fill the page exactly.

    python design/type/cut.py Anybody.ttf        needs fonttools and uharfbuzz

Font: https://fonts.google.com/specimen/Anybody (SIL Open Font License, see assets/fonts/Anybody-OFL.txt)
Writes assets/fonts/Poster-*.ttf and theme/poster-metrics.json
"""
import json, os, sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset
from fontTools.pens.boundsPen import BoundsPen
import uharfbuzz as hb
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..')
SRC=sys.argv[1]; OUT=os.path.join(ROOT,'assets','fonts'); os.makedirs(OUT, exist_ok=True)
WIDTHS=[50,58,66,75,85,95,105,116,128,139,150]
KEEP=list(range(0x20,0x7F))+list(range(0xA0,0x180))+[0x2013,0x2014,0x2018,0x2019,0x201C,0x201D,0x2026,0x2022,0x20AC,0x2116,0x00D7,0x2192]
f=TTFont(SRC); print({a.axisTag:(a.minValue,a.defaultValue,a.maxValue) for a in f['fvar'].axes}, 'upm', f['head'].unitsPerEm)
CHARS="ABCDEFGHIJKLMNOPQRSTUVWXYZÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŸŒÆÑ0123456789 -–'’.,:;!?&/+°#()×"
table={}
for w in WIDTHS:
    font=TTFont(SRC); inst=instancer.instantiateVariableFont(font,{'wdth':w,'wght':900},inplace=False)
    o=subset.Options(); o.layout_features=['kern','mark','mkmk','ccmp','locl']; o.name_IDs=['*']; o.notdef_outline=True; o.hinting=False
    s=subset.Subsetter(o); s.populate(unicodes=KEEP); s.subset(inst)
    name=f'Poster-{w}'
    for r in inst['name'].names:
        if r.nameID in (1,16): r.string=name
        elif r.nameID in (4,6): r.string=name
        elif r.nameID in (2,17): r.string='Regular'
        elif r.nameID==3: r.string=name+' SinoTicket cut'
    p=f'{OUT}/Poster-{w}.ttf'; inst.save(p)
    blob=hb.Blob.from_file_path(p); face=hb.Face(blob); hf=hb.Font(face)
    def adv(t,kern=True):
        b=hb.Buffer(); b.add_str(t); b.guess_segment_properties(); hb.shape(hf,b,{'kern':kern}); return sum(x.x_advance for x in b.glyph_positions)
    A={c:adv(c) for c in CHARS}
    K={}
    for a in CHARS:
        for b in CHARS:
            k=adv(a+b)-A[a]-A[b]
            if abs(k)>=6: K[a+b]=k
    os2=inst['OS/2']; hh=inst['hhea']
    # how far accents rise above the capitals, and how far tails hang below the line
    gs=inst.getGlyphSet(); cm=inst.getBestCmap(); up={}; down={}; L={}; R={}
    for c in CHARS:
        pen=BoundsPen(gs); gs[cm[ord(c)]].draw(pen)
        if not pen.bounds: continue
        L[c]=round(pen.bounds[0]); R[c]=round(A[c]-pen.bounds[2])          # the white on each side of the letter
        if pen.bounds[3]-os2.sCapHeight>60: up[c]=round(pen.bounds[3]-os2.sCapHeight)
        if pen.bounds[1]<-60: down[c]=round(-pen.bounds[1])
    table[w]={'a':A,'k':K,'l':L,'r':R,'up':up,'down':down}
    assert (os2.sCapHeight,hh.ascent,hh.descent,hh.lineGap,face.upem)==(1350,1590,-480,0,2000), 'theme/poster.ts relies on these'
    print(w, os.path.getsize(p)//1024,'KB','cap',os2.sCapHeight,'asc',hh.ascent,'desc',hh.descent,'kern pairs',len(K), 'AFROTRONIX', round(adv('AFROTRONIX')/face.upem,2),'LIVE',round(adv('LIVE')/face.upem,2))
M=os.path.join(ROOT,'theme','poster-metrics.json')
json.dump(table,open(M,'w'),ensure_ascii=False,separators=(',',':'))
print('metrics', os.path.getsize(M)//1024,'KB')
