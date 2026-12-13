import type { LeitorRebanho } from '@central/aplicacao';
import { sucesso } from '@central/dominio';

function vazio<T>(conteudo: T) {
  return Promise.resolve(sucesso({ origem: 'real' as const, conteudo }));
}

export const rebanhoVazio: LeitorRebanho = {
  lotes: () => vazio({ retiros: [], categorias: [], encerrados: 0, consumoTotalKgDia: 0, lotes: [] }),
  detalhesDeLote: () => vazio({ lotes: [], detalhes: [] }),
  projecao: () =>
    vazio({
      documento: 'Projeção de rebanho',
      versaoBase: 0,
      detalheDaBase: 'sem versão publicada',
      editando: '',
      ano: 0,
      revisao: 0,
      meses: [],
      epocas: [],
      indices: [],
      categorias: [],
      alteradas: [],
      movimentos: [],
      serie: [],
      mesAtual: 0,
      anoOriginal: '',
    }),
  encerrados: () => vazio({ encerrados: [] }),
  cadastroEmMassa: () => vazio({ pastos: [], nomesEmUso: [], categorias: [], sexos: [], racas: [], suplementos: [] }),
  historicos: () =>
    vazio({
      periodo: 'sem eventos',
      nascimentosMacho: 0,
      nascimentosFemea: 0,
      mesesComNascimento: 1,
      maiorMes: { rotulo: '—', nascimentos: 0 },
      mortesNoPeriodo: 0,
      percentualDeMortes: '0% do rebanho',
      contagemDeAjustes: 0,
      contagemDeTransferencias: 0,
      meses: [],
      eventos: [],
    }),
  comprasEVendas: () =>
    vazio({ podeVerReais: 'nao', periodos: [{ ano: null, rotulo: 'Todos os anos' }], meses: [], operacoes: [] }),
};
