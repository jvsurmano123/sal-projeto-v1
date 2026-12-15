import type { RouteObject } from 'react-router';
import { telaSobDemanda } from '../../app/telasSobDemanda.ts';

const BASE = '/src/funcionalidades/cliente-cadastro/telas';

export function rotasDeCadastro(): RouteObject[] {
  return [
    { path: 'estrutura', ...telaSobDemanda(`${BASE}/TelaEstrutura.tsx`, 'TelaEstrutura') },
    { path: 'contrato', ...telaSobDemanda(`${BASE}/TelaContrato.tsx`, 'TelaContrato') },
    { path: 'socios', ...telaSobDemanda(`${BASE}/TelaSocios.tsx`, 'TelaSocios') },
    { path: 'importar-pastos', ...telaSobDemanda(`${BASE}/TelaImportarPastos.tsx`, 'TelaImportarPastos') },
    { path: 'configuracoes', ...telaSobDemanda(`${BASE}/TelaConfiguracoes.tsx`, 'TelaConfiguracoes') },
  ];
}
