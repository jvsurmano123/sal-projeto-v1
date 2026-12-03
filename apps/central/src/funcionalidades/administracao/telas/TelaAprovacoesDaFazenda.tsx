import { podeDecidirPedido, type PapelNoComando, type PedidoDeAprovacao } from '@central/dominio';
import type { NomeNaFazenda } from '@central/aplicacao';
import { Botao, SeloDeStatus } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { CabecalhoDaPagina, MolduraDaPagina, useFazendaDaSessao } from '../../casca';
import { AvisoDoEnvio, ConteudoDaLeitura, diaEHora, Filtros, MotivoDaDecisao, useEnvio, Vazio } from '../../comum';
import { usePedidos } from '../dados/leituras.ts';
import { ROTULO_DO_PEDIDO } from '../textos.ts';

export const prancheta = 'T-403' as const;

type Filtro = 'pendentes' | 'respondidos';
type Decisoes = {
  readonly aoAprovar: (pedido: PedidoDeAprovacao) => void;
  readonly aoRejeitar: (pedido: PedidoDeAprovacao) => void;
};

const FILTROS = [
  { valor: 'pendentes', rotulo: 'Pendentes' },
  { valor: 'respondidos', rotulo: 'Respondidos' },
] as const;

const SELO = {
  pendente: { estado: 'warning', palavra: 'Aguardando' },
  aprovado: { estado: 'ok', palavra: 'Aprovado' },
  rejeitado: { estado: 'danger', palavra: 'Rejeitado' },
} as const;

function porQueNaoDecide(pedido: PedidoDeAprovacao, eu: string | null, papel: PapelNoComando): string | null {
  if (pedido.solicitanteId === eu) return 'Você fez este pedido: outra pessoa precisa decidir.';
  return podeDecidirPedido(pedido.tipo, papel) ? null : 'Só o dono decide este tipo de pedido.';
}

function BotoesDaDecisao({
  pedido,
  impedimento,
  ...decisoes
}: Decisoes & {
  readonly pedido: PedidoDeAprovacao;
  readonly impedimento: string | null;
}) {
  if (pedido.situacao !== 'pendente') return null;
  if (impedimento !== null) return <p className="text-sm text-muted-foreground">{impedimento}</p>;
  return (
    <div className="flex flex-wrap justify-end gap-3">
      <Botao
        variante="secundario"
        onClick={() => {
          decisoes.aoRejeitar(pedido);
        }}
      >
        Rejeitar
      </Botao>
      <Botao
        onClick={() => {
          decisoes.aoAprovar(pedido);
        }}
      >
        Aprovar
      </Botao>
    </div>
  );
}

function CartaoDoPedido(
  props: Decisoes & {
    readonly pedido: PedidoDeAprovacao;
    readonly nomes: ReadonlyArray<NomeNaFazenda>;
    readonly impedimento: string | null;
  },
) {
  const { pedido, nomes } = props;
  const quem = (id: string | null) => nomes.find(({ usuarioId }) => usuarioId === id)?.nome ?? 'Pessoa';
  return (
    <li className="flex flex-col gap-3 border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">
          {ROTULO_DO_PEDIDO[pedido.tipo]} · {quem(pedido.solicitanteId)}
        </p>
        <SeloDeStatus {...SELO[pedido.situacao]} />
      </div>
      <h2 className="font-body text-titulo-3 font-semibold">{pedido.titulo}</h2>
      <p className="text-sm">{pedido.detalhe}</p>
      <p className="text-sm text-muted-foreground">Pedido em {diaEHora(pedido.solicitadoEm)}</p>
      {pedido.decididoEm === null ? null : (
        <p className="text-sm text-muted-foreground">
          Respondido por {quem(pedido.decididoPor)} em {diaEHora(pedido.decididoEm)}
          {pedido.motivo === null ? '' : ` · ${pedido.motivo}`}
        </p>
      )}
      <BotoesDaDecisao {...props} />
    </li>
  );
}

function ListaDePedidos({
  leitura,
  filtro,
}: {
  readonly leitura: ReturnType<typeof usePedidos>;
  readonly filtro: Filtro;
}) {
  const { gestao } = useCasosDeUso();
  const { papel } = useFazendaDaSessao();
  const [rejeitado, setRejeitado] = useState<PedidoDeAprovacao | null>(null);
  const { situacao, enviar } = useEnvio(() => {
    setRejeitado(null);
    leitura.atualizar();
  });
  return (
    <ConteudoDaLeitura leitura={leitura} rotulo="Carregando os pedidos">
      {({ pedidos, nomes, eu }) => {
        const visiveis = pedidos.filter((pedido) => (pedido.situacao === 'pendente') === (filtro === 'pendentes'));
        if (visiveis.length === 0) return <Vazio titulo="Nenhum pedido aqui">A equipe não pediu nada.</Vazio>;
        return (
          <>
            <AvisoDoEnvio situacao={situacao} />
            <ul className="grid gap-4 lg:grid-cols-2">
              {visiveis.map((pedido) => (
                <CartaoDoPedido
                  key={pedido.id}
                  pedido={pedido}
                  nomes={nomes}
                  impedimento={porQueNaoDecide(pedido, eu, papel)}
                  aoRejeitar={setRejeitado}
                  aoAprovar={({ id }) => {
                    enviar(gestao.enviarAprovacao, { id, comando: { tipo: 'aprovar' } });
                  }}
                />
              ))}
            </ul>
            {rejeitado === null ? null : (
              <MotivoDaDecisao
                titulo={rejeitado.titulo}
                rotulo="Motivo da rejeição"
                confirmar="Confirmar rejeição"
                situacao={situacao}
                aoFechar={() => {
                  setRejeitado(null);
                }}
                aoConfirmar={(motivo) => {
                  enviar(gestao.enviarAprovacao, { id: rejeitado.id, comando: { tipo: 'rejeitar', motivo } });
                }}
              />
            )}
          </>
        );
      }}
    </ConteudoDaLeitura>
  );
}

export function TelaAprovacoesDaFazenda() {
  const { fazendaId, nome } = useFazendaDaSessao();
  const leitura = usePedidos(fazendaId);
  const [filtro, setFiltro] = useState<Filtro>('pendentes');
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina sobretitulo={`${nome} · acompanhamento`} titulo="Aprovações">
        A decisão fica registrada. O lançamento no rebanho ou no estoque ainda é feito à parte.
      </CabecalhoDaPagina>
      <Filtros rotulo="Filtrar pedidos" opcoes={FILTROS} ativo={filtro} aoMudar={setFiltro} />
      <ListaDePedidos leitura={leitura} filtro={filtro} />
    </MolduraDaPagina>
  );
}
