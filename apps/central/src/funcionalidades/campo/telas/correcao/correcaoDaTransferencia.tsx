import type { ItemDaFila } from '@central/aplicacao';
import type { LancamentoDoCampo, PacoteDoCampo } from '@central/dominio';
import { useState } from 'react';
import { numero } from '../../componentes/formatos.ts';
import { BotaoSalvar, CampoDeNumero, MotivoDaRecusa, Recusa, useSalvarCorrecao } from './correcaoComum.tsx';

type Transferencia = Extract<LancamentoDoCampo, { tipo: 'transferencia' }>['payload'];

export function FormularioDaTransferencia({
  item,
  payload,
  foto,
}: {
  readonly item: ItemDaFila;
  readonly payload: Transferencia;
  readonly foto: PacoteDoCampo;
}) {
  const [cabecas, setCabecas] = useState(
    payload.destinos.map(({ linhas }) => String(linhas.reduce((soma, linha) => soma + linha.cabecas, 0))),
  );
  const correcao = useSalvarCorrecao(item);
  const totalDoLote = (foto.lotes.find(({ id }) => id === payload.loteId)?.composicao ?? []).reduce(
    (soma, linha) => soma + linha.cabecas,
    0,
  );
  return (
    <div className="flex flex-col gap-4">
      <MotivoDaRecusa erro={item.erro} />
      {payload.destinos.map((destino, posicao) => (
        <CampoDeNumero
          key={destino.pastoId}
          rotulo={foto.pastos.find(({ id }) => id === destino.pastoId)?.nome ?? 'Pasto'}
          unidade="cab"
          valor={cabecas[posicao] ?? ''}
          aoMudar={(texto) => {
            setCabecas(cabecas.map((atual, indice) => (indice === posicao ? texto : atual)));
          }}
          modo="inteiro"
        />
      ))}
      <p className="text-base leading-5">{`Total do lote: ${numero(totalDoLote)} cab`}</p>
      <Recusa texto={correcao.recusa} />
      <BotaoSalvar
        estado={correcao.salvando ? 'salvando' : 'pronto'}
        aoSalvar={() => {
          const destinos = payload.destinos.map((destino, posicao) => {
            const total = Number(cabecas[posicao] ?? '0');
            const linhas = destino.linhas.map((linha) => ({ ...linha }));
            let falta = total;
            const ajustadas = linhas
              .map((linha) => {
                const tirar = Math.min(linha.cabecas, falta);
                falta -= tirar;
                return { ...linha, cabecas: tirar };
              })
              .filter(({ cabecas: quantidade }) => quantidade > 0);
            return { ...destino, linhas: ajustadas };
          });
          void correcao.salvar({ tipo: 'transferencia', payload: { ...payload, destinos } });
        }}
      />
    </div>
  );
}
