import { AbilityRegistry, type AbilityTarget } from './AbilityRegistry';
import { createDefaultAbilityRegistry } from './abilities/defaultAbilities';
import { coordKey, findReachableHexes, hexDistance, type ReachableResult } from './HexGrid';
import { extinguishScheduledGaslights, loadMapState } from './MapLoader';
import { advanceToNextRoundDeck, createTurnDeck, mulberry32, shuffleArray } from './TurnDeck';
import type {
  AxialCoord,
  CharacterDefinition,
  CharacterState,
  GameModeConfig,
  GameState,
  MapSchema,
} from './types';
import { computeCharacterVisibility, evaluateRoundVisibility } from './VisibilityEngine';
import { checkJackEscapeWin, checkRoundLimitWin, resolveAccusation } from './WinConditionEngine';

export interface CreateGameOptions {
  mode: GameModeConfig;
  map: MapSchema;
  characters: CharacterDefinition[];
  selectedCharacterIds?: string[];
  seed?: number;
  forcedJackAssignments?: Record<string, string>;
}

export class GameEngine {
  readonly abilityRegistry: AbilityRegistry;

  constructor(abilityRegistry?: AbilityRegistry) {
    this.abilityRegistry = abilityRegistry ?? createDefaultAbilityRegistry();
  }

  createGame(options: CreateGameOptions): GameState {
    const seed = options.seed ?? Date.now();
    const rng = mulberry32(seed);
    const map = loadMapState(options.map);

    const pool = options.selectedCharacterIds?.length
      ? options.characters.filter((c) => options.selectedCharacterIds!.includes(c.id))
      : options.characters;

    if (pool.length < options.mode.minCharacterPoolSize) {
      throw new Error(
        `Mode ${options.mode.id} requires at least ${options.mode.minCharacterPoolSize} characters, got ${pool.length}`
      );
    }

    if (map.schema.spawnHexes.length < pool.length) {
      throw new Error(
        `Map ${map.schema.id} only has ${map.schema.spawnHexes.length} spawnHexes for ${pool.length} characters`
      );
    }

    const shuffledSpawns = shuffleArray(map.schema.spawnHexes, rng);
    const characters: Record<string, CharacterState> = {};
    const characterOrder: string[] = [];

    pool.forEach((def, idx) => {
      characterOrder.push(def.id);
      characters[def.id] = {
        definition: { ...def },
        pos: { ...shuffledSpawns[idx] },
        suspectStatus: 'suspect',
        forcedVisibleThisRound: false,
        bonusMoveSteps: 0,
        wasInDarkAtTurnStart: false,
      };
    });

    // Assign secret Jack identities
    const jackPlayers = options.mode.players.filter((p) => p.role === 'Jack');
    const jackAssignments: Record<string, string> = {};
    const assignedJackCharIds = new Set<string>();

    if (options.forcedJackAssignments) {
      for (const jp of jackPlayers) {
        const cid = options.forcedJackAssignments[jp.id];
        if (!cid || !characters[cid]) {
          throw new Error(`Invalid forcedJackAssignment for ${jp.id}`);
        }
        jackAssignments[jp.id] = cid;
        assignedJackCharIds.add(cid);
      }
    } else {
      const shuffledIds = shuffleArray(characterOrder, rng);
      jackPlayers.forEach((jp, idx) => {
        const cid = shuffledIds[idx];
        jackAssignments[jp.id] = cid;
        assignedJackCharIds.add(cid);
      });
    }

    const alibiDeck = shuffleArray(
      characterOrder.filter((id) => !assignedJackCharIds.has(id)),
      rng
    );

    const deck = createTurnDeck(characterOrder, options.mode, rng);
    const activePlayerId = deck.pickOrder[0];

    const state: GameState = {
      mode: options.mode,
      map,
      round: 1,
      phase: 'SelectCard',
      players: options.mode.players.map((p) => ({ ...p })),
      jackAssignments,
      caughtJackIds: [],
      characters,
      characterOrder,
      alibiDeck,
      revealedAlibis: {},
      deck,
      activePlayerId,
      activeCharacterId: null,
      hasMovedThisTurn: false,
      hasUsedAbilityThisTurn: false,
      lastVisibilityReport: null,
      winResult: null,
      logs: [
        {
          round: 1,
          message: `Bắt đầu ván đấu: ${options.mode.label} (${pool.length} nhân vật).`,
        },
      ],
      rngSeed: seed,
    };

    extinguishScheduledGaslights(state.map, 1);
    return state;
  }

