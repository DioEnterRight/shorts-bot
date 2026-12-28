"""Insulated sentry hut. +Z entry, +X outward casement, north-east iron heater."""
import math
import sys
from pathlib import Path
import shapes as S
import ward_parts as P
import ward2_parts as Q

S.reset()
D = S.node("entry door", (-.383, .073, .648), alone=True)
W = S.node("side casement", (.646, 1.04, .294), alone=True)
F = S.node("firebox door", (.187, .260, -.116), alone=True)
L = S.node("latch spindle", (.288, .89, .622), parent=D)


def board(name, at, size, mat="pine", node="", r=.002, rot=None, uv="box"):
    with S.part(name=name, longest=.32):
        S.box(*size, at, node, mat, r, rot=rot, seg=2, uv=uv)


def circle(x,y,r,n=32):
    return [(x+r*math.cos(i*math.tau/n),y+r*math.sin(i*math.tau/n)) for i in range(n)]


def rect(x,y,w,h,r=.003):
    return [(a+x,b) for a,b in P.rounded(w/2,h/2,r,y,4)]


def sheet(name, outline, holes, t, at, mat, node="", rot=None, edge=.001):
    with S.part(name=name, longest=.35):
        S.plate(outline, holes, t, at, node, mat, edge, rot=rot, seg=2)


def nail(at,axis="Z",node="",r=.004):
    with S.part(name="clout nails"):
        S.lathe([(0,-.001),(r,-.001),(r,.0002),(.66*r,.001),(0,.0012)],at,node,"steel",axis,9)


# Floor has a continuous subfloor. Stagger the grain of the wearing boards.
for x in (-.48,0,.48):
    board("runners",(x,.015,0),(.09,.030,1.18),"tar")
board("subfloor",(0,.038,0),(1.19,.016,1.19),"oak")
for i in range(10):
    x = (i-4.5)*.119
    board("floorboards",(x,.055,0),(.1186,.018,1.19),"oak",uv=("grain",.13*i,.31*i,2))
    for z in (-.48,.48):
        nail((x,.064,z),"Y",r=.003)
board("threshold",(0,.068,.563),(.751,.008,.09),"steel")
front = rect(0,.887,.71,1.59)
side = rect(-.05,1.345,.433,.58)
gable = [(-.575,.059),(.575,.059),(.575,1.852),(0,2.107),(-.575,1.852)]
# Solid wind stops sit behind the leaves. The cladding breaks at every reveal.
sheet("entry lining",gable,[front],.046,(0,0,.529),"pine")
sheet("back lining",gable,[],.046,(0,0,-.575),"pine")
for j in range(9):
    board("back lining",((j-4)*.118,.963,-.526),(.1178,1.802,.006),"pine",r=.0012,
          uv=("grain",.37*j,.13*j,1))
for s in (-1,1):
    rot=[("Y",90*s)]
    sheet("right lining" if s==1 else "left lining",rect(0,.952,1.064,1.799),
          [side] if s==1 else [],.046,(s*.529,0,0),"pine",rot=rot)
    board("skirting",(s*.520,.106,0),(.018,.10,1.06),"oak")
    for j in range(10):
        z=(j-4.5)*.115
        intervals = [(.055,1.85)]
        if s==1 and 3<=j<=7:
            intervals=[(.055,1.044),(1.646,1.85)]
        for a,b in intervals:
            board("weatherboarding",(s*.585,(a+b)/2,z),(.020,b-a,.1146),"bands",r=.0018)
            for h in (a+.036,b-.036):
                nail((s*.595,h,z),"X",r=.003)
    if s==1:
        for z,w in ((-.186,.028),(.293,.061)):
            board("reveal",(s*.585,1.345,z),(.02,.606,w),"cream")
    for k in (-1,1):
        board("corner stile",(s*.57,.947,k*.575),(.063,1.813,.061),"blue",r=.003)
        board("plinth",(s*.57,.092,k*.575),(.074,.125,.071),"tar",r=.004)
    for i in range(9):
        x=(i-4)*.12
        a=1.694 if s==1 and 1<=i<=7 else .046
        board("front boards" if s==1 else "back boards",(x,(a+1.84)/2,s*.585),
              (.1196,1.84-a,.020),"bands",r=.0016)
        for h in (a+.036,1.803):
            nail((x,h,s*.595),r=.003)
    sheet("pediment",[(-.554,1.836),(.554,1.836),(0,2.09)],[],.022,
          (0,0,s*.587-.011),"cream")
    board("cornice",(0,1.817,s*.589),(1.2,.065,.036),"blue",r=.003)
    for i in range(-2,3):
        board("vent slats",(0,1.953+i*.017,s*.602),(.207-.018*i,.012,.015),"tar",r=.002,
              rot=[("X",s*20)])
