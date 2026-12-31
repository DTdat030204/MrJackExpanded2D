import type { GameModeConfig, TurnDeckState } from './types';

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleArray<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createTurnDeck(
  poolIds: string[],
  mode: GameModeConfig,
  rng: () => number
): TurnDeckState {
  const shuffled = shuffleArray(poolIds, rng);
  const count = Math.min(mode.cardsPerRound, shuffled.length);
  const roundCardIds = shuffled.slice(0, count);
  const drawPile = shuffled.slice(count);

  return {
    poolIds: [...poolIds],
    drawPile,
    roundCardIds,
    usedCardIds: [],
    pickOrder: [...mode.oddRoundOrder],
    pickIndex: 0,
  };
}

export function advanceToNextRoundDeck(
  deck: TurnDeckState,
  nextRound: number,
  mode: GameModeConfig,
  rng: () => number
): TurnDeckState {
  const count = Math.min(mode.cardsPerRound, deck.poolIds.length);
  let drawPile = [...deck.drawPile];

  if (drawPile.length < count) {
    const inPileSet = new Set(drawPile);
    const remainingPool = deck.poolIds.filter((id) => !inPileSet.has(id));
    drawPile = [...drawPile, ...shuffleArray(remainingPool, rng)];
  }

  const roundCardIds = drawPile.slice(0, count);
  const nextDrawPile = drawPile.slice(count);
  const isOdd = nextRound % 2 === 1;

  return {
    poolIds: deck.poolIds,
    drawPile: nextDrawPile,
    roundCardIds,
    usedCardIds: [],
    pickOrder: isOdd ? [...mode.oddRoundOrder] : [...mode.evenRoundOrder],
    pickIndex: 0,
  };
}
