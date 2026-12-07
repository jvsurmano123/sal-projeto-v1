import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { lerAmbienteDoBuild } from './app/ambiente';
import { Aplicacao } from './app/aplicacao';
import './index.css';

const raiz = document.getElementById('raiz');
if (raiz === null) throw new Error('O index.html precisa do elemento #raiz.');

createRoot(raiz).render(
  <StrictMode>
    <Aplicacao ambiente={lerAmbienteDoBuild()} />
  </StrictMode>,
);
