import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronRight, Shield, User } from "lucide-react";

import { SidebarUserMenu } from "@/components/layout/sidebar-user-menu";
import { CollapsibleContent } from "@/components/ui/collapsible/content";
import { Collapsible } from "@/components/ui/collapsible/root";
import { CollapsibleTrigger } from "@/components/ui/collapsible/trigger";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { useMetricTimeWindowLinkSearch } from "@/hooks/metrics/use-metric-time-window-link-search";
import { useAuth } from "@/lib/auth/context";
import { ADMIN_NAV, PLATFORM_NAV } from "@/lib/nav";
import { APP_NAME } from "@/lib/page-title";
import { canManageServers } from "@/lib/user-flags";

function isUnder(pathname: string, to: string): boolean {
  return pathname === to || pathname.startsWith(`${to}/`);
}

export function AppSidebar() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const timeWindowSearch = useMetricTimeWindowLinkSearch();
  const { user } = useAuth();
  const showAdmin = user ? canManageServers(user.flags) : false;
  const adminItems = ADMIN_NAV.filter(
    (item) => user?.role === "admin" || !item.adminOnly,
  );

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link to="/servers" search={timeWindowSearch}>
                <img
                  src={`${import.meta.env.BASE_URL}favicon.svg`}
                  alt=""
                  aria-hidden
                  className="size-6 shrink-0"
                />
                <span className="truncate text-[15px] font-semibold tracking-tight">
                  {APP_NAME}
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Platform</SidebarGroupLabel>
          <SidebarMenu>
            {PLATFORM_NAV.map((item) => (
              <SidebarMenuItem key={item.to}>
                <SidebarMenuButton
                  asChild
                  tooltip={item.label}
                  isActive={isUnder(pathname, item.to)}
                >
                  <Link to={item.to} search={timeWindowSearch}>
                    <item.icon aria-hidden />
                    <span>{item.label}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>

        {user ? (
          <SidebarGroup>
            <SidebarGroupLabel>Manage</SidebarGroupLabel>
            <SidebarMenu>
              {showAdmin ? (
                <Collapsible
                  asChild
                  defaultOpen={isUnder(pathname, "/admin")}
                  className="group/collapsible"
                >
                  <SidebarMenuItem>
                    <CollapsibleTrigger asChild>
                      <SidebarMenuButton
                        tooltip="Admin"
                        isActive={isUnder(pathname, "/admin")}
                      >
                        <Shield aria-hidden />
                        <span>Admin</span>
                        <ChevronRight
                          className="ml-auto transition-transform group-data-[state=open]/collapsible:rotate-90"
                          aria-hidden
                        />
                      </SidebarMenuButton>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <SidebarMenuSub>
                        {adminItems.map((item) => (
                          <SidebarMenuSubItem key={item.to}>
                            <SidebarMenuSubButton
                              asChild
                              isActive={isUnder(pathname, item.to)}
                            >
                              <Link to={item.to}>
                                <item.icon aria-hidden />
                                <span>{item.label}</span>
                              </Link>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        ))}
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </SidebarMenuItem>
                </Collapsible>
              ) : null}
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  tooltip="Account"
                  isActive={isUnder(pathname, "/account")}
                >
                  <Link to="/account">
                    <User aria-hidden />
                    <span>Account</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroup>
        ) : null}
      </SidebarContent>

      <SidebarFooter>
        <SidebarUserMenu />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
