import {
  Activity,
  Bell,
  BookOpen,
  CheckSquare,
  ClipboardList,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Settings2,
  Users,
} from "lucide-react";
import Link from "next/link";

import type { User } from "../../lib/client";
import s from "../workspace.module.scss";

const links = [
  ["overview", "Overview", LayoutDashboard],
  ["surveys", "Surveys", ClipboardList],
  ["analysis", "AI analysis", Activity],
  ["issues", "Issues", CheckSquare],
  ["groups", "Groups", Users],
  ["courses", "Courses", BookOpen],
  ["lecturers", "Lecturers", GraduationCap],
  ["users", "Users", Users],
  ["settings", "Settings", Settings2],
  ["notifications", "Notifications", Bell],
] as const;
export function workspaceLinks(role: User["role"]) {
  return links.filter(([route]) => {
    if (role === "STUDENT")
      return route === "surveys" || route === "notifications";
    if (route === "settings" || route === "users")
      return role === "SYSTEM_ADMIN";
    if (route === "groups" || route === "courses" || route === "lecturers")
      return role !== "LECTURER";
    return true;
  });
}

export function WorkspaceNavigation({
  user,
  visible,
  view,
  mobile,
  onClose,
  onLogout,
}: {
  user: User;
  visible: ReturnType<typeof workspaceLinks>;
  view: string;
  mobile: boolean;
  onClose: () => void;
  onLogout: () => void;
}) {
  return (
    <>
      {mobile && (
        <button
          aria-label="Close navigation"
          className={s.scrim}
          onClick={onClose}
        />
      )}
      <aside id="pulse-sidebar" className={mobile ? s.mobileOpen : ""}>
        <span className={s.logo}>
          <Activity /> Pulse
        </span>
        <div className={s.academy}>
          <GraduationCap />
          <span>Academy workspace</span>
        </div>
        <nav>
          {visible.map(([p, title, Icon]) => (
            <Link
              key={p}
              href={"/" + p}
              aria-current={p === view ? "page" : undefined}
              onClick={onClose}
            >
              <Icon size={17} />
              {title}
            </Link>
          ))}
        </nav>
        <footer>
          <span aria-hidden="true" className={s.avatar}>
            {user.name
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((n) => n[0])
              .join("")}
          </span>
          <strong>{user.name}</strong>
          <small>{user.role.replaceAll("_", " ")}</small>
          <button aria-label="Sign out" onClick={onLogout}>
            <LogOut size={17} />
          </button>
        </footer>
      </aside>
    </>
  );
}
