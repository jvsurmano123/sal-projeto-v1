import type { LoteDoCampo, PacoteDoCampo } from '@central/dominio';
import { cabecasDoLote } from '@central/dominio';
import { cn } from '@central/ui';
import { Plus } from 'lucide-react';
import { numero } from '../../../componentes/formatos.ts';
import { AvisoDoRebanho } from '../componentes/AvisoDoRebanho.tsx';
import { CartaoDeDestino } from './CartaoDeDestino.tsx';
import {
  destinoVazio,
  pastosBloqueados,
  somaDosDestinos,
  type EstadoDaTransferencia,
} from './estadoDaTransferencia.ts';
import { ModosDeDestino } from './ModosDeDestino.tsx';

export type PropsPassoDestino = {
  readonly foto: PacoteDoCampo;
  readonly origem: LoteDoCampo;
  readonly dia: string;
  readonly estado: EstadoDaTransferencia;
  readonly aoMudar: (estado: EstadoDaTransferencia) => void;
};

function SomaDosDestinos({ soma, total }: { readonly soma: number; readonly total: number }) {
  const fecha = soma === total;
  return (
    <>
      <p
        role="status"
        className={cn(
          'flex items-center justify-between border-l-3 p-3 text-base',
          fecha ? 'border-status-ok bg-status-ok-soft' : 'border-status-warning bg-status-warning-soft',
        )}
      >
        <span className="font-semibold">Soma dos destinos</span>
        <span className={cn('font-bold tabular-nums', fecha && 'text-status-ok')}>
          {`${numero(soma)} de ${numero(total)}${fecha ? ' ✓' : ''}`}
        </span>
      </p>
      {soma < total && soma > 0 ? (
        <AvisoDoRebanho tom="informativo">{`Os outros ${numero(total - soma)} cab ficam no pasto de origem.`}</AvisoDoRebanho>
      ) : null}
    </>
  );
}

function AvisoDePastoBloqueado({ foto }: { readonly foto: PacoteDoCampo }) {
  const bloqueados = pastosBloqueados(foto).flatMap((pastoId) => {
    const pasto = foto.pastos.find(({ id }) => id === pastoId);
    return pasto === undefined ? [] : [pasto.nome];
  });
  if (bloqueados.length === 0) return null;
  return (
    <AvisoDoRebanho tom="atencao">
      {`${bloqueados.join(', ')} ${bloqueados.length === 1 ? 'está' : 'estão'} bloqueado(s) enquanto a transferência pendente não for decidida.`}
    </AvisoDoRebanho>
  );
}

export function PassoDestino({ foto, origem, dia, estado, aoMudar }: PropsPassoDestino) {
  const total = cabecasDoLote(origem);
  const dividindo = estado.modo === 'dividir';
  const trocarDestino = (chave: number, mudanca: object) => {
    aoMudar({
      ...estado,
      destinos: estado.destinos.map((atual) => (atual.chave === chave ? { ...atual, ...mudanca } : atual)),
    });
  };
  return (
    <div className="flex flex-col gap-2.5">
      <AvisoDePastoBloqueado foto={foto} />
      <ModosDeDestino
        modo={estado.modo}
        total={total}
        aoEscolher={(modo) => {
          aoMudar({ ...estado, modo, destinos: [destinoVazio(estado.proxima)], proxima: estado.proxima + 1 });
        }}
      />
      {estado.destinos.map((destino, posicao) => (
        <CartaoDeDestino
          key={destino.chave}
          foto={foto}
          origem={origem}
          destino={destino}
          modo={estado.modo}
          dia={dia}
          numeroDoDestino={posicao + 1}
          aoMudar={(mudanca) => {
            trocarDestino(destino.chave, mudanca);
          }}
          {...(dividindo && estado.destinos.length > 1
            ? {
                aoRemover: () => {
                  aoMudar({ ...estado, destinos: estado.destinos.filter(({ chave }) => chave !== destino.chave) });
                },
              }
            : {})}
        />
      ))}
      {dividindo ? (
        <button
          type="button"
          onClick={() => {
            aoMudar({
              ...estado,
              destinos: [...estado.destinos, destinoVazio(estado.proxima)],
              proxima: estado.proxima + 1,
            });
          }}
          className="flex h-12 items-center justify-center gap-2 border-2 border-dashed border-input text-base font-semibold text-primary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          <Plus aria-hidden="true" size={20} />
          Adicionar outro pasto
        </button>
      ) : null}
      <SomaDosDestinos soma={somaDosDestinos(estado, total)} total={total} />
    </div>
  );
}
