//! Small, dependency-free response cache compiled to wasm32-unknown-unknown.
//! The Pages CMS edge gateway calls these exports for every cacheable GET /api/*.
//! Keeping the cache state and eviction logic in Rust/WASM keeps the JS gateway
//! thin and moves the hot read path off the JavaScript heap.

use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Mutex;

const MAX_ENTRIES: usize = 64;
const MAX_ENTRY_BYTES: usize = 2 * 1024 * 1024;
const MAX_TOTAL_BYTES: usize = 8 * 1024 * 1024;
const ENTRY_OVERHEAD: usize = 96;

struct Entry {
    key_hash: u64,
    value: Vec<u8>,
    expires_at: f64,
    used_at: f64,
    size: usize,
}

struct State {
    entries: Vec<Entry>,
    total_bytes: usize,
    hits: u64,
    misses: u64,
}

static STATE: Mutex<State> = Mutex::new(State {
    entries: Vec::new(),
    total_bytes: 0,
    hits: 0,
    misses: 0,
});

// On a cache hit we hand JS a direct view into the entry's bytes instead of
// cloning the response inside Rust. Workers run JS single-threaded, so the
// gateway reads result_ptr/result_len and copies out before the next wasm call.
static LAST_PTR: AtomicUsize = AtomicUsize::new(0);
static LAST_LEN: AtomicUsize = AtomicUsize::new(0);

fn fnv1a(bytes: &[u8]) -> u64 {
    let mut hash: u64 = 0xcbf29ce484222325;
    for byte in bytes {
        hash ^= u64::from(*byte);
        hash = hash.wrapping_mul(0x100000001b3);
    }
    hash
}

fn lock_state() -> std::sync::MutexGuard<'static, State> {
    STATE.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

fn clear_last() {
    LAST_PTR.store(0, Ordering::Relaxed);
    LAST_LEN.store(0, Ordering::Relaxed);
}

/// Allocate a buffer inside wasm linear memory. JS writes request bytes here,
/// calls the cache function, then releases it with `dealloc`.
#[no_mangle]
pub extern "C" fn alloc(len: usize) -> *mut u8 {
    let capacity = len.max(1);
    let mut buffer = Vec::<u8>::with_capacity(capacity);
    let pointer = buffer.as_mut_ptr();
    std::mem::forget(buffer);
    pointer
}

/// # Safety
/// `ptr` must have come from `alloc(len)` and must not be used afterwards.
#[no_mangle]
pub unsafe extern "C" fn dealloc(ptr: *mut u8, len: usize) {
    if ptr.is_null() {
        return;
    }
    let capacity = len.max(1);
    drop(Vec::<u8>::from_raw_parts(ptr, 0, capacity));
}

/// FNV-1a hash of an arbitrary key, used by JS to build the edge Cache API key.
///
/// # Safety
/// `ptr` must be valid for `len` bytes.
#[no_mangle]
pub unsafe extern "C" fn key_hash(ptr: *const u8, len: usize) -> u64 {
    if ptr.is_null() || len == 0 {
        return 0;
    }
    fnv1a(std::slice::from_raw_parts(ptr, len))
}

/// Look up a cached response without copying the value. Returns 1 on hit
/// (read it with `result_ptr` / `result_len`), 0 on miss. Expired entries are
/// removed immediately.
///
/// # Safety
/// `key_ptr` must be valid for `key_len` bytes.
#[no_mangle]
pub unsafe extern "C" fn cache_get(
    key_ptr: *const u8,
    key_len: usize,
    now_ms: f64,
) -> i32 {
    clear_last();
    if key_ptr.is_null() || key_len == 0 {
        return 0;
    }
    let key = std::slice::from_raw_parts(key_ptr, key_len);
    let hash = fnv1a(key);
    let mut state = lock_state();
    let Some(index) = state.entries.iter().position(|entry| entry.key_hash == hash) else {
        state.misses = state.misses.saturating_add(1);
        return 0;
    };
    if state.entries[index].expires_at <= now_ms {
        let removed = state.entries.swap_remove(index);
        state.total_bytes = state.total_bytes.saturating_sub(removed.size);
        state.misses = state.misses.saturating_add(1);
        return 0;
    }
    let entry = &mut state.entries[index];
    entry.used_at = now_ms;
    let value_ptr = entry.value.as_ptr() as usize;
    let value_len = entry.value.len();
    state.hits = state.hits.saturating_add(1);
    drop(state);
    LAST_PTR.store(value_ptr, Ordering::Relaxed);
    LAST_LEN.store(value_len, Ordering::Relaxed);
    1
}

