import type { RepositorioDaAberturaDaFazenda, RepositorioDoSaldoInicial } from '@central/aplicacao';
import { criarRelogioEmMemoria } from '@central/aplicacao/testes/emMemoria.ts';
import {
  sucesso,
  type ClienteNovo,
  type DespesaDoConsultor,
  type ResumoParaAbrirFazenda,
  type SituacaoDoSaldoInicial,
} from '@central/dominio';
import { instanteDeTeste } from '@central/dominio/testes';
import { ligarConsultor, type RepositoriosDoConsultor } from '../consultor.ts';
import { criarRepositorioEmMemoria } from './gestaoEmMemoria.ts';
import { AGORA, FAZENDA_DA_CARTEIRA, type PerfilDeTeste } from './padroesEmMemoria.ts';

export const RESUMO_COMPLETO_PARA_ABRIR: ResumoParaAbrirFazenda = {
  fazendaId: FAZENDA_DA_CARTEIRA,
  abertura: null,
  retiros: 1,
  pastos: 3,
  lotes: 2,
  lotesIncompletos: 0,
  donoConvidado: true,
};

function criarAberturasEmMemoria(resumos: Map<string, ResumoParaAbrirFazenda>) {
  const abertas: Array<{ readonly chave: string; readonly fazendaId: string; readonly autorId: string }> = [];
  const repositorio: RepositorioDaAberturaDaFazenda = {
    lerResumo: (fazendaId) => Promise.resolve(sucesso(resumos.get(fazendaId) ?? null)),
    abrir: (pedido) => {
      abertas.push(pedido);
      const abertura = { abertaEm: new Date(AGORA).toISOString(), abertaPor: pedido.autorId };
      const resumo = resumos.get(pedido.fazendaId);
      if (resumo !== undefined) resumos.set(pedido.fazendaId, { ...resumo, abertura });
      return Promise.resolve(sucesso(abertura));
    },
  };
  return { repositorio, abertas };
}

export const INSUMO_DA_FAZENDA = '0190f3a2-7c4e-7a10-9b1d-0000000000e5';

function criarSaldosIniciaisEmMemoria(aberturas: Map<string, ResumoParaAbrirFazenda>) {
  const gravados: Array<{ readonly fazendaId: string; readonly insumoId: string; readonly quilos: number }> = [];
  const situacao = (fazendaId: string, insumoId: string): SituacaoDoSaldoInicial => ({
    fazendaId,
    fazendaAberta: (aberturas.get(fazendaId)?.abertura ?? null) !== null,
    insumoAtivo: insumoId === INSUMO_DA_FAZENDA,
    jaTemSaldoInicial: gravados.some((gravado) => gravado.fazendaId === fazendaId && gravado.insumoId === insumoId),
  });
  const repositorio: RepositorioDoSaldoInicial = {
    lerSituacao: (fazendaId, insumoId) => Promise.resolve(sucesso(situacao(fazendaId, insumoId))),
    gravar: ({ fazendaId, insumoId, quilos }) => {
      gravados.push({ fazendaId, insumoId, quilos });
      return Promise.resolve(sucesso({ gravadoEm: new Date(AGORA).toISOString() }));
    },
  };
  return { repositorio, gravados };
}

export function montarConsultorEmMemoria(
  perfil: PerfilDeTeste,
  resumos: ReadonlyArray<ResumoParaAbrirFazenda> = [RESUMO_COMPLETO_PARA_ABRIR],
) {
  const mapaDosResumos = new Map(resumos.map((resumo) => [resumo.fazendaId, resumo]));
  const aberturas = criarAberturasEmMemoria(mapaDosResumos);
  const saldosIniciais = criarSaldosIniciaisEmMemoria(mapaDosResumos);
  const repositorios: RepositoriosDoConsultor = {
    despesas: criarRepositorioEmMemoria<DespesaDoConsultor>(),
    clientes: criarRepositorioEmMemoria<ClienteNovo>(),
    implantacao: criarRepositorioEmMemoria(),
    aberturas: aberturas.repositorio,
    saldosIniciais: saldosIniciais.repositorio,
  };
  const servidor = ligarConsultor({
    ...repositorios,
    lerUsuarioParaAutorizar: (id) => Promise.resolve({ id, ...perfil }),
    relogio: criarRelogioEmMemoria(instanteDeTeste(AGORA)),
  });
  return { servidor, repositorios, abertas: aberturas.abertas, saldosGravados: saldosIniciais.gravados };
}
