import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { comporCasosDeUso } from './app/composicao';
import { flags } from './app/flags';
import { ProvedorDeCasosDeUso } from './app/ProvedorDeCasosDeUso';
import { montarRotas } from './app/rotas';
import './index.css';

const raiz = document.getElementById('raiz');
if (raiz === null) throw new Error('O index.html precisa do elemento #raiz.');

createRoot(raiz).render(
  <StrictMode>
    <ProvedorDeCasosDeUso casosDeUso={comporCasosDeUso()}>
      <RouterProvider router={createBrowserRouter(montarRotas(flags))} />
    </ProvedorDeCasosDeUso>
  </StrictMode>,
);
