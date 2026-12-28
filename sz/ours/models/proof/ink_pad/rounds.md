# ink_pad: rounds

## Brief
Story: The clerk inks the stamp on it in the first frame. (film 'Crash at Crush', US 1896).
73 x 48 mm over the cover, 17 mm high shut (real size; a film draws it 1.4x). Tin, felt under cloth. The cover turns on its hinge. Camera: close, over the counter, the pad and the cover standing behind.

Sources opened (27 December 2026):
- https://patents.google.com/patent/US424424A/en (opened): 1890, felt pad under muslin, sheet-metal cover, preferably hinged
- https://patents.google.com/patent/US676752A/en (opened): 1901, describes the earlier metal cases with edges crimped inward and wooden blocks with a hinged metal cover

Assumed: [A] all sizes, colours, the gilt lines, the opening angle 109 degrees.


## r1
- sheet: r1/sheet.jpg (GitHub run 52140223244)
- defects: the cover's lining reads as cream paper strewn with petals; a speckled band down its left side (shadow of the shallow skirt).
- repairs: bare darker tin with a few soft violet prints where it shuts over the pad; the lining takes no shadow.

## r2
- sheet: r2/sheet.jpg (GitHub run 52159265398)
- defects: the lining still glares cream in the front view and its violet spots read as flowers.
- repairs: much darker tin with fine scratches, no spots.

## r4
- sheet: r4/sheet.jpg (GitHub run 52189835986)
- defects: in two looks the case is cut by the edge of the picture.
- change since r3: the hinge stands 0.7 mm further back, so the cover no longer passes through the case (opencheck "no clip" passes).

## Open: not saved
- opencheck "inside" fails (door/rough, run 52189835986): it asks for 2 inside parts at 2 depths, and its depth steps are about 2 cm. A stamp pad has no depth: US patent 676,752 says the box is of less height than the pad, which stands above it. The geometry is not bent and the hinged cover is not declared as a "turn" to get past the rule. It needs a rule for shallow lids in opencheck.