for x in (-.389,.389):
    board("entry jamb",(x,.884,.585),(.067,1.664,.023),"cream",r=.002)
board("lintel",(0,1.706,.582),(.845,.047,.033),"cream")
board("back skirting",(0,.102,-.52),(1.05,.081,.017),"oak")

# Pitched roof: line the pitched soffit and cut the same flue passage through both skins.
pitch=math.atan(.445)
cs,sn=math.cos(pitch),math.sin(pitch)
for j in range(9):
    board("back lining",((j-4)*.118,.963,-.526),(.1178,1.802,.006),"pine",r=.0012,
          uv=("grain",.37*j,.13*j,1))
for s in (-1,1):
    rot=[("Z",-s*math.degrees(pitch)),("X",-90)]
    for name,y,t,mat in (("ceiling",2.101,.022,"pine"),("felt roof",2.125,.012,"felt")):
        holes=[]
        if s>0:
            holes=[[((.29-t*sn/2+u)/cs, v) for u,v in circle(0,.351,.06,48)]]
        sheet(name,rect(s*.323/cs,0,.65/cs,1.286),holes,t,(0,y,0),mat,rot=rot)
    board("drip edge",(s*.644,1.828,0),(.024,.066,1.302),"blue")
    for j in (-1,1):
        board("bargeboard",(s*.32,1.963,.634*j),(.707,.073,.032),"blue",r=.003,
              rot=[("Z",-s*math.degrees(pitch))])
        board("fascia bead",(s*.32,1.975,.65*j),(.708,.012,.006),"cream",r=.002,
              rot=[("Z",-s*math.degrees(pitch))])
        for x in (.11,.48):
            nail((s*x,2.092-.445*x,j*.650),r=.004)
    for z in (-.49,0,.49):
        board("rafter",(s*.273,1.954,z),(.601,.059,.044),"oak",r=.002,
              rot=[("Z",-s*math.degrees(pitch))])
S.cyl(.021,1.302,(0,2.126,0),"","tar","Z",32,.001)

# Knuckles on each pin are disjoint. The centre one rides on the leaf.
def hinge(x,y,z,node,r=.008):
    with S.part(name="hinge pins"):
        S.cyl(r*.48,10*r,(x,y,z),"","steel","Y",28,.0004)
        for f in (-1,1):
            S.cyl(r*1.05,r*.65,(x,y+f*5*r,z),"","steel","Y",28,.0006)
    for n,h,a in (("",-4.6,-2.2),(node,-2,2),("",2.2,4.6)):
        with S.part(name="hinge knuckles"):
            P.ring([(r*.56,r*h),(r*.91,r*h),(r,r*(h+.14)),(r,r*(a-.14)),(r*.91,r*a),(r*.56,r*a)],
                   (x,y,z),n,"iron","Y",24)


sheet("door leaf",rect(0,.888,.75,1.63),[rect(0,1.336,.453,.457),circle(.288,.89,.009)],
      .034,(0,0,.605),"blue",D)
for j in range(7):
    board("matchboarding",((j-3)*.086,.559,.641),(.0856,.796,.012),"bands",D,.0016)
