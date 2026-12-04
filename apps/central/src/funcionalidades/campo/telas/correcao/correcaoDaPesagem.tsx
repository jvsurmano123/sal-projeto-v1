import type { ItemDaFila } from '@central/aplicacao';
import type { LancamentoDoCampo, PacoteDoCampo } from '@central/dominio';
import { useState } from 'react';
import { BotaoSalvar, CampoDeNumero, MotivoDaRecusa, Recusa, useSalvarCorrecao } from './correcaoComum.tsx';

type Pesagem = Extract<LancamentoDoCampo, { tipo: 'pesagem' }>['payload'];

function rotuloDaLinha(foto: PacoteDoCampo, loteId: string, linhaId: string): string {
  const linha = foto.lotes.find(({ id }) => id === loteId)?.composicao.find(({ id }) => id === linhaId);
  return linha === undefined
    ? 'Linha do lote'
    : (foto.categorias.find(({ id }) => id === linha.categoriaId)?.nome ?? 'Categoria');
}

export function FormularioDaPesagem({
  item,
  payload,
  foto,
}: {
  readonly item: ItemDaFila;
  readonly payload: Pesagem;
  readonly foto: PacoteDoCampo;
}) {
  const [pesos, setPesos] = useState(payload.linhas.map(({ pesoMedioKg }) => String(pesoMedioKg)));
  const [pesados, setPesados] = useState(payload.linhas.map(({ animaisPesados }) => String(animaisPesados)));
  const correcao = useSalvarCorrecao(item);
  return (
    <div className="flex flex-col gap-4">
      <MotivoDaRecusa erro={item.erro} />
      {payload.linhas.map(({ composicaoId }, posicao) => (
        <div key={composicaoId} className="flex flex-col gap-2 border border-border bg-card p-3">
          <p className="text-base font-semibold">{rotuloDaLinha(foto, payload.loteId, composicaoId)}</p>
          <CampoDeNumero
            rotulo="Peso médio"
            unidade="kg"
            valor={pesos[posicao] ?? ''}
            aoMudar={(texto) => {
              setPesos(pesos.map((atual, indice) => (indice === posicao ? texto : atual)));
            }}
          />
          <CampoDeNumero
            rotulo="Animais pesados"
            unidade="cab"
            valor={pesados[posicao] ?? ''}
            aoMudar={(texto) => {
              setPesados(pesados.map((atual, indice) => (indice === posicao ? texto : atual)));
            }}
            modo="inteiro"
          />
        </div>
      ))}
      <Recusa texto={correcao.recusa} />
      <BotaoSalvar
        estado={correcao.salvando ? 'salvando' : 'pronto'}
        aoSalvar={() => {
          void correcao.salvar({
            tipo: 'pesagem',
            payload: {
              ...payload,
              linhas: payload.linhas.map((linha, posicao) => ({
                ...linha,
                pesoMedioKg: Number(pesos[posicao] ?? '0'),
                animaisPesados: Number(pesados[posicao] ?? '0'),
              })),
            },
          });
        }}
      />
    </div>
  );
}
