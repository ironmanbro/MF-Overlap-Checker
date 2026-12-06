// Pages Functions compatibility shim. The real logic lives in src/worker.js (Workers + Static Assets).
import { handleHoldings } from '../../src/worker.js'
export { normalizeUpstream } from '../../src/worker.js'
export const onRequestGet = handleHoldings
