import { falha } from '@central/dominio';
import type { LeitorDaAjuda } from '../../funcionalidades/ajuda-da-tela/portas.ts';
import type {
  ExemplosDosPadroes,
  LeituraDeExemplo,
  PadroesDeTabelaNaCentral,
} from '../../funcionalidades/padroes-maxima/portas.ts';

const MOTIVO = 'A leitura ainda não vem do banco para os padrões documentais.';

function leitura<T>(): LeituraDeExemplo<T> {
  return () => Promise.resolve(falha({ codigo: 'indisponivel', motivo: MOTIVO }));
}

export const exemplosDosPadroesIndisponiveis: ExemplosDosPadroes = {
  lerCategorias: leitura(),
  lerFatores: leitura(),
  lerInsumos: leitura(),
  lerModelosSanitarios: leitura(),
  lerMetas: leitura(),
  lerAlertas: leitura(),
  lerSaude: leitura(),
  lerRoteiro: leitura(),
  lerRecomendacoes: leitura(),
  lerPop: leitura(),
  lerCausasERacas: leitura(),
  lerTrilha: leitura(),
};

export const padroesDeTabelaIndisponiveis: PadroesDeTabelaNaCentral = {
  lerResumo: () => Promise.resolve(falha({ codigo: 'indisponivel' })),
  lerConteudo: () => Promise.resolve(falha({ codigo: 'indisponivel' })),
  publicar: () => Promise.resolve(falha({ codigo: 'indisponivel' })),
};

export const ajudaIndisponivel: LeitorDaAjuda = {
  lerPopsPublicados: () =>
    Promise.resolve(falha({ codigo: 'indisponivel', motivo: 'O passo a passo ainda não vem do banco nesta versão.' })),
};
