import type { ReactNode } from "react";
import { Aura } from "./Aura";

export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="auth">
      <Aura />
      <a className="logo" href="/">
        On<b>Time</b>
      </a>
      <section className="card">
        <h1>{title}</h1>
        {children}
      </section>
    </main>
  );
}
