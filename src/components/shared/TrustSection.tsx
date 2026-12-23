import type { ReactNode } from "react";

interface TrustSectionProps {
  title: string;
  children: ReactNode;
}

/** Editorial section used by the trust/content pages (A8). */
export function TrustSection({ title, children }: TrustSectionProps) {
  return (
    <section className="mt-3">
      <h2 className="text-[15px] font-bold text-stone-900 dark:text-white">
        {title}
      </h2>
      <div className="mt-1.5 max-w-[72ch] space-y-[7.5px] text-sm leading-7 text-stone-600 dark:text-stone-400">
        {children}
      </div>
    </section>
  );
}

interface TrustExternalLinkProps {
  href: string;
  children: ReactNode;
}

export function TrustExternalLink({ href, children }: TrustExternalLinkProps) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="font-semibold text-orange-700 underline decoration-orange-300 underline-offset-2 transition-colors hover:text-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-orange-400 dark:decoration-orange-700 dark:hover:text-orange-300"
    >
      {children}
    </a>
  );
}
