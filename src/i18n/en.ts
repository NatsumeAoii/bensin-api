import { enCore } from "./en/core";
import { enHistory } from "./en/history";
import { enLocation } from "./en/location";
import { enPrices } from "./en/prices";
import { enTrust } from "./en/trust";
import type { TranslationKey } from "./id";

export const enTranslations = {
  ...enCore,
  ...enLocation,
  ...enPrices,
  ...enHistory,
  ...enTrust,
} satisfies Record<TranslationKey, string>;
