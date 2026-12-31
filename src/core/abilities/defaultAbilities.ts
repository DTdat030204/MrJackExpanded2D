import { coordKey, getNeighbors, hexDistance } from '../HexGrid';
import { AbilityRegistry, type AbilityContext, type AbilityExecutionResult, type AbilityTarget, type IAbilityHandler } from '../AbilityRegistry';

export const toggleGaslightHandler: IAbilityHandler = {
  id: 'toggle_gaslight',
  getValidTargets({ state, actor }: AbilityContext): AbilityTarget[] {
    const range = Number(actor.definition.abilityParams?.range ?? 3);
    return state.map.gaslights
      .filter((g) => range < 0 || hexDistance(actor.pos, g) <= range)
      .map((g) => ({
        id: `toggle_${g.id}`,
        label: `${g.lit ? 'Tắt' : 'Bật'} đèn ${g.id} (${g.q},${g.r})`,
        kind: 'gaslight',
        coord: { q: g.q, r: g.r },
        payload: { lampId: g.id },
      }));
  },
  execute({ state }: AbilityContext, target: AbilityTarget): AbilityExecutionResult {
    const lamp = state.map.gaslights.find((g) => g.id === target.payload?.lampId);
    if (!lamp) return { success: false, message: 'Không tìm thấy đèn.' };
    lamp.lit = !lamp.lit;
    return {
      success: true,
      message: `${lamp.lit ? 'Đã bật' : 'Đã tắt'} đèn ${lamp.id} tại (${lamp.q},${lamp.r}).`,
    };
  },
};

export const moveGaslightHandler: IAbilityHandler = {
  id: 'move_gaslight',
  getValidTargets({ state }: AbilityContext): AbilityTarget[] {
    const litLamps = state.map.gaslights.filter((g) => g.lit);
    const unlitLamps = state.map.gaslights.filter((g) => !g.lit);
    const targets: AbilityTarget[] = [];
    for (const from of litLamps) {
      for (const to of unlitLamps) {
        targets.push({
          id: `move_lamp_${from.id}_to_${to.id}`,
          label: `Chuyển lửa ${from.id} → ${to.id}`,
          kind: 'pair',
          coord: { q: from.q, r: from.r },
          secondaryCoord: { q: to.q, r: to.r },
          payload: { fromLampId: from.id, toLampId: to.id },
        });
      }
    }
    return targets;
  },
  execute({ state }: AbilityContext, target: AbilityTarget): AbilityExecutionResult {
    const from = state.map.gaslights.find((g) => g.id === target.payload?.fromLampId);
    const to = state.map.gaslights.find((g) => g.id === target.payload?.toLampId);
    if (!from || !to || !from.lit || to.lit) {
      return { success: false, message: 'Cặp đèn không hợp lệ.' };
    }
    from.lit = false;
    to.lit = true;
    return {
      success: true,
      message: `Đã chuyển lửa từ ${from.id} sang ${to.id}.`,
    };
  },
};

export const toggleManholeHandler: IAbilityHandler = {
  id: 'toggle_manhole',
  getValidTargets({ state, actor }: AbilityContext): AbilityTarget[] {
    const range = Number(actor.definition.abilityParams?.range ?? 3);
    return state.map.manholes
      .filter((m) => range < 0 || hexDistance(actor.pos, m) <= range)
      .map((m) => ({
        id: `toggle_${m.id}`,
        label: `${m.open ? 'Đóng' : 'Mở'} cống ${m.id} (${m.q},${m.r})`,
        kind: 'manhole',
        coord: { q: m.q, r: m.r },
        payload: { manholeId: m.id },
      }));
  },
  execute({ state }: AbilityContext, target: AbilityTarget): AbilityExecutionResult {
    const mh = state.map.manholes.find((m) => m.id === target.payload?.manholeId);
    if (!mh) return { success: false, message: 'Không tìm thấy hố cống.' };
    mh.open = !mh.open;
    return {
      success: true,
      message: `${mh.open ? 'Đã mở' : 'Đã đóng'} nắp cống ${mh.id}.`,
    };
  },
};

