//! The dive into the laptop: lid, turntable and camera as one pure function of scroll progress.

use crate::{lerp, smooth, Shared};

/// rig y, rig yaw, lid angle, camera x y z, target x y z.
pub const FIELDS: usize = 9;
type V3 = [f32; 3];

struct Laptop {
    pivot: V3,
    /// Middle of the glass and its normal, both relative to the lid pivot with the lid closed.
    glass: V3,
    normal: V3,
    width: f32,
    height: f32,
}
static LAPTOP: Shared<Laptop> = Shared::new(Laptop { pivot: [0.0; 3], glass: [0.0; 3], normal: [0.0, -1.0, 0.0], width: 1.5, height: 0.94 });

fn add(a: V3, b: V3) -> V3 {
    [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}
fn scale(a: V3, k: f32) -> V3 {
    [a[0] * k, a[1] * k, a[2] * k]
}
fn dot(a: V3, b: V3) -> f32 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}
fn mix(a: V3, b: V3, t: f32) -> V3 {
    add(scale(a, 1.0 - t), scale(b, t))
}
fn unit(a: V3) -> V3 {
    scale(a, 1.0 / dot(a, a).sqrt().max(1e-6))
}
fn rot_x(a: V3, r: f32) -> V3 {
    let (s, c) = r.sin_cos();
    [a[0], a[1] * c - a[2] * s, a[1] * s + a[2] * c]
}
fn rot_y(a: V3, r: f32) -> V3 {
    let (s, c) = r.sin_cos();
    [a[0] * c + a[2] * s, a[1], a[2] * c - a[0] * s]
}

/// Reads eleven numbers from the input buffer: pivot, glass centre, glass normal, glass width and height.
#[no_mangle]
pub extern "C" fn portal_setup() {
    let d = crate::input();
    let v = |i: usize| [d[i] as f32, d[i + 1] as f32, d[i + 2] as f32];
    *LAPTOP.get() = Laptop { pivot: v(0), glass: v(3), normal: v(6), width: d[9] as f32, height: d[10] as f32 };
}

/// `p` is progress through the pinned stage, `entry` runs 0..1 while the stage slides in from below.
///
/// # Safety
/// `out` must point at `FIELDS` writable f32 values, such as the camera buffer.
#[no_mangle]
pub unsafe extern "C" fn portal_camera_step(p: f32, entry: f32, aspect: f32, tan_half_fov: f32, out: *mut f32) {
    let out = core::slice::from_raw_parts_mut(out, FIELDS);
    let l = LAPTOP.get();
    const OPEN: f32 = 105.0 * core::f32::consts::PI / 180.0;
    let (open, dive, settle) = (smooth(0.08, 0.40, p), smooth(0.42, 0.84, p), smooth(0.0, 0.20, p));
    let lid = -OPEN * open;
    let rig_y = lerp(-0.42, 0.0, entry) - 0.02;
    let yaw = lerp(-0.60, -0.30, settle) * (1.0 - smooth(0.28, 0.54, p));

    let world = |v: V3| rot_y(v, yaw);
    let centre = add(world(add(l.pivot, rot_x(l.glass, lid))), [0.0, rig_y, 0.0]);
    let mut normal = unit(world(rot_x(l.normal, lid)));

    // Outside: a calm three-quarter view. Inside: on the screen's own axis, close enough that the glass covers the window.
    let outside = [0.0, 1.12, 4.7f32.max(3.6 / 1f32.min(aspect * 0.8))];
    let to_eye = add(outside, scale(centre, -1.0));
    if dot(normal, to_eye) < 0.0 {
        normal = scale(normal, -1.0);
    }
    let fill = (l.height / (2.0 * tan_half_fov)).min(l.width / (2.0 * tan_half_fov * aspect)) * 0.9;
    // Distance shrinks geometrically, so the approach feels steady instead of slamming into the glass.
    let far = dot(to_eye, to_eye).sqrt();
    let distance = lerp(far.ln(), fill.ln(), dive).exp();
    let heading = unit(mix(unit(to_eye), normal, smooth(0.0, 0.62, dive)));
    let eye = add(centre, scale(heading, distance));
    let aim = mix([0.0, -0.06 + 0.60 * smooth(0.02, 0.26, p), 0.0], centre, smooth(0.0, 0.45, dive));
    out[..3].copy_from_slice(&[rig_y, yaw, lid]);
    out[3..6].copy_from_slice(&eye);
    out[6..9].copy_from_slice(&aim);
}
