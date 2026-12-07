// The Folding Chain's physics, off the main thread (engine/FoldingChainSource.ts
// draws it, engine/chainModel.ts is the model). Each frame the source sends the
// clock and the settings with a buffer; the worker steps the chain and sends the
// beads back in that buffer (transferred both ways, nothing allocated).

import { ChainModel, type ChainParams } from '../engine/chainModel'

export type ToChain = { t: 'tick'; dt: number; n: number; seed: number; reseed: boolean; q: ChainParams; buf: Float32Array }
export type FromChain = { t: 'pos'; n: number; seed: number; P: Float32Array }

const model = new ChainModel()
let seed = -1

self.onmessage = (e: MessageEvent<ToChain>): void => {
  const m = e.data
  if (m.t !== 'tick') return
  if (m.reseed || m.seed !== seed || m.n !== model.N) {
    model.seed(m.n, m.seed)
    seed = m.seed
  } else model.advance(m.dt, m.q)
  m.buf.set(model.P.subarray(0, m.n * 3))
  const out: FromChain = { t: 'pos', n: m.n, seed, P: m.buf }
  ;(self as unknown as Worker).postMessage(out, [m.buf.buffer])
}
