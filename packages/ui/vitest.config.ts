import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import tailwindcss from '@tailwindcss/vite';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

const navegador = () => ({
  enabled: true,
  headless: true,
  provider: playwright(),
  instances: [{ browser: 'chromium' as const }],
});

export default defineConfig({
  test: {
    projects: [
      {
        plugins: [storybookTest({ configDir: '.storybook' })],
        test: { name: 'storybook', browser: navegador() },
      },
      {
        plugins: [tailwindcss()],
        test: {
          name: 'componentes',
          include: ['src/**/*.test.tsx'],
          setupFiles: ['./.storybook/estilos.css'],
          browser: navegador(),
        },
      },
    ],
  },
});