export const moveCordonHandler: IAbilityHandler = {
  id: 'move_cordon',
  getValidTargets({ state }: AbilityContext): AbilityTarget[] {
    const cordoned = state.map.exits.filter((e) => e.cordoned);
    const open = state.map.exits.filter((e) => !e.cordoned);
    const targets: AbilityTarget[] = [];
    for (const from of cordoned) {
      for (const to of open) {
        targets.push({
          id: `cordon_${from.id}_to_${to.id}`,
          label: `Dời rào ${from.direction} → ${to.direction}`,
          kind: 'pair',
          coord: { q: from.q, r: from.r },
          secondaryCoord: { q: to.q, r: to.r },
          payload: { fromExitId: from.id, toExitId: to.id },
        });
      }
    }
    return targets;
  },
  execute({ state }: AbilityContext, target: AbilityTarget): AbilityExecutionResult {
    const from = state.map.exits.find((e) => e.id === target.payload?.fromExitId);
    const to = state.map.exits.find((e) => e.id === target.payload?.toExitId);
    if (!from || !to || !from.cordoned || to.cordoned) {
      return { success: false, message: 'Lối thoát không hợp lệ.' };
    }
    from.cordoned = false;
    to.cordoned = true;
    return {
      success: true,
      message: `Đã dời rào chắn từ ${from.direction} sang ${to.direction}.`,
    };
  },
};

export const sprintBoostHandler: IAbilityHandler = {
  id: 'sprint_boost',
  getValidTargets({ actor }: AbilityContext): AbilityTarget[] {
    const bonus = Number(actor.definition.abilityParams?.bonusSteps ?? 2);
    return [
      {
        id: 'sprint_self',
        label: `Tăng tốc (+${bonus} bước đi lượt này)`,
        kind: 'self',
        coord: actor.pos,
      },
    ];
  },
  execute({ actor }: AbilityContext): AbilityExecutionResult {
    const bonus = Number(actor.definition.abilityParams?.bonusSteps ?? 2);
    actor.bonusMoveSteps += bonus;
    return {
      success: true,
      message: `${actor.definition.name} tăng tốc (+${bonus} bước).`,
    };
  },
};

export const swapCharacterHandler: IAbilityHandler = {
  id: 'swap_character',
  getValidTargets({ state, actor }: AbilityContext): AbilityTarget[] {
    const range = Number(actor.definition.abilityParams?.range ?? 4);
    return state.characterOrder
      .map((id) => state.characters[id])
      .filter((c) => c.definition.id !== actor.definition.id && c.suspectStatus !== 'caught')
      .filter((c) => hexDistance(actor.pos, c.pos) <= range)
      .map((c) => ({
        id: `swap_${c.definition.id}`,
        label: `Hoán đổi với ${c.definition.name}`,
        kind: 'character',
        coord: { ...c.pos },
        payload: { targetCharacterId: c.definition.id },
      }));
  },
  execute({ state, actor }: AbilityContext, target: AbilityTarget): AbilityExecutionResult {
    const other = state.characters[target.payload?.targetCharacterId ?? ''];
    if (!other) return { success: false, message: 'Không tìm thấy nhân vật mục tiêu.' };
    const temp = { ...actor.pos };
    actor.pos = { ...other.pos };
    other.pos = temp;
    return {
      success: true,
      consumedMove: true,
      message: `${actor.definition.name} đã hoán đổi vị trí với ${other.definition.name}.`,
    };
  },
};

