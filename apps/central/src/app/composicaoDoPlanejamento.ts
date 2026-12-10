import {
  criarAbrirDocumentoDoPlanejamentoForrageiro,
  criarAjustarPadraoDaFazenda,
  criarConsultarPlanejamentoForrageiro,
  criarPublicarPlanejamentoForrageiro,
  criarSalvarRascunhoDoPlanejamentoForrageiro,
  type LeitorDasAreasDoBalanco,
  type LeitorDoPlanoTaticoDoBalanco,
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
  readonly lerFuso?: (fazendaId: string) => Promise<Fuso>;
  readonly pastagem: LeitorDePastagem;
  readonly padroes: LeitorDePadroes;
  readonly rebanho: LeitorDeRebanho;
  readonly areasIntegradas?: LeitorDasAreasDoBalanco;
  readonly planoTatico?: LeitorDoPlanoTaticoDoBalanco;
  readonly planejamentos: RepositorioDePlanejamentosForrageiros;
  readonly padraoDeManejo: RepositorioDoPadraoDeManejo;
  readonly ajustes: RepositorioDeAjustesDaFazenda;
};

export type PedidoDoPlanejamento = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly ano: number;
};

export type PublicacaoDoPlanejamento = PedidoDoPlanejamento & { readonly versaoEsperada: number | null };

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
  const fazendaDo = async (id: string) => ({ id, fuso: (await planejamento.lerFuso?.(id)) ?? fuso });
  return {
    anoDoPlanejamentoAtual: () => Number(paraDiaDaFazenda(relogio.agora(), fuso).slice(0, DIGITOS_DO_ANO)),
    consultarPlanejamentoForrageiro: async ({ usuario, fazendaId, ano }: PedidoDoPlanejamento) =>
      consultar({ usuario, fazenda: await fazendaDo(fazendaId), ano }),
    abrirDocumentoDoPlanejamentoForrageiro: async ({ usuario, fazendaId, ano }: PedidoDoPlanejamento) =>
      abrir({ usuario, fazenda: await fazendaDo(fazendaId), ano }),
    salvarRascunhoDoPlanejamentoForrageiro: async ({ fazendaId, ...pedido }: RascunhoDoPlanejamento) =>
      salvar({ ...pedido, fazenda: await fazendaDo(fazendaId) }),
    publicarPlanejamentoForrageiro: async ({ usuario, fazendaId, ano }: PublicacaoDoPlanejamento) =>
      publicar({ usuario, fazenda: await fazendaDo(fazendaId), ano }),
    ajustarPremissasDaFazenda: (pedido: AjusteDasPremissasDaFazenda) => ajustar(pedido),
  };
}
