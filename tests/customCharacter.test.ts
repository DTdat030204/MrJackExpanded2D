import { describe, expect, it } from 'vitest';
import mapJson from '../src/data/map_expanded.json';
import charsJson from '../src/data/characters.json';
import modesJson from '../src/data/modes.json';
import {
  AbilityRegistry,
  createDefaultAbilityRegistry,
  GameEngine,
  loadCharacterDefinitions,
  type CharacterDefinition,
  type GameModeConfig,
  type IAbilityHandler,
  type MapSchema,
} from '../src/core';

describe('Modular Custom Character & AbilityRegistry', () => {
  it('loads a custom character from JSON and executes a newly registered ability without modifying GameEngine', () => {
    const customRegistry: AbilityRegistry = createDefaultAbilityRegistry();

    const blackoutHandler: IAbilityHandler = {
      id: 'custom_blackout',
      getValidTargets({ actor }) {
        return [
          {
            id: 'trigger_blackout',
            label: 'Tắt toàn bộ đèn đường',
            kind: 'self',
            coord: actor.pos,
          },
        ];
      },
      execute({ state }) {
        state.map.gaslights.forEach((g) => {
          g.lit = false;
        });
        return {
          success: true,
          message: 'Custom Blackout: tất cả đèn đường đã tắt!',
        };
      },
    };

    customRegistry.register(blackoutHandler);

    const customChar: CharacterDefinition = {
      id: 'custom_01',
      name: 'Nightwatch Nikola',
      maxMoveSteps: 3,
      canPassBuildings: false,
      canUseManholes: true,
      abilityId: 'custom_blackout',
      abilityTiming: 'BeforeMove',
      portraitPath: '/portraits/custom_01.svg',
      accentColor: '#22d3ee',
    };

    const allChars = [
      ...loadCharacterDefinitions(charsJson),
      customChar,
    ];

    const engine = new GameEngine(customRegistry);
    const mode = (modesJson.modes as GameModeConfig[])[0];
    const state = engine.createGame({
      mode,
      map: mapJson as MapSchema,
      characters: allChars,
      seed: 12,
    });

    // Put custom_01 into the round tray and select it
    state.deck.roundCardIds[0] = 'custom_01';
    engine.selectCard(state, 'custom_01');
    expect(state.phase).toBe('BeforeMoveAbility');

    const targets = engine.getValidAbilityTargets(state);
    expect(targets).toHaveLength(1);
    expect(targets[0].id).toBe('trigger_blackout');

    engine.useAbility(state, 'trigger_blackout');
    expect(state.map.gaslights.every((g) => !g.lit)).toBe(true);
    expect(state.phase).toBe('Move');
  });
});
