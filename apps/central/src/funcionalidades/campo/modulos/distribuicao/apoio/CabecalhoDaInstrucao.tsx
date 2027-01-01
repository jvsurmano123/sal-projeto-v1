import type { ParadaDaRota } from '@central/dominio';
import { numero } from '../../../componentes/formatos.ts';
import { AvisoDoCocho, AvisoSemPlano } from './AvisoDoCocho.tsx';
import { sacosPorExtenso } from './numeros.ts';

type PropsDoCabecalho = { readonly parada: ParadaDaRota; readonly bloqueado: boolean };

function AvisosDaInstrucao({ parada, bloqueado }: PropsDoCabecalho) {
  const { instrucao, lancamentoId, sacosLancados } = parada;
  return (
    <>
      {lancamentoId === null || bloqueado ? null : (
        <p role="status" className="border-l-4 border-status-info bg-status-info-soft p-3 text-base leading-5">
          {`Este cocho já foi lançado: ${sacosPorExtenso(sacosLancados ?? 0)}. Se salvar, vira outro lançamento.`}
        </p>
      )}
      {instrucao.tipo === 'sem_plano' ? <AvisoSemPlano /> : null}
      {instrucao.tipo === 'sem_peso_do_saco' ? (
        <AvisoDoCocho>
          Este suplemento está sem o peso do saco. Peça ao consultor para cadastrar antes de lançar.
        </AvisoDoCocho>
      ) : null}
    </>
  );
}

export function CabecalhoDaInstrucao({ parada, bloqueado }: PropsDoCabecalho) {
  const { instrucao, suplemento, lote, cabecas } = parada;
  return (
    <>
      <section
        aria-label="Instrução de hoje"
        className="-mx-4 -mt-4 flex flex-col gap-1.5 border-b border-border bg-card p-4"
      >
        <p className="flex items-baseline justify-between text-base leading-5">
          Instrução de hoje
          <span className="text-2xl leading-7 font-bold tabular-nums">
            {instrucao.tipo === 'sacos' ? (
              <>
                {numero(instrucao.sacos)}{' '}
                <span className="text-base font-semibold">{instrucao.sacos === 1 ? 'saco' : 'sacos'}</span>
              </>
            ) : (
              'sem plano'
            )}
          </span>
        </p>
        <p className="text-base leading-5">{`${suplemento.nome} · ${lote.nome} · ${numero(cabecas)} cab`}</p>
        {instrucao.tipo === 'sacos' ? (
          <p className="text-base leading-5 tabular-nums">
            {`PAN: ${numero(instrucao.gCabDia)} g/cab/dia · ${numero(instrucao.quilos)} kg em ${numero(instrucao.dias)} ${instrucao.dias === 1 ? 'dia' : 'dias'}`}
          </p>
        ) : null}
      </section>
      <AvisosDaInstrucao parada={parada} bloqueado={bloqueado} />
    </>
  );
}
