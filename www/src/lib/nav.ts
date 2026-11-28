import {
  Columns2,
  Network,
  Server,
  Settings,
  Sparkles,
  Users,
} from "lucide-react";

export const PLATFORM_NAV = [
  { to: "/servers", label: "Servers", icon: Server },
  { to: "/compare", label: "Compare", icon: Columns2 },
  { to: "/asns", label: "Networks", icon: Network },
] as const;

export const ADMIN_NAV = [
  { to: "/admin/servers", label: "Servers", icon: Server, adminOnly: false },
  {
    to: "/admin/suggestions",
    label: "Suggestions",
    icon: Sparkles,
    adminOnly: false,
  },
  { to: "/admin/users", label: "Users", icon: Users, adminOnly: true },
  { to: "/admin/settings", label: "Settings", icon: Settings, adminOnly: true },
] as const;
