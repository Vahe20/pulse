"use client";

import { Menu, Moon, Sun, X } from "lucide-react";
import { useEffect, useState } from "react";

import { Dashboard } from "../dashboard";
import { Directory } from "../directory";
import { IssuePage } from "../issue";
import { SurveyPage } from "../survey";
import { Load, useAction } from "../ui";
import s from "../workspace.module.scss";
import { LoginForm } from "./login-form";
import { useWorkspaceSession } from "./use-workspace-session";
import { useWorkspaceTheme } from "./use-workspace-theme";
import { workspaceLinks, WorkspaceNavigation } from "./workspace-navigation";

export function Workspace({ path }: { path: string[] }) {
  const { auth, signIn, signOut, refreshWorkspace } = useWorkspaceSession();
  const { dark, toggleTheme } = useWorkspaceTheme();
  const [mobile, setMobile] = useState(false);
  const [toast, setToast] = useState("");
  const signOutAction = useAction();

  useEffect(() => {
    if (!mobile) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobile(false);
        document.getElementById("pulse-menu-toggle")?.focus();
      }
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [mobile]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  if (auth.isLoading) return <Load />;
  if (!auth.data) return <LoginForm onLogin={(user) => signIn(user, path)} />;

  const user = auth.data;
  const visible = workspaceLinks(user.role);
  const view = path[0] && path[0] !== "login" ? path[0] : visible[0][0];
  const active = visible.find(([p]) => p === view);
  const id = path[1];
  const done = (msg: string) => {
    setToast(msg);
    refreshWorkspace();
  };
  return (
    <div className={s.layout}>
      <WorkspaceNavigation
        user={user}
        visible={visible}
        view={view}
        mobile={mobile}
        onClose={() => setMobile(false)}
        onLogout={() => signOutAction.run(signOut)}
      />
      <div className={s.main}>
        <header>
          <button
            className={s.menu}
            id="pulse-menu-toggle"
            aria-controls="pulse-sidebar"
            aria-expanded={mobile}
            aria-label="Toggle navigation"
            onClick={() => setMobile(!mobile)}
          >
            {mobile ? <X /> : <Menu />}
          </button>
          <span>
            Workspace / <b>{active?.[1] || "Unavailable"}</b>
          </span>
          <button aria-label="Toggle theme" onClick={toggleTheme}>
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </header>
        <main key={path.join("/")}>
          {!active ? (
            <h1>Page unavailable</h1>
          ) : view === "overview" ? (
            <Dashboard user={user} />
          ) : view === "surveys" || view === "analysis" ? (
            <SurveyPage id={id} view={view} user={user} done={done} />
          ) : view === "issues" ? (
            <IssuePage id={id} user={user} done={done} />
          ) : (
            <Directory view={view} user={user} done={done} />
          )}
        </main>
      </div>
      {(toast || signOutAction.error) && (
        <div role="status" className={s.toast}>
          {toast || signOutAction.error}
        </div>
      )}
    </div>
  );
}
