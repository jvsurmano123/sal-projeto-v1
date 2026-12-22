import type { ItemDaFila } from '@central/aplicacao';
import type { PacoteDoCampo, PayloadsDoCampo } from '@central/dominio';
import { useState } from 'react';
import { nomeDaCategoria } from '../../modulos/rebanho/apoioDoRebanho.ts';
import {
  BotaoSalvar,
  CampoDeNumero,
  CampoDeTexto,
  MotivoDaRecusa,
  Recusa,
  useSalvarCorrecao,
} from './correcaoComum.tsx';
import { faltaEncurtar } from '../../componentes/limiteDoTexto.ts';

type Compra = PayloadsDoCampo['compra'];

export function FormularioDaCompra({
  item,
  payload,
  foto,
}: {
  readonly item: ItemDaFila;
  readonly payload: Compra;
  readonly foto: PacoteDoCampo;
}) {
  const [cabecas, setCabecas] = useState(payload.linhas.map((linha) => String(linha.cabecas)));
  const [gta, setGta] = useState(payload.gta ?? '');
  const correcao = useSalvarCorrecao(item);
  return (
    <div className="flex flex-col gap-4">
      <MotivoDaRecusa erro={item.erro} />
      {payload.linhas.map((linha, posicao) => (
        <CampoDeNumero
          key={`${linha.categoriaId}-${String(posicao)}`}
          rotulo={nomeDaCategoria(foto, linha.categoriaId)}
          unidade="cab"
          valor={cabecas[posicao] ?? ''}
          aoMudar={(texto) => {
            setCabecas(cabecas.map((atual, indice) => (indice === posicao ? texto : atual)));
          }}
          modo="inteiro"
        />
      ))}
      <CampoDeTexto rotulo="GTA" valor={gta} aoMudar={setGta} placeholder="Número da GTA" />
      <Recusa texto={correcao.recusa} />
      <BotaoSalvar
        estado={correcao.salvando ? 'salvando' : 'pronto'}
        oQueFalta={faltaEncurtar(gta)}
        aoSalvar={() => {
          const linhas = payload.linhas.map((linha, posicao) => ({
            ...linha,
            cabecas: Number(cabecas[posicao] ?? '0'),
          }));
          void correcao.salvar({
            tipo: 'compra',
            payload: { ...payload, linhas, gta: gta.trim() === '' ? null : gta.trim() },
          });
        }}
      />
    </div>
  );
}
