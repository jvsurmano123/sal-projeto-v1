import {
  criarAbrirDocumentoDoPlanejamentoForrageiro,
  criarAjustarPadraoDaFazenda,
  criarConsultarPlanejamentoForrageiro,
  criarPublicarPlanejamentoForrageiro,
  criarSalvarRascunhoDoPlanejamentoForrageiro,
  type LeitorDePadroes,
  type LeitorDePastagem,
  type LeitorDeRebanho,
  type Relogio,
  type RepositorioDeAjustesDaFazenda,
  type RepositorioDePlanejamentosForrageiros,
  type RepositorioDoPadraoDeManejo,
} from '@central/aplicacao';
import {
  paraDiaDaFazenda,
  type AjusteLocalDaFazenda,
  type Fuso,
  type PremissaDoLote,
  type UsuarioParaAutorizar,
} from '@central/dominio';

export type AdaptadoresDoPlanejamento = {
  readonly fuso: Fuso;
  readonly pastagem: LeitorDePastagem;
  readonly padroes: LeitorDePadroes;
  readonly rebanho: LeitorDeRebanho;
  readonly planejamentos: RepositorioDePlanejamentosForrageiros;
  readonly padraoDeManejo: RepositorioDoPadraoDeManejo;
  readonly ajustes: RepositorioDeAjustesDaFazenda;
};

export type PedidoDoPlanejamento = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly ano: number;
};

export type RascunhoDoPlanejamento = PedidoDoPlanejamento & {
  readonly premissas: ReadonlyArray<PremissaDoLote>;
  readonly recomendacao: string;
  readonly revisao: number;
};

export type AjusteDasPremissasDaFazenda = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly ajuste: AjusteLocalDaFazenda;
};

const DIGITOS_DO_ANO = 4;

export function ligarCasosDeUsoDoPlanejamento(relogio: Relogio, planejamento: AdaptadoresDoPlanejamento) {
  const { fuso, planejamentos, padraoDeManejo, ajustes } = planejamento;
  const consultar = criarConsultarPlanejamentoForrageiro(planejamento);
  const salvar = criarSalvarRascunhoDoPlanejamentoForrageiro(planejamento);
  const publicar = criarPublicarPlanejamentoForrageiro({ ...planejamento, relogio });
  const abrir = criarAbrirDocumentoDoPlanejamentoForrageiro({ planejamentos });
  const ajustar = criarAjustarPadraoDaFazenda({ padroes: padraoDeManejo, ajustes, relogio });
  const fazendaDo = (fazendaId: string) => ({ id: fazendaId, fuso });
  return {
    anoDoPlanejamentoAtual: () => Number(paraDiaDaFazenda(relogio.agora(), fuso).slice(0, DIGITOS_DO_ANO)),
    consultarPlanejamentoForrageiro: ({ usuario, fazendaId, ano }: PedidoDoPlanejamento) =>
      consultar({ usuario, fazenda: fazendaDo(fazendaId), ano }),
    abrirDocumentoDoPlanejamentoForrageiro: ({ usuario, fazendaId, ano }: PedidoDoPlanejamento) =>
      abrir({ usuario, fazenda: fazendaDo(fazendaId), ano }),
    salvarRascunhoDoPlanejamentoForrageiro: ({ fazendaId, ...pedido }: RascunhoDoPlanejamento) =>
      salvar({ ...pedido, fazenda: fazendaDo(fazendaId) }),
    publicarPlanejamentoForrageiro: ({ usuario, fazendaId, ano }: PedidoDoPlanejamento) =>
      publicar({ usuario, fazenda: fazendaDo(fazendaId), ano }),
    ajustarPremissasDaFazenda: (pedido: AjusteDasPremissasDaFazenda) => ajustar(pedido),
  };
}
