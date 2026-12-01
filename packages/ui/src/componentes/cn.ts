import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

const juntarClasses = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{ text: ['display', 'titulo-1', 'titulo-2', 'titulo-3', 'rotulo'] }],
    },
  },
});

export function cn(...classes: ReadonlyArray<ClassValue>) {
  return juntarClasses(clsx(classes));
}
