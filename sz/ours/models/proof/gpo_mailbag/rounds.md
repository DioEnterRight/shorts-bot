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
- r8 director pass said fix, on the hands only (8 of 9 crops ok; the low grip ended the "fists on the front face" finding):
  g01 the carry at 1.9 s showed one fist (the far one behind the bag, red mitten on the red plaid, seen from high and to the side);
  g07 a "touch" at 5.0 s (B's hand passing the bag as B sat down). Fixture changed (the module did not): A takes and carries the
  bag facing the lens and turns to B just before the pass; the bag modes use a lower camera (1.75 m, between the two crates)
  so both fists show at the bag's lower sides; B does not sit in the library modes. grips.json ends set down, let go.
  My table on the 8 crops (full size): g00 take ok (both fists), g01 ok, g02 carry ok (both fists), g03/g04 hands change ok,
  g05 carry ok, g06 set down ok, g07 let go ok.
- after the rebase on 1f3 (new stagecheck rules): carried facing the lens, the full bag's bottom swept crate 1 (hand-in-surface).
  Fixture: A turns to B as in the 1f modes and stands 0.2 m further from crate 1; stagecheck pass. These crops have NOT been
  judged: the bag stays parked (built, not passed, not saved).
- after the third rebase (1f3's 3/4 carry and stricter hand-absent): the bag mode failed (take-jump and hand-in-prop at the pass,
  a take fist 4 cm off). Fixture: the bag keeps the profile turn to B, A 1.3 m from the crate; stagecheck pass. Not judged.
## r9 (1g2: rebuilt to MODEL_STANDARD.md; model_lib.py round: t0-t7 + opencheck)
- defects of r8 against the standard: the bag was a closed solid (nothing inside, no mouth to open) and 0.78 m tall with a short
  neck, so from the side the far fist always lay behind the belly.
- changed: one cloth profile blended from tied to open, a plain lining, packets inside, the cord and labels follow the mouth; a
  neck long enough to grip (target_m height 0.832). Spec check FAIL: depth 3.9 % off, grip kind 'neck' unknown to the check.
## r10 (model_lib.py round: t0-t7 + opencheck)
- defects: the depth still 3.9 % under target; looking down the tied ruffle one saw a tube into the bag (opencheck `shut`: 4 of 441 rays).
- changed: the belly 4 % deeper, gathered folds fill the tied neck. The name tag's brass was a flat yellow: darker, rougher.
## r11 (model_lib.py round: t0-t7 + opencheck + the stage fixture from three angles)
- defects: none left that I can name on the sheet; the dashed back seam is a drawn line, not a ridge (kept: it reads as a seam).
- Spec check ok: 0.591 x 0.836 x 0.459 m, 14,862 triangles. opencheck pass (the planted empty and stuck fail). Fixture modes
  mailbag, mailbagleft, mailbagright pass stagecheck: one fist round the neck, one hand on the belly, both seen at take, carry,
  pass and set-down; the planted mailbagin fails.
## r12 (the director's door test, rough: model_lib.py round: t0-t7)
- defects (the judge, twice, as a note; seen on the sheet too): the worn spots in the 'GPO' stencil read as rivets or stitching.
- changed: thin streaks of lighter ink along the weave instead of 5 x 3 pixel spots. Seen on this sheet (t4): the folds filling the
  tied neck poked through its pleats as a row of brown dashes (since r10): their rim now follows the pleats. Spec check ok.
## r13 (every opening part works; model_lib.py round: t0-t7 + opencheck + walkcheck)
- defects of r12 against the hard rule (MODEL_STANDARD.md section 0): only the mouth moved; the label was stuck to the cord.
- changed: the label swings on its cord, both parts carry motion, limits and source. Seen on the 8 stills: shut neck with two turns of cord,
  mouth opens to the folded rim, lining and tied packets inside, label and seal hang from the knot.
- spec check ok: 0.591 x 0.836 x 0.459 m, 15,384 triangles, 2 parts at work.
## r14 (the director's door test, mid: model_lib.py round: t0-t7 + opencheck + walkcheck)
- defects (the judge on the mid stage): the lead seal was a round disc about twice the 18 mm square of the facts; the room's yellow curtain
  stood right above the neck and read as a loose yellow part.
- changed: a square pellet of 18 mm (times the model's scale) crimped on the cord, a line pressed into each face; the walk starts higher, so
  the floor is behind the neck. Spec check ok.
