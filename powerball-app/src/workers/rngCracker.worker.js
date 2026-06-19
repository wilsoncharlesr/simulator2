import { crackSeed, predictDraws } from '../utils/rngCracker';

self.onmessage = (event) => {
  const {
    requestId,
    observed,
    searchStart,
    windowMs,
    predictionOffset = 0,
    predictionCount = 0,
    includeReproduced = false,
  } = event.data;

  const t0 = performance.now();
  const { seed, tested, found } = crackSeed(observed, searchStart, windowMs);
  const elapsed = performance.now() - t0;

  self.postMessage({
    requestId,
    seed,
    tested,
    found,
    elapsed,
    predicted: found && predictionCount > 0
      ? predictDraws(seed, predictionOffset, predictionCount)
      : [],
    reproduced: found && includeReproduced
      ? predictDraws(seed, 0, 1)[0]
      : null,
  });
};
