import { describe, expect, it } from 'vitest';
import mapJson from '../src/data/map_expanded.json';
import charsJson from '../src/data/characters.json';
import modesJson from '../src/data/modes.json';
import {
  GameEngine,
  loadCharacterDefinitions,
  type GameModeConfig,
  type MapSchema,
} from '../src/core';

const modes = modesJson.modes as GameModeConfig[];
const map = mapJson as MapSchema;
const characters = loadCharacterDefinitions(charsJson);

function getMode(id: GameModeConfig['id']): GameModeConfig {
  const m = modes.find((x) => x.id === id);
  if (!m) throw new Error(`Missing mode ${id}`);
  return m;
}

describe('Game Modes & Win Conditions', () => {
  it('TwoPlayer_1v1: draws 4 cards and ends when Detective accuses Jack correctly', () => {
    const engine = new GameEngine();
    const state = engine.createGame({
      mode: getMode('TwoPlayer_1v1'),
      map,
      characters,
      seed: 42,
      forcedJackAssignments: { jack_1: 'char_02' },
    });

    expect(state.deck.roundCardIds).toHaveLength(4);
    expect(state.activePlayerId).toBe('det_1');

    // Place det_1's picked character adjacent to char_02 and accuse
    const cardId = state.deck.roundCardIds.find((id) => id !== 'char_02')!;
    engine.selectCard(state, cardId);
    if (state.phase === 'BeforeMoveAbility') {
      engine.skipAbility(state);
    }

    // Move char_02 next to actor for testing accusation
    const actor = state.characters[cardId];
    state.characters['char_02'].pos = { q: actor.pos.q + 1, r: actor.pos.r };

    engine.accuseCharacter(state, 'char_02');
    expect(state.phase).toBe('GameOver');
    expect(state.winResult?.reason).toBe('jacks_eliminated');
    expect(state.winResult?.winnerPlayerIds).toEqual(['det_1']);
  });

  it('ThreePlayer_2Det_1Jack: 6 cards/round and both Detectives win when one catches Jack', () => {
    const engine = new GameEngine();
    const state = engine.createGame({
      mode: getMode('ThreePlayer_2Det_1Jack'),
      map,
      characters,
      seed: 77,
      forcedJackAssignments: { jack_1: 'char_03' },
    });

    expect(state.deck.roundCardIds).toHaveLength(6);
    expect(state.activePlayerId).toBe('det_1');

    const cardId = state.deck.roundCardIds.find((id) => id !== 'char_03')!;
    engine.selectCard(state, cardId);
    if (state.phase === 'BeforeMoveAbility') engine.skipAbility(state);

    const actor = state.characters[cardId];
    state.characters['char_03'].pos = { q: actor.pos.q + 1, r: actor.pos.r };
    engine.accuseCharacter(state, 'char_03');

    expect(state.phase).toBe('GameOver');
    expect(state.winResult?.winnerTeam).toBe('detectives');
    expect(state.winResult?.winnerPlayerIds).toEqual(['det_1', 'det_2']);
  });

  it('ThreePlayer_2Jack_FFA_1Det: whichever Jack escapes first wins immediately', () => {
    const engine = new GameEngine();
    const state = engine.createGame({
      mode: getMode('ThreePlayer_2Jack_FFA_1Det'),
      map,
      characters,
      seed: 101,
      forcedJackAssignments: { jack_1: 'char_01', jack_2: 'char_04' },
    });

    expect(state.deck.roundCardIds).toHaveLength(6);

    // Ensure char_04 (jack_2) is in the dark and next to uncordoned exit_e (6,0)
    // Turn off any nearby gaslight and move other characters away so char_04 is In the Dark
    state.map.gaslights.forEach((g) => (g.lit = false));
    Object.values(state.characters).forEach((c, idx) => {
      c.pos = { q: -3 + (idx % 3), r: 3 + Math.floor(idx / 3) };
    });
    state.characters['char_04'].pos = { q: 5, r: 0 };

    // Force roundCardIds to include char_04 and set active player to jack_2
    if (!state.deck.roundCardIds.includes('char_04')) {
      state.deck.roundCardIds[0] = 'char_04';
    }
    state.activePlayerId = 'jack_2';

    engine.selectCard(state, 'char_04');
    expect(state.characters['char_04'].wasInDarkAtTurnStart).toBe(true);

    const moves = engine.getValidMoves(state);
    expect(moves.reachableExitIds).toContain('exit_e');

    engine.escapeViaExit(state, 'exit_e');
    expect(state.phase).toBe('GameOver');
    expect(state.winResult?.reason).toBe('jack_escaped');
    expect(state.winResult?.winnerPlayerIds).toEqual(['jack_2']);
    expect(state.winResult?.winnerTeam).toBe('jack_2');
  });

  it('ThreePlayer_2Jack_FFA_1Det: catching 1st Jack continues the game until 2nd Jack is caught', () => {
    const engine = new GameEngine();
    const state = engine.createGame({
      mode: getMode('ThreePlayer_2Jack_FFA_1Det'),
      map,
      characters,
      seed: 202,
      forcedJackAssignments: { jack_1: 'char_01', jack_2: 'char_04' },
    });

    const cardId = state.deck.roundCardIds.find(
      (id) => id !== 'char_01' && id !== 'char_04'
    )!;
    engine.selectCard(state, cardId);
    if (state.phase === 'BeforeMoveAbility') engine.skipAbility(state);

    const actor = state.characters[cardId];
    state.characters['char_01'].pos = { q: actor.pos.q + 1, r: actor.pos.r };

    engine.accuseCharacter(state, 'char_01');
    expect(state.caughtJackIds).toEqual(['jack_1']);
    expect(state.phase).not.toBe('GameOver');
    expect(state.winResult).toBeNull();
  });
});
