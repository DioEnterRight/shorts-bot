"""Four metre manual rising barrier. Metres, Y up. Local dimensions from the shaft centre."""
import math
import sys
from pathlib import Path

import shapes as S
import ward_parts as P
import ward2_parts as Q

S.reset()
X, H, B = -1.75, .990, 4.082
end = X + B
boom = S.node("boom", (X, H, 0), alone=True)
bolt = S.node("locking pin", (X - .06, H - .06, .123))


def bore(x, y, r, n=32):
    return [(x + r * math.cos(i * math.tau / n), y + r * math.sin(i * math.tau / n)) for i in range(n)]


def washer(at, inner, outer, t, node="", mat="zinc", axis="Z", n=48):
    d = min(.0006, t * .25)
    P.ring([(inner, -t/2), (outer-d, -t/2), (outer, -t/2+d),
            (outer, t/2-d), (outer-d, t/2), (inner, t/2)], at, node, mat, axis, n)


def foot(x, half, pitch, r, throat):
    holes = [bore(a, b, r+.001, 20) for a in (-pitch, pitch) for b in (-pitch, pitch)]
    with S.part(name="flange"):
        S.plate(P.rounded(half, half, .012), [throat, *holes], .012,
                (x, .012, 0), "", "paint", .0015, [("X", 90)], seg=2)
    with S.part(name="foundation studs"):
        for j, (a, b) in enumerate([(a, b) for a in (-pitch, pitch) for b in (-pitch, pitch)]):
            at = x+a, .0135, b
            washer(at, r+.0005, 2*r, .003, axis="Y", n=24)
            S.cyl(1.78*r, r*1.6, (x+a, .015+r*.8, b), "", "zinc", "Y", 6,
                  .0012, rot=[("Y", 17*j)])
            S.cyl(r, .016+2*r, (x+a, .008+r, b), "", "steel", "Y", 24, .0007)
            for k in range(2):
                washer((x+a, .015+1.6*r+.0014*k, b), r*.95, r+.0004, .0009, axis="Y", n=16)


foot(X, .160, .130, .008, bore(0, 0, .047))
foot(end, .070, .053, .006, P.rounded(.032, .032, .005))
# Leave the full arc of the balance between the standards clear down to the base.
for s in (-1, 1):
    z = s*.079
    with S.part(name="pedestal"):
        Q.band(.063, .021, .006, [(0,.012),(0,.843),(.004,.843),(.004,.012)], (X,0,z), mat="paint")
        for u in (-1, 1):
            S.plate([(u*.06, .012), (u*.143, .012), (u*.136,.035), (u*.066,.19), (u*.06,.19)],
                    [], .009, (X,0,z-.0045), "", "paint", .0015)
            P.sweep([(X+u*.14,.014,z+.005), (X+u*.063,.014,z+.005), (X+u*.063,.18,z+.005)],
                    .0025, "", "weld", 8)
        profile = [(-.063,-.147),(.063,-.147),(.086,-.086),(.086,0),
                   *[(.086*math.cos(a*math.pi/40), .086*math.sin(a*math.pi/40)) for a in range(1,41)],
                   (-.086,-.093)]
        holes = [bore(0,0,.022,64)]
        if s > 0:
            holes.append(bore(-.06,-.06,.009))
        S.plate(profile, holes, .042, (X,H,z-.021), "", "paint", .002, seg=3)
        Q.band(.064, .022, .006, [(.002,.837),(0,.839),(0,.844),(.002,.846),(.003,.837)], (X,0,z), mat="weld")
    with S.part(name="trunnion"):
        washer((X,H,.104*s),.0205,.036,.008,mat="steel",n=96)
        S.cyl(.03,.021,(X,H,.1185*s),"","zinc","Z",6,.002,rot=[("Z",s*12)])
        S.lathe([(0,.128),(.019,.128),(.019,.134),(.018,.136),(.012,.137),(0,.1374)],
                (X,H,0),"","shaft","Z",96,rot=[("Y",180 if s<0 else 0)])
    with S.part(name="bearing liners"):
        P.ring([(.0208,s*.031),(.0279,s*.031),(.0279,s*.046),(.034,s*.046),
                (.035,s*.047),(.035,s*.052),(.033,s*.053),(.0208,s*.053)],
               (X,H,0),boom,"bronze","Z",96)
    with S.part(name="balance cheeks"):
        side = [(-.605,-.058),(-.587,-.077),(-.28,-.077),(-.124,-.093),(.076,-.093),
                (.173,-.049),(.326,-.049),(.343,-.033),(.343,.033),(.326,.049),(.173,.049),
                (.076,.093),(-.124,.093),(-.28,.077),(-.587,.077),(-.605,.058)]
        holes = [bore(0,0,.028,64), bore(-.06,-.06,.010), bore(-.06,.06,.010)]
        holes += [bore(x,0,.0046,20) for x in (.21,.302)]
        holes += [bore(x,0,.008,24) for x in (-.53,-.342)]
        S.plate(side, holes, .010, (X,H,.041*s-.005),boom,"balance",.0016,seg=2)
    with S.part(name="ballast studs"):
        for x in (-.53,-.342):
            washer((X+x,H,.047*s), .0075, .014,.002,boom)
            S.cyl(.012,.008,(X+x,H,.052*s),boom,"zinc","Z",6,.001)
    with S.part(name="boom fixing"):
        for x in (.21,.302):
            washer((X+x,H,.047*s), .0043,.009,.002,boom)
            S.plate(bore(0,0,.0075,36),[bore(0,0,.003,6)],.005,(X+x,H,.0505*s-.0025),boom,"steel",.0007,seg=2)
            S.cyl(.0029,.001,(X+x,H,.0485*s),boom,"slot","Z",6,.0001)
