"use client";
import { useRef, type ReactNode } from "react";
import { Button } from "./primitives";
export function Modal({ title, trigger, children, danger = false }: { title: string; trigger: string; children: ReactNode; danger?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return <><Button type="button" variant={danger ? "danger" : "secondary"} onClick={() => dialog.current?.showModal()} aria-haspopup="dialog">{trigger}</Button><dialog className="ui-dialog" ref={dialog} aria-label={title}><div className="ui-dialog-header"><h2>{title}</h2><button type="button" onClick={() => dialog.current?.close()} aria-label="Fechar diálogo">×</button></div>{children}</dialog></>;
}
export function ConfirmDialog(props: { title: string; trigger: string; children: ReactNode }) { return <Modal {...props} danger />; }
