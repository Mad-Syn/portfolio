//! Compute core of the portfolio, compiled to WebAssembly. No crates and no allocator traffic: the page reads and
//! writes fixed buffers in linear memory through typed arrays, so a frame never creates garbage on either side.

mod noise;
mod orbit;
mod portal;
mod quantum;

use core::cell::UnsafeCell;

/// Mutable static state. A WebAssembly instance runs on one thread and nothing here calls back into JavaScript,
/// so two borrows can never overlap.
pub(crate) struct Shared<T>(UnsafeCell<T>);
unsafe impl<T> Sync for Shared<T> {}
impl<T> Shared<T> {
    pub(crate) const fn new(value: T) -> Self {
        Self(UnsafeCell::new(value))
    }
    #[allow(clippy::mut_from_ref)]
    pub(crate) fn get(&self) -> &mut T {
        unsafe { &mut *self.0.get() }
    }
    pub(crate) fn ptr(&self) -> *mut T {
        self.0.get()
    }
}

/// Largest texture side the sky generator accepts.
pub(crate) const LUT_SIDE: usize = 256;
static INPUT: Shared<[f64; 4096]> = Shared::new([0.0; 4096]);
static SWEEP: Shared<[f32; 1024]> = Shared::new([0.0; 1024]);
static TRANSFORMS: Shared<[f32; orbit::PANELS * 8]> = Shared::new([0.0; orbit::PANELS * 8]);
static CAMERA: Shared<[f32; portal::FIELDS]> = Shared::new([0.0; portal::FIELDS]);
static LUT: Shared<[u8; LUT_SIDE * LUT_SIDE * 4]> = Shared::new([0; LUT_SIDE * LUT_SIDE * 4]);

/// Address of a shared buffer: 0 input (f64), 1 sweep (f32), 2 orbit transforms (f32), 3 portal camera (f32), 4 sky (u8).
#[no_mangle]
pub extern "C" fn buffer_ptr(which: u32) -> *mut u8 {
    match which {
        0 => INPUT.ptr().cast(),
        1 => SWEEP.ptr().cast(),
        2 => TRANSFORMS.ptr().cast(),
        3 => CAMERA.ptr().cast(),
        _ => LUT.ptr().cast(),
    }
}

pub(crate) fn input() -> &'static [f64] {
    INPUT.get()
}

pub(crate) fn lerp(a: f32, b: f32, t: f32) -> f32 {
    a + (b - a) * t
}
pub(crate) fn smooth(a: f32, b: f32, v: f32) -> f32 {
    let t = ((v - a) / (b - a)).clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}
/// Frame-rate independent damping.
pub(crate) fn damp(a: f32, b: f32, rate: f32, dt: f32) -> f32 {
    lerp(a, b, 1.0 - (-rate * dt).exp())
}
