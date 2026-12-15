import { idCore } from "./id/core";
import { idHistory } from "./id/history";
import { idLocation } from "./id/location";
import { idPrices } from "./id/prices";
import { idTrust } from "./id/trust";

export const idTranslations = {
  ...idCore,
  ...idLocation,
  ...idPrices,
  ...idHistory,
  ...idTrust,
} as const;

export type Locale = "id" | "en";
export type TranslationKey = keyof typeof idTranslations;
