"""Cut and flatten a mesh with xatlas: unwrap.py mesh.bin out.bin size. Mesh: int32 vertices, int32 triangles, positions, normals, indices."""
import sys
import numpy as np, xatlas
raw = open(sys.argv[1], "rb").read(); n, m = np.frombuffer(raw, np.int32, 2)
p = np.frombuffer(raw, np.float32, n * 3, 8).reshape(-1, 3); q = np.frombuffer(raw, np.float32, n * 3, 8 + n * 12).reshape(-1, 3)
f = np.frombuffer(raw, np.uint32, m * 3, 8 + n * 24).reshape(-1, 3)
size = int(sys.argv[3]); atlas = xatlas.Atlas(); atlas.add_mesh(p, f, q)
chart = xatlas.ChartOptions(); chart.max_iterations = 3; chart.normal_deviation_weight = 1.2; chart.max_cost = 6.0; chart.normal_seam_weight = 0.5; chart.straightness_weight = 4.0
pack = xatlas.PackOptions(); pack.resolution = size; pack.padding = max(4, size // 256); pack.bilinear = True; pack.rotate_charts = True; pack.create_image = False
atlas.generate(chart, pack); mapping, index, uv = atlas[0]
print(f"{atlas.chart_count} charts, {atlas.utilization * 100:.0f} % used, {atlas.width} x {atlas.height}")
with open(sys.argv[2], "wb") as out:
    np.array([len(mapping), len(index)], np.int32).tofile(out); mapping.astype(np.uint32).tofile(out); index.astype(np.uint32).tofile(out); uv.astype(np.float32).tofile(out)
