import type { RouteObject } from 'react-router';
import { rotasDeCadastro } from '../funcionalidades/cliente-cadastro';
import { rotasDeDocumentos } from '../funcionalidades/cliente-documentos';
import { rotasDeEstoque } from '../funcionalidades/cliente-estoque';
import { rotasDeNutricao } from '../funcionalidades/cliente-nutricao';
import { rotasDePastagem } from '../funcionalidades/cliente-pastagem';
import { rotasDePlanos } from '../funcionalidades/cliente-planos';
import { rotasDeRebanho } from '../funcionalidades/cliente-rebanho';
import { rotasDeRotina } from '../funcionalidades/cliente-rotina';
import { rotasDeVisao } from '../funcionalidades/cliente-visao';

export function rotasDoCliente(): RouteObject[] {
  return [
    ...rotasDeVisao(),
    ...rotasDeRebanho(),
    ...rotasDeNutricao(),
    ...rotasDePastagem(),
    ...rotasDePlanos(),
    ...rotasDeEstoque(),
    ...rotasDeRotina(),
    ...rotasDeDocumentos(),
    ...rotasDeCadastro(),
  ];
}
