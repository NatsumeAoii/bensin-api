export interface ChangesFeedItem {
  id: string;
  date: string;
  province: string;
  province_slug: string;
  product: string;
  old_price: number;
  new_price: number;
  change_absolute: number;
  change_percent: number;
  title: string;
  description: string;
  url: string;
  pubDate: string;
}

export interface ChangesFeedResult {
  json: {
    version: string;
    title: string;
    description: string;
    synced_at: string;
    feed_url: string;
    json_url: string;
    source_url: string;
    count: number;
    items: ChangesFeedItem[];
  };
  xml: string;
  items: ChangesFeedItem[];
}

interface ChangeEventInput {
  date: string;
  province: string;
  province_slug: string;
  product: string;
  old_price: number;
  new_price: number;
  change_absolute: number;
  change_percent: number;
}

export function buildChangesFeed(
  events: readonly ChangeEventInput[],
  options?: { syncedAt?: string; baseUrl?: string; limit?: number }
): ChangesFeedResult;
