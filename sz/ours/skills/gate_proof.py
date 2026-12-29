"""What do the free keys really give today? Every provider's own list through the runner's eyes (free_run.py), a one-word question to each model it would use, then one long answer from the best of each
provider. Prints names, codes and seconds, never a key.   python sz/ours/skills/gate_proof.py      (FREE_KEYS in the environment; in CI: .github/workflows/skill-proof.yml, "gate")"""
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "src"))
import free_run as F

p = F.Models({}, time.time() + 3000, lambda: None)
print("GATE list", {e.get("who"): sum(n == i for n, _ in p.there.values()) for i, e in enumerate(p.ends)}, flush=True)
best, small = p.order("write", False, 0)
yes = [m for m in [*best, *small] if p.try_one(m, "small", "Answer with the one word OK.", [], False, "word")]
print("GATE yes", yes, flush=True)
seen = set()
for m in [m for m in yes if m in best]:
    if (n := p.there[m][0]) not in seen and len(seen) < 4:
        t = time.time()
        got = p.try_one(m, "write", "Write a story of about 4000 words about a chai seller who finds a watch. Think it through first. Send the whole story.", [], False, "long")
        print("GATE long", m, f"{len(got[0])} letters, {'cut off' if got[1] else 'whole'}" if got else "no", f"{time.time() - t:.0f} s", flush=True)
        seen |= {n} if got else set()
print("GATE book", p.st.get("book"))
