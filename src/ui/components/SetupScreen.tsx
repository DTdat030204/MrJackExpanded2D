import { useState } from 'react';
import type { CharacterDefinition, GameModeConfig, MapSchema } from '../../core';

interface SetupScreenProps {
  modes: GameModeConfig[];
  maps: MapSchema[];
  characters: CharacterDefinition[];
  onStartGame: (config: {
    mode: GameModeConfig;
    map: MapSchema;
    selectedCharacterIds: string[];
  }) => void;
}

export function SetupScreen({ modes, maps, characters, onStartGame }: SetupScreenProps) {
  const [selectedModeId, setSelectedModeId] = useState<string>(modes[0].id);
  const [selectedMapId, setSelectedMapId] = useState<string>(maps[0].id);
  const [selectedCharIds, setSelectedCharIds] = useState<string[]>(
    characters.map((c) => c.id)
  );
  const [playerNames, setPlayerNames] = useState<Record<string, string>>({});

  const activeMode = modes.find((m) => m.id === selectedModeId) ?? modes[0];
  const activeMap = maps.find((m) => m.id === selectedMapId) ?? maps[0];
  const canStart = selectedCharIds.length >= activeMode.minCharacterPoolSize;

  const toggleCharacter = (id: string) => {
    setSelectedCharIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleStart = () => {
    if (!canStart) return;
    const customizedMode: GameModeConfig = {
      ...activeMode,
      players: activeMode.players.map((p) => ({
        ...p,
        name: playerNames[p.id]?.trim() || p.name,
      })),
    };
    onStartGame({
      mode: customizedMode,
      map: activeMap,
      selectedCharacterIds: selectedCharIds,
    });
  };

  return (
    <div className="setup-container">
      <h1 style={{ margin: '0 0 6px', color: '#f59e0b' }}>
        Mr. Jack — Whitechapel Expanded (2D)
      </h1>
      <p style={{ margin: '0 0 18px', color: '#94a3b8', fontSize: 14 }}>
        Chọn chế độ chơi, đặt tên phe và chọn pool nhân vật (dữ liệu nạp động từ JSON).
      </p>

      <h3 style={{ margin: '0 0 8px', color: '#d4af37' }}>0. Bản đồ 2D</h3>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 18 }}>
        {maps.map((mp) => (
          <button
            key={mp.id}
            type="button"
            className={`mode-card ${mp.id === activeMap.id ? 'active' : ''}`}
            onClick={() => setSelectedMapId(mp.id)}
            style={{ minWidth: 240 }}
          >
            <div style={{ fontWeight: 700 }}>{mp.name}</div>
            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>
              {mp.customHexes ? `${mp.customHexes.length} ô` : `Bán kính ${mp.hexRadius}`} •{' '}
              {mp.gaslights.length} đèn • {mp.manholes.length} cống • {mp.exits.length} lối thoát
            </div>
          </button>
        ))}
      </div>

      <h3 style={{ margin: '0 0 8px', color: '#d4af37' }}>1. Chế độ chơi</h3>
      <div className="mode-cards">
        {modes.map((m) => (
          <button
            key={m.id}
            type="button"
            className={`mode-card ${m.id === activeMode.id ? 'active' : ''}`}
            onClick={() => setSelectedModeId(m.id)}
          >
            <div style={{ fontWeight: 700, marginBottom: 4 }}>{m.label}</div>
            <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 8 }}>
              {m.description}
            </div>
            <div style={{ fontSize: 11, color: '#38bdf8' }}>
              {m.cardsPerRound} lá/lượt • Tối đa {m.maxRounds} lượt • Pool ≥ {m.minCharacterPoolSize}
            </div>
          </button>
        ))}
      </div>

      <h3 style={{ margin: '0 0 8px', color: '#d4af37' }}>2. Người chơi & Phe</h3>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 20 }}>
        {activeMode.players.map((p) => (
          <div
            key={p.id}
            style={{
              background: '#1b2738',
              border: '1px solid #2c3e55',
              borderRadius: 8,
              padding: '8px 12px',
              minWidth: 200,
            }}
          >
            <div style={{ fontSize: 11, color: p.role === 'Jack' ? '#f87171' : '#38bdf8', fontWeight: 700 }}>
              {p.role.toUpperCase()} ({p.team})
            </div>
            <input
              type="text"
              placeholder={p.name}
              value={playerNames[p.id] ?? ''}
              onChange={(e) =>
                setPlayerNames((prev) => ({ ...prev, [p.id]: e.target.value }))
              }
              style={{
                marginTop: 6,
                width: '100%',
                padding: '5px 8px',
                borderRadius: 4,
                border: '1px solid #334155',
                background: '#0b111a',
                color: '#e2e8f0',
              }}
            />
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ margin: 0, color: '#d4af37' }}>
          3. Pool Nhân vật ({selectedCharIds.length}/{characters.length})
        </h3>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            onClick={() => setSelectedCharIds(characters.map((c) => c.id))}
          >
            Chọn tất cả
          </button>
        </div>
      </div>

      <div className="pool-grid">
        {characters.map((ch) => {
          const isSelected = selectedCharIds.includes(ch.id);
          return (
            <button
              key={ch.id}
              type="button"
              className={`pool-item ${isSelected ? 'selected' : ''}`}
              onClick={() => toggleCharacter(ch.id)}
            >
              <span
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: '50%',
                  background: ch.accentColor,
                  flexShrink: 0,
                }}
              />
              <div style={{ overflow: 'hidden' }}>
                <div style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {ch.name}
                </div>
                <div style={{ fontSize: 11, color: '#94a3b8' }}>
                  {ch.maxMoveSteps} bước • {ch.abilityTiming}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {!canStart && (
        <p style={{ color: '#f87171', fontSize: 13 }}>
          Cần chọn ít nhất {activeMode.minCharacterPoolSize} nhân vật cho chế độ này.
        </p>
      )}

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button
          type="button"
          className="btn-primary"
          disabled={!canStart}
          onClick={handleStart}
          style={{ padding: '10px 22px', fontSize: 15 }}
        >
          Bắt đầu ván đấu
        </button>
      </div>
    </div>
  );
}
