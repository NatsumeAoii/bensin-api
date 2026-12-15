import type { ReactNode } from "react";
import { useTranslation } from "@/i18n";
import {
  PageHeader,
  type PageBadge,
  type PageCrumb,
} from "@/components/shared/PageHeader";

export type LocationCrumb = PageCrumb;
export type LocationHeaderBadge = PageBadge;

interface LocationPageHeaderProps {
  crumbs?: LocationCrumb[];
  eyebrow?: string;
  title: string;
  lede?: string;
  badges?: LocationHeaderBadge[];
  action?: ReactNode;
  meta?: ReactNode;
}

/**
 * Location-specific wrapper around the shared editorial header so the
 * breadcrumb landmark keeps its directory-specific label (CMPX-18).
 */
export function LocationPageHeader(props: LocationPageHeaderProps) {
  const { t } = useTranslation();
  return (
    <PageHeader {...props} breadcrumbLabel={t("location.breadcrumbLabel")} />
  );
}
