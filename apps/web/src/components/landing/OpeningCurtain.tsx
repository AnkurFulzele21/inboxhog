"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Brief curved opening wipe on desktop only so mobile first-paint is instant.
 * Automatically skipped under `prefers-reduced-motion: reduce`.
 */
export function OpeningCurtain() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      window.innerWidth < 768
    ) {
      return;
    }
    setVisible(true);
  }, []);

  if (!visible) return null;

  return (
    <motion.div
      aria-hidden="true"
      initial={{ y: "0%" }}
      animate={{ y: "-115%" }}
      transition={{ duration: 0.45, delay: 0, ease: EDITORIAL_EASE }}
      onAnimationComplete={() => setVisible(false)}
      className="pointer-events-none fixed inset-x-[-15vw] top-[-10vh] z-[70] hidden h-[125vh] rounded-b-[50%] bg-white shadow-[0_24px_80px_rgba(15,23,42,0.08)] md:block"
    />
  );
}
