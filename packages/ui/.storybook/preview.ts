import type { Preview } from '@storybook/react-vite';

import { comTema } from './comTema';
import './estilos.css';

const preview: Preview = {
  decorators: [comTema],
  globalTypes: {
    tema: {
      description: 'Tema claro ou escuro (D-402)',
      toolbar: {
        title: 'Tema',
        icon: 'contrast',
        items: [
          { value: 'claro', title: 'Claro', icon: 'sun' },
          { value: 'escuro', title: 'Escuro', icon: 'moon' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { tema: 'claro' },
  parameters: {
    layout: 'fullscreen',
    a11y: { test: 'error' },
  },
};

export default preview;