  selectCard(state: GameState, characterId: string): void {
    this.assertPhase(state, 'SelectCard');
    if (!state.deck.roundCardIds.includes(characterId)) {
      throw new Error(`Card ${characterId} is not in current round tray`);
    }
    if (state.deck.usedCardIds.includes(characterId)) {
      throw new Error(`Card ${characterId} was already used this round`);
    }

    const ch = state.characters[characterId];
    if (!ch) throw new Error(`Unknown character ${characterId}`);

    const visMap = computeCharacterVisibility(state);
    ch.wasInDarkAtTurnStart = !visMap[characterId];
    ch.bonusMoveSteps = 0;

    state.activeCharacterId = characterId;
    state.hasMovedThisTurn = false;
    state.hasUsedAbilityThisTurn = false;

    const player = state.players.find((p) => p.id === state.activePlayerId);
    state.logs.push({
      round: state.round,
      playerId: state.activePlayerId,
      message: `${player?.name ?? state.activePlayerId} chọn ${ch.definition.name}.`,
    });

    if (ch.definition.abilityTiming === 'BeforeMove') {
      const targets = this.getValidAbilityTargets(state);
      if (targets.length > 0) {
        state.phase = 'BeforeMoveAbility';
        return;
      }
    }

    state.phase = 'Move';
  }

  getValidAbilityTargets(state: GameState): AbilityTarget[] {
    if (!state.activeCharacterId) return [];
    const actor = state.characters[state.activeCharacterId];
    const handler = this.abilityRegistry.get(actor.definition.abilityId);
    if (!handler) return [];
    return handler.getValidTargets({
      state,
      actor,
      playerId: state.activePlayerId,
    });
  }

  useAbility(state: GameState, targetId: string): void {
    if (
      state.phase !== 'BeforeMoveAbility' &&
      state.phase !== 'Move' &&
      state.phase !== 'AfterMoveAbility'
    ) {
      throw new Error(`Cannot use ability in phase ${state.phase}`);
    }
    if (!state.activeCharacterId) throw new Error('No active character');

    const actor = state.characters[state.activeCharacterId];
    const timing = actor.definition.abilityTiming;

    if (state.phase === 'BeforeMoveAbility' && timing !== 'BeforeMove') {
      throw new Error('Character does not have a BeforeMove ability');
    }
    if (state.phase === 'Move' && timing !== 'InsteadOfMove') {
      throw new Error('Only InsteadOfMove abilities can be used during Move phase');
    }
    if (state.phase === 'AfterMoveAbility' && timing !== 'AfterMove') {
      throw new Error('Character does not have an AfterMove ability');
    }

    const handler = this.abilityRegistry.get(actor.definition.abilityId);
    if (!handler) {
      throw new Error(`No handler registered for ability ${actor.definition.abilityId}`);
    }

    const targets = handler.getValidTargets({
      state,
      actor,
      playerId: state.activePlayerId,
    });
    const target = targets.find((t) => t.id === targetId);
    if (!target) {
      throw new Error(`Invalid ability target: ${targetId}`);
    }

    const result = handler.execute(
      { state, actor, playerId: state.activePlayerId },
      target
    );

    if (!result.success) {
      throw new Error(result.message);
    }

    state.hasUsedAbilityThisTurn = true;
    state.logs.push({
      round: state.round,
      playerId: state.activePlayerId,
      message: result.message,
    });

    if (timing === 'BeforeMove') {
      state.phase = 'Move';
    } else if (timing === 'InsteadOfMove' && result.consumedMove) {
      state.hasMovedThisTurn = true;
      this.advanceTurn(state);
    } else if (timing === 'AfterMove') {
      this.advanceTurn(state);
    }
  }

