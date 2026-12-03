import type { AcaoDoPlano, ComandoDaAcao } from '@central/dominio';
import { Botao, SeloDeStatus } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { AvisoDoEnvio, MotivoDaDecisao, textoDoDia, useEnvio, Vazio } from '../../comum';
import { ROTULO_DA_AREA, ROTULO_DA_PRIORIDADE, seloDaAcao } from '../textos.ts';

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
};

function BotoesDaAcao({ acao, papel, aoEnviar, aoPedirMotivo }: Botoes) {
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
      {acao.situacao === 'aberta' ? simples('marcar_feita', 'Marcar feita') : null}
      {acao.situacao === 'aberta' && doConsultor ? comMotivo('cancelar', 'Cancelar') : null}
      {acao.situacao === 'feita' && doConsultor ? simples('validar', 'Validar') : null}
      {acao.situacao === 'feita' && doConsultor ? comMotivo('reabrir', 'Reabrir') : null}
    </div>
  );
}

function LinhaDaAcao({ fazenda, hoje, ...botoes }: Botoes & { readonly fazenda: string; readonly hoje: string }) {
  const { acao } = botoes;
  return (
    <li className="flex flex-col gap-3 border border-border bg-card p-4 md:flex-row md:items-center md:justify-between">
      <div className="flex min-w-0 flex-col items-start gap-1">
        <SeloDeStatus {...seloDaAcao(acao, hoje)} />
        <p className="font-semibold">{acao.titulo}</p>
        {acao.detalhe === '' ? null : <p className="text-sm">{acao.detalhe}</p>}
        <p className="text-sm text-muted-foreground">
          {fazenda} · {ROTULO_DA_AREA[acao.area]} · prioridade {ROTULO_DA_PRIORIDADE[acao.prioridade].toLowerCase()} ·
          prazo {textoDoDia(acao.prazo)}
        </p>
        {acao.motivo === null ? null : <p className="text-sm">Motivo: {acao.motivo}</p>}
      </div>
      <BotoesDaAcao {...botoes} />
    </li>
  );
}

export function ListaDeAcoes({ acoes, papel, nomeDaFazenda, aoGravar }: Props) {
  const { gestao } = useCasosDeUso();
  const [pedido, setPedido] = useState<Pedido | null>(null);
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
      <ul className="flex flex-col gap-3">
        {acoes.map((acao) => (
          <LinhaDaAcao
            key={acao.id}
            acao={acao}
            papel={papel}
            hoje={gestao.hoje()}
            fazenda={nomeDaFazenda(acao.fazendaId)}
            aoEnviar={aoEnviar}
            aoPedirMotivo={setPedido}
          />
        ))}
      </ul>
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
