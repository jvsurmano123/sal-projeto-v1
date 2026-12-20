import type { LeitorNutricao } from '@central/aplicacao';
import { sucesso } from '@central/dominio';

function vazio<T>(conteudo: T) {
  return Promise.resolve(sucesso({ origem: 'real' as const, conteudo }));
}

const DOCUMENTO_VAZIO = {
  nome: 'Fechamento de consumo',
  versaoNova: 1,
  vigenteDesde: '—',
  consequencia: 'O fechamento fica registrado com os dados do mês.',
  impacto: [],
  oQueMudou: '',
  gestor: '—',
  consultorMarcado: 'nao' as const,
  consultora: '—',
  emitidoEm: '—',
  linkDeEntrega: '—',
  validadeDoLinkDias: 30,
  comentarioInicial: '',
  versoes: [],
};

export const nutricaoVazia: LeitorNutricao = {
  fechamento: () =>
    vazio({
      podeVerReais: 'nao',
      mes: '',
      mesDoFechamento: { ano: 0, mes: 0 },
      dadosAte: '',
      prazoDeEntrega: '',
      diasDoMes: 0,
      distribuidoKg: 0,
      sacos: 0,
      lancamentosAtrasados: 0,
      completo: 'sim',
      situacaoDoTotal: 'ok',
      origemDoCustoDoTotal: 'sem_base',
      meses: [],
      categorias: [],
      sugestao: null,
      documento: DOCUMENTO_VAZIO,
    }),
  formulas: () => vazio({ consumoPadraoGramas: 0, suplementos: [], lotesDaFazenda: [], insumosDaFazenda: [] }),
  dietaPlanejada: () => vazio({ sistemas: [] }),
  confinamento: () =>
    vazio({
      podeVerReais: 'nao',
      retiros: [],
      retirosDaFazenda: [],
      lotes: [],
      anos: [],
      precoDaArrobaDeVenda: 0,
      giros: [],
    }),
};
