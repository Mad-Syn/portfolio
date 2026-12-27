"""src/data/thesis.generated.json: the numbers of the thesis that the site draws. Reads the results, never writes there.

    blender --background --python scripts/sync_thesis.py -- <.../MoS2_Kwant/results>        (Blender only for its numpy)

Every geometry's conductance at the Fermi energy, the current-voltage curves of the widest ribbon, and the local density of states on every
site of the n = 10, L = 24 device, the only one whose states were kept.
"""
import csv
import json
import os
import sys

import numpy as np

SRC = sys.argv[sys.argv.index("--") + 1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "data", "thesis.generated.json")
table = os.path.join(SRC, "analysis", "device_matrix_20261029")
rows = list(csv.DictReader(open(os.path.join(table, "device_matrix.csv"))))
matrix = [dict(n=int(r["n"]), L=int(r["length_cells"]), w=round(float(r["width_nm"]), 2), l=round(float(r["length_nm"]), 2), T=round(float(r["T_EF"]), 4), G=round(float(r["G_EF_uS"]), 3), I80=round(float(r["I80_uA"]), 3)) for r in rows]
iv = {}
for r in csv.DictReader(open(os.path.join(table, "iv_family.csv"))):
    n, length = r["case_id"][1:].split("_L")
    iv.setdefault(n, {}).setdefault(length, []).append([round(float(r["voltage_V"]) * 1000), round(float(r["I25_uA"]), 4)])
iv = {n: {length: sorted(c) for length, c in by.items()} for n, by in iv.items() if n == "12"}
run = os.path.join(SRC, "notebook03_hpc", "run_562417", "arrays")
ldos, graph = np.load(os.path.join(run, "ldos_fermi.npz"))["ldos"], np.load(os.path.join(run, "device_graph.npz"))
xy, orbitals, region = graph["site_xy_A"], graph["norbs"], graph["region_code"]
mid = (xy.max(0) + xy.min(0)) / 2
top = np.quantile(ldos, 0.985)
print("sites", len(xy), "span", np.ptp(xy, axis=0), "orbitals", np.unique(orbitals, return_counts=True), "regions", np.unique(region, return_counts=True), "ldos", ldos.min(), np.median(ldos), top, ldos.max())
for code in np.unique(region):
    r = region == code
    y = np.abs(xy[r, 1] - mid[1]) / (np.ptp(xy[:, 1]) / 2)
    print("region", code, "x", xy[r, 0].min().round(1), xy[r, 0].max().round(1), "edge share", round(float(ldos[r][y > 0.8].sum() / ldos[r].sum()), 3))
# Atoms on top of each other in the picture from above (the two sulfur layers) keep both values.
sites = [[round(float(x - mid[0]) * 10), round(float(y - mid[1]) * 10), int(o), int(c), round(float(min(1, v / top)) * 99)] for (x, y), o, c, v in zip(xy, orbitals, region, ldos)]
json.dump(dict(matrix=matrix, iv=iv, sites=sites), open(OUT, "w"), separators=(",", ":"))
print("BYTES", os.path.getsize(OUT), "geometries", len(matrix), sorted((m["n"], m["L"], m["G"]) for m in matrix))
