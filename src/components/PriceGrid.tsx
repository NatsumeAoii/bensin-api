import type { Product } from "@/types/api";
import { PriceCard } from "@/components/PriceCard";
import { productRank } from "@/utils/products";

interface PriceGridProps {
  products: Product[];
}

/**
 * Responsive product grid — auto-fills prototype-style cards at a 196px
 * minimum and keeps the canonical product order regardless of API order.
 */
export function PriceGrid({ products }: PriceGridProps) {
  const ordered = [...products].sort(
    (a, b) => productRank(a.product) - productRank(b.product)
  );

  return (
    <ul
      className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(196px,1fr))]"
      role="list"
    >
      {ordered.map((product) => (
        <li key={product.product}>
          <PriceCard product={product} />
        </li>
      ))}
    </ul>
  );
}
