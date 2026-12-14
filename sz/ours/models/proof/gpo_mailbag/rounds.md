# gpo_mailbag — inspect-fix rounds (sz/ours/models/MODELS.md)

Brief: the bags of banknotes the gang passed up the bank (train-robbery: "more than a hundred sacks", 120 bags per Wikipedia
"Great Train Robbery (1963)"). Hand-held hero prop at 1.3x: real [A] about 0.46 x 0.60 x 0.35 m full, canvas, cord tie, lead
seal, a label, 'GPO' stencil. Held in both hands at its widest (track grip 'round'). The pack's money_bag is a coin sack with a
dollar sign: another type, so a build.
Pre-r1: a code check before the first render found the bag flattened on the wrong axis (thin across x, the stencil on the
narrow side); fixed before r1.

## r1 (t0 front, t1 side, t2 three-quarter, t3 high three-quarter, t4 neck close-up)
- defects: the 'GPO' stencil is too big and wraps round the sides (letters cut at the silhouette); the body is a straight
  barrel (a pot, not a sack); the neck pleats are spiky like a paper crown; the seam dashes are too dark; the label is a flat
  orange wedge, mostly hidden.
- changed: smaller sans-serif stencil; a sack profile widest low with slumping shoulders and a sag at the bottom; softer
  pleats; lighter seams; cord end, lead seal and label moved to the shoulder.
## r2 (t0, t1, t2, t3, t4)
- defects: the seal and the cord end stand off the shoulder in the side view (in the air); the weave lines are too strong.
- changed: weave lighter; seal and label moved outward (this did not fix it, see r3).
## r3 (t0, t1, t2, t3, t4)
- defects: the label still sticks out as a yellow wedge and the seal floats off the body in the side view. Cause: the label's
  rotation turned it about the bag's origin, not about itself (geometry translated, then the mesh rotated).
- changed: seal and label placed by position and rotated about their own centres to lie on the 34 degree shoulder; the grip
  point gripUp (the height of its widest) replaces a value that was wrongly a radius.
## r4 (t0, t1, t2, t3, t4)
- defects: none blocking: the label and seal lie on the shoulder, the cord follows the neck. Still below the reference: the brass
  label reads bright yellow, the stencil edges are soft (512 px canvas at 1.3x).
## r5 (model_lib.py round: t0, t1, t2, t3, t4 + the spec check)
- defects: the bright yellow label of r4 (changed: worn brass #9c8248, rougher). Now none blocking. Spec check ok:
  0.594 x 0.78 x 0.469 m against 0.594 x 0.78 x 0.46 (worst 2.0 %), 6,840 triangles (budget 25,000), grip 'round' at
  gripUp 0.169 m. Remaining: soft stencil edges.
## r6 (the director's pass on r5 said fix; model_lib.py round: t0-t3 + the spec check)
- defects (the judge on r5 and its grip crops): the tie cord poked through the neck cloth (a round cord on a neck flattened
  to 0.76 of its width); in the hands fixture the carrying hands were hidden behind the bag and at the handover the palms lay
  flat on its broad faces.
- changed: the cord follows the neck's ellipse (0.057 m, 0.76 deep) with the knot on its front; the gathered neck is its own
  part named 'handle' (a grip 'handle' option: origin 'neck'). Tried in the fixture: carried by the neck in one hand, the 0.78 m
  body sat in the rig's reach path (stagecheck hand-in-prop 12-18 cm at the take and the put-down), so the fixture keeps the
  two-hand grip at its widest; its camera is raised for the library models so the hands are in view. Spec check ok.
## r7 (model_lib.py round: t0-t3 + the spec check)
- defects: r6 printed the 'GPO' stencil on the neck too (the neck piece used the body's canvas).
- changed: the neck's cloth is the same canvas without the stencil. Spec check ok: 0.594 x 0.78 x 0.469 m, 7,660 triangles.
## r8 (the director's pass on r7 said fix; model_lib.py round: t0-t3 + the spec check)
- defects (the judge on r7, a note that names hands, so it blocks): in the handover the fists sat on the sack's broad front face
  instead of carrying it from the sides or under; the knot at the cord never drew (its add() call sat inside a comment: the
  same trap as MODELS.md section 4).
- changed: the 'round' grip is 0.07 m (real) over the bottom, where the belly is still full (radius 0.224 of 0.226): the fists
  carry it from under the bulge; the knot is drawn. Crops looked at: at the handover the four fists are at the lower sides.
  Stagecheck pass (mailbag), the planted mailbagin fails. Spec check ok: 0.594 x 0.78 x 0.469 m, 7,800 triangles.
