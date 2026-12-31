import type { GameState, WinResult } from './types';

export function checkJackEscapeWin(
  state: GameState,
  playerId: string,
  characterId: string,
  exitId: string
): WinResult | null {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.role !== 'Jack') return null;
  if (state.caughtJackIds.includes(player.id)) return null;

  const assignedCharId = state.jackAssignments[player.id];
  if (assignedCharId !== characterId) return null;

  const ch = state.characters[characterId];
  if (!ch || !ch.wasInDarkAtTurnStart) return null;

  const exit = state.map.exits.find((e) => e.id === exitId);
  if (!exit || exit.cordoned) return null;

  return {
    winnerTeam: player.team,
    winnerPlayerIds: [player.id],
    reason: 'jack_escaped',
    details: `${player.name} (${ch.definition.name}) đã thoát khỏi bản đồ qua lối ${exit.direction} và thắng ngay lập tức!`,
  };
}

export function resolveAccusation(
  state: GameState,
  accusingPlayerId: string,
  targetCharacterId: string
): {
  hitJackPlayerId: string | null;
  winResult: WinResult | null;
} {
  const accusingPlayer = state.players.find((p) => p.id === accusingPlayerId);
  const targetChar = state.characters[targetCharacterId];
  if (!accusingPlayer || !targetChar) {
    return { hitJackPlayerId: null, winResult: null };
  }

  const matchedJack = state.players.find(
    (p) =>
      p.role === 'Jack' &&
      !state.caughtJackIds.includes(p.id) &&
      state.jackAssignments[p.id] === targetCharacterId
  );

  if (matchedJack) {
    state.caughtJackIds.push(matchedJack.id);
    targetChar.suspectStatus = 'caught';

    const remainingJacks = state.players.filter(
      (p) => p.role === 'Jack' && !state.caughtJackIds.includes(p.id)
    );

    const detectiveIds = state.players
      .filter((p) => p.role === 'Detective')
      .map((p) => p.id);

    if (state.mode.accuseWinRule === 'catch_first' || remainingJacks.length === 0) {
      return {
        hitJackPlayerId: matchedJack.id,
        winResult: {
          winnerTeam: 'detectives',
          winnerPlayerIds: detectiveIds,
          reason: 'jacks_eliminated',
          details: `${accusingPlayer.name} đã bắt trúng ${matchedJack.name} (${targetChar.definition.name})! Phe Detective chiến thắng!`,
        },
      };
    }

    return {
      hitJackPlayerId: matchedJack.id,
      winResult: null,
    };
  }

  // Wrong accusation! Remaining Jacks win.
  const survivingJacks = state.players.filter(
    (p) => p.role === 'Jack' && !state.caughtJackIds.includes(p.id)
  );
  return {
    hitJackPlayerId: null,
    winResult: {
      winnerTeam: survivingJacks.length === 1 ? survivingJacks[0].team : 'jacks',
      winnerPlayerIds: survivingJacks.map((j) => j.id),
      reason: 'wrong_accusation',
      details: `${accusingPlayer.name} buộc tội nhầm ${targetChar.definition.name}! Phe Jack chiến thắng!`,
    },
  };
}

export function checkRoundLimitWin(state: GameState): WinResult | null {
  if (state.round < state.mode.maxRounds) return null;

  const survivingJacks = state.players.filter(
    (p) => p.role === 'Jack' && !state.caughtJackIds.includes(p.id)
  );

  if (survivingJacks.length === 0) return null;

  return {
    winnerTeam: survivingJacks.length === 1 ? survivingJacks[0].team : 'jacks',
    winnerPlayerIds: survivingJacks.map((j) => j.id),
    reason: 'jack_survived',
    details: `Hết ${state.mode.maxRounds} lượt! ${survivingJacks.map((j) => j.name).join(' & ')} sống sót thành công!`,
  };
}
