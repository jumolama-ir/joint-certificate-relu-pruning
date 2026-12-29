#!/usr/bin/env python3
"""Exact verification of the Appendix A.9 midway-flip counterexample.

Omega = [-1,1]^2, h = ReLU(w*x1), s = ReLU(x2+2),
z = 4h - 8*ReLU(h-2) + 200s - 407, w: 3 -> 5 (w(t) = 3 + 2t).
Checks, in exact rational arithmetic (stdlib only):
  * logit at designated point (1/2, 0) is -1, +1, -1 at t = 0, 1/2, 1;
  * three full-dimensional cells with the same labels / adjacency for all t;
  * original logit range [-207, 201] (width 408);
  * max global output difference |z_{w=5} - z_{w=3}| = 8 (at x1 = 1),
    i.e. 8/408 = 1.96...% of the original range.
"""
from fractions import Fraction as F

def relu(x):
    return max(F(0), x)

def z(w, x1, x2):
    h = relu(w * x1)
    s = relu(x2 + 2)
    return 4 * h - 8 * relu(h - 2) + 200 * s - 407

# 1) designated point values
vals = []
for t in (F(0), F(1, 2), F(1)):
    w = 3 + 2 * t
    vals.append(z(w, F(1, 2), F(0)))
assert vals == [F(-1), F(1), F(-1)], vals
print("designated point (1/2,0): z =", [str(v) for v in vals], "at t = 0, 1/2, 1")

# 2) cells: s always active (x2+2 > 0 on Omega); strips split by x1=0 and
#    x1=2/w in [2/5, 2/3]; labels of (h, s, ReLU(h-2)) constant in t.
for t in (F(0), F(1, 4), F(1, 2), F(3, 4), F(1)):
    w = 3 + 2 * t
    assert F(2, 5) <= 2 / w <= F(2, 3)
    samples = [F(-1, 2), F(1, 5), F(1)]  # one point in each strip
    labels = []
    for x1 in samples:
        h_pre, s_pre = w * x1, F(2)  # x2 = 0
        h = relu(h_pre)
        labels.append(tuple(1 if v > 0 else -1 for v in (h_pre, s_pre, h - 2)))
    assert labels == [(-1, 1, -1), (1, 1, -1), (1, 1, 1)], (t, labels)
print("cells: 3 strips, labels (-,+,-),(+,+,-),(+,+,+) for all sampled t; graph = P3")

# 3) original range at w=3: phi(h)=4h-8*ReLU(h-2) in [0,8] for h in [0,3]
#    (piecewise linear, breakpoints h=0,2,3); 200s in [200,600].
phi = [4 * h - 8 * relu(h - 2) for h in (F(0), F(2), F(3))]
lo, hi = min(phi) + 200 - 407, max(phi) + 600 - 407
assert (lo, hi, hi - lo) == (F(-207), F(201), F(408)), (lo, hi)
print("original logit range: [%s, %s], width %s" % (lo, hi, hi - lo))

# 4) max |z_{w=5} - z_{w=3}| over Omega: s cancels; difference is piecewise
#    linear in x1 with breakpoints x1 = 0, 2/5, 2/3, 1 (endpoints included),
#    so the maximum of the absolute value is attained at a breakpoint.
pts = [F(-1), F(0), F(2, 5), F(2, 3), F(1)]
diffs = {p: z(F(5), p, F(0)) - z(F(3), p, F(0)) for p in pts}
peak = max(abs(d) for d in diffs.values())
assert peak == 8 and abs(diffs[F(1)]) == 8, diffs
print("max global output difference: %s at x1=1; 8/408 = %.4f%% of original range"
      % (peak, float(F(8, 408) * 100)))
print("OK: endpoints retain class/margin, class flips midway, peak 1.96% < 10% budget")
