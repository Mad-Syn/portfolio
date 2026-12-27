//! The transport solver behind the Lab and the curve in the film, compiled to WebAssembly. No crates and no allocator traffic: the page reads and
//! writes fixed buffers in linear memory through typed arrays, so a sweep creates no garbage on either side.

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

static INPUT: Shared<[f64; 4096]> = Shared::new([0.0; 4096]);
static SWEEP: Shared<[f32; 1024]> = Shared::new([0.0; 1024]);

/// Address of a shared buffer: 0 input (f64), 1 sweep (f32).
#[no_mangle]
pub extern "C" fn buffer_ptr(which: u32) -> *mut u8 {
    match which {
        0 => INPUT.ptr().cast(),
        _ => SWEEP.ptr().cast(),
    }
}

pub(crate) fn input() -> &'static [f64] {
    INPUT.get()
}
