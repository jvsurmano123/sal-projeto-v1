import type { SuplementoDaVersao } from '@central/dominio';
import type { AlvoDaGrade } from '../entrada.ts';
import type { PendenciaDoPan } from '../pendencias.ts';

type PropsDasPendencias = {
  readonly pendencias: ReadonlyArray<PendenciaDoPan>;
  readonly suplementos: ReadonlyArray<SuplementoDaVersao>;
  readonly nomeDoSuplemento: (id: string) => string;
  readonly aoIrParaACelula: (alvo: AlvoDaGrade) => void;
};

const TEXTO = 'font-body text-[13px] leading-[18px] text-foreground';

function titulo(quantas: number): string {
  if (quantas === 0) return 'Nada impede publicar';
  return quantas === 1 ? '1 pendência para publicar' : `${String(quantas)} pendências para publicar`;
}

function Avisos({ suplementos, nomeDoSuplemento }: Omit<PropsDasPendencias, 'pendencias' | 'aoIrParaACelula'>) {
  const semPeso = suplementos.filter(({ pesoDoSaco }) => typeof pesoDoSaco !== 'number');
  const semPreco = suplementos.filter(({ custoPorKg }) => typeof custoPorKg !== 'number');
  if (semPeso.length === 0 && semPreco.length === 0) return null;
  return (
    <>
      <span aria-hidden="true" className="h-px shrink-0 bg-border" />
      <p className="font-body text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
        Avisos · não impedem publicar
      </p>
      <ul className="flex flex-col gap-2">
        {semPeso.map(({ suplemento }) => (
          <li key={`peso-${suplemento}`} className={TEXTO}>
            <span aria-hidden="true" className="font-bold text-status-warning">
              ⚠{' '}
            </span>
            {nomeDoSuplemento(suplemento)} sem peso do saco: kg calculado, sacos não. Cadastre a embalagem no catálogo.
          </li>
        ))}
        {semPreco.map(({ suplemento }) => (
          <li key={`preco-${suplemento}`} className={TEXTO}>
            <span aria-hidden="true" className="font-bold text-status-warning">
              ⚠{' '}
            </span>
            {nomeDoSuplemento(suplemento)} sem preço: falta o custo de um insumo da fórmula. O custo do ano fica sem
            ele.
          </li>
        ))}
      </ul>
    </>
  );
}

export function PendenciasParaPublicar(props: PropsDasPendencias) {
  const { pendencias, aoIrParaACelula } = props;
  const temPendencia = pendencias.length > 0;
  return (
    <section
      aria-label="Validação para publicar"
      className={`flex flex-1 basis-0 flex-col gap-2 border-t-3 bg-card p-4 ${temPendencia ? 'border-status-danger' : 'border-status-ok'}`}
    >
      <h3 className="font-body text-sm leading-[18px] font-semibold text-foreground">{titulo(pendencias.length)}</h3>
      {temPendencia ? (
        <ul className="flex flex-col gap-2">
          {pendencias.map((pendencia) => (
            <li key={`${pendencia.rotulo}-${pendencia.alvo.linha}`} className={TEXTO}>
              <span aria-hidden="true" className="font-bold text-destructive">
                ✕{' '}
              </span>
              <button
                type="button"
                onClick={() => {
                  aoIrParaACelula(pendencia.alvo);
                }}
                className="cursor-pointer font-medium text-primary hover:underline"
              >
                {pendencia.rotulo}
              </button>
              : {pendencia.explicacao}
            </li>
          ))}
        </ul>
      ) : (
        <p className="font-body text-[13px] leading-[18px] text-status-ok">
          ✓ Toda categoria com cabeças tem plano em todos os meses.
        </p>
      )}
      <Avisos {...props} />
    </section>
  );
}
