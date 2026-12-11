import type { ReactNode } from "react";
export function Panel({
  title,
  subtitle,
  action,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={"panel " + className}>
      <div className="panel-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Empty({ children = "Todavía no hay registros para mostrar." }: { children?: ReactNode }) {
  return (
    <div className="empty-state">
      <span>↗</span>
      <h3>Todo en orden por aquí</h3>
      <p>{children}</p>
    </div>
  );
}
