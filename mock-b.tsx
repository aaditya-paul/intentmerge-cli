import React from "react";

export function Button({ title }: { title: string }) {
  // Branch B renamed x to myVar and logic
  const myVar = 2;
  return <button className="base-btn">{title}</button>;
}
