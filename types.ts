
export enum GameState {
  MENU = 'MENU',
  TUTORIAL = 'TUTORIAL',
  SEARCHING = 'SEARCHING',
  DECISION = 'DECISION',
  SHOP = 'SHOP',
  RANK_UP = 'RANK_UP',
  GAME_OVER = 'GAME_OVER'
}

export interface AppData {
  name: string;
  category: string; 
  pros: string[];
  cons: string[];
  reason: string;
  isActuallySafe: boolean; 
  bribe?: number; 
}

export interface Rank {
  name: string;
  multiplier: number;
  decisionsRequired: number;
}

export interface ShopItem {
  id: string;
  name: string;
  description: string;
  price: number;
  bonus: number;
  category: 'Hardware' | 'Software' | 'Comfort' | 'Status';
}

export interface PlayerStats {
  money: number;
  rankIndex: number;
  decisionsCount: number;
  totalDecisions: number;
  ownedItems: string[];
  strikes: number; 
  tutorialStep: number;
  winStreak: number; // For amnesty logic
}
