import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { Brand } from "@/shared/components/layout/Brand";
import { Icon, type IconName } from "@/shared/components/ui/Icon";

type AuthCardProps = {
  title: string;
  description: string;
  alternateLabel: string;
  alternateTo: string;
  children: ReactNode;
};

const stages: Array<{ icon: IconName; title: string; detail: string }> = [
  { icon: "requests", title: "Request", detail: "Someone needs something. They list the items and an estimate." },
  { icon: "approvals", title: "Approval", detail: "An approver signs it off or sends it back with a comment." },
  { icon: "rfqs", title: "RFQ", detail: "Vendors are attached and their quotations come in." },
  { icon: "awards", title: "Award", detail: "Quotes are compared line by line and one vendor is chosen." },
];

export function AuthCard({
  title,
  description,
  alternateLabel,
  alternateTo,
  children,
}: AuthCardProps) {
  return (
    <div className="auth-screen">
      <main className="auth-main">
        <section className="auth-panel" aria-label={title}>
          <Brand className="auth-brand" />

          <div className="auth-copy">
            <h1>{title}</h1>
            <p>{description}</p>
          </div>

          {children}

          <Link viewTransition className="auth-link" to={alternateTo}>
            {alternateLabel}
          </Link>
        </section>
      </main>

      <aside className="auth-aside" aria-label="How ProcureFlow works">
        <h2>From the first request to the final award.</h2>
        <ol className="auth-stages">
          {stages.map((stage) => (
            <li key={stage.title}>
              <span className="auth-stage-icon">
                <Icon name={stage.icon} />
              </span>
              <div>
                <strong>{stage.title}</strong>
                <p>{stage.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}
