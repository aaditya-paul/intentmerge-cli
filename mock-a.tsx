import React from "react";

// Branch A added color prop
export function Button({ title, color }: { title: string; color?: string }) {
  const x = 1;
  return (
    <button className="base-btn" style={{ color }}>
      {title}
    </button>
  );
}
