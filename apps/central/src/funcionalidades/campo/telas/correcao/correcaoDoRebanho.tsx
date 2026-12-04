import type { ItemDaFila } from '@central/aplicacao';
import type { LancamentoDoCampo, PacoteDoCampo } from '@central/dominio';
import { useState } from 'react';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { BotaoSalvar, CampoDeNumero, MotivoDaRecusa, Recusa, useSalvarCorrecao } from './correcaoComum.tsx';
import { nomeDaCategoriaDoCampo, nomeDoLote } from './nomes.ts';
import { FormularioDaPesagem } from './correcaoDaPesagem.tsx';
import { FormularioDaTransferencia } from './correcaoDaTransferencia.tsx';

type Nascimento = Extract<LancamentoDoCampo, { tipo: 'nascimento' }>['payload'];
type Morte = Extract<LancamentoDoCampo, { tipo: 'morte' }>['payload'];
type Pesagem = Extract<LancamentoDoCampo, { tipo: 'pesagem' }>['payload'];

function rotuloDaLinha(foto: PacoteDoCampo, loteId: string, linhaId: string): string {
  const linha = foto.lotes.find(({ id }) => id === loteId)?.composicao.find(({ id }) => id === linhaId);
  return linha === undefined ? 'Linha do lote' : nomeDaCategoriaDoCampo(foto, linha.categoriaId);
}

function FormularioDoNascimento({ item, payload }: { readonly item: ItemDaFila; readonly payload: Nascimento }) {
  const { campo } = useFazendaNoCampo();
  const [cabecas, setCabecas] = useState(payload.linhas.map(({ cabecas }) => String(cabecas)));
  const correcao = useSalvarCorrecao(item);
  return (
    <div className="flex flex-col gap-4">
      <MotivoDaRecusa erro={item.erro} />
      {payload.linhas.map(({ sexo, racaId }, posicao) => (
        <CampoDeNumero
          key={`${sexo}-${String(posicao)}`}
          rotulo={`${sexo === 'macho' ? 'Bezerros' : 'Bezerras'}${racaId === null ? '' : ` · ${nomeDaCategoriaDoCampo(campo.foto, racaId)}`}`}
          unidade="cab"
          valor={cabecas[posicao] ?? ''}
          aoMudar={(texto) => {
            setCabecas(cabecas.map((atual, indice) => (indice === posicao ? texto : atual)));
          }}
          modo="inteiro"
        />
      ))}
      <Recusa texto={correcao.recusa} />
      <BotaoSalvar
        estado={correcao.salvando ? 'salvando' : 'pronto'}
        aoSalvar={() => {
          void correcao.salvar({
            tipo: 'nascimento',
            payload: {
              ...payload,
              linhas: payload.linhas.map((linha, posicao) => ({ ...linha, cabecas: Number(cabecas[posicao] ?? '0') })),
            },
          });
        }}
      />
    </div>
  );
}

function FormularioDaMorte({
  item,
  payload,
  foto,
}: {
  readonly item: ItemDaFila;
  readonly payload: Morte;
  readonly foto: PacoteDoCampo;
}) {
  const [cabecas, setCabecas] = useState(String(payload.cabecas));
  const correcao = useSalvarCorrecao(item);
  return (
    <div className="flex flex-col gap-4">
      <MotivoDaRecusa erro={item.erro} />
      <p className="text-base leading-5">
        {`${nomeDoLote(foto, payload.loteId)} · ${rotuloDaLinha(foto, payload.loteId, payload.composicaoId)}`}
      </p>
      <CampoDeNumero rotulo="Cabeças que morreram" unidade="cab" valor={cabecas} aoMudar={setCabecas} modo="inteiro" />
      <Recusa texto={correcao.recusa} />
      <BotaoSalvar
        estado={correcao.salvando ? 'salvando' : 'pronto'}
        aoSalvar={() => {
          void correcao.salvar({ tipo: 'morte', payload: { ...payload, cabecas: Number(cabecas) } });
        }}
      />
    </div>
  );
}

type LancamentoDaMudanca = Extract<LancamentoDoCampo, { tipo: 'desmama' | 'mudanca_categoria' }>;
type LancamentoDaSaida = Extract<LancamentoDoCampo, { tipo: 'venda' | 'abate' }>;

