import type { SecaoDoDossieDaTelaDeDocumentos } from '@central/aplicacao';

export function ListaDeSecoes(props: {
  readonly secoes: readonly SecaoDoDossieDaTelaDeDocumentos[];
  readonly marcadas: readonly string[];
  readonly aoAlternar: (id: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-[13px] leading-4 font-medium text-foreground">Seções</p>
      <ul aria-label="Seções do dossiê" className="border border-input bg-card px-3">
        {props.secoes.map((secao) => {
          const privada = secao.origem === 'privada';
          return (
            <li key={secao.id} className="border-t border-border first:border-t-0">
              <label className="flex min-h-11 items-center gap-3 py-2 text-sm leading-5 text-foreground">
                <input
                  type="checkbox"
                  className="size-4 shrink-0 accent-primary"
                  disabled={privada}
                  checked={!privada && props.marcadas.includes(secao.id)}
                  onChange={() => {
                    props.aoAlternar(secao.id);
                  }}
                />
                <span className={privada ? 'text-muted-foreground' : undefined}>{secao.rotulo}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
