import { useQuery } from "@tanstack/react-query";
import { Link, useRouterState } from "@tanstack/react-router";
import { Fragment } from "react";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { useMetricTimeWindowLinkSearch } from "@/hooks/metrics/use-metric-time-window-link-search";
import { asnDisplayName } from "@/lib/api/asns";
import { asnQueryOptions } from "@/lib/api/asns.queries";
import { serverQueryOptions } from "@/lib/api/servers.queries";
import { ADMIN_NAV } from "@/lib/nav";

type Crumb = { label: string; to?: string };

const SECTION_LABELS: Partial<Record<string, { label: string; to?: string }>> =
  {
    servers: { label: "Servers", to: "/servers" },
    asns: { label: "Networks", to: "/asns" },
    compare: { label: "Compare" },
    account: { label: "Account" },
    admin: { label: "Admin" },
    login: { label: "Sign in" },
    signup: { label: "Create account" },
  };

function useCrumbs(): Crumb[] {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const [section = "", child] = pathname.split("/").filter(Boolean);
  const serverId =
    section === "servers" && child ? decodeURIComponent(child) : "";
  const { data: server } = useQuery(serverQueryOptions(serverId));
  const asnId = section === "asns" && child ? decodeURIComponent(child) : "";
  const asnOrgSearch = useRouterState({
    select: (state) => {
      const value = (state.location.search as { asnOrg?: unknown }).asnOrg;
      return typeof value === "string" ? value : "";
    },
  });
  const { data: asnDetail } = useQuery({
    ...asnQueryOptions(asnId, asnOrgSearch),
    enabled: asnId !== "",
  });

  const root = SECTION_LABELS[section];
  if (!root) {
    return [];
  }
  if (!child) {
    return [{ label: root.label }];
  }
  if (section === "servers") {
    return [root, { label: server?.name ?? serverId }];
  }
  if (section === "asns") {
    const fallback = /^\d+$/.test(asnId) ? `AS${asnId}` : asnId;
    return [root, { label: asnDetail ? asnDisplayName(asnDetail) : fallback }];
  }
  if (section === "admin") {
    const page = ADMIN_NAV.find((item) => item.to === `/admin/${child}`);
    return page ? [root, { label: page.label }] : [root];
  }
  return [root];
}

export function AppBreadcrumbs() {
  const crumbs = useCrumbs();
  const timeWindowSearch = useMetricTimeWindowLinkSearch();

  if (crumbs.length === 0) {
    return null;
  }

  return (
    <Breadcrumb className="hidden min-w-0 md:block">
      <BreadcrumbList className="flex-nowrap">
        {crumbs.map((crumb, index) => {
          const isLast = index === crumbs.length - 1;
          return (
            <Fragment key={`${crumb.label}-${index}`}>
              {index > 0 ? <BreadcrumbSeparator /> : null}
              <BreadcrumbItem className="min-w-0">
                {isLast || !crumb.to ? (
                  <BreadcrumbPage className="truncate">
                    {crumb.label}
                  </BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link to={crumb.to} search={timeWindowSearch}>
                      {crumb.label}
                    </Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
