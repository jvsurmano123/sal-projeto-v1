import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import { ehCabecas, recusar, type AplicacaoNoPacote } from '../campo/apoio.ts';
import { baixarSacosProntos, controlaProdutoPronto } from '../campo/aplicarEstoque.ts';
import { efeitosEntrePacotes, type EfeitosDoLancamento } from '../campo/efeitosDoLancamento.ts';
import type { ErroDoCampo, PayloadsDoCampo } from '../campo/lancamento.ts';
import type { CamadaDoCampo, PacoteDoCampo, SuplementoDoCampo } from '../campo/pacoteDoCampo.ts';

export type CorrecaoDaDistribuicao =
  | {
      readonly tipo: 'corrigir';
      readonly original: PayloadsDoCampo['distribuicao'];
      readonly vigentes: number;
      readonly sacos: number;
    }
  | { readonly tipo: 'anular'; readonly original: PayloadsDoCampo['distribuicao']; readonly vigentes: number };

function devolverNasCamadas(
  camadas: ReadonlyArray<CamadaDoCampo>,
  suplementoId: string,
  sacos: number,
): ReadonlyArray<CamadaDoCampo> {
  let faltam = sacos;
  const devolvidas = new Map<string, CamadaDoCampo>();
  const daMaisNova = camadas
    .filter((camada) => camada.suplementoId === suplementoId)
    .sort((uma, outra) => outra.produzidaEm.localeCompare(uma.produzidaEm));
  for (const camada of daMaisNova) {
    const consumidos = camada.sacosProduzidos - camada.sacosRestantes;
    const voltam = Math.min(faltam, consumidos);
    faltam -= voltam;
    if (voltam > 0) devolvidas.set(camada.id, { ...camada, sacosRestantes: camada.sacosRestantes + voltam });
  }
  return camadas.map((camada) => devolvidas.get(camada.id) ?? camada);
}

export function devolverSacosProntos(
  pacote: PacoteDoCampo,
  suplemento: SuplementoDoCampo,
  sacos: number,
): PacoteDoCampo {
  if (!controlaProdutoPronto(pacote, suplemento.id)) return pacote;
  return {
    ...pacote,
    suplementos: pacote.suplementos.map((atual) =>
      atual.id === suplemento.id ? { ...atual, sacos: (atual.sacos ?? 0) + sacos } : atual,
    ),
    camadas: devolverNasCamadas(pacote.camadas, suplemento.id, sacos),
  };
}

function sacosCorrigidos(correcao: CorrecaoDaDistribuicao): number {
  return correcao.tipo === 'anular' ? 0 : correcao.sacos;
}

export function corrigirDistribuicaoNoPacote(
  pacote: PacoteDoCampo,
  correcao: CorrecaoDaDistribuicao,
): AplicacaoNoPacote {
  if (correcao.tipo === 'corrigir' && !ehCabecas(correcao.sacos)) return recusar('sacos_invalidos', 'sacos');
  const suplemento = pacote.suplementos.find(({ id }) => id === correcao.original.suplementoId);
  if (suplemento === undefined) return recusar('suplemento_nao_encontrado', 'suplementoId');
  const diferenca = sacosCorrigidos(correcao) - correcao.vigentes;
  if (diferenca > 0) return baixarSacosProntos(pacote, suplemento, diferenca);
  if (diferenca < 0) return sucesso(devolverSacosProntos(pacote, suplemento, -diferenca));
  return sucesso(pacote);
}

export function efeitosDaCorrecaoDaDistribuicao(
  pacote: PacoteDoCampo,
  correcao: CorrecaoDaDistribuicao,
): Resultado<EfeitosDoLancamento, ErroDoCampo> {
  const corrigido = corrigirDistribuicaoNoPacote(pacote, correcao);
  return corrigido.ok ? sucesso(efeitosEntrePacotes(pacote, corrigido.valor)) : falha(corrigido.erro);
}
