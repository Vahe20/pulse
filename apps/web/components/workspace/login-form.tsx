import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema } from "@pulse/shared";
import { Activity, ArrowRight } from "lucide-react";
import type { CSSProperties } from "react";
import { useForm } from "react-hook-form";

import { login, type User } from "../../lib/client";
import { useAction } from "../ui";
import s from "../workspace.module.scss";

export function LoginForm({ onLogin }: { onLogin: (u: User) => void }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(loginSchema) });
  const a = useAction();
  return (
    <main className={s.login}>
      <div className={s.loginArt}>
        <span className={s.logo}>
          <Activity /> Pulse
        </span>
        <div className={s.waveArt} aria-hidden="true">
          {Array.from({ length: 26 }, (_, i) => (
            <i key={i} style={{ "--i": i } as CSSProperties} />
          ))}
        </div>
        <div className={s.loginCaption}>
          <h1>Student feedback</h1>
          <p>Surveys, insights, and improvements for your academy.</p>
        </div>
      </div>
      <form
        onSubmit={handleSubmit((v) =>
          a.run(async () => onLogin(await login(v))),
        )}
      >
        <h2>Welcome back</h2>
        <p>Sign in to your academy workspace.</p>
        <label>
          Email
          <input type="email" autoComplete="username" {...register("email")} />
        </label>
        {errors.email && <small>{errors.email.message}</small>}
        <label>
          Password
          <input
            type="password"
            autoComplete="current-password"
            {...register("password")}
          />
        </label>
        <button className={s.primary} disabled={a.busy}>
          Sign in <ArrowRight size={17} aria-hidden="true" />
        </button>
        <p role="alert">{a.error}</p>
      </form>
    </main>
  );
}
