import type { AxialCoord, CharacterState, GameState } from './types';

export interface AbilityTarget {
  id: string;
  label: string;
  kind: 'gaslight' | 'manhole' | 'exit' | 'character' | 'self' | 'pair';
  coord?: AxialCoord;
  secondaryCoord?: AxialCoord;
  payload?: Record<string, string>;
}

export interface AbilityContext {
  state: GameState;
  actor: CharacterState;
  playerId: string;
}

export interface AbilityExecutionResult {
  success: boolean;
  message: string;
  consumedMove?: boolean;
}

export interface IAbilityHandler {
  readonly id: string;
  getValidTargets(ctx: AbilityContext): AbilityTarget[];
  execute(ctx: AbilityContext, target: AbilityTarget): AbilityExecutionResult;
}

export class AbilityRegistry {
  private readonly handlers = new Map<string, IAbilityHandler>();

  register(handler: IAbilityHandler): void {
    this.handlers.set(handler.id, handler);
  }

  get(abilityId: string): IAbilityHandler | undefined {
    return this.handlers.get(abilityId);
  }

  has(abilityId: string): boolean {
    return this.handlers.has(abilityId);
  }

  listIds(): string[] {
    return Array.from(this.handlers.keys());
  }
}
