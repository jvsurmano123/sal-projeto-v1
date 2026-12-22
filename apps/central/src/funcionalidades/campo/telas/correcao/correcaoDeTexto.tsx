import type { ItemDaFila } from '@central/aplicacao';
import type { FatoDoCampo, LancamentoDoCampo } from '@central/dominio';
import { useState } from 'react';
import { BotaoSalvar, CampoDeTexto, MotivoDaRecusa, Recusa, useSalvarCorrecao } from './correcaoComum.tsx';

type PayloadDe<T extends LancamentoDoCampo['tipo']> = Extract<LancamentoDoCampo, { tipo: T }>['payload'];

const LINHAS_DO_TEXTO = 4;

type PropsDoTexto = {
  readonly item: ItemDaFila;
  readonly rotulo: string;
  readonly inicial: string;
  readonly vazio: string;
  readonly fato: (texto: string) => FatoDoCampo;
};

function FormularioDeTexto({ item, rotulo, inicial, vazio, fato }: PropsDoTexto) {
  const [texto, setTexto] = useState(inicial);
  const correcao = useSalvarCorrecao(item);
  return (
    <div className="flex flex-col gap-4">
      <MotivoDaRecusa erro={item.erro} />
      <CampoDeTexto rotulo={rotulo} valor={texto} aoMudar={setTexto} linhas={LINHAS_DO_TEXTO} />
      <Recusa texto={correcao.recusa} />
      <BotaoSalvar
        estado={correcao.salvando ? 'salvando' : 'pronto'}
        oQueFalta={texto.trim() === '' ? vazio : undefined}
        aoSalvar={() => {
          void correcao.salvar(fato(texto.trim()));
        }}
      />
    </div>
  );
}

function FormularioDaAcao({
  item,
  payload,
}: {
  readonly item: ItemDaFila;
  readonly payload: PayloadDe<'acao_gerada'>;
}) {
  const [titulo, setTitulo] = useState(payload.titulo);
  const [detalhe, setDetalhe] = useState(payload.detalhe ?? '');
  const correcao = useSalvarCorrecao(item);
  return (
    <div className="flex flex-col gap-4">
      <MotivoDaRecusa erro={item.erro} />
      <CampoDeTexto rotulo="O que fazer" valor={titulo} aoMudar={setTitulo} />
      <CampoDeTexto rotulo="Detalhe" valor={detalhe} aoMudar={setDetalhe} linhas={LINHAS_DO_TEXTO} />
      <Recusa texto={correcao.recusa} />
      <BotaoSalvar
        estado={correcao.salvando ? 'salvando' : 'pronto'}
        oQueFalta={titulo.trim() === '' ? 'Escreva o que precisa ser feito' : undefined}
        aoSalvar={() => {
          void correcao.salvar({
            tipo: 'acao_gerada',
            payload: { ...payload, titulo: titulo.trim(), detalhe: detalhe.trim() === '' ? null : detalhe.trim() },
          });
        }}
      />
    </div>
  );
}

export function CorrecaoDeTexto({
  item,
  lancamento,
}: {
  readonly item: ItemDaFila;
  readonly lancamento: LancamentoDoCampo;
}) {
  if (lancamento.tipo === 'acao_gerada') return <FormularioDaAcao item={item} payload={lancamento.payload} />;
  if (lancamento.tipo === 'acao_comentada')
    return (
      <FormularioDeTexto
        item={item}
        rotulo="Comentário"
        inicial={lancamento.payload.texto}
        vazio="Escreva o comentário"
        fato={(texto) => ({ tipo: 'acao_comentada', payload: { ...lancamento.payload, texto } })}
      />
    );
  if (lancamento.tipo === 'observacao')
    return (
      <FormularioDeTexto
        item={item}
        rotulo="Observação"
        inicial={lancamento.payload.texto}
        vazio="Escreva a observação"
        fato={(texto) => ({ tipo: 'observacao', payload: { ...lancamento.payload, texto } })}
      />
    );
  return null;
}
