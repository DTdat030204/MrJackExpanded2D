import type { AbilityTiming, CharacterDefinition } from './types';

const VALID_TIMINGS = new Set<AbilityTiming>([
  'BeforeMove',
  'AfterMove',
  'InsteadOfMove',
  'Passive',
]);

export interface RawCharacterInput
  extends Omit<CharacterDefinition, 'abilityTiming' | 'abilityParams'> {
  abilityTiming: string;
  abilityParams?: Record<string, string | number | boolean | undefined>;
}

export interface CharacterDataset {
  characters: RawCharacterInput[];
}

export function loadCharacterDefinitions(
  data: CharacterDataset | RawCharacterInput[]
): CharacterDefinition[] {
  const list = Array.isArray(data) ? data : data.characters;
  if (!Array.isArray(list) || list.length === 0) {
    throw new Error('Character dataset must contain at least one character');
  }

  const seenIds = new Set<string>();
  return list.map((c) => {
    if (!c.id || !c.name) {
      throw new Error('Character must have id and name');
    }
    if (seenIds.has(c.id)) {
      throw new Error(`Duplicate character id: ${c.id}`);
    }
    seenIds.add(c.id);
    if (typeof c.maxMoveSteps !== 'number' || c.maxMoveSteps < 0) {
      throw new Error(`Invalid maxMoveSteps for character ${c.id}`);
    }
    if (!VALID_TIMINGS.has(c.abilityTiming as AbilityTiming)) {
      throw new Error(`Invalid abilityTiming "${c.abilityTiming}" for character ${c.id}`);
    }
    const cleanParams: Record<string, string | number | boolean> | undefined = c.abilityParams
      ? Object.fromEntries(
          Object.entries(c.abilityParams).filter(([, v]) => v !== undefined)
        ) as Record<string, string | number | boolean>
      : undefined;

    return {
      ...c,
      abilityTiming: c.abilityTiming as AbilityTiming,
      abilityParams: cleanParams,
    };
  });
}
