import type { RepositorioDaAberturaDaFazenda } from '@central/aplicacao';
import { criarRelogioEmMemoria } from '@central/aplicacao/testes/emMemoria.ts';
import { sucesso, type ClienteNovo, type DespesaDoConsultor, type ResumoParaAbrirFazenda } from '@central/dominio';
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

export function montarConsultorEmMemoria(
  perfil: PerfilDeTeste,
  resumos: ReadonlyArray<ResumoParaAbrirFazenda> = [RESUMO_COMPLETO_PARA_ABRIR],
) {
  const aberturas = criarAberturasEmMemoria(new Map(resumos.map((resumo) => [resumo.fazendaId, resumo])));
  const repositorios: RepositoriosDoConsultor = {
    despesas: criarRepositorioEmMemoria<DespesaDoConsultor>(),
    clientes: criarRepositorioEmMemoria<ClienteNovo>(),
    implantacao: criarRepositorioEmMemoria(),
    aberturas: aberturas.repositorio,
  };
  const servidor = ligarConsultor({
    ...repositorios,
    lerUsuarioParaAutorizar: (id) => Promise.resolve({ id, ...perfil }),
    relogio: criarRelogioEmMemoria(instanteDeTeste(AGORA)),
  });
  return { servidor, repositorios, abertas: aberturas.abertas };
}
