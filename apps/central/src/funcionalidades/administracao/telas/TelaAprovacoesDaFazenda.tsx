import {
  podeDecidirPedido,
  type ComandoDoPedido,
  type PapelNoComando,
  type PedidoDeAprovacao,
  type TipoDoPedido,
} from '@central/dominio';
import type { NomeNaFazenda } from '@central/aplicacao';
import { Botao, SeloDeStatus } from '@central/ui';
import { Check, WifiOff, X } from 'lucide-react';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { CabecalhoDaPagina, MolduraDaPagina, useFazendaDaSessao } from '../../casca';
import { AvisoDoEnvio, ConteudoDaLeitura, diaEHora, Filtros, MotivoDaDecisao, useEnvio, Vazio } from '../../comum';
import { SugestoesDoConsultor } from '../componentes/SugestoesDoConsultor.tsx';
import { usePedidos } from '../dados/leituras.ts';
import { ROTULO_DO_PEDIDO } from '../textos.ts';

export const prancheta = 'T-403' as const;

type Filtro = 'pendentes' | 'respondidos';

export type ItemDeAprovacao = { readonly origem: 'pedido' | 'campo'; readonly pedido: PedidoDeAprovacao };

const FILTROS = [
  { valor: 'pendentes', rotulo: 'Pendentes' },
  { valor: 'respondidos', rotulo: 'Respondidos' },
] as const;

const SELO = {
  pendente: { estado: 'warning', palavra: 'Aguardando' },
  aprovado: { estado: 'ok', palavra: 'Aprovado' },
  rejeitado: { estado: 'danger', palavra: 'Rejeitado' },
} as const;

export function porQueNaoDecideNoCampo(tipo: TipoDoPedido, papel: PapelNoComando): string | null {
  if (tipo === 'transferencia') return 'A transferência é recebida pelo capataz do retiro de destino, no campo.';
  const donoOuAdmin = papel === 'admin' || papel === 'dono_cliente';
  if (tipo === 'compra_venda' || tipo === 'abate') {
    return donoOuAdmin ? null : 'Só o admin ou o dono decide compra, venda e abate.';
  }
  if (tipo === 'ajuste_estoque') {
    return donoOuAdmin || papel === 'gerente' ? null : 'Só o gerente, o admin ou o dono decide o ajuste de estoque.';
  }
  return 'Só o dono decide este tipo de pedido.';
}

export function porQueNaoDecide(item: ItemDeAprovacao, eu: string | null, papel: PapelNoComando): string | null {
  if (item.pedido.solicitanteId === eu) {
    return item.origem === 'campo'
      ? 'Você lançou este item: outra pessoa precisa decidir.'
      : 'Você fez este pedido: outra pessoa precisa decidir.';
  }
  if (item.origem === 'campo') return porQueNaoDecideNoCampo(item.pedido.tipo, papel);
  return podeDecidirPedido(item.pedido.tipo, papel) ? null : 'Só o dono decide este tipo de pedido.';
}

function BotoesDaDecisao(props: {
  readonly item: ItemDeAprovacao;
  readonly impedimento: string | null;
  readonly aoAprovar: (item: ItemDeAprovacao) => void;
  readonly aoRejeitar: (item: ItemDeAprovacao) => void;
}) {
  if (props.item.pedido.situacao !== 'pendente') return null;
  if (props.impedimento !== null) return <p className="text-sm text-muted-foreground">{props.impedimento}</p>;
  return (
    <div className="flex flex-wrap justify-end gap-3">
      <Botao
        variante="secundario"
        onClick={() => {
          props.aoRejeitar(props.item);
        }}
      >
        <X aria-hidden="true" className="size-4" />
        Rejeitar
      </Botao>
      <Botao
        onClick={() => {
          props.aoAprovar(props.item);
        }}
      >
        <Check aria-hidden="true" className="size-4" />
        Aprovar
      </Botao>
    </div>
  );
}

