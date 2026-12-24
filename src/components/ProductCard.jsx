import React from "react";
import { Link } from "react-router-dom";
import { ShoppingCart } from "lucide-react";
import { resolveAssetUrl } from "../config/api";
import { trackSelectItem } from "../analytics/analytics";

const resolveImage = resolveAssetUrl;

export default function ProductCard({ product }) {
  const fallbackImage =
    product.category === "chats"
      ? "/assets/chat2.png"
      : "/assets/chien2.png";

  const imageSrc =
    product.image ||
    resolveImage(product.images?.[0]) ||
    resolveImage(fallbackImage);

  const productUrl = product.slug || product.id || product._id;
  const subCategory = typeof product.subCategory === "object"
    ? `${product.subCategory?.name || ""} ${product.subCategory?.slug || ""}`
    : String(product.subCategory || "");
  const isToyProduct = /jouet|toy/i.test(subCategory);
  const colorSwatches = (product.colors || []).filter(
    (color) => color.code || color.hex || color.image || color.name
  );
  const sizePrices = (product.sizes || [])
    .map((entry) => (typeof entry === "object" ? Number(entry.price) : NaN))
    .filter((price) => Number.isFinite(price));
  const legacySizePrices = (product.sizeStocks || [])
    .map((entry) => Number(entry.price))
    .filter((price) => Number.isFinite(price));
  const hasSizePricing = sizePrices.length > 0 || legacySizePrices.length > 0;
  const displayPrice = hasSizePricing
    ? Math.min(...(sizePrices.length ? sizePrices : legacySizePrices))
    : Number(product.price ?? 0);

  const stockStatus =
    !product.available || product.stock <= 0
      ? {
          text: "Rupture de stock",
          className: "bg-[#FDECEC] text-[#B84C47]",
        }
      : product.stock <= 5
      ? {
          text: `Plus que ${product.stock} en stock`,
          className: "bg-[#FFF3E6] text-[#A76228]",
        }
      : {
          text: "En stock",
          className: "bg-[#EEF9F1] text-[#2F7D57]",
        };

  return (
    <article className="group relative flex flex-col rounded-[16px] border border-[#E9E0D6] bg-white shadow-[0_8px_22px_rgba(17,17,17,0.04)] transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(17,17,17,0.05)]">
      <div className="product-image-gradient relative aspect-square overflow-hidden rounded-t-[15px] border-b border-[#E9E0D6] bg-white">
        <Link
          to={`/produit/${productUrl}`}
          onClick={() => trackSelectItem(product)}
          className="flex h-full w-full items-center justify-center overflow-hidden"
        >
          {imageSrc ? (
            <img
              src={imageSrc}
              alt={product.name}
              loading="lazy"
              decoding="async"
              onError={(event) => {
                event.currentTarget.onerror = null;
                event.currentTarget.srcset = "";
                event.currentTarget.src = resolveImage(fallbackImage);
              }}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="text-xs text-[var(--velora-textGray)]">
              Image indisponible
            </div>
          )}
        </Link>

      </div>

      {(product.badge === "special" || product.badge === "new") && (
        <div className={`badge-nouveau${product.badge === "special" ? " badge-nouveau--special" : ""}`}>
          <span>
            <span className="badge-nouveau__text">
              {product.badge === "special" ? "Offre spéciale" : "Nouveau"}
            </span>
          </span>
        </div>
      )}

      <div className="flex flex-col gap-2 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex cursor-default items-center rounded-md border border-[#D9D5CF] bg-white px-2 py-1 text-[8px] font-semibold uppercase tracking-[0.12em] text-[#4E4741] transition-none hover:border-[#D9D5CF] hover:bg-white hover:text-[#4E4741]">
            {product.category || "Produit"}
          </span>
          <span
            className={`inline-flex h-5 w-fit items-center whitespace-nowrap rounded-full px-2 text-[8px] font-semibold ${stockStatus.className}`}
          >
            {stockStatus.text}
          </span>
        </div>

        <Link to={`/produit/${productUrl}`} className="block" onClick={() => trackSelectItem(product)}>
          <h3 className="line-clamp-2 text-[12.5px] font-bold leading-5 text-[var(--velora-primary)]">
            {product.name}
          </h3>
        </Link>

        {/* <p className="line-clamp-2 text-[10.5px] leading-5 text-[var(--velora-textGray)]">
          {product.description
            ? product.description.length > 70
              ? `${product.description.slice(0, 70)}…`
              : product.description
            : null}
        </p> */}

        <div className="flex min-h-7 flex-wrap items-center gap-2 md:min-h-5">
          {!isToyProduct && colorSwatches.slice(0, 4).map((color, index) => (
            <span
              key={`${color.name}-${index}`}
              className="relative h-7 w-7 overflow-hidden rounded-[7px] border border-[#D8C7B2] bg-white md:h-5 md:w-5 md:rounded-[6px]"
              style={{
                backgroundColor: color.code || color.hex || "#F4EEE7",
              }}
              title={color.name}
            >
              {color.type === "image" && color.image && (
                <img
                  src={resolveImage(color.image)}
                  alt={color.name}
                  className="h-full w-full object-cover"
                />
              )}
            </span>
          ))}

          {!isToyProduct && colorSwatches.length === 0 && (
            <span className="text-[9px] font-semibold text-[var(--velora-textGray)]">
              Couleurs variées
            </span>
          )}

          {!isToyProduct && colorSwatches.length > 4 && (
            <span className="text-[9px] font-semibold text-[var(--velora-textGray)]">
              +{colorSwatches.length - 4}
            </span>
          )}
        </div>

        <div>
          <p className="text-[8px] font-bold uppercase tracking-[0.14em] text-[var(--velora-textGray)]">
            {hasSizePricing ? "À partir de" : "Prix"}
          </p>
          <div className="mt-1 flex items-center justify-between gap-2">
            <p className="text-[19px] font-bold leading-none text-[var(--velora-dark)]">
              {Math.floor(displayPrice)}
              <span className="ml-1 text-[11px] font-semibold">DT</span>
            </p>
            <Link
              to={`/produit/${productUrl}`}
              className="group/cart inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7DED2] bg-white text-[var(--velora-dark)] transition-all duration-200 hover:border-[var(--velora-primary)] hover:bg-[var(--velora-primary)] hover:text-white"
              aria-label={`Voir ${product.name}`}
            >
              <ShoppingCart
                size={14}
                className="transition-transform duration-200 group-hover/cart:scale-105"
              />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
