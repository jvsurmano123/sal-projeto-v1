import type { LoteDoCampo } from '@central/dominio';
import { cabecasDoLote } from '@central/dominio';
import { cn } from '@central/ui';
import { numero } from '../../../componentes/formatos.ts';
import { CampoDeSelecao } from '../../../componentes/CampoDeSelecao.tsx';
import type { DestinoEmEdicao, EscolhaNoPastoOcupado as Escolha } from './estadoDaTransferencia.ts';

export type PropsEscolhaNoPastoOcupado = {
  readonly ocupados: ReadonlyArray<LoteDoCampo>;
  readonly destino: DestinoEmEdicao;
  readonly juntando: boolean;
  readonly quantidade: number;
  readonly aoMudar: (mudanca: Partial<DestinoEmEdicao>) => void;
};

function somaDosOcupados(ocupados: ReadonlyArray<LoteDoCampo>): number {
  return ocupados.reduce((soma, lote) => soma + cabecasDoLote(lote), 0);
}

function ocupacao(ocupados: ReadonlyArray<LoteDoCampo>): string {
  return `Já tem: ${ocupados.map(({ nome }) => nome).join(', ')} · ${numero(somaDosOcupados(ocupados))} cab`;
}

export function EscolhaNoPastoOcupado({
  ocupados,
  destino,
  juntando,
  quantidade,
  aoMudar,
}: PropsEscolhaNoPastoOcupado) {
  const escolhas: ReadonlyArray<{ readonly valor: Escolha; readonly rotulo: string; readonly detalhe: string }> = [
    {
      valor: 'juntar',
      rotulo: 'Juntar lotes',
      detalhe: `fica 1 lote de ${numero(somaDosOcupados(ocupados) + quantidade)}`,
    },
    { valor: 'separar', rotulo: 'Separar', detalhe: `${String(ocupados.length + 1)} lotes, dividem cochos` },
  ];
  return (
    <fieldset className="flex flex-col gap-2.5">
      <legend className="sr-only">Juntar ou separar</legend>
      <p className="text-base leading-5">{ocupacao(ocupados)}</p>
      <p className="text-base leading-5 font-semibold">O pasto já tem lote. Juntar ou separar?</p>
      <div className="flex flex-col gap-2">
        {escolhas.map(({ valor, rotulo, detalhe }) => (
          <label
            key={valor}
            className={cn(
              'flex min-h-14 cursor-pointer items-center justify-between gap-2 px-3.5 py-1.5 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-foreground',
              destino.escolha === valor ? 'bg-primary text-primary-foreground' : 'border-2 border-input bg-card',
            )}
          >
            <input
              type="radio"
              name={`escolha-${String(destino.chave)}`}
              aria-label={rotulo}
              checked={destino.escolha === valor}
              onChange={() => {
                aoMudar({ escolha: valor });
              }}
              className="sr-only"
            />
            <span className="text-base leading-5 font-semibold">{rotulo}</span>
            <span className="text-base leading-5">{detalhe}</span>
          </label>
        ))}
      </div>
      {juntando && ocupados.length > 1 ? (
        <CampoDeSelecao
          rotulo="Juntar com o lote"
          valor={destino.juntarComLoteId === '' ? (ocupados[0]?.id ?? '') : destino.juntarComLoteId}
          aoMudar={(juntarComLoteId) => {
            aoMudar({ juntarComLoteId });
          }}
          opcoes={ocupados.map((lote) => ({ valor: lote.id, rotulo: lote.nome }))}
        />
      ) : null}
    </fieldset>
  );
}
