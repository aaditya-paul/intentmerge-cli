import React, { useRef } from "react";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

// Branch B: rewrote pointer event handling to use ref instead of target check
export function Modal({ isOpen, onClose, title, children }: ModalProps) {
  if (!isOpen) return null;

  const backdropRef = useRef<HTMLDivElement>(null);
  // Branch B: uses pointer down vs pointer up comparison to prevent accidental drag-close
  const pointerDown = useRef<EventTarget | null>(null);

  const handlePointerDown = (e: React.PointerEvent) => {
    pointerDown.current = e.target;
  };
  const handlePointerUp = (e: React.PointerEvent) => {
    if (
      pointerDown.current === backdropRef.current &&
      e.target === backdropRef.current
    ) {
      onClose();
    }
  };

  return (
    <div
      ref={backdropRef}
      className="modal-backdrop"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
    >
      <div className="modal">
        <div className="modal__header">
          <h2>{title}</h2>
          <button onClick={onClose}>✕</button>
        </div>
        <div className="modal__body">{children}</div>
      </div>
    </div>
  );
}
