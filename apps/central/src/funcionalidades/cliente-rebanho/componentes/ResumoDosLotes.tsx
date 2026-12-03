import type { LoteDaTelaDeRebanho } from '@central/aplicacao';
import { FaixaDeNumeros, Numero } from '../../cliente/index.ts';
import { decimal, inteiro, somar } from './formatar.ts';

export function ResumoDosLotes(props: {
  readonly lotes: readonly LoteDaTelaDeRebanho[];
  readonly consumoTotalKgDia: number;
}) {
  const cabecas = somar(props.lotes.map((lote) => lote.cabecas));
  const semPesagem = props.lotes.filter((lote) => lote.uaEstimada === 'sim').length;
  const consumoMedio = cabecas === 0 ? 0 : props.consumoTotalKgDia / cabecas;
  return (
    <FaixaDeNumeros>
      <Numero
        rotulo="Total de animais"
        valor={inteiro(cabecas)}
        unidade={`cab em ${String(props.lotes.length)} lotes ativos`}
      />
      <Numero
        rotulo="Unidades animais"
        valor={`${semPesagem > 0 ? '≈ ' : ''}${inteiro(somar(props.lotes.map((lote) => lote.ua)))}`}
        unidade="UA"
        detalhe={`${String(semPesagem)} lotes sem pesagem`}
        tom={semPesagem > 0 ? 'estimado' : 'neutro'}
      />
      <Numero rotulo="Consumo médio por animal" valor={decimal(consumoMedio, 2)} unidade="kg/cab/dia" />
      <Numero
        rotulo="Consumo total diário"
        valor={inteiro(props.consumoTotalKgDia)}
        unidade="kg/dia · suplementação ativa"
      />
    </FaixaDeNumeros>
  );
}
