export default function PackDiscountBadge({ pack, placement = "overlay" }) {
  const percentage = pack?.discountType === "percentage"
    ? Math.floor(Number(pack.discountValue || 0))
    : 0;

  if (!Number.isFinite(percentage) || percentage <= 0) return null;

  return (
    <span className={`pack-discount-badge${placement === "card" ? " pack-discount-badge--card" : ""}`}>
      <span>
        <span className="pack-discount-badge__text">Économie de {percentage}%</span>
      </span>
    </span>
  );
}