function FormularioDaMudanca({
  item,
  lancamento,
  foto,
}: {
  readonly item: ItemDaFila;
  readonly lancamento: LancamentoDaMudanca;
  readonly foto: PacoteDoCampo;
}) {
  const payload = lancamento.payload;
  const [cabecas, setCabecas] = useState(payload.linhas.map(({ cabecas }) => String(cabecas)));
  const correcao = useSalvarCorrecao(item);
  return (
    <div className="flex flex-col gap-4">
      <MotivoDaRecusa erro={item.erro} />
      {payload.linhas.map(({ composicaoId }, posicao) => (
        <CampoDeNumero
          key={composicaoId}
          rotulo={rotuloDaLinha(foto, payload.loteId, composicaoId)}
          unidade="cab"
          valor={cabecas[posicao] ?? ''}
          aoMudar={(texto) => {
            setCabecas(cabecas.map((atual, indice) => (indice === posicao ? texto : atual)));
          }}
          modo="inteiro"
        />
      ))}
      <Recusa texto={correcao.recusa} />
      <BotaoSalvar
        estado={correcao.salvando ? 'salvando' : 'pronto'}
        aoSalvar={() => {
          const linhas = payload.linhas.map((linha, posicao) => ({
            ...linha,
            cabecas: Number(cabecas[posicao] ?? '0'),
          }));
          if (lancamento.tipo === 'desmama') {
            void correcao.salvar({ tipo: 'desmama', payload: { ...lancamento.payload, linhas } });
            return;
          }
          void correcao.salvar({ tipo: 'mudanca_categoria', payload: { loteId: lancamento.payload.loteId, linhas } });
        }}
      />
    </div>
  );
}

function FormularioDaSaida({
  item,
  lancamento,
  foto,
}: {
  readonly item: ItemDaFila;
  readonly lancamento: LancamentoDaSaida;
  readonly foto: PacoteDoCampo;
}) {
  const payload = lancamento.payload;
  const [cabecas, setCabecas] = useState(payload.linhas.map(({ cabecas }) => String(cabecas)));
  const [pesoVivo, setPesoVivo] = useState(payload.pesoVivoKg === null ? '' : String(payload.pesoVivoKg));
  const correcao = useSalvarCorrecao(item);
  return (
    <div className="flex flex-col gap-4">
      <MotivoDaRecusa erro={item.erro} />
      {payload.linhas.map(({ composicaoId }, posicao) => (
        <CampoDeNumero
          key={composicaoId}
          rotulo={rotuloDaLinha(foto, payload.loteId, composicaoId)}
          unidade="cab"
          valor={cabecas[posicao] ?? ''}
          aoMudar={(texto) => {
            setCabecas(cabecas.map((atual, indice) => (indice === posicao ? texto : atual)));
          }}
          modo="inteiro"
        />
      ))}
      <CampoDeNumero rotulo="Peso vivo" unidade="kg" valor={pesoVivo} aoMudar={setPesoVivo} />
      <Recusa texto={correcao.recusa} />
      <BotaoSalvar
        estado={correcao.salvando ? 'salvando' : 'pronto'}
        aoSalvar={() => {
          const linhas = payload.linhas.map((linha, posicao) => ({
            ...linha,
            cabecas: Number(cabecas[posicao] ?? '0'),
          }));
          if (lancamento.tipo === 'abate') {
            void correcao.salvar({
              tipo: 'abate',
              payload: { ...lancamento.payload, linhas, pesoVivoKg: Number(pesoVivo) },
            });
            return;
          }
          void correcao.salvar({
            tipo: 'venda',
            payload: { ...lancamento.payload, linhas, pesoVivoKg: pesoVivo.trim() === '' ? null : Number(pesoVivo) },
          });
        }}
      />
    </div>
  );
}

type PropsDaCorrecao = {
  readonly item: ItemDaFila;
  readonly lancamento: LancamentoDoCampo;
  readonly foto: PacoteDoCampo;
};

function correcaoDaCriacao({ item, lancamento, foto }: PropsDaCorrecao) {
  if (lancamento.tipo === 'nascimento') return <FormularioDoNascimento item={item} payload={lancamento.payload} />;
  if (lancamento.tipo === 'morte') return <FormularioDaMorte item={item} payload={lancamento.payload} foto={foto} />;
  if (lancamento.tipo === 'pesagem')
    return <FormularioDaPesagem item={item} payload={lancamento.payload} foto={foto} />;
  return null;
}

function correcaoDoMovimento({ item, lancamento, foto }: PropsDaCorrecao) {
  if (lancamento.tipo === 'desmama' || lancamento.tipo === 'mudanca_categoria')
    return <FormularioDaMudanca item={item} lancamento={lancamento} foto={foto} />;
  if (lancamento.tipo === 'transferencia')
    return <FormularioDaTransferencia item={item} payload={lancamento.payload} foto={foto} />;
  if (lancamento.tipo === 'compra')
    return <p className="text-base leading-5">Compra: use “Tentar de novo” depois de conferir os dados.</p>;
  if (lancamento.tipo === 'venda' || lancamento.tipo === 'abate')
    return <FormularioDaSaida item={item} lancamento={lancamento} foto={foto} />;
  return null;
}

export function CorrecaoDoRebanho({
  item,
  lancamento,
}: {
  readonly item: ItemDaFila;
  readonly lancamento: LancamentoDoCampo;
}) {
  const { campo } = useFazendaNoCampo();
  const props = { item, lancamento, foto: campo.foto };
  return correcaoDaCriacao(props) ?? correcaoDoMovimento(props);
}