with S.part(name="trunnion"):
    S.cyl(.020,.216,(X,H,0),"","steel","Z",96,.0006)
with S.part(name="ballast"):
    for j in range(3):
        S.plate(P.rounded(.137,.068,.014),[bore(a,0,.008) for a in (-.094,.094)],
                .0238,(X-.436,H,j*.024-.0359),boom,"iron",.002,seg=2)
    for x in (-.53,-.342):
        S.cyl(.007,.099,(X+x,H,0),boom,"steel","Z",32,.0005)

# A captured plunger. Both radial index holes are on the same 84.85 mm circle.
L = (X-.060,H-.060,0)
with S.part(name="lock guide"):
    P.ring([(.0084,.058),(.009,.058),(.009,.100),(.019,.100),(.02,.102),
            (.02,.105),(.014,.108),(.013,.118),(.012,.119),(.0084,.119)],L,"","bronze","Z",96)
with S.part(name="index bolt"):
    S.lathe([(0,.023),(.0055,.023),(.008,.026),(.008,.12),(.011,.121),(.011,.124),
             (.01,.125),(0,.125)],L,bolt,"steel","Z",96)
    S.lathe([(0,.125),(.013,.125),(.016,.128),(.017,.132),(.017,.143),(.016,.147),
             (.013,.149),(.008,.150),(0,.150)],L,bolt,"grip","Z",96)
    for i in range(4):
        washer((L[0],L[1],.133+i*.003),.0168,.0177,.0015,bolt,"rubber")

# Bent operating bow extends to the left of the weight. Its grip is 1.20 m above grade.
with S.part(name="operating bow"):
    P.sweep(P.path([(X-.58,H,0),(X-.655,H,0),(X-.535,H+.196,0),
                    (X-.35,H+.196,0),(X-.316,H+.045,0)],.032,12),.012,boom,"paint",32)
    S.lathe([(0,-.069),(.013,-.069),(.014,-.066),(.014,.066),(.013,.069),(0,.069)],
            (X-.445,H+.196,0),boom,"grip","X",96)
    S.cyl(.019,.012,(X-.322,H+.069,0),boom,"weld","Y",48,.002)
    S.cyl(.019,.012,(X-.574,H,0),boom,"weld","X",48,.002)

# Extrusion with radiused transverse corners, drilled at the spigot, closed by a press-in shoe.
with S.part(name="boom extrusion",longest=.21):
    for s in (-1,1):
        S.plate(P.rounded(1.998,.036,.002),[bore(x-2.166,0,.0046,20) for x in (.21,.302)],
                .0025,(X+2.166,H,s*.03475-.00125),boom,"stripe",.00035,seg=1)
        section = [(-.036,.0358),(-.035,.039),(-.033,.041),(-.030,.042),(.030,.042),
                   (.033,.041),(.035,.039),(.036,.0358),(.0335,.0358),(.032,.0384),
                   (.03,.0395),(-.03,.0395),(-.032,.0384),(-.0335,.0358)]
        S.plate([(a,b*s) for a,b in section],[],3.996,(X+.168,H,0),boom,"stripe",
                .00025,[("Y",90)],seg=1)
with S.part(name="boom fixing"):
    S.plate(P.rounded(.09,.035,.006),[bore(x-.255,0,.0046,20) for x in (.21,.302)],
            .066,(X+.255,H,-.033),boom,"zinc",.001)
    for x in (.21,.302):
        S.cyl(.004,.096,(X+x,H,0),boom,"steel","Z",24,.0004)
with S.part(name="end shoe"):
    S.plate(P.rounded(.036,.042,.008),[],.004,(X+4.164,H,0),boom,"grip",.0014,[("Y",90)])
    S.plate(P.rounded(.033,.039,.006),[P.rounded(.03,.036,.005)],.024,
            (X+4.14,H,0),boom,"rubber",.0005,[("Y",90)])

with S.part(name="catch post"):
    Q.band(.036,.036,.005,[(0,.012),(0,.925),(.003,.925),(.003,.012)],(end,0,0),mat="paint")
    for y in (.014,.922):
        Q.band(.038,.038,.006,[(.003,y-.002),(0,y-.002),(.002,y+.003),(.003,y+.003)],
               (end,0,0),mat="weld")
    S.box(.101,.009,.110,(end,.9295,0),"","paint",.002)
    for s in (-1,1):
        S.plate(P.rounded(.05,.051,.028,.983,12),
                [],.008,(end,0,.050*s-.004),"","paint",.002)
        S.box(.088,.073,.005,(end,.979,.0435*s),"","rubber",.002)
        for a in (-.030,.030):
            P.screw((end+a,.969,.054*s),.005,"","steel","Z",s*27)
with S.part(name="landing rubber"):
    S.box(.096,.0135,.081,(end,.94075,0),"","rubber",.003)
S.write(Path(sys.argv[-1])/"border_barrier_mesh.js",longest=.10,reach=.085)