export const pullCharacterHandler: IAbilityHandler = {
  id: 'pull_character',
  getValidTargets({ state, actor }: AbilityContext): AbilityTarget[] {
    const range = Number(actor.definition.abilityParams?.range ?? 3);
    const occupied = new Set(
      state.characterOrder
        .map((id) => state.characters[id])
        .filter((c) => c.suspectStatus !== 'caught')
        .map((c) => coordKey(c.pos))
    );

    return state.characterOrder
      .map((id) => state.characters[id])
      .filter((c) => c.definition.id !== actor.definition.id && c.suspectStatus !== 'caught')
      .filter((c) => {
        const d = hexDistance(actor.pos, c.pos);
        if (d <= 1 || d > range) return false;
        // Must have at least one valid neighbor closer to actor
        return getNeighbors(c.pos).some((n) => {
          const k = coordKey(n);
          return (
            state.map.validHexKeys.has(k) &&
            !state.map.buildingKeys.has(k) &&
            !occupied.has(k) &&
            hexDistance(actor.pos, n) < d
          );
        });
      })
      .map((c) => ({
        id: `pull_${c.definition.id}`,
        label: `Kéo ${c.definition.name} lại gần 1 ô`,
        kind: 'character',
        coord: { ...c.pos },
        payload: { targetCharacterId: c.definition.id },
      }));
  },
  execute({ state, actor }: AbilityContext, target: AbilityTarget): AbilityExecutionResult {
    const other = state.characters[target.payload?.targetCharacterId ?? ''];
    if (!other) return { success: false, message: 'Không tìm thấy nhân vật.' };

    const occupied = new Set(
      state.characterOrder
        .map((id) => state.characters[id])
        .filter((c) => c.suspectStatus !== 'caught')
        .map((c) => coordKey(c.pos))
    );

    const currentDist = hexDistance(actor.pos, other.pos);
    const bestNeighbor = getNeighbors(other.pos).find((n) => {
      const k = coordKey(n);
      return (
        state.map.validHexKeys.has(k) &&
        !state.map.buildingKeys.has(k) &&
        !occupied.has(k) &&
        hexDistance(actor.pos, n) < currentDist
      );
    });

    if (!bestNeighbor) {
      return { success: false, message: 'Không có ô trống để kéo lại gần.' };
    }

    other.pos = bestNeighbor;
    return {
      success: true,
      message: `${actor.definition.name} đã kéo ${other.definition.name} lại (${bestNeighbor.q},${bestNeighbor.r}).`,
    };
  },
};

export const flareRevealHandler: IAbilityHandler = {
  id: 'flare_reveal',
  getValidTargets({ state, actor }: AbilityContext): AbilityTarget[] {
    const range = Number(actor.definition.abilityParams?.range ?? 2);
    return state.characterOrder
      .map((id) => state.characters[id])
      .filter((c) => c.definition.id !== actor.definition.id && c.suspectStatus !== 'caught')
      .filter((c) => hexDistance(actor.pos, c.pos) <= range)
      .map((c) => ({
        id: `flare_${c.definition.id}`,
        label: `Chiếu pháo sáng vào ${c.definition.name}`,
        kind: 'character',
        coord: { ...c.pos },
        payload: { targetCharacterId: c.definition.id },
      }));
  },
  execute({ state }: AbilityContext, target: AbilityTarget): AbilityExecutionResult {
    const other = state.characters[target.payload?.targetCharacterId ?? ''];
    if (!other) return { success: false, message: 'Không tìm thấy nhân vật.' };
    other.forcedVisibleThisRound = true;
    return {
      success: true,
      message: `${other.definition.name} bị chiếu pháo sáng và sẽ lộ diện cuối lượt này.`,
    };
  },
};

export const alibiPeekHandler: IAbilityHandler = {
  id: 'alibi_peek',
  getValidTargets({ state, actor }: AbilityContext): AbilityTarget[] {
    if (state.alibiDeck.length === 0) return [];
    return [
      {
        id: 'alibi_peek_one',
        label: `Soi 1 thẻ Alibi (còn ${state.alibiDeck.length} thẻ)`,
        kind: 'self',
        coord: actor.pos,
      },
    ];
  },
  execute({ state, playerId }: AbilityContext): AbilityExecutionResult {
    if (state.alibiDeck.length === 0) {
      return { success: false, message: 'Bộ bài Alibi đã hết.' };
    }
    const peekedId = state.alibiDeck.shift()!;
    const list = state.revealedAlibis[playerId] ?? [];
    list.push(peekedId);
    state.revealedAlibis[playerId] = list;
    const charName = state.characters[peekedId]?.definition.name ?? peekedId;
    return {
      success: true,
      message: `Soi Alibi thành công: ${charName} là người vô tội.`,
    };
  },
};

export const shadowCloakHandler: IAbilityHandler = {
  id: 'shadow_cloak',
  getValidTargets(): AbilityTarget[] {
    return [];
  },
  execute(): AbilityExecutionResult {
    return { success: false, message: 'Kỹ năng nội tại.' };
  },
};

export function createDefaultAbilityRegistry(): AbilityRegistry {
  const registry = new AbilityRegistry();
  registry.register(toggleGaslightHandler);
  registry.register(moveGaslightHandler);
  registry.register(toggleManholeHandler);
  registry.register(moveCordonHandler);
  registry.register(sprintBoostHandler);
  registry.register(swapCharacterHandler);
  registry.register(pullCharacterHandler);
  registry.register(flareRevealHandler);
  registry.register(alibiPeekHandler);
  registry.register(shadowCloakHandler);
  return registry;
}
