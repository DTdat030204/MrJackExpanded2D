export interface AxialCoord {
  q: number;
  r: number;
}

export type HexKey = string;

export interface BuildingHex extends AxialCoord {
  variant?: string;
}

export interface Gaslight extends AxialCoord {
  id: string;
  lit: boolean;
  extinguishOnRound: number | null;
}

export interface Manhole extends AxialCoord {
  id: string;
  open: boolean;
}

export interface ExitTile extends AxialCoord {
  id: string;
  direction: string;
  cordoned: boolean;
}

export interface MapSchema {
  id: string;
  name: string;
  orientation?: 'pointy' | 'flat';
  hexRadius: number;
  customHexes?: AxialCoord[];
  bounds: {
    qMin: number;
    qMax: number;
    rMin: number;
    rMax: number;
  };
  buildingHexes: BuildingHex[];
  gaslights: Gaslight[];
  manholes: Manhole[];
  exits: ExitTile[];
  spawnHexes: AxialCoord[];
}

export interface MapState {
  schema: MapSchema;
  validHexKeys: Set<HexKey>;
  buildingKeys: Set<HexKey>;
  gaslights: Gaslight[];
  manholes: Manhole[];
  exits: ExitTile[];
}

export type AbilityTiming = 'BeforeMove' | 'AfterMove' | 'InsteadOfMove' | 'Passive';

export interface CharacterDefinition {
  id: string;
  name: string;
  maxMoveSteps: number;
  canPassBuildings: boolean;
  canUseManholes: boolean;
  abilityId: string;
  abilityTiming: AbilityTiming;
  abilityParams?: Record<string, number | string | boolean>;
  portraitPath: string;
  accentColor: string;
  description?: string;
}

export type SuspectStatus = 'suspect' | 'cleared' | 'caught';

export interface CharacterState {
  definition: CharacterDefinition;
  pos: AxialCoord;
  suspectStatus: SuspectStatus;
  forcedVisibleThisRound: boolean;
  bonusMoveSteps: number;
  wasInDarkAtTurnStart: boolean;
}

export type PlayerRole = 'Detective' | 'Jack';

export interface PlayerConfig {
  id: string;
  name: string;
  role: PlayerRole;
  team: string;
}

export type GameModeId =
  | 'TwoPlayer_1v1'
  | 'ThreePlayer_2Det_1Jack'
  | 'ThreePlayer_2Jack_FFA_1Det';

export type VisibilityRule = 'single_jack' | 'any_jack_exposed' | 'per_jack';
export type AccuseWinRule = 'eliminate_all' | 'catch_first';

export interface GameModeConfig {
  id: GameModeId;
  label: string;
  description: string;
  playerCount: number;
  maxRounds: number;
  cardsPerRound: number;
  minCharacterPoolSize: number;
  players: PlayerConfig[];
  oddRoundOrder: string[];
  evenRoundOrder: string[];
  visibilityRule: VisibilityRule;
  accuseWinRule: AccuseWinRule;
}

export type TurnPhase =
  | 'SelectCard'
  | 'BeforeMoveAbility'
  | 'Move'
  | 'AfterMoveAbility'
  | 'GameOver';

export interface WinResult {
  winnerTeam: string;
  winnerPlayerIds: string[];
  reason: 'jack_escaped' | 'jacks_eliminated' | 'jack_survived' | 'wrong_accusation';
  details: string;
}

export interface VisibilityReport {
  round: number;
  isExposed: boolean;
  visibleCharacterIds: string[];
  clearedCharacterIds: string[];
  summary: string;
}

export interface TurnDeckState {
  poolIds: string[];
  drawPile: string[];
  roundCardIds: string[];
  usedCardIds: string[];
  pickOrder: string[];
  pickIndex: number;
}

export interface LogEntry {
  round: number;
  playerId?: string;
  message: string;
}

export interface GameState {
  mode: GameModeConfig;
  map: MapState;
  round: number;
  phase: TurnPhase;
  players: PlayerConfig[];
  jackAssignments: Record<string, string>; // jackPlayerId -> characterId
  caughtJackIds: string[];
  characters: Record<string, CharacterState>;
  characterOrder: string[];
  alibiDeck: string[];
  revealedAlibis: Record<string, string[]>; // playerId -> characterId[]
  deck: TurnDeckState;
  activePlayerId: string;
  activeCharacterId: string | null;
  hasMovedThisTurn: boolean;
  hasUsedAbilityThisTurn: boolean;
  lastVisibilityReport: VisibilityReport | null;
  winResult: WinResult | null;
  logs: LogEntry[];
  rngSeed: number;
}
