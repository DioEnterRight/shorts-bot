// kitchen.js: indoors, for what stands on a floor or a table: the pack's kitchen (sets/kitchen.js). at = [x, y, z] of its frame: room x -3.5..3.5, z -1.7..1.7;
// the floor is y 0, the table's top y .74 over x 2.3..3.1, z .86..1.64. The open side is -x.
// The table is laid: plates of 25 cm at 2.52, 1.22 and 2.84, 1.04, mugs at 2.92, 1.4 and 2.6, 1.46. What is wider than about 20 cm stands on the floor.
export async function build(ctx) {
  ctx.setRange(.03, 60); const kit = await (await import('../sets/kitchen.js')).build(ctx); kit.state();
  return { stand: (x, y, z) => ({ p: kit.at(x, y, z) }), light() {} };   // the kitchen's own sun and shadow window
}
