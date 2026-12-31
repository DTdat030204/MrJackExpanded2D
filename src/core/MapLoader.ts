import { coordKey, generateHexGrid } from './HexGrid';
import type { MapSchema, MapState } from './types';

export function loadMapState(schema: MapSchema): MapState {
  if (!schema || (!schema.customHexes?.length && (typeof schema.hexRadius !== 'number' || schema.hexRadius < 1))) {
    throw new Error('Invalid map schema: provide customHexes or hexRadius >= 1');
  }

  const allCoords = schema.customHexes?.length
    ? schema.customHexes
    : generateHexGrid(schema.hexRadius);
  const validHexKeys = new Set(allCoords.map(coordKey));

  const buildingKeys = new Set<string>();
  for (const b of schema.buildingHexes) {
    const k = coordKey(b);
    if (!validHexKeys.has(k)) {
      throw new Error(`Building hex (${b.q}, ${b.r}) is outside map bounds`);
    }
    buildingKeys.add(k);
  }

  for (const lamp of schema.gaslights) {
    const k = coordKey(lamp);
    if (!validHexKeys.has(k) || buildingKeys.has(k)) {
      throw new Error(`Gaslight ${lamp.id} at (${lamp.q}, ${lamp.r}) is on invalid/building hex`);
    }
  }

  for (const mh of schema.manholes) {
    const k = coordKey(mh);
    if (!validHexKeys.has(k) || buildingKeys.has(k)) {
      throw new Error(`Manhole ${mh.id} at (${mh.q}, ${mh.r}) is on invalid/building hex`);
    }
  }

  for (const exit of schema.exits) {
    const k = coordKey(exit);
    if (!validHexKeys.has(k) || buildingKeys.has(k)) {
      throw new Error(`Exit ${exit.id} at (${exit.q}, ${exit.r}) is on invalid/building hex`);
    }
  }

  return {
    schema,
    validHexKeys,
    buildingKeys,
    gaslights: schema.gaslights.map((g) => ({ ...g })),
    manholes: schema.manholes.map((m) => ({ ...m })),
    exits: schema.exits.map((e) => ({ ...e })),
  };
}

export function cloneMapState(map: MapState): MapState {
  return {
    schema: map.schema,
    validHexKeys: map.validHexKeys,
    buildingKeys: map.buildingKeys,
    gaslights: map.gaslights.map((g) => ({ ...g })),
    manholes: map.manholes.map((m) => ({ ...m })),
    exits: map.exits.map((e) => ({ ...e })),
  };
}

export function extinguishScheduledGaslights(map: MapState, round: number): string[] {
  const extinguished: string[] = [];
  for (const lamp of map.gaslights) {
    if (lamp.lit && lamp.extinguishOnRound === round) {
      lamp.lit = false;
      extinguished.push(lamp.id);
    }
  }
  return extinguished;
}
