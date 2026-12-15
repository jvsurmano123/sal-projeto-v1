import type { ComponentType } from 'react';
import { usarTelasJaCarregadas } from './telasSobDemanda.ts';

const modulosDasTelas = import.meta.glob<Readonly<Record<string, ComponentType>>>(
  [
    '/src/funcionalidades/**/index.ts',
    '/src/funcionalidades/**/Tela*.tsx',
    '/src/funcionalidades/**/Formulario*.tsx',
    '!/src/funcionalidades/**/componentes/**',
    '!/src/funcionalidades/**/*.test.{ts,tsx}',
    '!/src/funcionalidades/**/*.integracao.test.ts',
  ],
  { eager: true },
);

usarTelasJaCarregadas(modulosDasTelas);