/// Store a response. Returns 1 when stored, 0 when rejected.
///
/// # Safety
/// `key_ptr` and `value_ptr` must be valid for their stated lengths.
#[no_mangle]
pub unsafe extern "C" fn cache_put(
    key_ptr: *const u8,
    key_len: usize,
    value_ptr: *const u8,
    value_len: usize,
    ttl_ms: f64,
    now_ms: f64,
) -> i32 {
    if key_ptr.is_null()
        || key_len == 0
        || value_ptr.is_null()
        || value_len == 0
        || value_len > MAX_ENTRY_BYTES
        || ttl_ms <= 0.0
    {
        return 0;
    }

    let key = std::slice::from_raw_parts(key_ptr, key_len);
    let value = std::slice::from_raw_parts(value_ptr, value_len);
    let hash = fnv1a(key);
    let size = value_len.saturating_add(ENTRY_OVERHEAD);
    if size > MAX_TOTAL_BYTES {
        return 0;
    }

    let mut state = lock_state();

    if let Some(index) = state.entries.iter().position(|entry| entry.key_hash == hash) {
        let removed = state.entries.swap_remove(index);
        state.total_bytes = state.total_bytes.saturating_sub(removed.size);
    }

    // Drop expired entries in place while maintaining the byte counter.
    let mut index = 0;
    while index < state.entries.len() {
        if state.entries[index].expires_at <= now_ms {
            let removed = state.entries.swap_remove(index);
            state.total_bytes = state.total_bytes.saturating_sub(removed.size);
        } else {
            index += 1;
        }
    }

    // Evict the least-recently-used entries until the new one fits.
    while state.entries.len() >= MAX_ENTRIES
        || state.total_bytes.saturating_add(size) > MAX_TOTAL_BYTES
    {
        let Some((oldest_index, _)) = state
            .entries
            .iter()
            .enumerate()
            .min_by(|(_, left), (_, right)| left.used_at.total_cmp(&right.used_at))
        else {
            break;
        };
        let removed = state.entries.swap_remove(oldest_index);
        state.total_bytes = state.total_bytes.saturating_sub(removed.size);
    }

    state.entries.push(Entry {
        key_hash: hash,
        value: value.to_vec(),
        expires_at: now_ms + ttl_ms,
        used_at: now_ms,
        size,
    });
    state.total_bytes = state.total_bytes.saturating_add(size);
    1
}

/// Drop every cached entry. Called after any successful CMS write so the next
/// read goes back to the upstream worker.
#[no_mangle]
pub extern "C" fn cache_clear() -> i32 {
    clear_last();
    let mut state = lock_state();
    let cleared = state.entries.len() as i32;
    state.entries.clear();
    state.total_bytes = 0;
    cleared
}

#[no_mangle]
pub extern "C" fn result_ptr() -> *const u8 {
    LAST_PTR.load(Ordering::Relaxed) as *const u8
}

#[no_mangle]
pub extern "C" fn result_len() -> usize {
    LAST_LEN.load(Ordering::Relaxed)
}

#[no_mangle]
pub extern "C" fn cache_size() -> usize {
    lock_state().entries.len()
}

#[no_mangle]
pub extern "C" fn stats_hits() -> u64 {
    lock_state().hits
}

#[no_mangle]
pub extern "C" fn stats_misses() -> u64 {
    lock_state().misses
}