function CartaoDoPedido(props: {
  readonly item: ItemDeAprovacao;
  readonly nomes: ReadonlyArray<NomeNaFazenda>;
  readonly impedimento: string | null;
  readonly aoAprovar: (item: ItemDeAprovacao) => void;
  readonly aoRejeitar: (item: ItemDeAprovacao) => void;
}) {
  const { item, nomes } = props;
  const { pedido } = item;
  const quem = (id: string | null) => nomes.find(({ usuarioId }) => usuarioId === id)?.nome ?? 'Pessoa';
  const origem = item.origem === 'campo' ? ' · lançamento do campo' : '';
  return (
    <li className="flex flex-col gap-3 border border-border bg-card px-6 py-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">
          {ROTULO_DO_PEDIDO[pedido.tipo]} · {quem(pedido.solicitanteId)}
          {origem}
        </p>
        <SeloDeStatus
          {...SELO[pedido.situacao]}
          palavra={
            pedido.situacao === 'pendente'
              ? `Aguardando · desde ${diaEHora(pedido.solicitadoEm).slice(0, 5)}`
              : SELO[pedido.situacao].palavra
          }
        />
      </div>
      <h2 className="font-body text-lg leading-[26px] font-semibold">{pedido.titulo}</h2>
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

function useDecisao(aoGravar: () => void) {
  const { gestao } = useCasosDeUso();
  const { fazendaId } = useFazendaDaSessao();
  const { situacao, enviar } = useEnvio(aoGravar);
  const decidirLancamento = gestao.decidirLancamento;
  const decidir = (item: ItemDeAprovacao, comando: ComandoDoPedido) => {
    if (item.origem === 'pedido') {
      enviar(gestao.enviarAprovacao, { id: item.pedido.id, comando });
      return;
    }
    if (decidirLancamento === undefined) return;
    enviar(decidirLancamento, {
      id: item.pedido.id,
      comando: {
        fazendaId,
        decisao: comando.tipo === 'aprovar' ? 'aprovado' : 'rejeitado',
        motivo: comando.tipo === 'rejeitar' ? comando.motivo : null,
      },
    });
  };
  return { situacao, decidir };
}

function itensDaLista(
  pedidos: ReadonlyArray<PedidoDeAprovacao>,
  lancamentos: ReadonlyArray<PedidoDeAprovacao>,
): readonly ItemDeAprovacao[] {
  return [
    ...pedidos.map((pedido) => ({ origem: 'pedido' as const, pedido })),
    ...lancamentos.map((pedido) => ({ origem: 'campo' as const, pedido })),
  ];
}

function ListaDePedidos({
  leitura,
  filtro,
}: {
  readonly leitura: ReturnType<typeof usePedidos>;
  readonly filtro: Filtro;
}) {
  const { papel } = useFazendaDaSessao();
  const [rejeitado, setRejeitado] = useState<ItemDeAprovacao | null>(null);
  const { situacao, decidir } = useDecisao(() => {
    setRejeitado(null);
    leitura.atualizar();
  });
  return (
    <ConteudoDaLeitura leitura={leitura} rotulo="Carregando os pedidos">
      {({ pedidos, lancamentos, nomes, eu }) => {
        const visiveis = itensDaLista(pedidos, lancamentos).filter(
          (item) => (item.pedido.situacao === 'pendente') === (filtro === 'pendentes'),
        );
        if (visiveis.length === 0) return <Vazio titulo="Nenhum pedido aqui">A equipe não pediu nada.</Vazio>;
        return (
          <>
            <AvisoDoEnvio situacao={situacao} />
            <ul className="grid gap-4 lg:grid-cols-2">
              {visiveis.map((item) => (
                <CartaoDoPedido
                  key={`${item.origem}:${item.pedido.id}`}
                  item={item}
                  nomes={nomes}
                  impedimento={porQueNaoDecide(item, eu, papel)}
                  aoRejeitar={setRejeitado}
                  aoAprovar={(escolhido) => {
                    decidir(escolhido, { tipo: 'aprovar' });
                  }}
                />
              ))}
            </ul>
            {rejeitado === null ? null : (
              <MotivoDaDecisao
                titulo={rejeitado.pedido.titulo}
                rotulo="Motivo da rejeição"
                confirmar="Confirmar rejeição"
                situacao={situacao}
                aoFechar={() => {
                  setRejeitado(null);
                }}
                aoConfirmar={(motivo) => {
                  decidir(rejeitado, { tipo: 'rejeitar', motivo });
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
        Pedidos da equipe que só valem depois da sua decisão: transferências, compra e venda, abate e ajuste de estoque.
        A decisão fica registrada; o lançamento no rebanho ou no estoque é feito à parte.
      </CabecalhoDaPagina>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Filtros rotulo="Filtrar pedidos" opcoes={FILTROS} ativo={filtro} aoMudar={setFiltro} />
        <p className="flex items-center gap-1.5 text-[13px] leading-4 text-muted-foreground">
          <WifiOff aria-hidden="true" className="size-4" />
          Responder precisa de internet
        </p>
      </div>
      <SugestoesDoConsultor pendentes={filtro === 'pendentes' ? 'sim' : 'nao'} />
      <ListaDePedidos leitura={leitura} filtro={filtro} />
    </MolduraDaPagina>
  );
}
