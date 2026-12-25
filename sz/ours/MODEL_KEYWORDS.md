# Model keywords: a menu for every maker and for the model judge

Dio's own list (25 December 2026), every keyword as he wrote it. His rule, word for word: **"Models should not have like these all things. Only which are needed, that keywords only."**
It stands beside MODEL_STANDARD.md, whose section 0 stays above it: what moves on the real thing is its own part and opens. For all makers (Claude and the free models, Hindi and English) and the judge.

**Maker**
1. Look at the real thing. Pick only the keywords this model needs. Never add one that does not belong on it. A simple thing needs few: a clay pot has no gerstner waves.
2. Note them with the place where each is used: `"keywords": [{"k": "clearcoat", "where": "the bonnet"}]` in the model's INDEX.json or entry.json, or in lines.json "models" for a model built inside an episode.
3. Look at your own stills with the "refuse when" of the keywords you picked. Repair before the judge sees it.

**Judge** (`python -m pipeline.model_keywords judge "<keyword>=<where>; ..." <still> ...`; pipeline/model_keywords.py)
Checks only the picked keywords, each with its "refuse when". A keyword that was not picked is no fault. Something on the model that the real thing does not have is a fault. How well it is built
is scored apart (pipeline/judge_quality.py). A good Segment Zero prop must pass; if it does not, the rule is wrong, not the prop. CAMERA AND PICTURE and SPEED are judged on the film, never on a bare model.

**The engine**: three 0.170.0 with WebGLRenderer (core/stage.js), its own post passes and exposure. None of that changes for a keyword. Node materials and TSL passes (`...Node`) do not run here.
`method` = write it yourself, there is no such import. Films render on runners without a graphics card: measure one frame before a heavy effect.

