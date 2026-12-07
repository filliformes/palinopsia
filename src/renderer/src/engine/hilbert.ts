// hilbert : the 3D Hilbert curve, for the Folding Chain's fractal globule (pure,
// testable in Node).
//
// third-party: Hilbert curve by transpose (Skilling 2004)
// Written from the published method (the index's bits dealt round the axes, a
// Gray decode, then the excess work undone level by level).

/** The 3D Hilbert curve of 16 x 16 x 16 cells, in curve order (Skilling's
 *  transpose-to-axes method : the index's bits dealt round the three axes, Gray
 *  decoded, then the excess work undone level by level). */
export function hilbert3(bits = 4): Float32Array {
  const n = 3, N = 1 << (bits * n)
  const out = new Float32Array(N * 3)
  const X = [0, 0, 0]
  for (let h = 0; h < N; h++) {
    X[0] = X[1] = X[2] = 0
    for (let j = 0; j < bits; j++)
      for (let i = 0; i < n; i++) {
        const pos = (bits - 1 - j) * n + (n - 1 - i)
        X[i] |= ((h >> pos) & 1) << (bits - 1 - j)
      }
    // Gray decode
    let t = X[n - 1] >> 1
    for (let i = n - 1; i > 0; i--) X[i] ^= X[i - 1]
    X[0] ^= t
    // undo excess work
    for (let Q = 2; Q !== 1 << bits; Q <<= 1) {
      const P = Q - 1
      for (let i = n - 1; i >= 0; i--) {
        if (X[i] & Q) X[0] ^= P
        else { t = (X[0] ^ X[i]) & P; X[0] ^= t; X[i] ^= t }
      }
    }
    out[h * 3] = X[0]; out[h * 3 + 1] = X[1]; out[h * 3 + 2] = X[2]
  }
  return out
}
