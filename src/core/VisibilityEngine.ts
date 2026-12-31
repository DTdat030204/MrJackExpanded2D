import { hexDistance } from './HexGrid';
import type { GameState, VisibilityReport } from './types';

export function computeCharacterVisibility(state: GameState): Record<string, boolean> {
  const result: Record<string, boolean> = {};
  const activeChars = state.characterOrder
    .map((id) => state.characters[id])
    .filter((c) => c.suspectStatus !== 'caught');

  const litGaslights = state.map.gaslights.filter((g) => g.lit);

  for (const ch of activeChars) {
    if (ch.forcedVisibleThisRound) {
      result[ch.definition.id] = true;
      continue;
    }

    const nearLitLamp = litGaslights.some((g) => hexDistance(ch.pos, g) <= 1);
    if (nearLitLamp) {
      result[ch.definition.id] = true;
      continue;
    }

    // Passive ability shadow_cloak prevents exposure by adjacent characters
    const hasShadowCloak =
      ch.definition.abilityTiming === 'Passive' &&
      ch.definition.abilityId === 'shadow_cloak';

    if (!hasShadowCloak) {
      const nearAnotherChar = activeChars.some(
        (other) =>
          other.definition.id !== ch.definition.id &&
          hexDistance(ch.pos, other.pos) === 1
      );
      if (nearAnotherChar) {
        result[ch.definition.id] = true;
        continue;
      }
    }

    result[ch.definition.id] = false;
  }

  return result;
}

export function evaluateRoundVisibility(state: GameState): VisibilityReport {
  const visibilityMap = computeCharacterVisibility(state);
  const visibleCharacterIds = Object.entries(visibilityMap)
    .filter(([, isVis]) => isVis)
    .map(([id]) => id);

  const activeJackPlayers = state.players.filter(
    (p) => p.role === 'Jack' && !state.caughtJackIds.includes(p.id)
  );

  const jackVisibilities = activeJackPlayers.map((jp) => {
    const charId = state.jackAssignments[jp.id];
    return Boolean(visibilityMap[charId]);
  });

  const anyJackVisible = jackVisibilities.some(Boolean);
  const allJacksVisible = jackVisibilities.length > 0 && jackVisibilities.every(Boolean);

  const clearedCharacterIds: string[] = [];
  let summary = '';

  if (state.mode.visibilityRule === 'single_jack' || activeJackPlayers.length <= 1) {
    const isExposed = anyJackVisible;
    for (const id of state.characterOrder) {
      const ch = state.characters[id];
      if (ch.suspectStatus === 'suspect' && Boolean(visibilityMap[id]) !== isExposed) {
        ch.suspectStatus = 'cleared';
        clearedCharacterIds.push(id);
      }
    }
    summary = isExposed
      ? `Cuối lượt ${state.round}: Jack ĐANG LỘ DIỆN (Visible). Loại ${clearedCharacterIds.length} nghi phạm trong bóng tối.`
      : `Cuối lượt ${state.round}: Jack ĐANG ẨN MÌNH (In the Dark). Loại ${clearedCharacterIds.length} nghi phạm đang lộ diện.`;
  } else if (state.mode.visibilityRule === 'any_jack_exposed') {
    if (!anyJackVisible) {
      // All active Jacks are in the dark -> safe to clear all visible suspects
      for (const id of state.characterOrder) {
        const ch = state.characters[id];
        if (ch.suspectStatus === 'suspect' && Boolean(visibilityMap[id])) {
          ch.suspectStatus = 'cleared';
          clearedCharacterIds.push(id);
        }
      }
      summary = `Cuối lượt ${state.round}: TẤT CẢ Jack đều ẩn mình (In the Dark). Loại ${clearedCharacterIds.length} nghi phạm lộ diện.`;
    } else if (allJacksVisible) {
      // Both Jacks are visible; rule still announces "at least 1 Jack exposed" without leaking count,
      // and we avoid clearing In-the-Dark suspects unless guaranteed so identity isn't leaked.
      summary = `Cuối lượt ${state.round}: Có ít nhất 1 Jack ĐANG LỘ DIỆN (Visible).`;
    } else {
      summary = `Cuối lượt ${state.round}: Có ít nhất 1 Jack ĐANG LỘ DIỆN (Visible).`;
    }
  } else {
    // per_jack fallback
    summary = `Cuối lượt ${state.round}: ${jackVisibilities.filter(Boolean).length}/${jackVisibilities.length} Jack lộ diện.`;
  }

  return {
    round: state.round,
    isExposed: anyJackVisible,
    visibleCharacterIds,
    clearedCharacterIds,
    summary,
  };
}
