import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { errorMessage } from "@/lib/api/error-message";
import { login } from "@/lib/auth";
import { useAuth } from "@/lib/auth/context";
import { adminLandingPath } from "@/lib/auth/require-admin";
import { validateLoginCredentials } from "@/lib/auth/validation";
import { userDisplayName } from "@/lib/auth/user-display";
import { canManageServers } from "@/lib/user-flags";

function AuthForm() {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = validateLoginCredentials({ username, password });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Invalid credentials");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await login(parsed.data);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      setUser(result.user);
      toast.success(`Signed in as ${userDisplayName(result.user)}`);
      await navigate({
        to: canManageServers(result.user.flags)
          ? adminLandingPath(result.user)
          : "/account",
      });
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
      <div className="grid gap-2">
        <Label htmlFor="username">Username or email</Label>
        <Input
          id="username"
          name="username"
          autoComplete="username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>
      <Button type="submit" variant="default" disabled={isSubmitting}>
        {isSubmitting ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}

export { AuthForm };
