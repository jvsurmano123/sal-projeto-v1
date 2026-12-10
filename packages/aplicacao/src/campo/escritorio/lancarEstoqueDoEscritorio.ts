import {
  diaNaFazenda,
  falha,
  sucesso,
  type FatoDoCampo,
  type InsumoDoCampo,
  type PacoteDoCampo,
  type Resultado,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { GeradorDeId, Leitura, Relogio } from '../../compartilhado/portas.ts';
import { montarLancamento } from '../aparelho/lancarNoCampo.ts';
import type { ErroNoEnvio, ResultadoDoEnvio, ServidorDoCampo } from '../aparelho/portas.ts';

export type DependenciasDoEstoqueDoEscritorio = {
  readonly servidor: ServidorDoCampo;
  readonly relogio: Relogio;
  readonly ids: GeradorDeId;
};

export type EstoqueDoEscritorio = {
  readonly insumos: ReadonlyArray<InsumoDoCampo>;
  readonly embalagens: PacoteDoCampo['embalagens'];
};

export type ComandoDeLancarEstoqueDoEscritorio = {
  readonly fazendaId: string;
  readonly fato: FatoDoCampo;
  readonly usuarioId: string;
};

export type SituacaoDoLancamentoDoEscritorio = 'gravado' | 'aguardando_aprovacao' | 'em_revisao';

export type LancadoDoEscritorio = { readonly id: string; readonly situacao: SituacaoDoLancamentoDoEscritorio };

export type ErroDeLancarEstoqueDoEscritorio = FalhaDeConexao | ErroNoEnvio;

const SITUACOES_GRAVADAS: Partial<Record<ResultadoDoEnvio['situacao'], SituacaoDoLancamentoDoEscritorio>> = {
  aceito: 'gravado',
  aguardando_aprovacao: 'aguardando_aprovacao',
  em_revisao: 'em_revisao',
};

function situacaoDoEnvio(
  resultado: ResultadoDoEnvio | undefined,
): Resultado<SituacaoDoLancamentoDoEscritorio, ErroDeLancarEstoqueDoEscritorio> {
  if (resultado === undefined) return falha({ codigo: 'falha_no_servidor' });
  const situacao = SITUACOES_GRAVADAS[resultado.situacao];
  if (situacao !== undefined) return sucesso(situacao);
  return falha({ codigo: resultado.erro?.codigo ?? resultado.situacao, campo: resultado.erro?.campo ?? null });
}

export function criarLerEstoqueDoEscritorio({ servidor }: Pick<DependenciasDoEstoqueDoEscritorio, 'servidor'>) {
  return async (fazendaId: string): Leitura<EstoqueDoEscritorio> => {
    const pacote = await servidor.lerPacote(fazendaId);
    if (!pacote.ok) return pacote;
    return sucesso({ insumos: pacote.valor.insumos, embalagens: pacote.valor.embalagens });
  };
}

export function criarLancarEstoqueDoEscritorio({ servidor, relogio, ids }: DependenciasDoEstoqueDoEscritorio) {
  return async (
    comando: ComandoDeLancarEstoqueDoEscritorio,
  ): Promise<Resultado<LancadoDoEscritorio, ErroDeLancarEstoqueDoEscritorio>> => {
    const { fazendaId, fato, usuarioId } = comando;
    const pacote = await servidor.lerPacote(fazendaId);
    if (!pacote.ok) return pacote;
    const agora = relogio.agora();
    const lancamento = montarLancamento(
      pacote.valor,
      { fazendaId, diaFato: diaNaFazenda(agora, pacote.valor.fuso), fato },
      { id: ids.gerar(), registradoEm: new Date(agora).toISOString(), autorId: usuarioId },
    );
    const enviado = await servidor.registrar(fazendaId, [lancamento]);
    if (!enviado.ok) return enviado;
    const situacao = situacaoDoEnvio(enviado.valor.find(({ id }) => id === lancamento.id));
    return situacao.ok ? sucesso({ id: lancamento.id, situacao: situacao.valor }) : situacao;
  };
}
