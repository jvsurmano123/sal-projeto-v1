import type { RouteObject } from 'react-router';
import { ROTAS_DE_CADASTRO } from '../funcionalidades/cliente-cadastro';
import { ROTAS_DE_DOCUMENTOS } from '../funcionalidades/cliente-documentos';
import { ROTAS_DE_ESTOQUE } from '../funcionalidades/cliente-estoque';
import { ROTAS_DE_NUTRICAO } from '../funcionalidades/cliente-nutricao';
import { ROTAS_DE_PASTAGEM } from '../funcionalidades/cliente-pastagem';
import { ROTAS_DE_PLANOS } from '../funcionalidades/cliente-planos';
import { ROTAS_DE_REBANHO } from '../funcionalidades/cliente-rebanho';
import { ROTAS_DE_ROTINA } from '../funcionalidades/cliente-rotina';
import { ROTAS_DE_VISAO } from '../funcionalidades/cliente-visao';

export const ROTAS_DO_CLIENTE: RouteObject[] = [
  ...ROTAS_DE_VISAO,
  ...ROTAS_DE_REBANHO,
  ...ROTAS_DE_NUTRICAO,
  ...ROTAS_DE_PASTAGEM,
  ...ROTAS_DE_PLANOS,
  ...ROTAS_DE_ESTOQUE,
  ...ROTAS_DE_ROTINA,
  ...ROTAS_DE_DOCUMENTOS,
  ...ROTAS_DE_CADASTRO,
];
