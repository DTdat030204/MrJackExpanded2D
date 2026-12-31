import {
  axialToPixel,
  coordKey,
  parseKey,
  type AbilityTarget,
  type AxialCoord,
  type GameState,
} from '../../core';

interface HexBoard2DProps {
  state: GameState;
  reachableKeys: Set<string>;
  reachableExitIds: string[];
  abilityTargets: AbilityTarget[];
  onMoveHex: (coord: AxialCoord) => void;
  onEscapeExit: (exitId: string) => void;
  onUseAbilityTarget: (targetId: string) => void;
}

const HEX_SIZE = 38;

function hexPoints(
  cx: number,
  cy: number,
  size: number,
  orientation: 'pointy' | 'flat'
): string {
  const pts: string[] = [];
  const offsetDeg = orientation === 'flat' ? 0 : -30;
  for (let i = 0; i < 6; i++) {
    const angle = ((60 * i + offsetDeg) * Math.PI) / 180;
    pts.push(`${(cx + size * Math.cos(angle)).toFixed(1)},${(cy + size * Math.sin(angle)).toFixed(1)}`);
  }
  return pts.join(' ');
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function HexBoard2D({
  state,
  reachableKeys,
  reachableExitIds,
  abilityTargets,
  onMoveHex,
  onEscapeExit,
  onUseAbilityTarget,
}: HexBoard2DProps) {
  const orientation = state.map.schema.orientation ?? 'pointy';
  const allCoords = Array.from(state.map.validHexKeys).map(parseKey);
  const pixels = allCoords.map((c) => ({
    coord: c,
    key: coordKey(c),
    ...axialToPixel(c, HEX_SIZE, orientation),
  }));

  const buildingVariantMap = new Map<string, string>();
  for (const b of state.map.schema.buildingHexes) {
    buildingVariantMap.set(coordKey(b), b.variant ?? 'manor');
  }

  const minX = Math.min(...pixels.map((p) => p.x)) - HEX_SIZE * 1.5;
  const maxX = Math.max(...pixels.map((p) => p.x)) + HEX_SIZE * 1.5;
  const minY = Math.min(...pixels.map((p) => p.y)) - HEX_SIZE * 1.5;
  const maxY = Math.max(...pixels.map((p) => p.y)) + HEX_SIZE * 1.5;

  const abilityCoordMap = new Map<string, AbilityTarget>();
  for (const t of abilityTargets) {
    if (t.coord && t.kind !== 'pair') {
      abilityCoordMap.set(coordKey(t.coord), t);
    }
  }

  return (
    <svg
      className="board-svg"
      viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`}
      role="img"
      aria-label="Bàn cờ lục giác 2D"
    >
      <defs>
        <radialGradient id="gaslight-glow">
          <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.45" />
          <stop offset="55%" stopColor="#f59e0b" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Outer dark Victorian frame background */}
      <rect
        x={minX}
        y={minY}
        width={maxX - minX}
        height={maxY - minY}
        rx={8}
        fill="#222d3a"
        stroke="#b89446"
        strokeWidth={3}
      />

      {/* Layer 1: Base Hexes & Buildings */}
      {pixels.map(({ coord, key, x, y }) => {
        const isBuilding = state.map.buildingKeys.has(key);
        const variant = buildingVariantMap.get(key) ?? 'manor';
        const isReachable = reachableKeys.has(key);
        const abilityTarget = abilityCoordMap.get(key);

        let fill = isBuilding ? '#394656' : '#586577';
        let stroke = '#cbd5e1';
        let strokeWidth = 1.1;
        let strokeOpacity = 0.55;

        if (isReachable) {
          fill = '#2563eb';
          stroke = '#38bdf8';
          strokeWidth = 2.4;
          strokeOpacity = 1;
        }
        if (abilityTarget) {
          stroke = '#c084fc';
          strokeWidth = 2.6;
          strokeOpacity = 1;
        }

        const handleClick = () => {
          if (isReachable) {
            onMoveHex(coord);
          } else if (abilityTarget) {
            onUseAbilityTarget(abilityTarget.id);
          }
        };

        return (
          <g
            key={key}
            onClick={handleClick}
            style={{ cursor: isReachable || abilityTarget ? 'pointer' : 'default' }}
          >
            <polygon
              points={hexPoints(x, y, HEX_SIZE - 0.8, orientation)}
              fill={fill}
              fillOpacity={isReachable ? 0.65 : 1}
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeOpacity={strokeOpacity}
            />
            {isBuilding && variant === 'courtyard' && (
              <g pointerEvents="none">
                <polygon
                  points={hexPoints(x, y, HEX_SIZE * 0.78, orientation)}
                  fill="#6b5e53"
                  stroke="#1e293b"
                  strokeWidth={1.5}
                />
                <circle cx={x} cy={y} r={8} fill="#475569" stroke="#0f172a" strokeWidth={1.5} />
                <circle cx={x} cy={y} r={4} fill="#0f172a" />
              </g>
            )}
            {isBuilding && variant !== 'courtyard' && (
              <g pointerEvents="none">
                <polygon
                  points={hexPoints(x, y, HEX_SIZE * 0.72, orientation)}
                  fill={
                    variant === 'chapel'
                      ? '#4a3d33'
                      : variant === 'warehouse'
                        ? '#52453b'
                        : '#3e4e5e'
                  }
                  stroke="#0f172a"
                  strokeWidth={1.8}
                />
                {/* Pitched roof ridge */}
                <line
                  x1={x - 14}
                  y1={y - 7}
                  x2={x + 14}
                  y2={y + 7}
                  stroke="#1e293b"
                  strokeWidth={2.5}
                />
                <line
                  x1={x - 14}
                  y1={y - 7}
                  x2={x + 14}
                  y2={y + 7}
                  stroke="#94a3b8"
                  strokeWidth={0.8}
                />
                <rect
                  x={x + 4}
                  y={y - 10}
                  width={6}
                  height={6}
                  fill="#7c2d12"
                  stroke="#0f172a"
                  strokeWidth={1}
                />
              </g>
            )}
          </g>
        );
      })}

      {/* Layer 2: Gaslight Halos */}
      {state.map.gaslights
        .filter((g) => g.lit)
        .map((g) => {
          const { x, y } = axialToPixel(g, HEX_SIZE, orientation);
          return (
            <circle
              key={`glow_${g.id}`}
              cx={x}
              cy={y}
              r={HEX_SIZE * 2.15}
              fill="url(#gaslight-glow)"
              pointerEvents="none"
            />
          );
        })}

      {/* Layer 3: Exits */}
      {state.map.exits.map((ex) => {
        const { x, y } = axialToPixel(ex, HEX_SIZE, orientation);
        const canEscape = reachableExitIds.includes(ex.id);
        return (
          <g
            key={ex.id}
            onClick={() => canEscape && onEscapeExit(ex.id)}
            style={{ cursor: canEscape ? 'pointer' : 'default' }}
          >
            <circle
              cx={x}
              cy={y}
              r={HEX_SIZE * 0.56}
              fill={canEscape ? 'rgba(245, 158, 11, 0.35)' : 'rgba(15, 23, 42, 0.72)'}
              stroke={canEscape ? '#fbbf24' : ex.cordoned ? '#ef4444' : '#cbd5e1'}
              strokeWidth={canEscape ? 3 : 2}
              strokeDasharray={ex.cordoned ? '4 3' : undefined}
            />
            <text
              x={x}
              y={y + 4}
              textAnchor="middle"
              fontSize={10}
              fontWeight={700}
              fill={canEscape ? '#fef08a' : ex.cordoned ? '#fca5a5' : '#e2e8f0'}
              pointerEvents="none"
            >
              {canEscape ? 'EXIT!' : ex.direction}
            </text>
          </g>
        );
      })}

      {/* Layer 4: Manholes (pit + stone rim) */}
      {state.map.manholes.map((mh) => {
        const { x, y } = axialToPixel(mh, HEX_SIZE, orientation);
        return (
          <g key={mh.id} pointerEvents="none">
            <circle
              cx={x}
              cy={y}
              r={HEX_SIZE * 0.42}
              fill={mh.open ? '#090d14' : '#475569'}
              stroke={mh.open ? '#94a3b8' : '#b89446'}
              strokeWidth={2.5}
              strokeDasharray={mh.open ? '3 2' : undefined}
            />
            {mh.open ? (
              <circle cx={x} cy={y} r={HEX_SIZE * 0.24} fill="#020617" />
            ) : (
              <text x={x} y={y + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill="#fde68a">
                ×
              </text>
            )}
          </g>
        );
      })}

      {/* Layer 5: Gaslight Posts (square planter base + lantern) */}
      {state.map.gaslights.map((g) => {
        const { x, y } = axialToPixel(g, HEX_SIZE, orientation);
        return (
          <g key={g.id} pointerEvents="none">
            <rect
              x={x - 12}
              y={y - 12}
              width={24}
              height={24}
              rx={3}
              fill="#334155"
              stroke="#64748b"
              strokeWidth={1.5}
            />
            <circle
              cx={x}
              cy={y}
              r={8}
              fill={g.lit ? '#fbbf24' : '#1e293b'}
              stroke={g.lit ? '#fef3c7' : '#64748b'}
              strokeWidth={1.8}
            />
            <text
              x={x}
              y={y + 3}
              textAnchor="middle"
              fontSize={9}
              fontWeight={700}
              fill={g.lit ? '#0f172a' : '#94a3b8'}
            >
              {g.lit ? '✦' : '•'}
            </text>
          </g>
        );
      })}

      {/* Layer 6: Characters */}
      {state.characterOrder.map((id) => {
        const ch = state.characters[id];
        if (!ch || ch.suspectStatus === 'caught') return null;
        const { x, y } = axialToPixel(ch.pos, HEX_SIZE, orientation);
        const isActive = state.activeCharacterId === id;
        const isCleared = ch.suspectStatus === 'cleared';

        return (
          <g key={id} pointerEvents="none">
            {isActive && (
              <circle
                cx={x}
                cy={y}
                r={HEX_SIZE * 0.54}
                fill="none"
                stroke="#fbbf24"
                strokeWidth={2.5}
                strokeDasharray="4 3"
              />
            )}
            <circle
              cx={x}
              cy={y}
              r={HEX_SIZE * 0.4}
              fill={ch.definition.accentColor}
              stroke={isCleared ? '#64748b' : '#ffffff'}
              strokeWidth={isActive ? 2.8 : 1.8}
              opacity={isCleared ? 0.65 : 1}
            />
            <text
              x={x}
              y={y + 4}
              textAnchor="middle"
              fontSize={11}
              fontWeight={800}
              fill="#0b111a"
            >
              {getInitials(ch.definition.name)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
