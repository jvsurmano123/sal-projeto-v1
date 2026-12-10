import type { DadosDaProjecaoDaTelaDeEstoque, DadosDaTela, Leitura, Relogio } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { criarLeitorDoFuso } from './cadastroDaPastagem.ts';
import { calcularProjecaoDeInsumos, type ProjecaoDeInsumos } from './calculoDaProjecaoDeInsumos.ts';
import { lerLinhasDaProjecaoDeInsumos } from './leituraDaProjecaoDeInsumos.ts';
import { lerHojeDaFazenda } from './leituraDoDia.ts';
import { dadosDaProjecao } from './necessidadesDaProjecao.ts';

type Dependencias = { readonly cliente: ClienteSupabase; readonly relogio: Relogio };

export type LeitorDaProjecaoDeInsumos = (fazendaId: string) => Leitura<ProjecaoDeInsumos>;

export function criarLeitorDaProjecaoDeInsumos({ cliente, relogio }: Dependencias): LeitorDaProjecaoDeInsumos {
  const lerFuso = criarLeitorDoFuso(cliente);
  return async (fazendaId) => {
    const hoje = await lerHojeDaFazenda(relogio, lerFuso, fazendaId);
    if (hoje === null) return falha({ codigo: 'falha_no_servidor' });
    const linhas = await lerLinhasDaProjecaoDeInsumos(cliente, fazendaId, hoje);
    return linhas.ok ? sucesso(calcularProjecaoDeInsumos(linhas.valor)) : linhas;
  };
}

export function criarLeitorDaProjecao(dependencias: Dependencias) {
  const ler = criarLeitorDaProjecaoDeInsumos(dependencias);
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDaProjecaoDaTelaDeEstoque>> => {
    const projecao = await ler(fazendaId);
    return projecao.ok ? sucesso({ origem: 'real', conteudo: dadosDaProjecao(projecao.valor) }) : projecao;
  };
}
