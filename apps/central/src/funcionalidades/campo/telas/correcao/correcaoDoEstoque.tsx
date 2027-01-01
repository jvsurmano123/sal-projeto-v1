import type { ItemDaFila } from '@central/aplicacao';
import type { LancamentoDoCampo, PayloadsDoCampo } from '@central/dominio';
import { useState } from 'react';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { nomeDoInsumo } from './nomes.ts';
import {
  BotaoSalvar,
  CampoDeNumero,
  CampoDeTexto,
  MotivoDaRecusa,
  Recusa,
  useSalvarCorrecao,
} from './correcaoComum.tsx';
import { faltaEncurtar } from '../../componentes/limiteDoTexto.ts';

type Entrada = PayloadsDoCampo['estoque_entrada'];
type Baixa = PayloadsDoCampo['estoque_baixa'];
type Ajuste = PayloadsDoCampo['estoque_ajuste'];
type Batida = PayloadsDoCampo['batida'];

function FormularioDaEntrada({ item, payload }: { readonly item: ItemDaFila; readonly payload: Entrada }) {
  const [embalagens, setEmbalagens] = useState(String(payload.embalagens));
  const [observacao, setObservacao] = useState(payload.observacao ?? '');
  const correcao = useSalvarCorrecao(item);
  return (
    <div className="flex flex-col gap-4">
      <MotivoDaRecusa erro={item.erro} />
      <CampoDeNumero rotulo="Embalagens" unidade="un" valor={embalagens} aoMudar={setEmbalagens} modo="inteiro" />
      <CampoDeTexto rotulo="Observação (NF)" valor={observacao} aoMudar={setObservacao} />
      <Recusa texto={correcao.recusa} />
      <BotaoSalvar
        estado={correcao.salvando ? 'salvando' : 'pronto'}
        oQueFalta={faltaEncurtar(observacao)}
        aoSalvar={() => {
          void correcao.salvar({
            tipo: 'estoque_entrada',
            payload: {
              ...payload,
              embalagens: Number(embalagens),
              observacao: observacao.trim() === '' ? null : observacao,
            },
          });
        }}
      />
    </div>
  );
}

function FormularioDaBaixa({ item, payload }: { readonly item: ItemDaFila; readonly payload: Baixa }) {
  const { campo } = useFazendaNoCampo();
  const [quilos, setQuilos] = useState(payload.itens.map(({ quilos }) => String(quilos)));
  const [motivo, setMotivo] = useState(payload.motivo);
  const correcao = useSalvarCorrecao(item);
  const trocar = (posicao: number, texto: string) => {
    setQuilos(quilos.map((atual, indice) => (indice === posicao ? texto : atual)));
  };
  return (
    <div className="flex flex-col gap-4">
      <MotivoDaRecusa erro={item.erro} />
      {payload.itens.map(({ insumoId }, posicao) => (
        <CampoDeNumero
          key={insumoId}
          rotulo={nomeDoInsumo(campo.foto, insumoId)}
          unidade="kg"
          valor={quilos[posicao] ?? ''}
          aoMudar={(texto) => {
            trocar(posicao, texto);
          }}
        />
      ))}
      <CampoDeTexto rotulo="Motivo (obrigatório)" valor={motivo} aoMudar={setMotivo} />
      <Recusa texto={correcao.recusa} />
      <BotaoSalvar
        estado={correcao.salvando ? 'salvando' : 'pronto'}
        oQueFalta={faltaEncurtar(motivo)}
        aoSalvar={() => {
          void correcao.salvar({
            tipo: 'estoque_baixa',
            payload: {
              motivo,
              itens: payload.itens.map((itemDaBaixa, posicao) => ({
                insumoId: itemDaBaixa.insumoId,
                quilos: Number(quilos[posicao] ?? '0'),
              })),
            },
          });
        }}
      />
    </div>
  );
}

function FormularioDoAjuste({ item, payload }: { readonly item: ItemDaFila; readonly payload: Ajuste }) {
  const [contados, setContados] = useState(String(payload.quilosContados));
  const [motivo, setMotivo] = useState(payload.motivo);
  const correcao = useSalvarCorrecao(item);
  return (
    <div className="flex flex-col gap-4">
      <MotivoDaRecusa erro={item.erro} />
      <CampoDeNumero rotulo="Quilos contados" unidade="kg" valor={contados} aoMudar={setContados} />
      <CampoDeTexto rotulo="Motivo (obrigatório)" valor={motivo} aoMudar={setMotivo} />
      <Recusa texto={correcao.recusa} />
      <BotaoSalvar
        estado={correcao.salvando ? 'salvando' : 'pronto'}
        oQueFalta={faltaEncurtar(motivo)}
        aoSalvar={() => {
          void correcao.salvar({
            tipo: 'estoque_ajuste',
            payload: { ...payload, quilosContados: Number(contados), motivo },
          });
        }}
      />
    </div>
  );
}

function FormularioDaBatida({ item, payload }: { readonly item: ItemDaFila; readonly payload: Batida }) {
  const { campo } = useFazendaNoCampo();
  const [sacos, setSacos] = useState(String(payload.sacos));
  const [extras, setExtras] = useState(payload.extras.map(({ quilos }) => String(quilos)));
  const [observacao, setObservacao] = useState(payload.observacao ?? '');
  const correcao = useSalvarCorrecao(item);
  return (
    <div className="flex flex-col gap-4">
      <MotivoDaRecusa erro={item.erro} />
      <CampoDeNumero rotulo="Sacos a fabricar" unidade="sacos" valor={sacos} aoMudar={setSacos} modo="inteiro" />
      {payload.extras.map(({ insumoId }, posicao) => (
        <CampoDeNumero
          key={insumoId}
          rotulo={`${nomeDoInsumo(campo.foto, insumoId)} (extra)`}
          unidade="kg"
          valor={extras[posicao] ?? ''}
          aoMudar={(texto) => {
            setExtras(extras.map((atual, indice) => (indice === posicao ? texto : atual)));
          }}
        />
      ))}
      <CampoDeTexto rotulo="Observação" valor={observacao} aoMudar={setObservacao} />
      <Recusa texto={correcao.recusa} />
      <BotaoSalvar
        estado={correcao.salvando ? 'salvando' : 'pronto'}
        oQueFalta={faltaEncurtar(observacao)}
        aoSalvar={() => {
          void correcao.salvar({
            tipo: 'batida',
            payload: {
              ...payload,
              sacos: Number(sacos),
              extras: payload.extras.map((extra, posicao) => ({
                insumoId: extra.insumoId,
                quilos: Number(extras[posicao] ?? '0'),
              })),
              observacao: observacao.trim() === '' ? null : observacao,
            },
          });
        }}
      />
    </div>
  );
}

export function CorrecaoDoEstoque({
  item,
  lancamento,
}: {
  readonly item: ItemDaFila;
  readonly lancamento: LancamentoDoCampo;
}) {
  if (lancamento.tipo === 'estoque_entrada') return <FormularioDaEntrada item={item} payload={lancamento.payload} />;
  if (lancamento.tipo === 'estoque_baixa') return <FormularioDaBaixa item={item} payload={lancamento.payload} />;
  if (lancamento.tipo === 'estoque_ajuste') return <FormularioDoAjuste item={item} payload={lancamento.payload} />;
  if (lancamento.tipo === 'batida') return <FormularioDaBatida item={item} payload={lancamento.payload} />;
  return null;
}
