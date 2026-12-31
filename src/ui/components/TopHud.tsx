import type { GameState } from '../../core';

interface TopHudProps {
  state: GameState;
  onSelectCard: (characterId: string) => void;
  onResetGame: () => void;
}

export function TopHud({ state, onSelectCard, onResetGame }: TopHudProps) {
  const activePlayer = state.players.find((p) => p.id === state.activePlayerId);
  const rounds = Array.from({ length: state.mode.maxRounds }, (_, i) => i + 1);

  return (
    <header className="top-hud">
      <div className="hud-meta">
        <button type="button" onClick={onResetGame} title="Quay lại Setup">
          ← Setup
        </button>
        <span className="mode-badge">{state.mode.label}</span>

        <div className="round-track" title="Bộ đếm lượt">
          {rounds.map((r) => (
            <div
              key={r}
              className={`round-pip ${
                r === state.round ? 'active' : r < state.round ? 'past' : ''
              }`}
            >
              {r}
            </div>
          ))}
        </div>

        <div style={{ fontSize: 13 }}>
          <span style={{ color: '#94a3b8' }}>Lượt của: </span>
          <strong
            style={{
              color: activePlayer?.role === 'Jack' ? '#f87171' : '#38bdf8',
            }}
          >
            {activePlayer?.name ?? state.activePlayerId}
          </strong>
          <span style={{ color: '#94a3b8', marginLeft: 8 }}>
            [{state.phase}]
          </span>
        </div>
      </div>

      <div className="card-tray">
        {state.deck.roundCardIds.map((id) => {
          const ch = state.characters[id];
          if (!ch) return null;
          const isUsed = state.deck.usedCardIds.includes(id);
          const isSelected = state.activeCharacterId === id;
          const canSelect = state.phase === 'SelectCard' && !isUsed;

          return (
            <button
              key={id}
              type="button"
              disabled={!canSelect && !isSelected}
              onClick={() => canSelect && onSelectCard(id)}
              className={`action-card ${isSelected ? 'selected' : ''} ${
                isUsed ? 'used' : ''
              }`}
              title={ch.definition.description}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, width: '100%' }}>
                <span
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: '50%',
                    background: ch.definition.accentColor,
                    flexShrink: 0,
                  }}
                />
                <strong style={{ fontSize: 12 }}>{ch.definition.name}</strong>
              </div>
              <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                {ch.definition.maxMoveSteps} bước • {ch.definition.abilityTiming}
              </div>
            </button>
          );
        })}
      </div>
    </header>
  );
}