  skipAbility(state: GameState): void {
    if (state.phase === 'BeforeMoveAbility') {
      state.phase = 'Move';
      return;
    }
    if (state.phase === 'AfterMoveAbility') {
      this.advanceTurn(state);
      return;
    }
    throw new Error(`Cannot skip ability in phase ${state.phase}`);
  }

  getValidMoves(state: GameState): ReachableResult {
    if (state.phase !== 'Move' || !state.activeCharacterId) {
      return { reachableHexes: new Map(), reachableExitIds: [] };
    }

    const actor = state.characters[state.activeCharacterId];
    const activePlayer = state.players.find((p) => p.id === state.activePlayerId);
    const isThisPlayersJack =
      activePlayer?.role === 'Jack' &&
      !state.caughtJackIds.includes(activePlayer.id) &&
      state.jackAssignments[activePlayer.id] === actor.definition.id;

    const occupiedKeys = new Set<string>();
    for (const id of state.characterOrder) {
      if (id === actor.definition.id) continue;
      const c = state.characters[id];
      if (c.suspectStatus !== 'caught') {
        occupiedKeys.add(coordKey(c.pos));
      }
    }

    return findReachableHexes(state.map, actor.pos, {
      maxSteps: actor.definition.maxMoveSteps + actor.bonusMoveSteps,
      canPassBuildings: actor.definition.canPassBuildings,
      canUseManholes: actor.definition.canUseManholes,
      occupiedKeys,
      allowEscapeOnExit: isThisPlayersJack && actor.wasInDarkAtTurnStart,
    });
  }

  moveCharacter(state: GameState, to: AxialCoord): void {
    this.assertPhase(state, 'Move');
    if (!state.activeCharacterId) throw new Error('No active character');

    const { reachableHexes } = this.getValidMoves(state);
    const key = coordKey(to);
    if (!reachableHexes.has(key)) {
      throw new Error(`Hex (${to.q}, ${to.r}) is not reachable`);
    }

    const actor = state.characters[state.activeCharacterId];
    actor.pos = { ...to };
    actor.bonusMoveSteps = 0;
    state.hasMovedThisTurn = true;

    state.logs.push({
      round: state.round,
      playerId: state.activePlayerId,
      message: `${actor.definition.name} di chuyển đến (${to.q}, ${to.r}).`,
    });

    if (actor.definition.abilityTiming === 'AfterMove') {
      const targets = this.getValidAbilityTargets(state);
      if (targets.length > 0) {
        state.phase = 'AfterMoveAbility';
        return;
      }
    }

    this.advanceTurn(state);
  }

  escapeViaExit(state: GameState, exitId: string): void {
    this.assertPhase(state, 'Move');
    if (!state.activeCharacterId) throw new Error('No active character');

    const { reachableExitIds } = this.getValidMoves(state);
    if (!reachableExitIds.includes(exitId)) {
      throw new Error(`Exit ${exitId} is not reachable for escape`);
    }

    const win = checkJackEscapeWin(
      state,
      state.activePlayerId,
      state.activeCharacterId,
      exitId
    );
    if (!win) {
      throw new Error('Escape conditions not met');
    }

    state.winResult = win;
    state.phase = 'GameOver';
    state.logs.push({
      round: state.round,
      playerId: state.activePlayerId,
      message: win.details,
    });
  }

