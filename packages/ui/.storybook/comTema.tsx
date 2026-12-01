import type { Decorator } from '@storybook/react-vite';

export const comTema: Decorator = (Historia, contexto) => (
  <div className={contexto.globals['tema'] === 'escuro' ? 'dark' : undefined}>
    <main className="min-h-screen bg-background p-6 font-body text-foreground">
      <Historia />
    </main>
  </div>
);
