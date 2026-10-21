import type { ReactNode } from "react";

export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="auth">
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
