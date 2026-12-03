import type { LeitorDaRevisaoDaImportacao, RelatorioDaImportacao } from '@central/aplicacao';
import { esquemaDoRelatorioDaImportacao, type RelatorioLidoDaImportacao } from '@central/contratos';
import { criarFuso, ErroInterno, falha, paraInstante, sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { criarLeitorDoCadastroDaPastagemSupabase } from './cadastroDaPastagem.ts';

type Lido = RelatorioLidoDaImportacao;

const REVISOR_SEM_NOME = 'usuário removido';

function revisao(linha: { readonly revisor: string | null; readonly revisado_em: string | null }) {
  if (linha.revisado_em === null) return undefined;
  return {
    revisorNome: linha.revisor ?? REVISOR_SEM_NOME,
    revisadaEm: paraInstante(Date.parse(linha.revisado_em)),
  };
}

function sexoDaLinha(sexo: string | null) {
  return sexo === 'macho' || sexo === 'femea' ? sexo : undefined;
}

function loteDaLinha(linha: Lido['lotes'][number]): RelatorioDaImportacao['lotes'][number] {
  const revisada = revisao(linha);
  return {
    loteId: linha.lote_id,
    motivo: linha.motivo === 'sem_local' ? 'sem_local' : 'categoria',
    noAppAtual: {
      nome: linha.nome,
      cabecas: linha.cabecas,
      pesoMedioEmKg: linha.peso_medio_kg ?? undefined,
      sexo: sexoDaLinha(linha.sexo),
      pastoNome: linha.pasto ?? undefined,
      suplementoNome: linha.suplemento ?? undefined,
    },
    revisao:
      revisada === undefined || linha.categoria === null ? undefined : { ...revisada, categoria: linha.categoria },
  };
}

function pastoDaLinha(linha: Lido['pastos'][number]): RelatorioDaImportacao['pastos'][number] {
  const revisada = revisao(linha);
  return {
    pastoId: linha.pasto_id,
    noAppAtual: {
      nome: linha.nome,
      retiroNome: linha.retiro,
      areaFormadaEmHa: linha.area_ha ?? 0,
      fracaoDaAreaEfetiva: linha.aee_fracao ?? undefined,
      capim: undefined,
    },
    forrageiraSugeridaId: undefined,
    revisao:
      revisada === undefined || linha.forrageira === null ? undefined : { ...revisada, forrageiraId: linha.forrageira },
  };
}

function relatorio(lido: Lido, forrageiras: RelatorioDaImportacao['forrageiras']): RelatorioDaImportacao {
  const fuso = criarFuso(lido.fuso);
  if (!fuso.ok) throw new ErroInterno('fazenda com fuso inválido');
  return {
    fusoDaFazenda: fuso.valor,
    totalDeLotes: lido.total_de_lotes,
    totalDePastos: lido.total_de_pastos,
    lotes: lido.lotes.map(loteDaLinha),
    pastos: lido.pastos.map(pastoDaLinha),
    forrageiras,
    conclusao:
      lido.conclusao === null
        ? undefined
        : {
            revisorNome: lido.conclusao.revisor,
            revisadaEm: paraInstante(Date.parse(lido.conclusao.concluida_em)),
          },
  };
}

export function criarLeitorDaRevisaoDaImportacaoSupabase(cliente: ClienteSupabase): LeitorDaRevisaoDaImportacao {
  const cadastro = criarLeitorDoCadastroDaPastagemSupabase(cliente);
  return {
    lerRevisaoDaImportacao: async (fazendaId) => {
      const lido = await cliente.rpc('ler_revisao_da_importacao', { p_fazenda_id: fazendaId });
      if (lido.error !== null) return falha(falhaDaConsulta(lido.status));
      if (lido.data === null) return sucesso(null);
      const conferido = esquemaDoRelatorioDaImportacao.safeParse(lido.data);
      if (!conferido.success) return falha({ codigo: 'falha_no_servidor' });
      const forrageiras = await cadastro.lerForrageiras();
      return sucesso(
        relatorio(
          conferido.data,
          forrageiras.map((forrageira) => ({ ...forrageira, nomeCientifico: '' })),
        ),
      );
    },
  };
}
