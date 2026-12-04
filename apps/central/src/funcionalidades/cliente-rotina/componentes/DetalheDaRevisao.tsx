import type { ItemDeRevisaoDaTelaDeRotina } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { destinoDaAcao } from './destinos.ts';
import { DialogoComMotivo } from './DialogoSimples.tsx';
import { LinkDeTexto } from './LinkDeTexto.tsx';
import { PainelDaComparacao } from './PainelDaComparacao.tsx';

const TENTAR_DE_NOVO = 'Tentar de novo';

export type ResultadoDaDecisao = 'aprovado' | 'rejeitado';

type Decisao = {
  readonly titulo: string;
  readonly botao: string;
  readonly resultado: ResultadoDaDecisao;
};

const DECISOES_SEM_COMPARACAO: readonly Decisao[] = [
  { titulo: 'Manter os dois lançamentos', botao: 'Manter os dois', resultado: 'aprovado' },
  { titulo: 'Descartar o lançamento duplicado', botao: 'Descartar o duplicado', resultado: 'rejeitado' },
];

function AvisoDaRevisao(props: {
  readonly fazendaId: string;
  readonly item: ItemDeRevisaoDaTelaDeRotina;
  readonly aoTentar: () => void;
  readonly aoCorrigir: (acao: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-l-3 border-status-danger bg-status-danger-soft p-4 text-sm leading-5 text-status-danger">
      <p className="min-w-0 flex-1">{props.item.aviso}</p>
      <div className="flex flex-wrap gap-x-3">
        {props.item.acoesDoAviso.map((acao) => {
          const destino = destinoDaAcao(props.fazendaId, acao);
          if (destino !== undefined) {
            return (
              <LinkDeTexto key={acao} para={destino}>
                {acao}
              </LinkDeTexto>
            );
          }
          return (
            <Botao
              key={acao}
              variante="texto"
              onClick={() => {
                if (acao === TENTAR_DE_NOVO) props.aoTentar();
                else props.aoCorrigir(acao);
              }}
            >
              {acao}
            </Botao>
          );
        })}
      </div>
    </div>
  );
}

function SemComparacao(props: {
  readonly item: ItemDeRevisaoDaTelaDeRotina;
  readonly aoEscolher: (decisao: Decisao) => void;
}) {
  const { item } = props;
  const eConflito = item.aviso === null;
  return (
    <div className="flex flex-col gap-3 border border-border bg-card p-4 text-sm leading-5 text-foreground">
      <p>
        {item.titulo}. {item.apoio}.
        {eConflito ? ' Compare os lançamentos no histórico de distribuições antes de decidir.' : ''}
      </p>
      {eConflito ? (
        <div className="flex flex-wrap gap-2">
          {DECISOES_SEM_COMPARACAO.map((opcao) => (
            <Botao
              key={opcao.botao}
              variante="secundario"
              onClick={() => {
                props.aoEscolher(opcao);
              }}
            >
              {opcao.botao}
            </Botao>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function DetalheDaRevisao(props: {
  readonly fazendaId: string;
  readonly item: ItemDeRevisaoDaTelaDeRotina;
  readonly aoDecidir: (resultado: ResultadoDaDecisao, motivo: string) => void;
}) {
  const { item } = props;
  const [decisao, setDecisao] = useState<Decisao>();
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3">
      {item.comparacao === null ? (
        <SemComparacao item={item} aoEscolher={setDecisao} />
      ) : (
        <PainelDaComparacao key={item.id} comparacao={item.comparacao} aoDecidir={props.aoDecidir} />
      )}
      {item.aviso === null ? null : (
        <AvisoDaRevisao
          fazendaId={props.fazendaId}
          item={item}
          aoTentar={() => {
            props.aoDecidir('aprovado', '');
          }}
          aoCorrigir={(acao) => {
            setDecisao({ titulo: acao, botao: 'Registrar correção', resultado: 'rejeitado' });
          }}
        />
      )}
      {decisao === undefined ? null : (
        <DialogoComMotivo
          key={item.id}
          titulo={decisao.titulo}
          rotuloDoCampo="Motivo (fica no histórico)"
          textoDoBotao={decisao.botao}
          exigeMotivo="sim"
          aoFechar={() => {
            setDecisao(undefined);
          }}
          aoConfirmar={(motivo) => {
            setDecisao(undefined);
            props.aoDecidir(decisao.resultado, motivo);
          }}
        />
      )}
    </div>
  );
}
