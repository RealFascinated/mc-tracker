import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { CircleUser, Network, Search } from "lucide-react";
import { useEffect, useState } from "react";

import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { ServerFavicon } from "@/components/dashboard/server/favicon";
import { Kbd } from "@/components/ui/kbd";
import { useMetricTimeWindowLinkSearch } from "@/hooks/metrics/use-metric-time-window-link-search";
import { asnDetailSearch, asnDisplayName } from "@/lib/api/asns";
import { DEFAULT_ASN_SORT } from "@/lib/api/asn-sort";
import { asnsQueryOptions } from "@/lib/api/asns.queries";
import { formatServerHost } from "@/lib/api/servers";
import { serversSearchQueryOptions } from "@/lib/api/servers.queries";
import { useAuth } from "@/lib/auth/context";
import { ADMIN_NAV, PLATFORM_NAV } from "@/lib/nav";
import { canManageServers } from "@/lib/user-flags";

const SEARCH_DEBOUNCE_MS = 150;
const SEARCH_RESULT_LIMIT = 8;

export function CommandSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const navigate = useNavigate();
  const timeWindowSearch = useMetricTimeWindowLinkSearch();
  const { user } = useAuth();

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((value) => !value);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const timer = globalThis.setTimeout(
      () => setDebouncedQuery(query.trim()),
      SEARCH_DEBOUNCE_MS,
    );
    return () => globalThis.clearTimeout(timer);
  }, [query]);

  const searchEnabled = open && debouncedQuery.length > 0;
  const { data: serversData } = useQuery({
    ...serversSearchQueryOptions(debouncedQuery, SEARCH_RESULT_LIMIT),
    enabled: searchEnabled,
  });
  const { data: asnsData } = useQuery({
    ...asnsQueryOptions({
      sort: DEFAULT_ASN_SORT,
      search: debouncedQuery,
      limit: SEARCH_RESULT_LIMIT,
      offset: 0,
    }),
    enabled: searchEnabled,
  });

  // Server and network results are filtered by the API, so cmdk's own
  // filtering is off and the static page lists are matched here.
  const needle = query.trim().toLowerCase();
  const matchesQuery = (label: string) => label.toLowerCase().includes(needle);
  const pages = [
    ...PLATFORM_NAV.map((item) => ({ ...item, search: timeWindowSearch })),
    ...(user ? [{ to: "/account", label: "Account", icon: CircleUser }] : []),
  ].filter((page) => matchesQuery(page.label));
  const adminPages = (
    user && canManageServers(user.flags)
      ? ADMIN_NAV.filter((item) => user.role === "admin" || !item.adminOnly)
      : []
  ).filter((page) => matchesQuery(page.label));

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      setQuery("");
    }
  }

  function go(action: () => Promise<void>) {
    handleOpenChange(false);
    void action();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex size-8 shrink-0 items-center justify-center gap-2 rounded-lg border border-border bg-card text-[13px] text-muted-foreground transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:w-72 sm:justify-start sm:px-2.5 lg:w-80"
        aria-label="Search"
      >
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="hidden min-w-0 flex-1 truncate text-left sm:block">
          Search servers, networks, pages…
        </span>
        <Kbd className="hidden sm:inline-flex">Ctrl K</Kbd>
      </button>
      <CommandDialog
        open={open}
        onOpenChange={handleOpenChange}
        title="Search"
        description="Search servers, networks and pages"
      >
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Search servers, networks, pages…"
            value={query}
            onValueChange={setQuery}
          />
          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>
            {pages.length > 0 ? (
              <CommandGroup heading="Pages">
                {pages.map((page) => {
                  const Icon = page.icon;
                  return (
                    <CommandItem
                      key={page.to}
                      value={`page ${page.label}`}
                      onSelect={() =>
                        go(() =>
                          navigate({
                            to: page.to,
                            search: "search" in page ? page.search : undefined,
                          }),
                        )
                      }
                    >
                      <Icon className="text-muted-foreground" />
                      {page.label}
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            ) : null}
            {adminPages.length > 0 ? (
              <>
                <CommandSeparator />
                <CommandGroup heading="Admin">
                  {adminPages.map((page) => {
                    const Icon = page.icon;
                    return (
                      <CommandItem
                        key={page.to}
                        value={`admin ${page.label}`}
                        onSelect={() => go(() => navigate({ to: page.to }))}
                      >
                        <Icon className="text-muted-foreground" />
                        {page.label}
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              </>
            ) : null}
            {serversData && serversData.servers.length > 0 ? (
              <>
                <CommandSeparator />
                <CommandGroup heading="Servers">
                  {serversData.servers.map((server) => (
                    <CommandItem
                      key={server.id}
                      value={`server ${server.id}`}
                      onSelect={() =>
                        go(() =>
                          navigate({
                            to: "/servers/$serverId",
                            params: { serverId: server.id },
                            search: timeWindowSearch,
                          }),
                        )
                      }
                    >
                      <ServerFavicon
                        name={server.name}
                        favicon={server.favicon}
                        className="size-5! rounded-sm"
                      />
                      <span className="truncate">{server.name}</span>
                      <span className="ml-auto truncate text-xs text-muted-foreground">
                        {formatServerHost(server.host, server.port)}
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            ) : null}
            {asnsData && asnsData.asns.length > 0 ? (
              <>
                <CommandSeparator />
                <CommandGroup heading="Networks">
                  {asnsData.asns.map((asn) => (
                    <CommandItem
                      key={`${asn.asn}-${asn.asnOrg}`}
                      value={`network ${asn.asn} ${asn.asnOrg}`}
                      onSelect={() =>
                        go(() =>
                          navigate({
                            to: "/asns/$asn",
                            params: { asn: asn.asn },
                            search: asnDetailSearch(
                              asn.asnOrg,
                              timeWindowSearch,
                            ),
                          }),
                        )
                      }
                    >
                      <Network className="text-muted-foreground" />
                      <span className="truncate">{asnDisplayName(asn)}</span>
                      <span className="ml-auto text-xs text-muted-foreground">
                        {asn.asn}
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            ) : null}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
