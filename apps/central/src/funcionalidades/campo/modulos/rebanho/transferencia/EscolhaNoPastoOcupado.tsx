import type { LoteDoCampo } from '@central/dominio';
import { cabecasDoLote } from '@central/dominio';
import { numero } from '../../../componentes/formatos.ts';
import { CampoDeSelecao } from '../componentes/CampoDeSelecao.tsx';
import type { DestinoEmEdicao, EscolhaNoPastoOcupado as Escolha } from './estadoDaTransferencia.ts';

const ESCOLHAS: ReadonlyArray<{ readonly valor: Escolha; readonly rotulo: string }> = [
  { valor: 'juntar', rotulo: 'Juntar lotes' },
  { valor: 'separar', rotulo: 'Separar' },
];

export type PropsEscolhaNoPastoOcupado = {
  readonly ocupados: ReadonlyArray<LoteDoCampo>;
  readonly destino: DestinoEmEdicao;
  readonly juntando: boolean;
  readonly aoMudar: (mudanca: Partial<DestinoEmEdicao>) => void;
};

function ocupacao(ocupados: ReadonlyArray<LoteDoCampo>): string {
  const cabecas = ocupados.reduce((soma, lote) => soma + cabecasDoLote(lote), 0);
  return `Já tem: ${ocupados.map(({ nome }) => nome).join(', ')} · ${numero(cabecas)} cab`;
}

export function EscolhaNoPastoOcupado({ ocupados, destino, juntando, aoMudar }: PropsEscolhaNoPastoOcupado) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="pb-1 text-base leading-5 font-semibold">{ocupacao(ocupados)}</legend>
      <p className="text-base leading-5">O pasto já tem lote. Juntar ou separar?</p>
      {ESCOLHAS.map(({ valor, rotulo }) => (
        <label key={valor} className="flex min-h-12 items-center gap-3 border-2 border-input px-3 text-base">
          <input
            type="radio"
            name={`escolha-${String(destino.chave)}`}
            checked={destino.escolha === valor}
            onChange={() => {
              aoMudar({ escolha: valor });
            }}
            className="size-6 accent-primary"
          />
          {rotulo}
        </label>
      ))}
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
