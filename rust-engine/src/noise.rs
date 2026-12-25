//! The sky's only texture: seamless noise, made once at startup.
//!
//! R cumulus height, Perlin and inverted Worley. G billow detail. B a slow field whose zero line draws the aurora's
//! curtains and whose body is the high cloud. A the blurred height, so R - A tells crests from hollows in one read.

use crate::{Shared, LUT_SIDE};

const CELLS: usize = 64;
/// Lattice of random values for one layer, wrapped at `f` cells.
fn hash(x: i32, y: i32, seed: u32) -> u32 {
    let mut h = (x as u32).wrapping_mul(0x9E37_79B1) ^ (y as u32).wrapping_mul(0x85EB_CA77) ^ seed.wrapping_mul(0xC2B2_AE3D);
    h = (h ^ (h >> 15)).wrapping_mul(0x2C1B_3C6D);
    h = (h ^ (h >> 12)).wrapping_mul(0x297A_2D39);
    h ^ (h >> 15)
}
fn unit(h: u32) -> f32 {
    (h & 0xFFFF) as f32 / 65535.0
}

static LATTICE: Shared<[[f32; 2]; CELLS * CELLS]> = Shared::new([[0.0; 2]; CELLS * CELLS]);
static WORK: Shared<[[f32; LUT_SIDE * LUT_SIDE]; 4]> = Shared::new([[0.0; LUT_SIDE * LUT_SIDE]; 4]);

/// Adds tileable gradient noise with `f` cells across to `out`. `warp` shifts the sample point, in cells.
fn perlin(out: &mut [f32], size: usize, f: usize, seed: u32, gain: f32, warp: Option<(&[f32], &[f32], f32)>) {
    let grid = LATTICE.get();
    for y in 0..f {
        for x in 0..f {
            let (s, c) = (unit(hash(x as i32, y as i32, seed)) * core::f32::consts::TAU).sin_cos();
            grid[y * f + x] = [c, s];
        }
    }
    let step = f as f32 / size as f32;
    for y in 0..size {
        for x in 0..size {
            let i = y * size + x;
            let (mut px, mut py) = (x as f32 * step, y as f32 * step);
            if let Some((wx, wy, k)) = warp {
                px += wx[i] * k;
                py += wy[i] * k;
            }
            let (cx, cy) = (px.floor(), py.floor());
            let (fx, fy) = (px - cx, py - cy);
            let wrap = |v: f32| (v as i32).rem_euclid(f as i32) as usize;
            let (x0, y0, x1, y1) = (wrap(cx), wrap(cy), wrap(cx + 1.0), wrap(cy + 1.0));
            let at = |gx: usize, gy: usize, dx: f32, dy: f32| {
                let g = grid[gy * f + gx];
                g[0] * dx + g[1] * dy
            };
            let ease = |t: f32| t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
            let (u, v) = (ease(fx), ease(fy));
            let top = at(x0, y0, fx, fy) * (1.0 - u) + at(x1, y0, fx - 1.0, fy) * u;
            let low = at(x0, y1, fx, fy - 1.0) * (1.0 - u) + at(x1, y1, fx - 1.0, fy - 1.0) * u;
            out[i] += (top * (1.0 - v) + low * v) * gain;
        }
    }
}

/// Adds inverted cell noise: round tops with creases between them, the shape of a cauliflower cloud.
fn worley(out: &mut [f32], size: usize, f: usize, seed: u32, gain: f32) {
    let grid = LATTICE.get();
    for y in 0..f {
        for x in 0..f {
            let h = hash(x as i32, y as i32, seed);
            grid[y * f + x] = [unit(h), unit(h >> 16)];
        }
    }
    let step = f as f32 / size as f32;
    for y in 0..size {
        let py = y as f32 * step;
        let cy = py as usize;
        for x in 0..size {
            let px = x as f32 * step;
            let cx = px as usize;
            let mut best = 9.0f32;
            for oy in 0..3 {
                let row = (cy + oy + f - 1) % f * f;
                let dy = cy as f32 + oy as f32 - 1.0 - py;
                for ox in 0..3 {
                    let g = grid[row + (cx + ox + f - 1) % f];
                    let (vx, vy) = (cx as f32 + ox as f32 - 1.0 - px + g[0], dy + g[1]);
                    best = best.min(vx * vx + vy * vy);
                }
            }
            out[y * size + x] += (1.0 - best.min(1.0).sqrt()) * gain;
        }
    }
}

