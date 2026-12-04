import type { PaginaDoCliente } from '@central/aplicacao';
import { cadastroDeExemplo } from './cadastro.ts';
import { documentosDeExemplo } from './documentos.ts';
import { estoqueDeExemplo } from './estoque.ts';
import { nutricaoVazia } from './nutricaoVazia.ts';
import { pastagemDeExemplo } from './pastagem.ts';
import { planosDeExemplo } from './planos.ts';
import { rebanhoVazio } from './rebanhoVazio.ts';
import { rotinaDeExemplo } from './rotina.ts';
import { visaoDeExemplo } from './visao.ts';

export const paginaDoClienteDeExemplo: PaginaDoCliente = {
  visao: visaoDeExemplo,
  rebanho: rebanhoVazio,
  nutricao: nutricaoVazia,
  pastagem: pastagemDeExemplo,
  planos: planosDeExemplo,
  estoque: estoqueDeExemplo,
  rotina: rotinaDeExemplo,
  documentos: documentosDeExemplo,
  cadastro: cadastroDeExemplo,
};
