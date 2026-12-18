"use client";

import { useState } from "react";

type ConfirmAction = () => Promise<void>;

interface ConfirmModalProps {
  /** Title shown above the confirmation text */
  title: string;
  /** Text describing what action will be taken */
  text: string;
  /** Called when the user confirms */
  onConfirm: ConfirmAction;
  /** Called when the user cancels */
  onCancel?: () => void;
  /** Disabled while a transaction is pending */
  disabled?: boolean;
}

export function ConfirmModal({ title, text, onConfirm, onCancel, disabled }: ConfirmModalProps) {
  const [confirmed, setConfirmed] = useState<boolean | null>(null);

  const handleConfirm = async () => {
    setConfirmed(true);
    await onConfirm();
    setConfirmed(false);
  };

  const handleCancel = () => {
    setConfirmed(null);
    onCancel?.();
  };

  if (confirmed === null) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
        <div className="rounded-lg border border-neutral-800 bg-neutral-900/80 p-8 max-w-sm w-full flex flex-col items-center gap-4">
          <h3 className="text-lg font-medium">{title}</h3>
          <p className="text-neutral-300">{text}</p>
          <div className="flex gap-3">
            <button
              onClick={handleCancel}
              disabled={disabled}
              className="rounded-md border border-neutral-700 px-4 py-2 text-sm font-medium text-neutral-300 hover:bg-neutral-800 disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirm}
              disabled={disabled || confirmed === true}
              className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-40"
            >
              {confirmed === true ? "Submitting…" : "Confirm"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // When confirmed, immediately call onConfirm and unmount
  if (confirmed === true) {
    onConfirm().then(() => {
      // Component will unmount after onConfirm resolves
    });
    return null;
  }

  return null;
}