import { useMemo, useState } from 'react';
import mapClassicJson from '../data/map_classic_2d.json';
import mapExpandedJson from '../data/map_expanded.json';
import charsJson from '../data/characters.json';
import modesJson from '../data/modes.json';
import {
  GameEngine,
  loadCharacterDefinitions,
  type AxialCoord,
  type GameModeConfig,
  type GameState,
  type MapSchema,
} from '../core';
import { SetupScreen } from './components/SetupScreen';
import { TopHud } from './components/TopHud';
import { HexBoard2D } from './components/HexBoard2D';
import { SidePanel } from './components/SidePanel';

export function App() {
  const engine = useMemo(() => new GameEngine(), []);
  const modes = modesJson.modes as GameModeConfig[];
  const maps = useMemo(
    () => [mapClassicJson as MapSchema, mapExpandedJson as MapSchema],
    []
  );
  const characters = useMemo(() => loadCharacterDefinitions(charsJson), []);

  const [gameState, setGameState] = useState<GameState | null>(null);
  const [, setVersion] = useState(0);

  const refresh = (next: GameState) => {
    setGameState(next);
    setVersion((v) => v + 1);
  };

  const handleStartGame = (config: {
    mode: GameModeConfig;
    map: MapSchema;
    selectedCharacterIds: string[];
  }) => {
    const initial = engine.createGame({
      mode: config.mode,
      map: config.map,
      characters,
      selectedCharacterIds: config.selectedCharacterIds,
    });
    refresh(initial);
  };

  if (!gameState) {
    return (
      <SetupScreen
        modes={modes}
        maps={maps}
        characters={characters}
        onStartGame={handleStartGame}
      />
    );
  }

  const moves = engine.getValidMoves(gameState);
  const reachableKeys = new Set(moves.reachableHexes.keys());
  const abilityTargets = engine.getValidAbilityTargets(gameState);
  const accusableIds = engine.getAccusableTargets(gameState);

  const mutate = (fn: (s: GameState) => void) => {
    fn(gameState);
    refresh(gameState);
  };

  return (
    <div className="app-shell">
      <TopHud
        state={gameState}
        onSelectCard={(cid) => mutate((s) => engine.selectCard(s, cid))}
        onResetGame={() => setGameState(null)}
      />

      <main className="main-workspace">
        <section className="board-stage">
          <HexBoard2D
            state={gameState}
            reachableKeys={reachableKeys}
            reachableExitIds={moves.reachableExitIds}
            abilityTargets={abilityTargets}
            onMoveHex={(coord: AxialCoord) =>
              mutate((s) => engine.moveCharacter(s, coord))
            }
            onEscapeExit={(exitId: string) =>
              mutate((s) => engine.escapeViaExit(s, exitId))
            }
            onUseAbilityTarget={(targetId: string) =>
              mutate((s) => engine.useAbility(s, targetId))
            }
          />

          {gameState.phase === 'GameOver' && gameState.winResult && (
            <div className="winner-banner">
              <h2 style={{ margin: '0 0 8px', color: '#fbbf24' }}>
                Kết thúc ván đấu!
              </h2>
              <p style={{ margin: '0 0 16px', lineHeight: 1.5 }}>
                {gameState.winResult.details}
              </p>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setGameState(null)}
              >
                Chơi ván mới
              </button>
            </div>
          )}
        </section>

        <SidePanel
          state={gameState}
          abilityTargets={abilityTargets}
          accusableIds={accusableIds}
          reachableExitIds={moves.reachableExitIds}
          onUseAbility={(id) => mutate((s) => engine.useAbility(s, id))}
          onSkipAbility={() => mutate((s) => engine.skipAbility(s))}
          onAccuse={(id) => mutate((s) => engine.accuseCharacter(s, id))}
          onEscapeExit={(exitId) => mutate((s) => engine.escapeViaExit(s, exitId))}
        />
      </main>
    </div>
  );
}
