"use client";
import { useState } from "react";
export default function MobileMenu({ logo, children }: { logo: React.ReactNode; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <header className={`site-header ${open ? "open" : ""}`}>
      <div className="wrap">
        {logo}
        <button className="burger" aria-expanded={open} aria-label="Toggle menu" onClick={() => setOpen(!open)}>Menu</button>
        {children}
      </div>
    </header>
  );
}
