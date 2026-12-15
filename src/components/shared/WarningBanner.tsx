import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { StatusBanner } from "@/components/ui/StatusBanner";

interface WarningBannerProps {
  icon: LucideIcon;
  message: ReactNode;
  /** Optional inline recovery action rendered to the right of the message. */
  action?: { label: string; onClick: () => void };
}

/**
 * Legacy amber warning banner (CMPX-15). Kept as a thin wrapper over
 * `ui/StatusBanner` so there is exactly one banner implementation; prefer
 * importing `StatusBanner` directly in new code.
 */
export function WarningBanner({ icon, message, action }: WarningBannerProps) {
  return (
    <StatusBanner
      variant="warning"
      icon={icon}
      message={message}
      action={action}
    />
  );
}
