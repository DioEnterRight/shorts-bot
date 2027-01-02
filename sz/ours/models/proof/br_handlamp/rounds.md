# br_handlamp — inspect-fix rounds (sz/ours/models/MODELS.md)

Brief: a British Railways paraffin hand lamp as train crews carried at night in the 1960s (the crew's lamp at Sears Crossing,
3 a.m.; not named in the script's lines). Hand-held hero prop at 1.3x: real [A] drum 0.146 m across, 0.325 m to the top of the
handle; tinned drum, domed top, vented chimney, bullseye in a brass rim with a red/green/clear shade, back door, strap handle.
Held in one hand by its handle (track grip 'handle', origin at the handle top, a part named handle). The pack's hand_lantern is a
railway crew's tin lantern of the early 1900s (wire cage over a glass globe, wire bail): another type and era, so a build.

## r1 (t0 front, t1 side, t2 back, t3 high three-quarter, t4 lens close-up)
- defects: the brass rim is a saturated toy yellow; the lens is a milky white dome that hides the red shade; the tin is blue-grey;
  the dome shoulder is bulky; the bullseye sits low on the drum; the aspect knob is oversized.
- changed: darker brass, a thin clear lens, warmer tin, a lower dome profile, the bullseye 1 cm up, a small knob.
## r2 (t0, t1, t2, t3, t4)
- defects: a gap ring between the dome top and the chimney (t2, t3); the shade glares pink.
- changed: a 5 cm chimney seated into the dome; the brass its own colour; the shade colour darkened.
## r3 (t0, t1, t2, t3, t4)
- defects: the chimney is seated; the handle is a round wire although the brief says a flat strap; the brass is still orange.
- changed: a flat strap handle (21 x 6 mm); brass #a88a4a.
## r4 (t0, t1, t2, t3, t4)
- defects: none blocking. Still below the reference: the lens reads pink-red even unlit (the shade colour seen through the glass);
  no maker's plate, dents or soot on the clean tin.
## r5 (model_lib.py round: t0, t1, t2, t3, t4 + the spec check)
- defects: the pink unlit lens of r4 (changed: shade colour 0.22 of the aspect, glass opacity 0.18): unlit it now reads dark
  red; the close-up t4 is the lit view (bright red, as meant). Spec check ok: 0.19 x 0.423 x 0.221 m against 0.19 x 0.4225 x
  0.22 (worst 0.5 %), 3,796 triangles (budget 25,000), grip 'handle' with the part named handle. Remaining: clean tin, no plate.
## r6 (the director's pass on r5 said fix; model_lib.py round: t0-t4 + the spec check)
- defects (the judge on r5's grip crops): the flat strap (21 mm wide) showed in front of the closed mitten and the chimney cap
  overlapped the fist; at the take crop the hand was hidden behind the drum.
- changed: a 13 mm strap (inside a closed fist) arched to 0.347 m so the chimney clears the hand; the origin moved with it.
  Fixture: a raised camera for the library models and a quicker reach for the lamp, so the hand comes onto the handle in view
  (the take crop is now at 1.0 s; correction after the r6 pass: that frame is the OPEN hand arriving at the bail,
  A.take closes the fist only at its pass, 1.1 s). Spec check ok: 0.19 x 0.455 x 0.221 m against the new target (0.35 m real).
## r7 (the director's pass on r6 said fix; model_lib.py round: t0-t4 + the spec check)
- defects (the judge on r6, checked on the r6 sheet and crops): the rear door was a flat plate on the round drum, its edges and
  hinges standing off the body (t1, t2); the chimney vents read as cubes pushed into the tube; the side seam read as a crack;
  in the hands proof the take crop was the open mitten arriving at the bail (A.take closes the fist only at its pass) and the
  let-go hand passed behind the lamp's shoulder.
- changed: the door is a 2.5 mm shell bent to the drum's radius, hinge knuckles and catch seated on the drum; flush dark vent
  slots; a round soldered bead for the seam. The module is turned to the hand convention (lens to the holder's forward, the
  handle across the fist: target_m now 0.22 x 0.455 x 0.19). Fixture: the lamp stands on the crate's far half, the hand rises
  at the holder's side, comes over and down onto the handle already closed; the holders face each other (no turn while
  holding); the open hand lifts straight off the handle after the set-down. Stagecheck pass (lamp), the planted lampgap fails.
  Crops looked at: the take shows the fist round the bail top. Spec check ok: 0.217 x 0.459 x 0.19 m, 4,304 triangles.
- r7 director pass said fix, on the hands only (the model's questions were answered yes; the door finding was gone): at the
  set-down B's fist hovered 10-15 cm over the bail (crate 2 out of B's reach while B faced A), the open hand drifted across the
  bail and the hand dropped to rest behind the lamp. Fixture changed (the module did not): crate 2 moved 0.15 m toward A for
  the lamp so the set-down point is in front of B; the fist stays closed on the bail until the lamp stands, opens in place,
  rises 10 cm clear and stays by the chest (a hand dropped to rest beside the lamp was a 'touch'). Stepped 4.3-5.3 s at 0.05-0.1 s
  and looked. My own table on the 7 crops (full size): g00 take ok, g01 carry ok, g02 hands change ok, g03 ok, g04 carry ok,
  g05 set down ok, g06 let go ok (the fist opening on the bail). grips.json ends set down, let go.
- second hands fix (the judge on the fixture above: 6 of 7 crops ok; g02 the taker's glove round the giver's mitten, and a note
  that names fists, so it blocks: seen edge-on, the near leg of the bail ran up over the front of each fist). Fixture: the lamp
  stands with its bail in the plane facing the lens (the bar now runs into each fist from both sides); at the handover B's fist
  takes the bail 4.5 cm beside A's mitten. My table on the 7 crops (full size): all ok.
- third hands fix (the judge on the fixture above: all 7 crops ok; one blocking finding: at 3.9 s the bail's far leg went into
  the fireman's body, the lamp carried 0.27 m out from the chest; and a colour/handle note promoted because "carrying handle"
  matched the hand words: the director's hand words now leave "carrying handle" alone). Fixture: both holders carry the lamp
  0.40 m out and 0.14 m to the side. My table on the 7 crops (full size): all ok, both bail legs clear of the body.
- fourth hands fix (the judge's own verdict on the fixture above: pass, all 7 crops ok; two notes promoted by hand words: the two
  fists overlap at the bail's apex at the handover, and the set-down point at the crate's edge; a third, on the turntable, was
  promoted only because the model is a "hand lamp": a model-step note now blocks only when it points at a grip crop). Fixture:
  B takes the bail on its shoulder, 6.5 cm along and 4 cm down from A's mitten; the lamp is set down 0.2 m inside the crate's
  edge. My table on the 7 crops (full size): all ok.
- after the rebase on 1f3 (new stagecheck rules hand-in-surface, take-jump, hand-snap, hand-absent): the lamp mode failed
  hand-in-surface (A's hand at rest hung 8 cm into crate 1, which stood under A's side). Fixture: crate 1 at 1f3's place
  (0.6 m) for the library modes too. Stagecheck pass under the 1f3 rules; my table on the 7 crops (full size): all ok
  (the same moments and holds as above; only the crate moved).
- after the second rebase on 1f3 (rules hand-on-near-face and a stricter hand-absent): the lamp mode passes stagecheck; the
  re-run gave the same 7 moments and grips.json, and crops that differ from the judged ones only by render noise (max 13/255
  per channel; 11 pixels on the bail in g02). The judged crops stay the hands proof (the pass is stamped with their bytes).
## r8 (1g2: rebuilt to MODEL_STANDARD.md; model_lib.py round: t0-t7 + opencheck)
- defects of r7 against the standard: the drum was a solid cylinder, the back door a plate laid on it, the shade a disc behind the lens.
- changed: a tin wall with a real door and lens opening, the door a group on its hinge, inside the oil reservoir, wick tube, winder,
  wick, flame and the turning red / green / clear shade. First sheet: the edge of the pane showed through the lens, the flame was a
  faceted spike, unlit it left a brown cone on the wick, opencheck found the back of a face on the shade's frame.
## r9 (model_lib.py round: t0-t7 + opencheck)
- defects: from far to the side the green pane's edge still shows as a thin line through the lens (right: the shade has three panes).
- changed: a lens tube between glass and shade, a smooth flame that is gone when the lamp is out, the frame two-sided. Spec check
  ok: 0.218 x 0.459 x 0.19 m, 11,632 triangles. opencheck pass; the planted empty, centre, gap and stuck fail.
## r10 (every opening part works; model_lib.py round: t0-t7 + opencheck + walkcheck)
- defects of r9 against the hard rule (MODEL_STANDARD.md section 0): only the door and the shade moved; the winder, the filler cap and the
  knob that turns the shade were fixed or missing.
- changed: winder, filler cap and shade knob each on a pivot with motion, limits and source. Seen on the 8 stills: door opens on its two
  hinges, burner, winder and filler inside, red pane behind the lens, flame lit. At t4 the edge of the green pane shows left of the red
  one: the shade really has three panes and the lens looks past the frame from the side; left as it is.
- spec check ok: 0.218 x 0.459 x 0.19 m, 12,756 triangles, 5 parts at work.
## r11 (the director's door test on the shut/open pairs from one camera; model_lib.py round: t0-t7 + opencheck + walkcheck)
- defect (the judge on the filler cap's pair): open, the cap swung out behind the edge of the doorway, so it looked as if it had vanished.
- changed: its hinge sits on the burner's side; the open cap stands up beside the neck in full view. Spec check ok.
