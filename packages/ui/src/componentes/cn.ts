import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...classes: ReadonlyArray<ClassValue>) {
  return twMerge(clsx(classes));
}
