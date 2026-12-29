#!/usr/bin/env python3
"""Exact (rational) verification of the analytical counterexample, stdlib only.

Domain Omega=[-1,1]^2; z1=x+y-1/5; z2(t)=x+(1-t)/2*y-9/10, t in [0,1]
(continuous zeroing of the y->z2 weight 1/2 -> 0).
Claims checked exactly with fractions.Fraction:
  intersection y(t)=-7/(5(1+t)) [= -1.4/(1+t)], x(t)=1/5+7/(5(1+t));
  t=0: (8/5,-7/5) outside, 3 full-dimensional cells, adjacency P3 (2 edges);
  t=3/4: intersection (1,-4/5) on the boundary (critical point);
  t=1: (9/10,-7/10) inside, 4 cells, adjacency C4 (4 edges).
Cell feasibility/area and shared-facet adjacency are computed by exact
polygon clipping, not sampling.
"""
from fractions import Fraction as F
from itertools import product

def clip(poly, a, b, c):
    """Keep {a x + b y <= c} (exact Sutherland-Hodgman)."""
    out = []
    for i in range(len(poly)):
        p, q = poly[i - 1], poly[i]
        dp, dq = a * p[0] + b * p[1] - c, a * q[0] + b * q[1] - c
        if dq <= 0:
            if dp > 0:
                s = dp / (dp - dq)
                out.append((p[0] + s * (q[0] - p[0]), p[1] + s * (q[1] - p[1])))
            out.append(q)
        elif dp <= 0:
            s = dp / (dp - dq)
            out.append((p[0] + s * (q[0] - p[0]), p[1] + s * (q[1] - p[1])))
    return out

def area(poly):
    return abs(sum(poly[i-1][0]*poly[i][1] - poly[i][0]*poly[i-1][1]
                   for i in range(len(poly)))) / 2 if len(poly) >= 3 else F(0)

def cells(t):
    # half-planes: sign s_i means s_i * z_i >= 0  <=>  -s_i*z_i <= 0
    lines = [(F(1), F(1), F(1, 5)), (F(1), (1 - t) / 2, F(9, 10))]  # z_i = a x + b y - c
    square = [(F(-1), F(-1)), (F(1), F(-1)), (F(1), F(1)), (F(-1), F(1))]
    feas = {}
    for s in product([1, -1], repeat=2):
        poly = square
        for (a, b, c), si in zip(lines, s):
            poly = clip(poly, -si * a, -si * b, -si * c)
        if area(poly) > 0:
            feas[s] = poly
    # adjacency: patterns differing in one sign whose closures share a segment
    # (intersection polygon of the two closures has >=2 distinct vertices on z_i=0)
    edges = []
    keys = sorted(feas)
    for i, s in enumerate(keys):
        for u in keys[i+1:]:
            diff = [k for k in range(2) if s[k] != u[k]]
            if len(diff) != 1:
                continue
            k = diff[0]; a, b, c = lines[k]
            seg = clip(feas[s], a, b, c)
            seg = clip(seg, -a, -b, -c)
            if len(set(seg)) >= 2:
                edges.append((s, u))
    return feas, edges

def inter(t):
    y = F(-7, 5) / (1 + t)
    return (F(1, 5) - y, y)

for t in [F(0), F(1, 2), F(3, 4), F(1)]:
    x, y = inter(t)
    # verify on both zero lines exactly
    assert x + y - F(1, 5) == 0 and x + (1 - t) / 2 * y - F(9, 10) == 0
    feas, edges = cells(t)
    print(f"t={t} ({float(t)}): intersection=({x}, {y}) cells={len(feas)} "
          f"patterns={sorted(feas)} adjacency_edges={len(edges)} {edges}")

assert inter(F(0)) == (F(8, 5), F(-7, 5))
assert inter(F(3, 4)) == (F(1), F(-4, 5))          # critical point t=0.75 on boundary x=1
assert inter(F(1)) == (F(9, 10), F(-7, 10))
f0, e0 = cells(F(0)); f1, e1 = cells(F(1)); fh, _ = cells(F(1, 2))
assert len(f0) == 3 and len(e0) == 2 and (-1, 1) not in f0   # P3
assert len(fh) == 3                                          # still 3 before t=3/4
assert len(f1) == 4 and len(e1) == 4                         # C4
print("OK: 3 cells/P3 at t=0, critical t=3/4=0.75 at (1,-4/5), 4 cells/C4 at t=1.")
