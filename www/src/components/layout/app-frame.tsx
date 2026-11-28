import { useEffect, useState } from "react";

import { AppBreadcrumbs } from "@/components/layout/app-breadcrumbs";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { CommandSearch } from "@/components/layout/command-search";
import { NavbarDockProvider } from "@/components/layout/navbar-dock";
import { ThemeSwitcher } from "@/components/site/theme-switcher";
import { Separator } from "@/components/ui/separator";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";

const SIDEBAR_COOKIE = "sidebar_state";

function readSidebarCookie(): boolean | null {
  const match = new RegExp(`(?:^|; )${SIDEBAR_COOKIE}=(true|false)`).exec(
    document.cookie,
  );
  return match ? match[1] === "true" : null;
}

export function AppFrame({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  const [dockTarget, setDockTarget] = useState<HTMLDivElement | null>(null);

  // The cookie is only readable on the client; sync after hydration.
  useEffect(() => {
    const stored = readSidebarCookie();
    if (stored !== null) {
      setOpen(stored);
    }
  }, []);

  return (
    <SidebarProvider
      open={open}
      onOpenChange={setOpen}
      style={{ "--sidebar-width": "14.5rem" } as React.CSSProperties}
    >
      <AppSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-[52px] shrink-0 items-center gap-2 border-b border-border bg-background px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator
            orientation="vertical"
            className="mr-2 data-[orientation=vertical]:h-4 data-[orientation=vertical]:self-center"
          />
          <AppBreadcrumbs />
          <div className="ml-auto flex min-w-0 items-center gap-2">
            <div ref={setDockTarget} className="contents" />
            <CommandSearch />
            <ThemeSwitcher />
          </div>
        </header>
        <NavbarDockProvider value={dockTarget}>{children}</NavbarDockProvider>
      </div>
    </SidebarProvider>
  );
}
