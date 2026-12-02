import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { lerAmbienteDoBuild } from './app/ambiente';
import { comporCasosDeUso } from './app/composicao';
import { flags } from './app/flags';
import { ProvedorDeCasosDeUso } from './app/ProvedorDeCasosDeUso';
import { montarRotas } from './app/rotas';
import './index.css';

const raiz = document.getElementById('raiz');
if (raiz === null) throw new Error('O index.html precisa do elemento #raiz.');

const ambiente = lerAmbienteDoBuild();

createRoot(raiz).render(
  <StrictMode>
    <ProvedorDeCasosDeUso casosDeUso={comporCasosDeUso(ambiente, window.localStorage)}>
      <RouterProvider
        router={createBrowserRouter(montarRotas({ flags, enderecoDoAppAtual: ambiente.enderecoDoAppAtual }))}
      />
    </ProvedorDeCasosDeUso>
  </StrictMode>,
);
