import { useEffect, useRef, useState } from "react";
import type { MouseEvent, ReactNode } from "react";
import { useLocation } from "react-router-dom";

import { Icon } from "@/shared/components/ui/Icon";

/** Slide-in navigation for widths where the sidebar does not fit. */
export function NavDrawer({ children }: { children: ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    dialogRef.current?.close();
  }, [pathname]);

  function open() {
    dialogRef.current?.showModal();
    setIsOpen(true);
  }

  function close() {
    dialogRef.current?.close();
  }

  function handleClick(event: MouseEvent<HTMLDialogElement>) {
    const target = event.target as HTMLElement;
    // The panel fills the dialog, so a click on the dialog itself landed on the backdrop.
    // Links close too, including the one for the page already open.
    if (target === event.currentTarget || target.closest("a")) {
      close();
    }
  }

  return (
    <>
      <button aria-controls="nav-drawer" aria-expanded={isOpen} className="icon-button" onClick={open} type="button">
        <Icon name="menu" />
        <span>Menu</span>
      </button>
      <dialog
        aria-label="Navigation"
        className="nav-drawer"
        id="nav-drawer"
        onClick={handleClick}
        onClose={() => setIsOpen(false)}
        ref={dialogRef}
      >
        <div className="nav-drawer-panel">
          <button aria-label="Close menu" autoFocus className="icon-button nav-drawer-close" onClick={close} type="button">
            <Icon name="close" />
          </button>
          {children}
        </div>
      </dialog>
    </>
  );
}