board("kick strip",(0,.117,.642),(.714,.071,.007),"zinc",D)
for j in (-1,1):
    board("glazing bead",(j*.24,1.336,.644),(.032,.52,.020),"cream",D)
    board("glazing bead",(0,1.336+j*.241,.644),(.45,.032,.020),"cream",D)
board("door light",(0,1.336,.625),(.458,.462,.004),"glass",D,.0005)
board("muntin",(0,1.336,.632),(.018,.459,.014),"cream",D)
for y in (.265,1.578):
    hinge(-.383,y,.648,D,.009)
    board("hinge tail",(-.417,y,.62),(.042,.078,.046),"iron")
    sheet("strap",[(-.376,-.025),(-.188,-.014),(-.165,0),(-.188,.014),(-.376,.025)],[],
          .007,(0,y,.647),"iron",D)
    for x in (-.348,-.268,-.201):
        nail((x,y,.654),"Z",D,.006)
# Opposed handles on a common spindle, with a rotary tongue in the rim case.
with S.part(name="latch furniture"):
    for s in (-1,1):
        P.ring([(.009,-.003),(.029,-.003),(.030,.001),(.027,.003),(.009,.003)],
               (.288,.89,.622+s*.020),D,"bronze","Z",48)
        P.sweep(P.path([(.288,.89,.622+s*.026),(.288,.89,.622+s*.047),(.144,.89,.622+s*.047)],.009),
                .009,L,"bronze",20)
        S.cyl(.011,.103,(.187,.89,.622+s*.047),L,"grip","X",36,.003)
    S.cyl(.0075,.066,(.288,.89,.622),L,"steel","Z",36,.0005)
    board("cam tongue",(.313,.89,.590),(.063,.013,.009),"bronze",L)
# The sash opens away from the right side. A return lip overlaps the lining.
sheet("casement sash",rect(-.05,1.345,.472,.626),[rect(-.05,1.345,.394,.542)],.034,
      (.604,0,0),"blue",W,[("Y",90)])
board("casement glass",(.619,1.345,.05),(.004,.548,.4),"glass",W,.0005)
board("casement bar",(.626,1.345,.05),(.016,.022,.397),"cream",W)
board("weather sill",(.589,1.010,.05),(.117,.034,.58),"blue")
for y in (1.13,1.55):
    hinge(.646,y,.294,W,.007)
    board("casement hinge",(.614,y,.323),(.044,.06,.042),"iron")
    board("casement strap",(.64,y,.244),(.007,.032,.095),"iron",W)
with S.part(name="sash pull"):
    for y in (1.27,1.4):
        board("sash pull foot",(.601,y,-.15),(.005,.021,.038),"bronze",W)
    P.sweep(P.path([(.601,1.27,-.139),(.548,1.27,-.139),(.548,1.4,-.139),(.601,1.4,-.139)],.016),
            .006,W,"bronze",16)

# The bench and shelf lift out as units. The shelf carries a cloth spine book and pencil.
seat=S.node("bench",(-.36,.064,0))
for j in range(3):
    x=-.462+.1*j
    board("bench slats",(x,.504,.02),(.097,.033,.794),"oak",seat,.006)
    for z in (-.295,.335):
        nail((x,.520,z),"Y",seat,.005)
for z in (-.295,.335):
    board("seat rail",(-.362,.465,z),(.295,.05,.054),"walnut",seat)
    for s in (-1,1):
        board("bench legs",(-.362+s*.098,.256,z),(.044,.385,.045),"oak",seat,.003,[("Z",-s*4)])
    board("cross tie",(-.362,.167,z),(.227,.04,.038),"walnut",seat)
board("stretcher",(-.362,.17,.02),(.037,.047,.643),"oak",seat)
shelf=S.node("shelf",(-.205,1.043,-.528))
board("writing shelf",(-.205,1.043,-.418),(.61,.032,.218),"oak",shelf,.005)
board("pencil stop",(-.205,1.068,-.313),(.61,.024,.012),"walnut",shelf)
for x in (-.46,.047):
    with S.part(name="brackets"):
        P.sweep(P.path([(x,1.023,-.33),(x,1.023,-.523),(x,.822,-.523),(x,1.023,-.34)],.012),
                .006,shelf,"iron",10)
        for y in (.85,.98):
            P.screw((x,y,-.521),.006,shelf,"brass","Z",20)
