//! The exhibition rail: scroll, drag, fling, magnetic slots and the transform of every project plate.

use crate::{damp, lerp, smooth, Shared};

pub const PANELS: usize = 9;
const N: f32 = PANELS as f32;

#[derive(Clone, Copy)]
struct Panel {
    slot: f32,
    fit: f32,
    lift: f32,
}
struct Orbit {
    /// Fractional slot that faces the camera. Unbounded, so the rail wraps both ways.
    position: f32,
    speed: f32,
    /// What the hand adds on top of the scroll.
    offset: f32,
    velocity: f32,
    held_from: f32,
    idle: f32,
    reveal: f32,
    scroll: f32,
    panel: [Panel; PANELS],
}
const PANEL: Panel = Panel { slot: 0.0, fit: 1.0, lift: 0.0 };
static ORBIT: Shared<Orbit> = Shared::new(Orbit { position: 0.0, speed: 0.0, offset: 0.0, velocity: 0.0, held_from: 0.0, idle: 0.0, reveal: 1.0, scroll: 0.0, panel: [PANEL; PANELS] });

/// Signed distance from the front in slots, the short way round.
fn away(slot: f32, position: f32) -> f32 {
    (slot - position + N / 2.0).rem_euclid(N) - N / 2.0
}

#[no_mangle]
pub extern "C" fn orbit_set_panel(i: usize, slot: f32, fit: f32) {
    if let Some(p) = ORBIT.get().panel.get_mut(i) {
        (p.slot, p.fit) = (slot, fit);
    }
}
/// Puts slot 0 in front at once, wherever the scroll is.
#[no_mangle]
pub extern "C" fn orbit_home(scroll: f32) {
    let o = ORBIT.get();
    (o.offset, o.position, o.speed, o.velocity) = (-scroll, 0.0, 0.0, 0.0);
}
#[no_mangle]
pub extern "C" fn orbit_reveal(v: f32) {
    ORBIT.get().reveal = v;
}
#[no_mangle]
pub extern "C" fn orbit_grab() {
    let o = ORBIT.get();
    (o.held_from, o.velocity) = (o.offset, 0.0);
}
#[no_mangle]
pub extern "C" fn orbit_drag(by: f32) {
    let o = ORBIT.get();
    (o.offset, o.idle) = (o.held_from + by, 0.0);
}
#[no_mangle]
pub extern "C" fn orbit_fling(velocity: f32) {
    ORBIT.get().velocity = velocity.clamp(-9.0, 9.0);
}
#[no_mangle]
pub extern "C" fn orbit_push(by: f32) {
    let o = ORBIT.get();
    o.offset += by;
    o.idle = 0.0;
}
/// Moves a whole number of slots from the nearest one.
#[no_mangle]
pub extern "C" fn orbit_nudge(by: f32) {
    let o = ORBIT.get();
    (o.offset, o.velocity) = ((o.offset + o.scroll).round() + by - o.scroll, 0.0);
}
#[no_mangle]
pub extern "C" fn orbit_position() -> f32 {
    ORBIT.get().position
}
#[no_mangle]
pub extern "C" fn orbit_away(i: usize) -> f32 {
    let o = ORBIT.get();
    o.panel.get(i).map_or(0.0, |p| away(p.slot, o.position))
}

/// Advances the rail and writes x, y, z, rotX, rotY, opacity, rim opacity and visibility for each plate.
///
/// `first` is the distance from the middle to the neighbouring plate, `next` the distance to the ones after it. Neighbours
/// step back by `recede` and turn by `yaw` radians towards the viewer, like pictures on the side walls of a gallery.
///
/// # Safety
/// `out` must point at `PANELS * 8` writable f32 values, such as the transform buffer.
#[no_mangle]
#[allow(clippy::too_many_arguments)]
pub unsafe extern "C" fn orbit_step(dt: f32, scroll: f32, dragging: u32, hover: i32, first: f32, next: f32, recede: f32, yaw: f32, out: *mut f32) {
    let out = core::slice::from_raw_parts_mut(out, PANELS * 8);
    let o = ORBIT.get();
    if (scroll - o.scroll).abs() > 0.0004 {
        o.idle = 0.0;
    }
    o.scroll = scroll;
    o.idle += dt;
    if dragging == 0 {
        o.offset += o.velocity * dt;
        o.velocity *= (-3.4 * dt).exp();
        // Magnetic slots: once the hand and the page rest, the nearest panel pulls itself to the front.
        if o.idle > 0.12 && o.velocity.abs() < 1.1 {
            o.velocity = 0.0;
            o.offset = damp(o.offset, (o.offset + scroll).round() - scroll, 7.0, dt);
        }
    }
    // A spring with a little life left in it: it runs past its place once and settles. Semi-implicit Euler in steps of at most 1/240 s, so
    // a slow frame cannot blow it up.
    const STIFF: f32 = 430.0;
    let brake = 1.36 * STIFF.sqrt();
    let parts = (dt * 240.0).ceil().clamp(1.0, 16.0);
    let h = dt / parts;
    for _ in 0..parts as u32 {
        o.speed += (STIFF * (o.offset + scroll - o.position) - brake * o.speed) * h;
        o.position += o.speed * h;
    }

    let hidden = 1.0 - o.reveal;
    for (i, (p, t)) in o.panel.iter_mut().zip(out.chunks_exact_mut(8)).enumerate() {
        let gap = away(p.slot, o.position);
        let (side, far) = (gap.signum(), gap.abs());
        p.lift = damp(p.lift, if i as i32 == hover { 1.0 } else { 0.0 }, 9.0, dt);
        let (near, beyond) = (far.min(1.0), (far - 1.0).max(0.0));
        let turn = smooth(0.0, 1.0, near);
        let front = 1.0 - near;
        // Three plates are on show. The next ones fade in as the rail moves instead of being cut by the window.
        let edge = 1.0 - smooth(1.18, 1.62, far);
        let shown = o.reveal * p.fit * edge;
        t[0] = side * (near * first + beyond * next);
        t[1] = p.lift * 0.045 - hidden * 0.20;
        t[2] = -recede * (turn + beyond * 0.5) + p.lift * lerp(0.12, 0.62, turn) + front * front * 0.05 - hidden * 1.1;
        t[3] = 0.0;
        t[4] = -side * yaw * turn * (1.0 - p.lift * 0.45);
        t[5] = shown;
        t[6] = o.reveal * edge * p.lift.max(front * front) * if p.fit < 1.0 { 0.4 } else { 1.0 };
        t[7] = if shown > 0.004 { 1.0 } else { 0.0 };
    }
}
