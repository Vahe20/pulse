import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { logout, session, type User } from "../../lib/client";

const sessionKey = ["session"] as const;
const workspaceQueries = {
  predicate: (query: { queryKey: readonly unknown[] }) =>
    query.queryKey[0] !== sessionKey[0],
};

export function useWorkspaceSession() {
  const router = useRouter();
  const cache = useQueryClient();
  const auth = useQuery({
    queryKey: sessionKey,
    queryFn: session,
    staleTime: Infinity,
  });
  useEffect(() => {
    const signOut = () => {
      cache.removeQueries(workspaceQueries);
      cache.setQueryData(sessionKey, null);
      router.replace("/login");
    };
    window.addEventListener("pulse-signout", signOut);
    return () => window.removeEventListener("pulse-signout", signOut);
  }, [router, cache]);

  function signIn(user: User, path: readonly string[]) {
    cache.removeQueries(workspaceQueries);
    cache.setQueryData(sessionKey, user);
    if (!path.length || path[0] === "login")
      router.replace(user.role === "STUDENT" ? "/surveys" : "/overview");
  }

  function refreshWorkspace() {
    void cache.invalidateQueries(workspaceQueries);
  }

  async function signOut() {
    await logout();
    window.dispatchEvent(new Event("pulse-signout"));
  }

  return { auth, signIn, signOut, refreshWorkspace };
}
