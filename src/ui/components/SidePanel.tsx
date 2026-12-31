import { useState } from 'react';
import {
  computeCharacterVisibility,
  type AbilityTarget,
  type GameState,
} from '../../core';

interface SidePanelProps {
  state: GameState;
  abilityTargets: AbilityTarget[];
  accusableIds: string[];
  reachableExitIds: string[];
  onUseAbility: (targetId: string) => void;
  onSkipAbility: () => void;
  onAccuse: (targetCharacterId: string) => void;
  onEscapeExit: (exitId: string) => void;
}

export function SidePanel({
  state,
  abilityTargets,
  accusableIds,
  reachableExitIds,
  onUseAbility,
  onSkipAbility,
  onAccuse,
  onEscapeExit,
}: SidePanelProps) {
  const [peekPlayerId, setPeekPlayerId] = useState<string | null>(null);
  const visMap = computeCharacterVisibility(state);
  const activeChar = state.activeCharacterId
    ? state.characters[state.activeCharacterId]
    : null;

  const canSkipAbility =
    state.phase === 'BeforeMoveAbility' || state.phase === 'AfterMoveAbility';

  return (
    <aside className="side-panel">
      {/* Active Turn Actions */}
      <div className="panel-section">
        <h3>Hành động lượt</h3>
        {!activeChar ? (
          <p style={{ margin: 0, fontSize: 12, color: '#94a3b8' }}>
            Chọn 1 thẻ nhân vật ở khay phía trên để bắt đầu lượt.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 13 }}>
              <strong>{activeChar.definition.name}</strong>
              <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
                {activeChar.definition.description}
              </div>
            </div>

            {reachableExitIds.length > 0 && state.phase === 'Move' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {reachableExitIds.map((exitId) => (
                  <button
                    key={exitId}
                    type="button"
                    className="btn-primary"
                    onClick={() => onEscapeExit(exitId)}
                  >
                    Thoát thân qua {exitId}!
                  </button>
                ))}
              </div>
            )}

            {abilityTargets.length > 0 &&
              (state.phase === 'BeforeMoveAbility' ||
                state.phase === 'AfterMoveAbility' ||
                (state.phase === 'Move' &&
                  activeChar.definition.abilityTiming === 'InsteadOfMove')) && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ fontSize: 11, color: '#c084fc', fontWeight: 700 }}>
                    KỸ NĂNG ({activeChar.definition.abilityTiming}):
                  </div>
                  {abilityTargets.slice(0, 6).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onUseAbility(t.id)}
                      style={{ textAlign: 'left', fontSize: 12 }}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              )}

            {canSkipAbility && (
              <button type="button" onClick={onSkipAbility}>
                Bỏ qua kỹ năng
              </button>
            )}

            {accusableIds.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ fontSize: 11, color: '#f87171', fontWeight: 700 }}>
                  BUỘC TỘI (KỀ CẬN):
                </div>
                {accusableIds.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className="btn-danger"
                    onClick={() => onAccuse(id)}
                  >
                    Buộc tội {state.characters[id]?.definition.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Secret Role Peek (Local Pass & Play) */}
      <div className="panel-section">
        <h3>Vai trò bí mật (Soi nhanh)</h3>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {state.players.map((p) => (
            <button
              key={p.id}
              type="button"
              style={{ fontSize: 11, padding: '4px 8px' }}
              onClick={() =>
                setPeekPlayerId((prev) => (prev === p.id ? null : p.id))
              }
            >
              {peekPlayerId === p.id ? `Ẩn (${p.name})` : `Soi (${p.name})`}
            </button>
          ))}
        </div>
        {peekPlayerId && (
          <div
            style={{
              marginTop: 8,
              padding: 8,
              borderRadius: 6,
              background: '#0b111a',
              fontSize: 12,
            }}
          >
            {(() => {
              const p = state.players.find((x) => x.id === peekPlayerId);
              if (!p) return null;
              if (p.role === 'Jack') {
                const cid = state.jackAssignments[p.id];
                const cname = state.characters[cid]?.definition.name ?? cid;
                return (
                  <span style={{ color: '#f87171' }}>
                    <strong>{p.name}</strong> là <strong>{cname}</strong>!
                  </span>
                );
              }
              const alibis = (state.revealedAlibis[p.id] ?? []).map(
                (id) => state.characters[id]?.definition.name ?? id
              );
              return (
                <span style={{ color: '#38bdf8' }}>
                  <strong>{p.name}</strong> là Detective. Alibi đã soi:{' '}
                  {alibis.length ? alibis.join(', ') : 'Chưa có'}.
                </span>
              );
            })()}
          </div>
        )}
      </div>

      {/* Suspects Roster */}
      <div className="panel-section">
        <h3>Nghi phạm ({state.characterOrder.length})</h3>
        <div className="suspect-grid">
          {state.characterOrder.map((id) => {
            const ch = state.characters[id];
            const isVis = visMap[id];
            return (
              <div
                key={id}
                className={`suspect-chip ${ch.suspectStatus}`}
                title={ch.definition.description}
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: ch.definition.accentColor,
                    flexShrink: 0,
                  }}
                />
                <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {ch.definition.name}
                </span>
                <span title={isVis ? 'Đang lộ diện' : 'Trong bóng tối'}>
                  {isVis ? '☀' : '☾'}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Turn Log */}
      <div className="panel-section">
        <h3>Nhật ký ván đấu</h3>
        <div className="log-list">
          {[...state.logs].reverse().map((entry, idx) => (
            <div key={idx}>
              <strong style={{ color: '#d4af37' }}>[L{entry.round}]</strong>{' '}
              {entry.message}
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
