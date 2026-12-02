"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
}: BottomSheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      onClose();
    };

    // Fallback light-dismiss when closedby="any" is unsupported
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("close", handleClose);
    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);

    return () => {
      dialog.removeEventListener("close", handleClose);
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: "any" } as Record<string, string>)}
      className="eco-bottom-sheet m-0 mt-auto w-full max-w-[430px] justify-self-center rounded-t-2xl border-x border-t border-ledger-border bg-ledger-surface p-0 text-ledger-ink shadow-xl open:flex open:max-h-[88dvh] open:flex-col"
    >
      <div className="flex shrink-0 flex-col border-b border-ledger-border px-4 pt-2.5 pb-3">
        <div
          aria-hidden="true"
          className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-ledger-border"
        />
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 id={titleId} className="text-base font-bold text-ledger-ink">
              {title}
            </h1>
            {subtitle ? (
              <p className="mt-0.5 text-xs text-ledger-secondary">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sheet"
            className="-mr-1.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-ledger-muted transition active:scale-[0.98] hover:bg-ledger-recessed hover:text-ledger-ink"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      <div className="overflow-y-auto px-4 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))]">
        {children}
      </div>
    </dialog>
  );
}
