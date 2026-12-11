"use client";
import type { FormEvent, ReactNode } from "react";
import { Dialog } from "@/components/ui/dialog";
// Ventana emergente con formulario, igual a las de la demo: título, línea de
// ayuda, campos en cuadrícula y acciones Cancelar / guardar al pie.
export function ModalForm({
  title,
  submitLabel,
  busy,
  error,
  onSubmit,
  onClose,
  children,
  wide = true,
}: {
  title: string;
  submitLabel: string;
  busy?: boolean;
  error?: string;
  onSubmit: (e: FormEvent) => void | Promise<void>;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()} title={title} description="Se guarda en tu base de datos." wide={wide}>
      <form onSubmit={(e) => void onSubmit(e)}>
        <div className="form-grid">{children}</div>
        {error && (
          <p role="alert" className="message error">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn primary" disabled={busy}>
            {busy ? "Guardando…" : submitLabel}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
