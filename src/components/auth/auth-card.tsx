import type { ReactNode } from "react";

export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="auth-card form-card shape-card">
      <h1 className="form-title">{title}</h1>
      {children}
    </section>
  );
}
