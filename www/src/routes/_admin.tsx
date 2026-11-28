import { Outlet, createFileRoute } from "@tanstack/react-router";

import { requireAdminAccess } from "@/lib/auth/require-admin";

export const Route = createFileRoute("/_admin")({
  beforeLoad: () => requireAdminAccess(),
  component: AdminLayout,
});

function AdminLayout() {
  return (
    <div className="flex flex-col gap-4 p-6">
      <Outlet />
    </div>
  );
}