/// Three wrapped box blurs in each direction, close to a Gaussian.
fn blur(src: &[f32], out: &mut [f32], tmp: &mut [f32], size: usize, r: usize) {
    out.copy_from_slice(src);
    let norm = 1.0 / (2 * r + 1) as f32;
    for _ in 0..3 {
        for along_x in [true, false] {
            tmp.copy_from_slice(out);
            let at = |line: usize, k: usize| if along_x { line * size + k % size } else { k % size * size + line };
            for line in 0..size {
                let mut sum: f32 = (0..=2 * r).map(|k| tmp[at(line, k + size - r)]).sum();
                for k in 0..size {
                    out[at(line, k)] = sum * norm;
                    sum += tmp[at(line, k + r + 1)] - tmp[at(line, k + size - r)];
                }
            }
        }
    }
}

/// Stretches a field so its values fill 0..1.
fn normalize(a: &mut [f32]) {
    let (lo, hi) = a.iter().fold((f32::MAX, f32::MIN), |(l, h), &v| (l.min(v), h.max(v)));
    let k = 1.0 / (hi - lo).max(1e-6);
    a.iter_mut().for_each(|v| *v = (*v - lo) * k);
}

/// Fills `out` with `size` × `size` RGBA8. Returns the size, or 0 when it is not supported.
///
/// # Safety
/// `out` must point at `size * size * 4` writable bytes, such as the sky buffer.
#[no_mangle]
pub unsafe extern "C" fn generate_sky_lut(size: usize, out: *mut u8) -> usize {
    if !(16..=LUT_SIDE).contains(&size) {
        return 0;
    }
    let out = core::slice::from_raw_parts_mut(out, size * size * 4);
    let n = size * size;
    let [r, g, b, a] = WORK.get();
    let (r, g, b, a) = (&mut r[..n], &mut g[..n], &mut b[..n], &mut a[..n]);

    // B first: it borrows R and G as warp fields.
    r.fill(0.0);
    g.fill(0.0);
    b.fill(0.0);
    perlin(r, size, 3, 31, 1.0, None);
    perlin(g, size, 3, 57, 1.0, None);
    perlin(b, size, 4, 11, 1.0, Some((r, g, 1.5)));
    perlin(b, size, 9, 83, 0.22, Some((g, r, 1.2)));

    r.fill(0.0);
    for (i, (f, k)) in [(4, 0.62), (8, 0.30), (16, 0.15), (32, 0.07)].into_iter().enumerate() {
        perlin(r, size, f, 101 + i as u32, k, None);
    }
    for (i, (f, k)) in [(5, 0.46), (11, 0.24), (23, 0.10)].into_iter().enumerate() {
        worley(r, size, f, 201 + i as u32, k);
    }
    normalize(r);
    g.fill(0.0);
    for (i, (f, k)) in [(13, 0.5), (27, 0.32), (55, 0.18)].into_iter().enumerate() {
        worley(g, size, f, 301 + i as u32, k);
    }
    normalize(g);

    let quantize = |v: f32| (v.clamp(0.0, 1.0) * 255.0 + 0.5) as u8;
    for (px, ((&r, &g), &b)) in out.chunks_exact_mut(4).zip(r.iter().zip(g.iter()).zip(b.iter())) {
        // Steeper around zero: that is where the curtains are drawn, and eight bits have to carry them.
        (px[0], px[1], px[2]) = (quantize(r), quantize(g), quantize(0.5 + b * 1.25));
    }
    blur(r, a, b, size, size / 20);
    for (px, &a) in out.chunks_exact_mut(4).zip(a.iter()) {
        px[3] = quantize(a);
    }
    size
}