book=S.node("duty book",(-.172,1.059,-.422))
for y in (1.061,1.084):
    board("log covers",(-.172,y,-.422),(.209,.004,.143),"book",book,.001,[("Y",-5)])
board("page block",(-.172,1.0725,-.422),(.201,.019,.137),"paper",book,.002,[("Y",-5)])
board("cloth spine",(-.178,1.0725,-.351),(.211,.026,.008),"book",book,.003,[("Y",-5)])
pencil=S.node("pencil",(-.169,1.09,-.417))
with S.part(name="pencil"):
    S.lathe([(0,-.085),(.004,-.085),(.004,.068),(.0038,.07),(0,.07)],(-.169,1.09,-.417),
            pencil,"ochre","X",6,rot=[("Y",19)])
    S.cyl(.004,.016,(-.09525,1.09,-.4424),pencil,"pine","X",12,.0001,.0004,[("Y",19)])
# Hooks on an oak rail.
board("peg rail",(-.519,1.56,0),(.021,.088,.853),"oak")
for z in (-.3,0,.30):
    with S.part(name="coat hooks"):
        P.sweep(P.path([(-.51,1.56,z),(-.458,1.51,z),(-.43,1.52,z),(-.423,1.55,z)],.02),
                .007,"","bronze",14)
        S.cyl(.010,.012,(-.423,1.55,z),"","bronze","Y",24,.004)
        P.screw((-.509,1.58,z),.006,"","steel","X",10)

# Heater on a non-combustible hearth, rear and side shields on stand-offs.
A=.29
board("hearth",(A,.077,-.259),(.421,.026,.507),"slate")
for x,z,w,d in ((A,-.493,.41,.008),(.491,-.295,.008,.402)):
    board("heat shield",(x,.585,z),(w,.964,d),"zinc")
    for y in (.175,.985):
        for s in (-1,1):
            S.cyl(.012,.04,(x+s*.14 if w>.1 else .51,y,z+s*.14 if w<.1 else -.51),"","steel",
                  "Z" if w>.1 else "X",16,.0006,rot=None)
for x in (.187,.393):
    for z in (-.192,-.376):
        S.lathe([(0,.09),(.021,.09),(.019,.098),(.012,.106),(.016,.138),(0,.14)],
                (x,0,z),"","iron","Y",24)
board("ash bed",(A,.147,-.282),(.28,.022,.268),"iron",r=.006)
board("stove back",(A,.263,-.404),(.266,.221,.014),"iron")
for s in (-1,1):
    board("stove side",(A+s*.125,.26,-.279),(.016,.213,.239),"iron",r=.004)
    board("firebrick",(A+s*.106,.266,-.277),(.020,.208,.227),"brick")
    for j in range(4):
        board("firebrick",(A+s*.048,.186+.049*j,-.383),(.095,.048,.024),"brick")
sheet("fire surround",rect(0,.26,.268,.225,.012),[rect(0,.26,.168,.149,.009)],
      .019,(A,0,-.161),"iron",edge=.003)
for i in range(-4,5):
    board("grate",(A+i*.021,.182,-.268),(.012,.013,.216),"iron",r=.003)
fuel = S.node("fuel bed",(A,.189,-.267))
import random
rng = random.Random(24)
with S.part(name="cinders"):
    for i in range(5):
        for j in range(5):
            Q.lump((A+(i-2)*.035,.20,-.192-j*.035),.02,fuel,"ember" if (i+j)%3 else "ash",amp=.35,seed=5*i+j+1,squash=.72,subdiv=2)
