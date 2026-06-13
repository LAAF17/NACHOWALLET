import { useEffect, useState } from "react";

export default function AnimatedModal({ open, onClose, children, panelClassName = "" }) {
  const [render, setRender] = useState(open);
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (open) {
      setRender(true);
      const frame = requestAnimationFrame(() => {
        requestAnimationFrame(() => setActive(true));
      });
      return () => cancelAnimationFrame(frame);
    }

    setActive(false);
  }, [open]);

  const handlePanelTransitionEnd = (event) => {
    if (event.target !== event.currentTarget) {
      return;
    }

    if (!active && !open) {
      setRender(false);
    }
  };

  if (!render) {
    return null;
  }

  return (
    <div
      className={`modalBackdrop ${active ? "is-open" : "is-closing"}`}
      onClick={onClose}
    >
      <div
        className={`modalPanel ${active ? "is-open" : "is-closing"} ${panelClassName}`.trim()}
        onClick={(event) => event.stopPropagation()}
        onTransitionEnd={handlePanelTransitionEnd}
        role="dialog"
        aria-modal="true"
      >
        {children}
      </div>
    </div>
  );
}
