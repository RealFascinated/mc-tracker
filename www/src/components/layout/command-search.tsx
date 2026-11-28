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
import { asnsQueryOptions } from "@/lib/api/asns.queries";
import { formatServerHost } from "@/lib/api/servers";
import { serversQueryOptions } from "@/lib/api/servers.queries";
import { useAuth } from "@/lib/auth/context";
import { ADMIN_NAV, PLATFORM_NAV } from "@/lib/nav";
import { canManageServers } from "@/lib/user-flags";

export function CommandSearch() {
  const [open, setOpen] = useState(false);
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

  const { data: serversData } = useQuery({
    ...serversQueryOptions(),
    enabled: open,
  });
  const { data: asnsData } = useQuery({ ...asnsQueryOptions(), enabled: open });

  const pages = [
    ...PLATFORM_NAV.map((item) => ({ ...item, search: timeWindowSearch })),
    ...(user ? [{ to: "/account", label: "Account", icon: CircleUser }] : []),
  ];
  const adminPages =
    user && canManageServers(user.flags)
      ? ADMIN_NAV.filter((item) => user.role === "admin" || !item.adminOnly)
      : [];

  function go(action: () => Promise<void>) {
    setOpen(false);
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
        onOpenChange={setOpen}
        title="Search"
        description="Search servers, networks and pages"
      >
        <Command>
          <CommandInput placeholder="Search servers, networks, pages…" />
          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>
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
                      value={`server ${server.name} ${formatServerHost(server.host, server.port)} ${server.id}`}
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
