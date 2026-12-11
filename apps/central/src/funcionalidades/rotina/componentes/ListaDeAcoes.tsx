import type { AcaoDoPlano, ComandoDaAcao } from '@central/dominio';
import { Botao, SeloDeStatus } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { AvisoDoEnvio, MotivoDaDecisao, textoDoDia, useEnvio, Vazio } from '../../comum';
import { ROTULO_DA_AREA, ROTULO_DA_PRIORIDADE, seloDaAcao } from '../textos.ts';
import { ComentariosDaAcao } from './ComentariosDaAcao.tsx';

export type PapelNaLista = 'consultor' | 'fazenda' | 'so_ver';
type ComMotivo = 'reabrir' | 'cancelar';
type Pedido = { readonly acao: AcaoDoPlano; readonly tipo: ComMotivo };

type Props = {
  readonly acoes: ReadonlyArray<AcaoDoPlano>;
  readonly papel: PapelNaLista;
  readonly nomeDaFazenda: (id: string) => string;
  readonly aoGravar: () => void;
};

type Botoes = {
  readonly acao: AcaoDoPlano;
  readonly papel: PapelNaLista;
  readonly aoEnviar: (acao: AcaoDoPlano, comando: ComandoDaAcao) => void;
  readonly aoPedirMotivo: (pedido: Pedido) => void;
  readonly aoComentar: (acao: AcaoDoPlano) => void;
};

function BotoesDaAcao({ acao, papel, aoEnviar, aoPedirMotivo, aoComentar }: Botoes) {
  const simples = (tipo: 'marcar_feita' | 'validar', texto: string) => (
    <Botao
      variante="secundario"
      onClick={() => {
        aoEnviar(acao, { tipo });
      }}
    >
      {texto}
    </Botao>
  );
  const comMotivo = (tipo: ComMotivo, texto: string) => (
    <Botao
      variante="texto"
      onClick={() => {
        aoPedirMotivo({ acao, tipo });
      }}
    >
      {texto}
    </Botao>
  );
  if (papel === 'so_ver') return null;
  const doConsultor = papel === 'consultor';
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2">
      <Botao
        variante="texto"
        onClick={() => {
          aoComentar(acao);
        }}
      >
        Comentários
      </Botao>
      {acao.situacao === 'aberta' ? simples('marcar_feita', 'Marcar feita') : null}
      {acao.situacao === 'aberta' && doConsultor ? comMotivo('cancelar', 'Cancelar') : null}
      {acao.situacao === 'feita' && doConsultor ? simples('validar', 'Validar') : null}
      {acao.situacao === 'feita' && doConsultor ? comMotivo('reabrir', 'Reabrir') : null}
    </div>
  );
}

const COLUNAS = 'md:grid-cols-[minmax(0,2.4fr)_minmax(0,1fr)_minmax(0,0.9fr)_5rem_minmax(0,1.5fr)]';

function CabecalhoDaTabela() {
  return (
    <li
      aria-hidden="true"
      className={`hidden gap-3 border-b border-border bg-secondary px-3 py-2 text-xs font-semibold text-muted-foreground md:grid ${COLUNAS}`}
    >
      <span>Ação</span>
      <span>Cliente</span>
      <span>Área</span>
      <span>Prazo</span>
      <span className="text-right">Situação</span>
    </li>
  );
}

function LinhaDaAcao({ fazenda, hoje, ...botoes }: Botoes & { readonly fazenda: string; readonly hoje: string }) {
  const { acao } = botoes;
  return (
    <li
      className={`grid items-center gap-x-3 gap-y-2 border-b border-border bg-card px-3 py-3 last:border-b-0 ${COLUNAS}`}
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-sm font-semibold text-foreground">{acao.titulo}</p>
        {acao.detalhe === '' ? null : <p className="text-[13px] text-muted-foreground">{acao.detalhe}</p>}
        {acao.motivo === null ? null : <p className="text-[13px] text-muted-foreground">Motivo: {acao.motivo}</p>}
      </div>
      <p className="text-sm text-foreground">{fazenda}</p>
      <p className="text-sm text-foreground">
        {ROTULO_DA_AREA[acao.area]} · {ROTULO_DA_PRIORIDADE[acao.prioridade].toLowerCase()}
      </p>
      <p className="text-sm tabular-nums">{textoDoDia(acao.prazo)}</p>
      <div className="flex flex-wrap items-center gap-2 md:justify-end">
        <SeloDeStatus {...seloDaAcao(acao, hoje)} />
        <BotoesDaAcao {...botoes} />
      </div>
    </li>
  );
}

export function ListaDeAcoes({ acoes, papel, nomeDaFazenda, aoGravar }: Props) {
  const { gestao } = useCasosDeUso();
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [comentando, setComentando] = useState<AcaoDoPlano | null>(null);
  const { situacao, enviar } = useEnvio(() => {
    setPedido(null);
    aoGravar();
  });
  const aoEnviar = (acao: AcaoDoPlano, comando: ComandoDaAcao) => {
    enviar(gestao.enviarAcao, { id: acao.id, comando });
  };
  if (acoes.length === 0) return <Vazio titulo="Nenhuma ação aqui">Quando houver ação, ela aparece nesta lista.</Vazio>;
  return (
    <>
      <AvisoDoEnvio situacao={situacao} />
      <ul className="flex flex-col border border-border">
        <CabecalhoDaTabela />
        {acoes.map((acao) => (
          <LinhaDaAcao
            key={acao.id}
            acao={acao}
            papel={papel}
            hoje={gestao.hoje()}
            fazenda={nomeDaFazenda(acao.fazendaId)}
            aoEnviar={aoEnviar}
            aoPedirMotivo={setPedido}
            aoComentar={setComentando}
          />
        ))}
      </ul>
      {comentando === null ? null : (
        <ComentariosDaAcao
          acao={comentando}
          aoFechar={() => {
            setComentando(null);
          }}
        />
      )}
      {pedido === null ? null : (
        <MotivoDaDecisao
          titulo={pedido.acao.titulo}
          rotulo="Motivo"
          confirmar={pedido.tipo === 'reabrir' ? 'Reabrir ação' : 'Cancelar ação'}
          situacao={situacao}
          aoFechar={() => {
            setPedido(null);
          }}
          aoConfirmar={(motivo) => {
            aoEnviar(pedido.acao, { tipo: pedido.tipo, motivo });
          }}
        />
      )}
    </>
  );
}
