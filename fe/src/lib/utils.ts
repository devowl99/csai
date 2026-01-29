import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Combines multiple class names into a single string.
 * Uses `clsx` for conditional class joining and `tailwind-merge` to handle Tailwind CSS conflicts.
 * 
 * @param inputs - Class names, arrays, or objects to merge.
 * @returns The merged class name string.
 * @example
 * cn("px-2 py-1", "bg-red-500", { "text-white": true }) // => "px-2 py-1 bg-red-500 text-white"
 * cn("p-4", "p-2") // => "p-2" (tailwind-merge handles conflict)
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
