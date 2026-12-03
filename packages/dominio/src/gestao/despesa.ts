import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import { estaEmBranco, type ContextoDoComando, type RecusaDoComando } from './registro.ts';

export const CATEGORIAS_DA_DESPESA = ['km', 'pedagio', 'hospedagem', 'alimentacao', 'outra'] as const;
export const SITUACOES_DA_DESPESA = ['lancada', 'anulada'] as const;

export type CategoriaDaDespesa = (typeof CATEGORIAS_DA_DESPESA)[number];

export type DespesaDoConsultor = {
  readonly id: string;
  readonly consultorId: string;
  readonly versao: number;
  readonly dia: string;
  readonly categoria: CategoriaDaDespesa;
  readonly km: number | null;
  readonly valor: number | null;
  readonly detalhe: string;
  readonly fotoRef: string | null;
  readonly visitaId: string | null;
  readonly situacao: (typeof SITUACOES_DA_DESPESA)[number];
  readonly motivo: string | null;
};

export type DadosDaDespesa = Pick<
  DespesaDoConsultor,
  'id' | 'dia' | 'categoria' | 'km' | 'valor' | 'detalhe' | 'fotoRef' | 'visitaId'
>;

export type ComandoDaDespesa =
  | { readonly tipo: 'lancar'; readonly despesa: DadosDaDespesa }
  | { readonly tipo: 'corrigir'; readonly despesa: DadosDaDespesa }
  | { readonly tipo: 'anular'; readonly motivo: string };

export type RecusaDaDespesa =
  | RecusaDoComando
  | { readonly codigo: 'despesa_de_outra_pessoa' }
  | { readonly codigo: 'km_obrigatorio' }
  | { readonly codigo: 'valor_obrigatorio' }
  | { readonly codigo: 'despesa_no_futuro' };

type Decisao = Resultado<DespesaDoConsultor, RecusaDaDespesa>;

const TAMANHO_DO_DIA = 10;

function recusaDosCampos(campos: DadosDaDespesa, hoje: string): RecusaDaDespesa | null {
  if (campos.dia > hoje) return { codigo: 'despesa_no_futuro' };
  if (campos.categoria === 'km') return campos.km !== null && campos.km > 0 ? null : { codigo: 'km_obrigatorio' };
  return campos.valor !== null && campos.valor > 0 ? null : { codigo: 'valor_obrigatorio' };
}

function comCampos(atual: DespesaDoConsultor, campos: DadosDaDespesa, hoje: string): Decisao {
  const recusa = recusaDosCampos(campos, hoje);
  if (recusa !== null) return falha(recusa);
  const km = campos.categoria === 'km' ? campos.km : null;
  return sucesso({ ...atual, ...campos, km, detalhe: campos.detalhe.trim() });
}

function nova(campos: DadosDaDespesa, autorId: string): DespesaDoConsultor {
  return { ...campos, consultorId: autorId, versao: 1, situacao: 'lancada', motivo: null };
}

export function decidirDespesa(
  atual: DespesaDoConsultor | null,
  comando: ComandoDaDespesa,
  { autor, agora }: ContextoDoComando,
): Decisao {
  if (autor.equipeMaxima.length === 0) return falha({ codigo: 'acao_fora_do_perfil' });
  const hoje = agora.slice(0, TAMANHO_DO_DIA);
  if (comando.tipo === 'lancar') return comCampos(nova(comando.despesa, autor.id), comando.despesa, hoje);
  if (atual === null) return falha({ codigo: 'registro_nao_encontrado' });
  if (atual.consultorId !== autor.id) return falha({ codigo: 'despesa_de_outra_pessoa' });
  if (atual.situacao !== 'lancada') return falha({ codigo: 'situacao_nao_permite' });
  return mudarLancada(atual, comando, hoje);
}

function mudarLancada(
  atual: DespesaDoConsultor,
  comando: Exclude<ComandoDaDespesa, { tipo: 'lancar' }>,
  hoje: string,
): Decisao {
  const versao = atual.versao + 1;
  if (comando.tipo === 'anular') {
    return estaEmBranco(comando.motivo)
      ? falha({ codigo: 'motivo_obrigatorio' })
      : sucesso({ ...atual, versao, situacao: 'anulada', motivo: comando.motivo.trim() });
  }
  const corrigida = comCampos(atual, { ...comando.despesa, id: atual.id }, hoje);
  return corrigida.ok ? sucesso({ ...corrigida.valor, versao }) : corrigida;
}

export function totaisDasDespesas(despesas: ReadonlyArray<DespesaDoConsultor>) {
  const validas = despesas.filter((despesa) => despesa.situacao === 'lancada');
  return {
    km: validas.reduce((soma, despesa) => soma + (despesa.km ?? 0), 0),
    valor: validas.reduce((soma, despesa) => soma + (despesa.valor ?? 0), 0),
    semComprovante: validas.filter((despesa) => despesa.categoria !== 'km' && despesa.fotoRef === null).length,
  };
}
