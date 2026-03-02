import React from "react";

interface ButtonProps {
  label: string;
  onClick: () => void;
  variant?: "primary" | "secondary";
  disabled?: boolean;
  size?: "sm" | "md" | "lg"; // Branch A: added size prop
}

export function Button({
  label,
  onClick,
  variant = "primary",
  disabled = false,
  size = "md",
}: ButtonProps) {
  return (
    <button
      className={`btn btn--${variant} btn--${size}`}
      onClick={onClick}
      disabled={disabled}
    >
      {label}
    </button>
  );
}
