import { Cartao } from '../../comum';
import type { CargaDoConsultor } from '../tiposDosCustos.ts';
import { percentualSeHouverBase, textoDoPercentual } from './BarraDeCarga.tsx';
import { horasDepois, type LinhaDistribuida } from './distribuicao.ts';

export function ImpactoNaCarga(props: {
  readonly consultores: ReadonlyArray<CargaDoConsultor>;
  readonly linhas: ReadonlyArray<LinhaDistribuida>;
}) {
  return (
    <Cartao titulo="Impacto na carga">
      <p className="text-[13px] text-muted-foreground">Antes → depois de salvar, em horas do mês × capacidade-alvo</p>
      <ul className="flex flex-col gap-3">
        {props.consultores.map((consultor) => {
          const horas = horasDepois(consultor, props.linhas);
          const antes = percentualSeHouverBase(consultor.horas, consultor.capacidade);
          const depois = percentualSeHouverBase(horas, consultor.capacidade);
          return (
            <li key={consultor.id} className="flex flex-col gap-1 text-sm">
              <span className="flex justify-between">
                {consultor.nome}
                <span className="font-semibold tabular-nums">
                  {depois === null ? (
                    <>
                      {String(consultor.horas)} h → {String(horas)} h · {textoDoPercentual(null)}
                    </>
                  ) : (
                    <>
                      {textoDoPercentual(antes)} → {textoDoPercentual(depois)}
                    </>
                  )}
                </span>
              </span>
              <span className="block h-1.5 bg-secondary">
                <span
                  className={`block h-1.5 ${(depois ?? 0) > 100 ? 'bg-status-warning' : 'bg-status-ok'}`}
                  style={{ width: `${String(Math.min(depois ?? 0, 100))}%` }}
                />
              </span>
            </li>
          );
        })}
      </ul>
      <p className="border-l-3 border-status-info bg-status-info-soft p-3 text-[13px] leading-[18px]">
        Os novos responsáveis recebem aviso e passam a ver os clientes na Carteira. Planos e histórico continuam com o
        cliente.
      </p>
    </Cartao>
  );
}
