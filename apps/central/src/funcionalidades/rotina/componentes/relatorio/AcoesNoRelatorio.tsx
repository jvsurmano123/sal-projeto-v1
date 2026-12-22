import { TITULOS_DO_RELATORIO, type AcaoNoRelatorio, type RelatorioMontado } from '@central/dominio';
import { SeloDeStatus } from '@central/ui';
import { textoDoDia } from '../../../comum';
import { seloDoCombinado } from '../../textos.ts';

const TUDO_CUMPRIDO = 'Tudo o que foi combinado está cumprido.';
const SEM_VISITA_ANTERIOR = 'Esta é a primeira visita. Nada combinado antes.';

function Linhas(props: { readonly acoes: ReadonlyArray<AcaoNoRelatorio>; readonly estado: 'mostra' | 'esconde' }) {
  return (
    <ul>
      {props.acoes.map((acao) => (
        <li
          key={acao.id}
          className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 border-t border-border py-3 text-sm"
        >
          <span className="min-w-0 grow basis-40">
            <span className="block font-medium break-words">{acao.titulo}</span>
            <span className="block break-words text-muted-foreground">
              {`${acao.responsavel} · até ${textoDoDia(acao.prazo)}`}
            </span>
          </span>
          {props.estado === 'mostra' ? <SeloDeStatus {...seloDoCombinado(acao.estado)} /> : null}
        </li>
      ))}
    </ul>
  );
}

export function AcoesNoRelatorio({ montado }: { readonly montado: RelatorioMontado }) {
  const { combinamos, desdeAUltima, temVisitaAnterior } = montado;
  return (
    <>
      <section aria-label={TITULOS_DO_RELATORIO.combinamos} className="border-t border-border p-4">
        <h2 className="pb-2 font-body text-titulo-3 font-semibold">{TITULOS_DO_RELATORIO.combinamos}</h2>
        {combinamos.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma ação combinada nesta visita.</p>
        ) : (
          <Linhas acoes={combinamos} estado="esconde" />
        )}
      </section>
      <section aria-label={TITULOS_DO_RELATORIO.desdeAUltima} className="border-t border-border p-4">
        <h2 className="pb-2 font-body text-titulo-3 font-semibold">{TITULOS_DO_RELATORIO.desdeAUltima}</h2>
        {desdeAUltima.length === 0 ? (
          <p className="text-sm text-muted-foreground">{temVisitaAnterior ? TUDO_CUMPRIDO : SEM_VISITA_ANTERIOR}</p>
        ) : (
          <Linhas acoes={desdeAUltima} estado="mostra" />
        )}
      </section>
    </>
  );
}