with S.part(name="charcoal"):
    for i in range(4):
        for j in range(4):
            Q.lump((A+(i-1.5)*.041+rng.uniform(-.005,.005),.221+rng.uniform(-.003,.004),-.206-j*.041),
                   .026,fuel,"coal" if i!=j else "ember",amp=.39,seed=100+i*4+j,squash=.74,subdiv=2)
    for i in range(3):
        for j in range(2):
            Q.lump((A+(i-1)*.048,.249,-.241-j*.047+rng.uniform(-.009,.009)),
                   .032,fuel,"coal",amp=.36,seed=22+2*i+j,squash=.79,subdiv=2)
board("baffle",(A,.349,-.244),(.2,.012,.162),"iron")
sheet("stove crown",rect(0,0,.28,.268,.012),[circle(0,.069,.0382,48)],.024,
      (A,.366,-.282),"iron",rot=[("X",-90)],edge=.003)
# The hearth has its own hinge and a fixed pull outside the fire chamber.
sheet("ash lip",rect(0,0,.25,.068,.012),[],.009,(A,.16,-.115),"iron",rot=[("X",-90)])
sheet("cast leaf",rect(0,0,.19,.174,.014),[rect(0,.003,.128,.096,.014)],.016,(A,.26,-.14),"iron",F,edge=.002)
board("mica",(A,.263,-.131),(.131,.1,.004),"mica",F,.0006)
sheet("bead",rect(0,0,.149,.118,.016),[rect(0,0,.126,.095,.012)],.005,(A,.263,-.124),"bronze",F)
for y in (.214,.306):
    hinge(.187,y,-.116,F,.005)
    board("fire hinge",(.175,y,-.13),(.012,.046,.031),"iron")
    board("fire strap",(.202,y,-.12),(.023,.017,.011),"iron",F)
with S.part(name="fire pull"):
    P.sweep(P.path([(.372,.23,-.125),(.372,.23,-.083),(.372,.29,-.083),(.372,.29,-.125)],.011),
            .005,F,"bronze",12)
    for j in range(6):
        S.cyl(.008,.004,(.372,.238+j*.008,-.083),F,"steel","Y",20,.001)
with S.part(name="stove pipe",longest=.44):
    for a,b in ((.39,.968),(.968,1.55),(1.55,2.393)):
        P.ring([(.035,a),(.038,a),(.038,b-.025),(.04,b-.021),(.04,b),(.035,b)],
               (A,0,-.351),"","blued","Y",48)
    for y in (.39,1.905,2.01):
        P.ring([(.038,y),(.079,y),(.081,y+.006),(.052,y+.014),(.045,y+.03),(.038,y+.03)],
               (A,0,-.351),"","iron","Y",56)
    P.ring([(.041,1.92),(.054,1.92),(.054,2.027),(.041,2.027)],(A,0,-.351),"","zinc","Y",48)
    for s in (-1,1):
        S.box(.004,.073,.021,(A+s*.04,2.41,-.351),"","iron",.001)
    S.lathe([(0,2.468),(.087,2.424),(.087,2.431),(.012,2.479),(0,2.48)],
            (A,0,-.351),"","blued","Y",96)

# Enamel shade and opal lamp suspended below the ridge.
with S.part(name="lamp"):
    S.cyl(.009,.185,(0,2.002,.269),"","iron","Y",20,.001)
    S.lathe([(0,1.869),(.023,1.87),(.028,1.896),(.024,1.928),(.016,1.94),(0,1.94)],
            (0,0,.269),"","bronze","Y",48)
    P.ring([(.021,1.905),(.042,1.893),(.086,1.862),(.088,1.856),(.085,1.854),
            (.079,1.859),(.04,1.886),(.021,1.897)],(0,0,.269),"","blue","Y",64)
    S.lathe([(0,1.797),(.015,1.8),(.026,1.811),(.032,1.83),(.029,1.848),(.017,1.87),(0,1.877)],
            (0,0,.269),"","opal","Y",48)

S.write(Path(sys.argv[-1])/"sentry_box_mesh.js",longest=.28,reach=.12)

