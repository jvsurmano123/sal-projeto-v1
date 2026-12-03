import type { ParadaDaRota } from '@central/dominio';
import { numero } from '../../../componentes/formatos.ts';
import { AvisoDoCocho } from './AvisoDoCocho.tsx';
import { sacosPorExtenso } from './numeros.ts';

function AvisosDaInstrucao({ parada }: { readonly parada: ParadaDaRota }) {
  const { instrucao, lancamentoId, sacosLancados } = parada;
  return (
    <>
      {lancamentoId === null ? null : (
        <p role="status" className="border-l-4 border-status-info bg-status-info-soft p-3 text-base leading-5">
          {`Este cocho já foi lançado: ${sacosPorExtenso(sacosLancados ?? 0)}. Se salvar, vira outro lançamento.`}
        </p>
      )}
      {instrucao.tipo === 'sem_plano' ? (
        <AvisoDoCocho>Sem plano para esta categoria. Coloque o que achar certo e lance a quantidade.</AvisoDoCocho>
      ) : null}
      {instrucao.tipo === 'sem_peso_do_saco' ? (
        <AvisoDoCocho>
          Este suplemento está sem o peso do saco. Peça ao consultor para cadastrar antes de lançar.
        </AvisoDoCocho>
      ) : null}
    </>
  );
}

export function CabecalhoDaInstrucao({ parada }: { readonly parada: ParadaDaRota }) {
  const { instrucao, suplemento, lote, cabecas } = parada;
  return (
    <>
      <section aria-label="Instrução de hoje" className="flex flex-col gap-1">
        <p className="flex items-baseline justify-between text-base leading-6">
          Instrução de hoje
          <span className="text-2xl leading-8 font-bold tabular-nums">
            {instrucao.tipo === 'sacos' ? sacosPorExtenso(instrucao.sacos) : 'sem plano'}
          </span>
        </p>
        <p className="text-base leading-6">{`${suplemento.nome} · ${lote.nome} · ${numero(cabecas)} cab`}</p>
      </section>
      <AvisosDaInstrucao parada={parada} />
    </>
  );
}
