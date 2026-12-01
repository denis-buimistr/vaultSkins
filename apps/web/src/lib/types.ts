/** DTOs returned by the Spring API (money in integer cents). */

export interface Me {
  id: string;
  steamId: string;
  nickname: string;
  avatarUrl: string | null;
  role: 'user' | 'support' | 'admin';
  balanceCents: number;
  locale: string;
  tradeUrl: string | null;
  ageConfirmed: boolean;
  selfExcludedUntil: string | null;
  dailyDepositLimitCents: number | null;
  createdAt: string;
}

export interface SessionInfo {
  authenticated: boolean;
  user: Me | null;
  devLoginEnabled: boolean;
}

export interface Item {
  id: string;
  marketHashName: string;
  name: string;
  weapon: string | null;
  skin: string | null;
  wear: string | null;
  statTrak: boolean;
  rarity: string;
  rarityColor: string;
  imageUrl: string;
  priceCents: number;
}

export interface CaseSummary {
  id: string;
  slug: string;
  name: string;
  category: string;
  imageUrl: string;
  priceCents: number;
  rtp: number;
  itemCount: number;
  badge: string | null;
  status: string;
  theme: string | null;
  topItemPriceCents: number;
}

export interface CaseItem {
  item: Item;
  weight: number;
  oddsPercent: number;
  ticketFrom: number;
  ticketTo: number;
}

export interface CaseDetail {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  category: string;
  imageUrl: string;
  badge: string | null;
  theme: string | null;
  priceCents: number;
  rtp: number;
  rtpAtPublish: number;
  expectedValueCents: number;
  versionId: string;
  version: number;
  totalWeight: number;
  publishedAt: string;
  items: CaseItem[];
}

export interface OpeningResult {
  openingId: string;
  inventoryItemId: string;
  item: Item;
  roll: number;
  ticket: number;
  nonce: number;
  serverSeedHash: string;
  clientSeed: string;
}

export interface OpenResponse {
  results: OpeningResult[];
  balanceCents: number;
  caseVersionId: string;
}

export interface InventoryItem {
  id: string;
  status: 'owned' | 'sold' | 'upgraded' | 'withdrawing' | 'withdrawn';
  source: string;
  createdAt: string;
  acquiredPriceCents: number;
  soldPriceCents: number | null;
  item: Item;
}

export interface InventoryPage {
  items: InventoryItem[];
  nextCursor: string | null;
  ownedCount: number;
  ownedValueCents: number;
}

export interface UpgradeResponse {
  upgradeId: string;
  win: boolean;
  chance: number;
  roll: number;
  nonce: number;
  serverSeedHash: string;
  clientSeed: string;
  target: Item;
  inventoryItemId: string | null;
  balanceCents: number;
}

export interface LiveDrop {
  id: string;
  user: { id: string; nickname: string; avatarUrl: string | null };
  item: { name: string; imageUrl: string; rarityColor: string; priceCents: number };
  source: 'case' | 'upgrade';
  caseSlug: string | null;
  caseImageUrl: string | null;
  at: string;
}

export interface PublicStats {
  openings: number;
  upgrades: number;
  users: number;
  online: number;
}

export interface SeedState {
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  previous: { id: string; serverSeed: string; serverSeedHash: string; clientSeed: string; finalNonce: number; revealedAt: string } | null;
}

export interface StatementLine {
  id: string;
  kind: string;
  amountCents: number;
  balanceAfterCents: number;
  meta: Record<string, unknown> | null;
  createdAt: string;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export interface Deposit {
  id: string;
  provider: string;
  method: string;
  amountCents: number;
  bonusCents: number;
  status: 'pending' | 'succeeded' | 'failed' | 'expired';
  checkoutUrl: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface Withdrawal {
  id: string;
  status: string;
  provider: string;
  item: Item;
  priceCents: number;
  externalId: string | null;
  failureReason: string | null;
  nextActionAt: string | null;
  createdAt: string;
  updatedAt: string;
  userId: string;
}

export interface OpeningHistory {
  id: string;
  caseSlug: string | null;
  caseVersionId: string;
  priceCents: number;
  item: Item;
  roll: number;
  ticket: number;
  nonce: number;
  seedId: string;
  createdAt: string;
}

export interface UpgradeHistory {
  id: string;
  win: boolean;
  chance: number;
  roll: number;
  nonce: number;
  stakeCents: number;
  target: Item;
  seedId: string;
  createdAt: string;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details: Record<string, unknown>;
}
