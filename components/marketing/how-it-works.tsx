"use client";

import { Banknote, Camera, Gavel, KeyRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const STEPS = [
  {
    number: "01",
    title: "Post sorted scrap",
    description:
      "Snap a photo, pick material type and approximate kg, and choose a pickup window.",
    icon: Camera,
  },
  {
    number: "02",
    title: "Compare per-kg bids",
    description:
      "Nearby NID-verified recyclers place competing ৳/kg offers in real time.",
    icon: Gavel,
  },
  {
    number: "03",
    title: "Accept & get 4-digit OTP",
    description:
      "Lock in your preferred buyer. Both parties receive a one-time handover code.",
    icon: KeyRound,
  },
  {
    number: "04",
    title: "Weigh & get paid",
    description:
      "Confirm the scale weight, share the OTP at pickup, and collect Cash, bKash, or Nagad.",
    icon: Banknote,
  },
];

export function HowItWorks() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node) return;

    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setDrawn(true);
      return;
    }

    if (typeof IntersectionObserver === "undefined") {
      setDrawn(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setDrawn(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={sectionRef} className="relative">
      {/* Desktop animated connecting line behind step icons */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-[12.5%] right-[12.5%] top-9 hidden h-0.5 overflow-hidden rounded-full bg-ledger-border lg:block"
      >
        <div
          style={{
            transform: drawn ? "scaleX(1)" : "scaleX(0)",
            transitionTimingFunction: "var(--ease-eco)",
          }}
          className="h-full w-full origin-left bg-hero-gradient transition-transform duration-1000"
        />
      </div>

      <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
        {STEPS.map((step, index) => {
          const Icon = step.icon;
          return (
            <li
              key={step.number}
              style={{
                transitionDelay: drawn ? `${index * 90}ms` : "0ms",
                transitionTimingFunction: "var(--ease-eco)",
              }}
              className={`relative rounded-2xl border border-ledger-border bg-ledger-surface p-5 shadow-ledger transition-[opacity,transform,border-color,box-shadow] duration-500 hover:border-ledger-forest/30 hover:shadow-soft ${
                drawn ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="relative z-10 flex h-11 w-11 items-center justify-center rounded-2xl border border-ledger-border bg-ledger-recessed text-ledger-accentInk">
                  <Icon size={20} aria-hidden="true" />
                </div>
                <span className="font-mono text-xs font-bold tracking-wider text-ledger-muted">
                  {step.number}
                </span>
              </div>
              <h3 className="mt-4 text-base font-bold tracking-tight text-ledger-ink">
                {step.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-ledger-secondary">
                {step.description}
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
