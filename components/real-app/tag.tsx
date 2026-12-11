// Insignia de estado, tonos iguales a la demo (danger/warning/success/neutral)
// vía las clases .tag ya definidas en app/globals.css.
export function Tag({ children, tone }: { children: string; tone?: string }) {
  const t =
    tone ??
    (/Vencid|Crítica|Bloquead|Fuera de servicio|Rechazad|No cumple/.test(children)
      ? "danger"
      : /Próximo|En curso|En espera|Pendiente|En tránsito/.test(children)
        ? "warning"
        : /Al día|Operativo|Completad|Resuelt|Disponible|Cumple/.test(children)
          ? "success"
          : "neutral");
  return <span className={"tag " + t}>{children}</span>;
}
