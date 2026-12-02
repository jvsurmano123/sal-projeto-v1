import { ehDepoisDe, type DiaDaFazenda } from '../compartilhado/datas.ts';
import { marcar, type Marca } from '../compartilhado/marca.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';

export type VedacaoInformada = { readonly inicio: DiaDaFazenda; readonly fim: DiaDaFazenda };

export type Vedacao = Marca<VedacaoInformada, 'Vedacao'>;

export type ErroDeVedacao = { readonly codigo: 'vedacao_com_fim_antes_do_inicio' } & VedacaoInformada;

export function criarVedacao(informada: VedacaoInformada): Resultado<Vedacao, ErroDeVedacao> {
  const { inicio, fim } = informada;
  if (ehDepoisDe(inicio, fim)) {
    return falha({ codigo: 'vedacao_com_fim_antes_do_inicio', inicio, fim });
  }
  return sucesso(marcar<VedacaoInformada, 'Vedacao'>({ inicio, fim }));
}

export function vedacaoNoDia(vedacoes: ReadonlyArray<Vedacao>, dia: DiaDaFazenda): Vedacao | undefined {
  return vedacoes.find((vedacao) => !ehDepoisDe(vedacao.inicio, dia) && !ehDepoisDe(dia, vedacao.fim));
}

export function estaVedadoNoDia(vedacoes: ReadonlyArray<Vedacao>, dia: DiaDaFazenda): boolean {
  return vedacaoNoDia(vedacoes, dia) !== undefined;
}

export function vedacoesSeSobrepoem(vedacao: Vedacao, outra: Vedacao): boolean {
  return !ehDepoisDe(vedacao.inicio, outra.fim) && !ehDepoisDe(outra.inicio, vedacao.fim);
}
