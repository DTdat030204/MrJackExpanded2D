import { describe, expect, it } from 'vitest';
import mapJson from '../src/data/map_expanded.json';
import classicMapJson from '../src/data/map_classic_2d.json';
import { coordKey, findReachableHexes, loadMapState } from '../src/core';
import type { MapSchema } from '../src/core';

describe('Expanded HexGrid & MapLoader', () => {
  it('loads classic 2D flat-top map matching the reference layout', () => {
    const map = loadMapState(classicMapJson as MapSchema);
    expect(map.schema.orientation).toBe('flat');
    expect(map.validHexKeys.size).toBe(73);
    expect(map.buildingKeys.size).toBe(14);
    expect(map.gaslights).toHaveLength(8);
    expect(map.manholes).toHaveLength(9);
    expect(map.exits).toHaveLength(4);
  });
  it('loads expanded radius-6 map with 127 hexes, 10 gaslights, 10 manholes, 8 exits', () => {
    const map = loadMapState(mapJson as MapSchema);
    expect(map.validHexKeys.size).toBe(127);
    expect(map.gaslights).toHaveLength(10);
    expect(map.manholes).toHaveLength(10);
    expect(map.exits).toHaveLength(8);
    expect(map.buildingKeys.size).toBe(24);
  });

  it('blocks buildings normally but allows passing through when canPassBuildings=true', () => {
    const map = loadMapState(mapJson as MapSchema);
    // Building exists at (-2, 0). Start at (-3, 0), target (-1, 0) is across (-2, 0).
    const normal = findReachableHexes(map, { q: -3, r: 0 }, {
      maxSteps: 2,
      canPassBuildings: false,
      canUseManholes: false,
      occupiedKeys: new Set(),
      allowEscapeOnExit: false,
    });
    expect(normal.reachableHexes.has(coordKey({ q: -2, r: 0 }))).toBe(false);
    expect(normal.reachableHexes.has(coordKey({ q: -1, r: 0 }))).toBe(false);

    const parkour = findReachableHexes(map, { q: -3, r: 0 }, {
      maxSteps: 2,
      canPassBuildings: true,
      canUseManholes: false,
      occupiedKeys: new Set(),
      allowEscapeOnExit: false,
    });
    // Cannot land ON building, but can pass through to (-1, 0)
    expect(parkour.reachableHexes.has(coordKey({ q: -2, r: 0 }))).toBe(false);
    expect(parkour.reachableHexes.has(coordKey({ q: -1, r: 0 }))).toBe(true);
  });

  it('supports teleporting between open manholes in 1 step', () => {
    const map = loadMapState(mapJson as MapSchema);
    // Stand on open manhole mh_1 at (-1, 1); open manhole mh_5 is far away at (0, 4)
    const withManhole = findReachableHexes(map, { q: -1, r: 1 }, {
      maxSteps: 1,
      canPassBuildings: false,
      canUseManholes: true,
      occupiedKeys: new Set(),
      allowEscapeOnExit: false,
    });
    expect(withManhole.reachableHexes.has(coordKey({ q: 0, r: 4 }))).toBe(true);
    // Closed manhole mh_6 at (-2, -2) should NOT be reachable
    expect(withManhole.reachableHexes.has(coordKey({ q: -2, r: -2 }))).toBe(false);
  });

  it('only allows escaping via uncordoned exits when allowEscapeOnExit=true', () => {
    const map = loadMapState(mapJson as MapSchema);
    // exit_e is at (6, 0) uncordoned; exit_ne is at (6, -6) cordoned
    const res = findReachableHexes(map, { q: 5, r: 0 }, {
      maxSteps: 2,
      canPassBuildings: false,
      canUseManholes: false,
      occupiedKeys: new Set(),
      allowEscapeOnExit: true,
    });
    expect(res.reachableExitIds).toContain('exit_e');

    const resCordoned = findReachableHexes(map, { q: 5, r: -5 }, {
      maxSteps: 2,
      canPassBuildings: false,
      canUseManholes: false,
      occupiedKeys: new Set(),
      allowEscapeOnExit: true,
    });
    expect(resCordoned.reachableExitIds).not.toContain('exit_ne');
  });
});
