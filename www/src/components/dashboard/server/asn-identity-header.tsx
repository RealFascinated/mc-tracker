import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { EntityCardStats } from "@/components/dashboard/grids/entity-metrics-grid";
import { useMetricTimeWindowLinkSearch } from "@/hooks/metrics/use-metric-time-window-link-search";
import type { AsnDetailResponse } from "@/lib/api/asns";
import { asnDetailSearch, asnDisplayName } from "@/lib/api/asns";

type AsnIdentityHeaderProps = {
  asn: Pick<AsnDetailResponse, "asn" | "asnOrg" | "playersOnline" | "peaks">;
  linkToDetail?: boolean;
  layout?: "card" | "page";
  trailing?: ReactNode;
};

export function AsnIdentityHeader({
  asn,
  linkToDetail = false,
  layout = "card",
  trailing,
}: AsnIdentityHeaderProps) {
  const timeWindowSearch = useMetricTimeWindowLinkSearch();
  const displayName = asnDisplayName(asn);
  const nameContent =
    layout === "page" ? (
      <h1 className="entity-metrics-name">{displayName}</h1>
    ) : (
      <div className="entity-metrics-name">{displayName}</div>
    );

  const identity = (
    <div className="entity-metrics-identity min-w-0 flex-1 max-sm:basis-full">
      <div className="min-w-0">
        <div className="entity-metrics-title-row">
          {linkToDetail && asn.asn ? (
            <Link
              to="/asns/$asn"
              params={{ asn: asn.asn }}
              search={asnDetailSearch(asn.asnOrg, timeWindowSearch)}
              className="min-w-0 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:text-primary dark:focus-visible:ring-primary"
            >
              {nameContent}
            </Link>
          ) : (
            nameContent
          )}
        </div>
        <div className="entity-metrics-subtitle">
          {asn.asn || "Unknown ASN"}
        </div>
      </div>
    </div>
  );
  const stats = (
    <EntityCardStats playersOnline={asn.playersOnline} peaks={asn.peaks} />
  );

  if (layout === "page") {
    return (
      <div className="server-detail-header">
        <div className="flex flex-wrap items-start justify-between gap-4">
          {identity}
          {trailing ? <div className="shrink-0">{trailing}</div> : null}
        </div>
        {stats}
      </div>
    );
  }

  return (
    <div className="entity-metrics-card-header">
      {identity}
      {stats}
    </div>
  );
}
