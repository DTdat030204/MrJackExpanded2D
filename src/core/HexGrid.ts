import type { AxialCoord, HexKey, MapState } from './types';

export const AXIAL_DIRECTIONS: readonly AxialCoord[] = [
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
] as const;

export function coordKey(c: AxialCoord): HexKey {
  return `${c.q},${c.r}`;
}

export function parseKey(key: HexKey): AxialCoord {
  const [qStr, rStr] = key.split(',');
  return { q: Number(qStr), r: Number(rStr) };
}

export function hexDistance(a: AxialCoord, b: AxialCoord): number {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  const ds = -a.q - a.r - (-b.q - b.r);
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(ds)) / 2;
}

export function getNeighbors(c: AxialCoord): AxialCoord[] {
  return AXIAL_DIRECTIONS.map((d) => ({ q: c.q + d.q, r: c.r + d.r }));
}

export function generateHexGrid(radius: number): AxialCoord[] {
  const coords: AxialCoord[] = [];
  for (let q = -radius; q <= radius; q++) {
    const r1 = Math.max(-radius, -q - radius);
    const r2 = Math.min(radius, -q + radius);
    for (let r = r1; r <= r2; r++) {
      coords.push({ q, r });
    }
  }
  return coords;
}

export function axialToPixel(
  c: AxialCoord,
  size: number,
  orientation: 'pointy' | 'flat' = 'pointy'
): { x: number; y: number } {
  if (orientation === 'flat') {
    const x = size * ((3 / 2) * c.q);
    const y = size * ((Math.sqrt(3) / 2) * c.q + Math.sqrt(3) * c.r);
    return { x, y };
  }
  const x = size * (Math.sqrt(3) * c.q + (Math.sqrt(3) / 2) * c.r);
  const y = size * ((3 / 2) * c.r);
  return { x, y };
}

export interface ReachableOptions {
  maxSteps: number;
  canPassBuildings: boolean;
  canUseManholes: boolean;
  occupiedKeys: Set<HexKey>;
  allowEscapeOnExit: boolean;
}

export interface ReachableResult {
  reachableHexes: Map<HexKey, AxialCoord[]>;
  reachableExitIds: string[];
}

export function findReachableHexes(
  map: MapState,
  start: AxialCoord,
  options: ReachableOptions
): ReachableResult {
  const startKey = coordKey(start);
  const visitedSteps = new Map<HexKey, number>();
  visitedSteps.set(startKey, 0);

  const paths = new Map<HexKey, AxialCoord[]>();
  const reachableExitIds = new Set<string>();

  const queue: Array<{ pos: AxialCoord; steps: number; path: AxialCoord[] }> = [
    { pos: start, steps: 0, path: [] },
  ];

  const openManholes = map.manholes.filter((m) => m.open);

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.steps >= options.maxSteps) {
      continue;
    }

    const nextCandidates: AxialCoord[] = [];

    for (const neighbor of getNeighbors(current.pos)) {
      const nKey = coordKey(neighbor);
      if (!map.validHexKeys.has(nKey)) continue;

      const isBuilding = map.buildingKeys.has(nKey);
      if (isBuilding && !options.canPassBuildings) continue;

      nextCandidates.push(neighbor);
    }

    // Manhole teleportation if standing on an open manhole
    if (options.canUseManholes) {
      const standingOnOpenManhole = openManholes.some(
        (m) => m.q === current.pos.q && m.r === current.pos.r
      );
      if (standingOnOpenManhole) {
        for (const mh of openManholes) {
          if (mh.q !== current.pos.q || mh.r !== current.pos.r) {
            nextCandidates.push({ q: mh.q, r: mh.r });
          }
        }
      }
    }

    for (const nextPos of nextCandidates) {
      const nextKey = coordKey(nextPos);
      const nextSteps = current.steps + 1;
      const prevBest = visitedSteps.get(nextKey);
      if (prevBest !== undefined && prevBest <= nextSteps) continue;

      const nextPath = [...current.path, nextPos];
      visitedSteps.set(nextKey, nextSteps);

      const isBuilding = map.buildingKeys.has(nextKey);
      const isOccupied = options.occupiedKeys.has(nextKey);

      if (!isBuilding && !isOccupied) {
        paths.set(nextKey, nextPath);
      }

      // Check if this hex is an uncordoned exit and Jack is allowed to escape
      if (options.allowEscapeOnExit && !isOccupied) {
        const exit = map.exits.find((e) => e.q === nextPos.q && e.r === nextPos.r);
        if (exit && !exit.cordoned) {
          reachableExitIds.add(exit.id);
        }
      }

      queue.push({ pos: nextPos, steps: nextSteps, path: nextPath });
    }
  }

  return {
    reachableHexes: paths,
    reachableExitIds: Array.from(reachableExitIds),
  };
}
