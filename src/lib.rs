#![cfg_attr(all(target_arch = "wasm32", target_os = "unknown"), no_std)]

#[cfg(all(target_arch = "wasm32", target_os = "unknown"))]
#[panic_handler]
fn panic(_: &core::panic::PanicInfo<'_>) -> ! {
    core::arch::wasm32::unreachable()
}

// A batch contains complete, consecutive OHLCV bars for a 24/7 market.
// Input and output share storage: output never overtakes unread input.
const CAPACITY: usize = 8192;
static mut BARS: [[f64; 5]; CAPACITY] = [[0.0; 5]; CAPACITY];
#[no_mangle]
pub extern "C" fn buffer() -> *mut f64 { core::ptr::addr_of_mut!(BARS).cast() }

fn reduce(bars: &mut [[f64; 5]], period: usize) -> usize {
    let mut written = 0;
    for start in (0..bars.len()).step_by(period) {
        let mut bar = bars[start];
        for next in &bars[start + 1..(start + period).min(bars.len())] {
            bar[1] = bar[1].max(next[1]);
            bar[2] = bar[2].min(next[2]);
            bar[3] = next[3];
            bar[4] += next[4];
        }
        bars[written] = bar;
        written += 1;
    }
    written
}

#[no_mangle]
pub extern "C" fn aggregate(count: usize, period: usize) -> usize {
    if count > CAPACITY || period == 0 { return 0 }
    // Single-threaded WASM instance owns the buffer. JS only accesses it between calls.
    unsafe { reduce(&mut BARS[..count], period) }
}

#[test]
fn preserves_extrema_volume_and_partial_tail() {
    let mut bars = [[2.,4.,1.,3.,7.],[3.,5.,2.,4.,2.],[4.,4.,4.,4.,1.]];
    assert_eq!(reduce(&mut bars,2),2);
    assert_eq!(bars[..2],[[2.,5.,1.,4.,9.],[4.,4.,4.,4.,1.]]);
}
