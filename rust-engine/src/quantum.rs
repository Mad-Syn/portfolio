//! Quantum transport through a MoS₂ 1T/2H/1T ribbon.
//!
//! Each edge channel is a Fabry–Pérot cavity between the two interfaces, T = 1 / (1 + F sin²(k(E)·L + φ)) with
//! F = 4(1 - D)/D². k(E) comes from the thesis ribbon bands; D and φ are fitted to the Kwant points. The bulk 2H
//! valence subbands are textbook barriers.

use crate::{input, Shared};

const WIDTHS: usize = 3;
const CHANNELS: usize = 5;
const BULKS: usize = 3;
const POINTS: usize = 128;

#[derive(Clone, Copy)]
struct Channel {
    first: f64,
    len: usize,
    open: f64,
    phase: f64,
    k: [f64; POINTS],
    v: [f64; POINTS],
}
#[derive(Clone, Copy)]
struct Ribbon {
    bulks: usize,
    channels: usize,
    bulk: [f64; BULKS],
    channel: [Channel; CHANNELS],
}
struct Model {
    cell_nm: f64,
    e0: f64,
    de: f64,
    ribbon: [Ribbon; WIDTHS],
}

const CHANNEL: Channel = Channel { first: 0.0, len: 0, open: 0.0, phase: 0.0, k: [0.0; POINTS], v: [0.0; POINTS] };
const RIBBON: Ribbon = Ribbon { bulks: 0, channels: 0, bulk: [0.0; BULKS], channel: [CHANNEL; CHANNELS] };
static MODEL: Shared<Model> = Shared::new(Model { cell_nm: 0.0, e0: 0.0, de: 0.0, ribbon: [RIBBON; WIDTHS] });

#[no_mangle]
pub extern "C" fn quantum_setup(cell_nm: f64, e0: f64, de: f64) {
    let m = MODEL.get();
    (m.cell_nm, m.e0, m.de) = (cell_nm, e0, de);
}

/// Copies one ribbon out of the input buffer: the bulk band tops, then per channel its first index, length, D, φ, k and v.
/// Returns how many numbers it read, or 0 when the shape does not fit.
#[no_mangle]
pub extern "C" fn quantum_load_ribbon(width: usize, bulks: usize, channels: usize) -> usize {
    if width >= WIDTHS || bulks > BULKS || channels > CHANNELS {
        return 0;
    }
    let data = input();
    let ribbon = &mut MODEL.get().ribbon[width];
    (ribbon.bulks, ribbon.channels) = (bulks, channels);
    ribbon.bulk[..bulks].copy_from_slice(&data[..bulks]);
    let mut at = bulks;
    for channel in &mut ribbon.channel[..channels] {
        let len = data[at + 1] as usize;
        if len > POINTS || at + 4 + 2 * len > data.len() {
            return 0;
        }
        (channel.first, channel.len, channel.open, channel.phase) = (data[at], len, data[at + 2], data[at + 3]);
        at += 4;
        channel.k[..len].copy_from_slice(&data[at..at + len]);
        channel.v[..len].copy_from_slice(&data[at + len..at + 2 * len]);
        at += 2 * len;
    }
    at
}

/// Transmission of one edge channel at grid position `x`, or None outside its band.
fn edge(c: &Channel, x: f64, cells: f64) -> Option<f64> {
    let at = x - c.first;
    let j = (at + 1e-9).floor();
    let f = (at - j).max(0.0);
    let between = f > 1e-6;
    if j < 0.0 || j as usize + usize::from(between) >= c.len {
        return None;
    }
    let j = j as usize;
    let mix = |a: &[f64; POINTS]| if between { a[j] + (a[j + 1] - a[j]) * f } else { a[j] };
    let v = mix(&c.v).max(0.0);
    let d = (c.open * v / (v + 0.004)).max(1e-3);
    let s = (mix(&c.k) * cells + c.phase).sin();
    Some(1.0 / (1.0 + 4.0 * (1.0 - d) / (d * d) * s * s))
}

/// Bulk valence subband: decays as sinh² while closed, rings as sin² once open.
fn bulk(top: f64, e: f64, nm: f64) -> f64 {
    const V: f64 = 0.4;
    let u = top - e;
    let kinetic = u + V;
    if kinetic <= 0.0 {
        return 0.0;
    }
    let depth = u.abs().max(1e-7);
    let reach = 5.1232 * (0.55 * depth).sqrt() * nm;
    let s = if u >= 0.0 { reach.sin() } else { reach.min(40.0).sinh() };
    1.0 / (1.0 + V * V * s * s / (4.0 * kinetic * depth))
}

/// Transmission and regime: 0 gap, 1 resonance, 2 metal.
fn solve(width: usize, cells: f64, e: f64) -> (f64, u32) {
    let m = MODEL.get();
    let r = &m.ribbon[width.min(WIDTHS - 1)];
    let x = (e - m.e0) / m.de;
    let (mut t, mut open, mut last) = (0.0, 0u32, false);
    for c in &r.channel[..r.channels] {
        let part = edge(c, x, cells);
        last = part.is_some();
        if let Some(part) = part {
            t += part;
            open += 1;
        }
    }
    let best = t;
    let tops = &r.bulk[..r.bulks];
    for &top in tops {
        t += bulk(top, e, cells * m.cell_nm);
    }
    // The last channel is the conduction band edge; above it, or below a valence top, the bulk itself conducts.
    let regime = if last || tops.iter().any(|&top| e < top) {
        2
    } else {
        u32::from(open > 0 && best / f64::from(open) > 0.93)
    };
    (t, regime)
}

/// One device, one energy. T never reaches 16, so the regime rides along as a multiple of 16.
#[no_mangle]
pub extern "C" fn quantum_solve_point(width: usize, cells: f64, energy: f64) -> f64 {
    let (t, regime) = solve(width, cells, energy);
    f64::from(regime) * 16.0 + t
}

/// A whole T(E) spectrum into `out`.
///
/// # Safety
/// `out` must point at `steps` writable f32 values, such as the sweep buffer.
#[no_mangle]
pub unsafe extern "C" fn quantum_sweep(width: usize, cells: f64, e_min: f64, e_max: f64, steps: usize, out: *mut f32) {
    let out = core::slice::from_raw_parts_mut(out, steps);
    let step = (e_max - e_min) / (steps.max(2) - 1) as f64;
    for (i, slot) in out.iter_mut().enumerate() {
        *slot = solve(width, cells, e_min + step * i as f64).0 as f32;
    }
}
