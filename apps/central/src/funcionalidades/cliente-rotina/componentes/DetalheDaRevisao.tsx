import type { AjusteDaRevisaoDaTelaDeRotina, ItemDeRevisaoDaTelaDeRotina } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { destinoDaAcao } from './destinos.ts';
import { DialogoDeSacos } from './DialogoDeSacos.tsx';
import { DialogoComMotivo } from './DialogoSimples.tsx';
import { LinkDeTexto } from './LinkDeTexto.tsx';
import { PainelDaComparacao } from './PainelDaComparacao.tsx';

const TENTAR_DE_NOVO = 'Tentar de novo';

export type ResultadoDaDecisao = 'aprovado' | 'rejeitado' | 'ajustado';

export type AoDecidirARevisao = (
  resultado: ResultadoDaDecisao,
  motivo: string,
  payloadAjustado?: Readonly<Record<string, unknown>>,
) => void;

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

function BotaoDeAjustar(props: { readonly ajuste: AjusteDaRevisaoDaTelaDeRotina; readonly aoAjustar: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border border-border bg-card p-4 text-sm leading-5">
      <p className="min-w-0 flex-1 text-foreground">
        O aparelho mandou <strong className="tabular-nums">{props.ajuste.sacos}</strong> sacos. Se o valor certo for
        outro, ajuste: o original fica no histórico com o seu motivo.
      </p>
      <Botao variante="secundario" onClick={props.aoAjustar}>
        Ajustar os sacos…
      </Botao>
    </div>
  );
}

function DialogoDoAjuste(props: {
  readonly item: ItemDeRevisaoDaTelaDeRotina;
  readonly ajuste: AjusteDaRevisaoDaTelaDeRotina;
  readonly aoFechar: () => void;
  readonly aoAjustar: (motivo: string, payload: Readonly<Record<string, unknown>>) => void;
}) {
  return (
    <DialogoDeSacos
      titulo="Ajustar os sacos"
      rotuloDosSacos="Sacos corretos"
      rotuloDoMotivo="Motivo do ajuste (fica no histórico)"
      textoDoBotao="Ajustar e aceitar"
      aoFechar={props.aoFechar}
      aoConfirmar={(sacos, motivo) => {
        props.aoAjustar(motivo, { ...props.ajuste.payload, sacos });
      }}
    >
      <p className="text-sm leading-5 text-foreground">
        {props.item.titulo}. O aparelho mandou {props.ajuste.sacos} sacos.
      </p>
    </DialogoDeSacos>
  );
}

function useAjuste(item: ItemDeRevisaoDaTelaDeRotina, aoDecidir: AoDecidirARevisao) {
  const [ajustando, setAjustando] = useState(false);
  const ajuste = item.ajuste ?? null;
  const dialogoDoAjuste =
    ajuste === null || !ajustando ? null : (
      <DialogoDoAjuste
        item={item}
        ajuste={ajuste}
        aoFechar={() => {
          setAjustando(false);
        }}
        aoAjustar={(motivo, payload) => {
          setAjustando(false);
          aoDecidir('ajustado', motivo, payload);
        }}
      />
    );
  return {
    abrirAjuste: () => {
      setAjustando(true);
    },
    dialogoDoAjuste,
  };
}

export function DetalheDaRevisao(props: {
  readonly fazendaId: string;
  readonly item: ItemDeRevisaoDaTelaDeRotina;
  readonly aoDecidir: AoDecidirARevisao;
}) {
  const { item } = props;
  const ajuste = item.ajuste ?? null;
  const [decisao, setDecisao] = useState<Decisao>();
  const { abrirAjuste, dialogoDoAjuste } = useAjuste(item, props.aoDecidir);
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3">
      {item.comparacao === null ? (
        <SemComparacao item={item} aoEscolher={setDecisao} />
      ) : (
        <PainelDaComparacao
          key={item.id}
          comparacao={item.comparacao}
          aoDecidir={props.aoDecidir}
          aoAjustar={ajuste === null ? undefined : abrirAjuste}
        />
      )}
      {ajuste === null || item.comparacao !== null ? null : <BotaoDeAjustar ajuste={ajuste} aoAjustar={abrirAjuste} />}
      {dialogoDoAjuste}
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
