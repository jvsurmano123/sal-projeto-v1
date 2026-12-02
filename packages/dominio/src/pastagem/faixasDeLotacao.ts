import { marcar, type Marca } from '../compartilhado/marca.ts';
import { ehPositivo } from '../compartilhado/numeroMarcado.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';

export type FaixasDeLotacaoInformadas = { readonly limiteDoVerde: number; readonly limiteDoAmarelo: number };

export type FaixasDeLotacao = Marca<FaixasDeLotacaoInformadas, 'FaixasDeLotacao'>;

export type ErroDeFaixasDeLotacao = { readonly codigo: 'faixas_de_lotacao_invalidas' } & FaixasDeLotacaoInformadas;

export function criarFaixasDeLotacao(
  informadas: FaixasDeLotacaoInformadas,
): Resultado<FaixasDeLotacao, ErroDeFaixasDeLotacao> {
  const { limiteDoVerde, limiteDoAmarelo } = informadas;
  const saoFaixasValidas =
    ehPositivo(limiteDoVerde) && Number.isFinite(limiteDoAmarelo) && limiteDoAmarelo > limiteDoVerde;
  if (!saoFaixasValidas) {
    return falha({ codigo: 'faixas_de_lotacao_invalidas', limiteDoVerde, limiteDoAmarelo });
  }
  return sucesso(marcar<FaixasDeLotacaoInformadas, 'FaixasDeLotacao'>({ limiteDoVerde, limiteDoAmarelo }));
}