| keyword | what it does | in our engine | judge refuses when |
|---|---|---|---|
| **SHAPE** | | | |
| procedural modeling | real form from curves and profiles | Shape + holes, ExtrudeGeometry with bevel, LatheGeometry, TubeGeometry, BufferGeometry | boxes and frames stuck together |
| noise displacement | dents, lumps, rough stone | move the vertices by noise | rough things perfectly smooth |
| domain warping | bends the noise so patterns look grown | method | wood, marble or dirt repeats |
| fractal branching | branches split smaller and smaller | method | a tree, root or crack has equal sticks |
| L-systems | growth rules for plants | method | plants are clones |
| instancing | many copies in one draw | InstancedMesh, setMatrixAt, setColorAt | the copies have the same size, turn and colour |
| batchedmesh | many different shapes in one draw | BatchedMesh | detail was cut only to save speed |
| procedural architecture | walls, floors, windows, shops from rules, with real openings and insides | method | a building is a painted box |
| wave function collapse | street and room pieces fit by neighbour rules | method | pieces do not meet or repeat in rows |
| procedural terrain | hills, slopes, paths | method: noise on a plane | the ground is a flat plane |
| raymarched CSG booleans | cuts, joins, melts shapes; for a library model baked to a real mesh | method | holes are drawn, not cut |
| destructible geometry fracture | breaks into solid pieces with an inside face | ConvexObjectBreaker, ConvexGeometry | broken pieces are hollow |
| **MATERIAL** | | | |
| PBR materials | each surface reacts to light like its real stuff | MeshPhysicalMaterial | metal, wood and plastic share one shine |
| weathering | dust, rust, worn edges, stains where hands and rain touch | method: noise with edge and height masks | a used thing looks brand new |
| ambient occlusion | dark in corners and gaps | aoMap or vertex colours | corners are as clean as the middle |
| GTAO | the same, from the picture | GTAOPass | parts look pasted on |
| SSS micro-surface | light in skin, wax, fruit, with pores and grain | sheen, thickness and a normal map | skin or fruit looks like plastic |
| subsurface scattering | light goes in and glows out | transmission, thickness, attenuationColor | ears, candles or milk are dead solid |
| translucency | thin things let light through | transmission, thickness | a leaf, curtain or paper is black from behind |
| parallax occlusion mapping | depth on flat brick or tile | method | it fakes a door, a window or anything that should open |
| anisotropy | stretched shine on brushed metal and hair | anisotropy, anisotropyRotation | a round highlight on brushed steel |
| clearcoat | a second, sharp shine on car paint and varnish | clearcoat, clearcoatRoughness | paint looks like matt plastic |
| sheen | soft edge glow on cloth, velvet, saris | sheen, sheenColor, sheenRoughness | cloth looks like plastic |
| iridescence | colour shift on soap, CDs, beetles | iridescence, iridescenceIOR | the real thing has none |
| dispersion | rainbow split in cut glass | dispersion | it is plain window glass |
| flakes texture | metal sparkle in car paint | FlakesTexture | car paint is one flat colour |
| triplanar mapping | no stretch, no seam | method | the texture is stretched or a seam shows |
| **LIGHT AND AIR** | | | |
| emissive lighting | lamps, signs, screens glow and light what is near | emissive and a real light | a lamp glows but lights nothing |
| volumetric light | beams in dust or fog | method | the beam has no source |
| global illumination | light bounces and carries colour | bounce lights by hand | the shadow side is dead black |
| SSGI | the same, from the picture | method | grain or ghosts in the picture |
| physical sky atmosphere | the sky follows the sun | Sky | sky and sun do not match |
| rayleigh mie scattering | blue sky, hazy glow round the sun | Sky: rayleigh, mieCoefficient, mieDirectionalG | a sunset sky is plain blue |
| aerial perspective | far things paler and bluer | Fog, FogExp2 | far hills are sharp and dark |
| shadow mapping | real cast shadows | castShadow, receiveShadow, shadow.mapSize, shadow.normalBias | a shadow is missing, striped or floating |
| contact shadows | a thin dark line where things touch | method | small things float |
| soft shadows | a softer edge | PCFSoftShadowMap or VSMShadowMap, shadow.radius | every edge is cut like paper |
| **WATER, WIND, MOVING THINGS** | | | |
| water shader | colour by depth, foam at the edge | Water | water is a blue plate |
| water refraction | things under water bend | transmission, ior 1.333 | the bottom is not seen in shallow water |
| caustics | dancing light lines | method | a pool floor is lit flat |
| gerstner waves | sharp crests, round valleys | method | the waves are plain bumps |
| particle systems | dust, steam, sparks, rain | Points, InstancedMesh | steam is one still picture |
| wind simulation | grass, cloth, wires move in gusts | method | all is still, or all moves the same |
| curl noise | smoke and dust swirl | method | smoke goes straight |
| verlet integration | ropes, chains, cloth hang and swing | method | a rope is a stiff stick |
| fur hair foliage | strands, shells, leaves with depth | InstancedMesh, method | hair or a bush is one lump |
| skeletal morph procedural animation | bones, face shapes, natural moves | SkinnedMesh, Bone, morphTargetInfluences, CCDIKSolver | a joint breaks or a hand misses the handle |
| GPU compute physics | many bodies fall and collide | method (computed before the render) | things pass through each other |
| audio-reactive FFT | things move with the sound | AudioAnalyser, or the levels of the finished mix | the motion does not fit the sound |
| **CAMERA AND PICTURE** | | | |
| depth of field | sharp subject, soft back | the kit's own pass | the subject is blurred |
| cinematic DOF lens optics | focus and focal length like a real lens | setFocalLength, filmGauge | the focus jumps without a reason |
| bokeh | soft round lights in the blur | the kit's own pass | lights look like smears |
| bloom | bright things spill light | the kit's own pass | the whole picture is foggy |
| color grading | one colour mood | the kit's own grade | the shots of one scene do not match |
| ACES AgX tone mapping | film colours | ACESFilmicToneMapping, AgXToneMapping | whites are burnt, colours neon |
| chromatic aberration | a tiny colour edge at the rim | the kit's own pass | it is seen in the middle or on text |
| vignette | slightly darker corners | the kit's own pass | the corners look black |
| film grain | fine moving grain | the kit's own pass | the grain hides detail |
| motion blur | fast things smear the right way | the kit's own pass | still things are blurred |
| **SPEED** | | | |
| performance GPU culling | draws only what is seen | method | a visible thing vanishes |
| LOD | far things use simpler models | LOD | the jump is seen, or the close model is simple |
| frustum culling | skips what is outside the camera | frustumCulled | a thing pops at the picture edge |
