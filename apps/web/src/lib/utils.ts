import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Merges conditional Tailwind class names cleanly without specificity collisions.
 * Shared helper used across shadcn/ui, KokonutUI, Magic UI, Motion Primitives,
 * Tailark, Cult UI, React Bits, Aceternity UI, and Shadcnblocks components.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