  getAccusableTargets(state: GameState): string[] {
    if (!state.activeCharacterId) return [];
    if (state.phase !== 'Move' && state.phase !== 'AfterMoveAbility') return [];

    const player = state.players.find((p) => p.id === state.activePlayerId);
    if (!player || player.role !== 'Detective') return [];

    const actor = state.characters[state.activeCharacterId];
    return state.characterOrder.filter((id) => {
      if (id === actor.definition.id) return false;
      const target = state.characters[id];
      if (target.suspectStatus === 'caught') return false;
      return hexDistance(actor.pos, target.pos) <= 1;
    });
  }

  accuseCharacter(state: GameState, targetCharacterId: string): void {
    const accusable = this.getAccusableTargets(state);
    if (!accusable.includes(targetCharacterId)) {
      throw new Error(`Cannot accuse ${targetCharacterId} from current position/phase`);
    }

    const { hitJackPlayerId, winResult } = resolveAccusation(
      state,
      state.activePlayerId,
      targetCharacterId
    );

    if (winResult) {
      state.winResult = winResult;
      state.phase = 'GameOver';
      state.logs.push({
        round: state.round,
        playerId: state.activePlayerId,
        message: winResult.details,
      });
      return;
    }

    if (hitJackPlayerId) {
      const targetName = state.characters[targetCharacterId]?.definition.name ?? targetCharacterId;
      state.logs.push({
        round: state.round,
        playerId: state.activePlayerId,
        message: `Đã bắt được 1 Jack (${targetName})! Trận đấu tiếp tục với Jack còn lại.`,
      });
    }

    this.advanceTurn(state);
  }

  private advanceTurn(state: GameState): void {
    if (state.activeCharacterId) {
      state.deck.usedCardIds.push(state.activeCharacterId);
      state.activeCharacterId = null;
    }

    state.deck.pickIndex += 1;

    // Skip turns belonging to caught Jack players if any remain in pickOrder
    while (
      state.deck.pickIndex < state.deck.pickOrder.length &&
      state.caughtJackIds.includes(state.deck.pickOrder[state.deck.pickIndex])
    ) {
      state.deck.pickIndex += 1;
    }

    const allCardsUsed = state.deck.usedCardIds.length >= state.deck.roundCardIds.length;
    if (state.deck.pickIndex < state.deck.pickOrder.length && !allCardsUsed) {
      state.activePlayerId = state.deck.pickOrder[state.deck.pickIndex];
      state.phase = 'SelectCard';
      return;
    }

    // End of round -> Visibility check
    const report = evaluateRoundVisibility(state);
    state.lastVisibilityReport = report;
    state.logs.push({
      round: state.round,
      message: report.summary,
    });

    for (const id of state.characterOrder) {
      state.characters[id].forcedVisibleThisRound = false;
    }

    const roundWin = checkRoundLimitWin(state);
    if (roundWin) {
      state.winResult = roundWin;
      state.phase = 'GameOver';
      state.logs.push({
        round: state.round,
        message: roundWin.details,
      });
      return;
    }

    // Start next round
    state.round += 1;
    const extinguished = extinguishScheduledGaslights(state.map, state.round);
    if (extinguished.length > 0) {
      state.logs.push({
        round: state.round,
        message: `Đèn ${extinguished.join(', ')} đã tắt đầu lượt ${state.round}.`,
      });
    }

    const rng = mulberry32(state.rngSeed + state.round * 997);
    state.deck = advanceToNextRoundDeck(state.deck, state.round, state.mode, rng);

    // Ensure first picker isn't a caught Jack
    while (
      state.deck.pickIndex < state.deck.pickOrder.length &&
      state.caughtJackIds.includes(state.deck.pickOrder[state.deck.pickIndex])
    ) {
      state.deck.pickIndex += 1;
    }

    state.activePlayerId = state.deck.pickOrder[state.deck.pickIndex];
    state.phase = 'SelectCard';
  }

  private assertPhase(state: GameState, expected: GameState['phase']): void {
    if (state.phase !== expected) {
      throw new Error(`Expected phase ${expected}, but got ${state.phase}`);
    }
  }
}
