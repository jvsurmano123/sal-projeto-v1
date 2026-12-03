import type { DadosDaTela, DadosDasAcoesDaTelaDeRotina, Leitura, Relogio } from '@central/aplicacao';
import { falha, paraDiaDaFazenda, sucesso, type Fuso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { acoesDaRotina, type AcaoLida } from './acoesDaRotina.ts';

const COLUNAS_DA_ACAO = 'id, titulo, prazo, responsavel_id, situacao, feita_em';
const FALHA_NO_SERVIDOR = { codigo: 'falha_no_servidor' } as const;
const SITUACOES = ['aberta', 'feita', 'validada', 'cancelada'] as const;

type Dependencias = {
  readonly cliente: ClienteSupabase;
  readonly relogio: Relogio;
  readonly lerFuso: (fazendaId: string) => Promise<Fuso>;
};

type LinhaDaAcao = {
  readonly id: string;
  readonly titulo: string;
  readonly prazo: string;
  readonly responsavel_id: string;
  readonly situacao: string;
  readonly feita_em: string | null;
};

function situacaoDaLinha(valor: string) {
  return SITUACOES.find((conhecida) => conhecida === valor);
}

function diaDaFazenda({ relogio, lerFuso }: Dependencias, fazendaId: string) {
  return lerFuso(fazendaId).then((fuso) => paraDiaDaFazenda(relogio.agora(), fuso));
}

export function criarLeitorDasAcoes(dependencias: Dependencias) {
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDasAcoesDaTelaDeRotina>> => {
    let hojeIso: string;
    try {
      hojeIso = await diaDaFazenda(dependencias, fazendaId);
    } catch {
      return falha(FALHA_NO_SERVIDOR);
    }
    const [acoes, pessoas] = await Promise.all([
      dependencias.cliente.from('acao_do_plano').select(COLUNAS_DA_ACAO).eq('fazenda_id', fazendaId).order('prazo'),
      dependencias.cliente.rpc('pessoas_da_fazenda', { p_fazenda_id: fazendaId }),
    ]);
    if (acoes.error !== null) return falha(falhaDaConsulta(acoes.status));
    if (pessoas.error !== null) return falha(falhaDaConsulta(pessoas.status));
    const autores = new Map(pessoas.data.map((pessoa) => [pessoa.usuario_id, pessoa.nome]));
    const linhas: readonly LinhaDaAcao[] = acoes.data;
    return sucesso({
      origem: 'real',
      conteudo: acoesDaRotina({
        hojeIso,
        acoes: linhas.flatMap((linha) => {
          const situacao = situacaoDaLinha(linha.situacao);
          if (situacao === undefined) return [];
          const acao: AcaoLida = {
            id: linha.id,
            titulo: linha.titulo,
            prazoIso: linha.prazo,
            responsavelId: linha.responsavel_id,
            situacao,
            feitaEm: linha.feita_em,
          };
          return [acao];
        }),
        autores,
      }),
    });
  };
}
