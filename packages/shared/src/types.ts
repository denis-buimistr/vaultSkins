/** DTOs shared between API and web. Money in integer cents. */

export type Role = 'user' | 'support' | 'admin';

export interface MeDto {
  id: string;
  steamId: string;
  nickname: string;
  avatarUrl: string | null;
  role: Role;
  balanceCents: number;
  locale: string;
  tradeUrl: string | null;
  ageConfirmed: boolean;
  createdAt: string;
}

export interface ItemDto {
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

export interface CaseSummaryDto {
  id: string;
  slug: string;
  name: string;
  category: string;
  imageUrl: string;
  priceCents: number;
  oldPriceCents: number | null;
  rtp: number;
  itemCount: number;
  badge: string | null;
}

export interface CaseItemDto extends ItemDto {
  weight: number;
  oddsPercent: number;
  ticketFrom: number;
  ticketTo: number;
}

export interface CaseDetailDto extends CaseSummaryDto {
  description: string | null;
  versionId: string;
  version: number;
  totalWeight: number;
  publishedAt: string;
  items: CaseItemDto[];
}

export interface OpeningResultDto {
  openingId: string;
  inventoryItemId: string;
  item: ItemDto;
  roll: number;
  ticket: number;
  nonce: number;
  serverSeedHash: string;
  clientSeed: string;
}

export interface OpenCaseResponseDto {
  results: OpeningResultDto[];
  balanceCents: number;
}

export type InventoryStatus = 'owned' | 'sold' | 'upgraded' | 'withdrawing' | 'withdrawn' | 'contracted';

export interface InventoryItemDto {
  id: string;
  status: InventoryStatus;
  source: string;
  createdAt: string;
  item: ItemDto;
}

export interface LiveDropDto {
  id: string;
  user: { id: string; nickname: string; avatarUrl: string | null };
  item: Pick<ItemDto, 'name' | 'imageUrl' | 'rarityColor' | 'priceCents'>;
  source: 'case' | 'upgrade';
  caseSlug?: string;
  caseImageUrl?: string;
  at: string;
}

export interface FairnessStateDto {
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  previous: { serverSeed: string; serverSeedHash: string; clientSeed: string; finalNonce: number } | null;
}

export interface TransactionDto {
  id: string;
  kind: string;
  amountCents: number;
  balanceAfterCents: number;
  meta: Record<string, unknown> | null;
  createdAt: string;
}

export type DepositStatus = 'pending' | 'succeeded' | 'failed' | 'expired';

export interface DepositDto {
  id: string;
  provider: string;
  amountCents: number;
  bonusCents: number;
  status: DepositStatus;
  checkoutUrl: string | null;
  createdAt: string;
}

export type WithdrawalStatus =
  | 'requested'
  | 'manual_review'
  | 'purchasing'
  | 'sent'
  | 'accepted'
  | 'protection_window'
  | 'settled'
  | 'failed'
  | 'cancelled';

export interface WithdrawalDto {
  id: string;
  status: WithdrawalStatus;
  provider: string;
  item: ItemDto;
  priceCents: number;
  externalId: string | null;
  failureReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UpgradeResultDto {
  win: boolean;
  chance: number;
  roll: number;
  nonce: number;
  serverSeedHash: string;
  clientSeed: string;
  item: ItemDto | null;
  inventoryItemId: string | null;
  balanceCents: number;
}

export interface PublicStatsDto {
  openings: number;
  upgrades: number;
  users: number;
  online: number;
}

export interface Paginated<T> {
  items: T[];
  nextCursor: string | null;
}
