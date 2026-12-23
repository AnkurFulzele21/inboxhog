"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Mirrors Fruitful's signature opening curved arch wipe (frame 11).
 * Automatically skipped under `prefers-reduced-motion: reduce` and unmounts
 * after completion so it never blocks interaction.
 */
export function OpeningCurtain() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(false);
    }
  }, []);

  if (!visible) return null;

  return (
    <motion.div
      aria-hidden="true"
      initial={{ y: "0%" }}
      animate={{ y: "-115%" }}
      transition={{ duration: 0.95, delay: 0.08, ease: EDITORIAL_EASE }}
      onAnimationComplete={() => setVisible(false)}
      className="pointer-events-none fixed inset-x-[-15vw] top-[-10vh] z-[70] h-[125vh] rounded-b-[50%] bg-white shadow-[0_24px_80px_rgba(15,23,42,0.08)]"
    />
  );
}
