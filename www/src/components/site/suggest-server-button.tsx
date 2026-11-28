import { useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { lazy, Suspense, useState } from "react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth/context";

// The dialog pulls in admin form fields + mcutils lookup; load it on demand.
const SuggestServerDialog = lazy(() =>
  import("@/components/dashboard/suggest-server-dialog").then((mod) => ({
    default: mod.SuggestServerDialog,
  })),
);

export function SuggestServerButton() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        onClick={() => {
          if (!isAuthenticated) {
            void navigate({ to: "/login" });
            return;
          }
          setOpen(true);
        }}
      >
        <Plus aria-hidden />
        Suggest a server
      </Button>
      <Suspense fallback={null}>
        <SuggestServerDialog open={open} onOpenChange={setOpen} />
      </Suspense>
    </>
  );
}
