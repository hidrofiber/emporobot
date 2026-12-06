import type { ReactNode } from "react";
import { sellerHeading, type PublicSeller } from "@/lib/live-catalog";

export function SellerDisclosure({
  seller,
  location,
  dealerLabel,
  privateLabel,
  vatLabel,
  locationLabel,
  privateNotice,
}: {
  seller: PublicSeller;
  location: string;
  dealerLabel: string;
  privateLabel: string;
  vatLabel: string;
  locationLabel: string;
  privateNotice?: ReactNode;
}) {
  const dealer = seller.accountType === "dealer";
  return (
    <section className="panel shape-card seller-disclosure" data-seller-type={seller.accountType}>
      <p className="overline">{dealer ? dealerLabel : privateLabel}</p>
      {privateNotice}
      <b>{sellerHeading(seller)}</b>
      <p>
        <span>{locationLabel}</span>
        {": "}
        {location}
      </p>
      {dealer && seller.vatId ? (
        <p>
          <span>{vatLabel}</span>
          {": "}
          {seller.vatId}
        </p>
      ) : null}
    </section>
  );
}