/** Explicit finite-difference solution of diffusion to a planar electrode with Nernstian kinetics. Dimensionless: a shape study, never a stand-in for
 *  measured data. Returns potential (-1 to 1) and current (-1 to 1) along one cycle. */
export function cycle(steps = 900): [number, number][] {
  const lambda = 0.45, reach = 11, L = Math.ceil(6 * Math.sqrt(lambda * steps)), half = steps / 2, out: [number, number][] = [];
  let ox = new Array<number>(L).fill(0), red = new Array<number>(L).fill(1);
  for (let k = 0; k <= steps; k++) {
    const theta = k <= half ? -reach + (2 * reach * k) / half : reach - (2 * reach * (k - half)) / half, o = ox.slice(), r = red.slice();
    for (let j = 1; j < L - 1; j++) { o[j] = ox[j] + lambda * (ox[j + 1] - 2 * ox[j] + ox[j - 1]); r[j] = red[j] + lambda * (red[j + 1] - 2 * red[j] + red[j - 1]); }
    const ratio = Math.exp(theta), sum = o[1] + r[1]; r[0] = sum / (1 + ratio); o[0] = sum - r[0];
    out.push([theta / reach, r[1] - r[0]]); ox = o; red = r;
  }
  const peak = Math.max(...out.map((c) => Math.abs(c[1])));
  return out.map(([t, i]) => [t, i / peak]);
}
