import { SeloDeStatus } from '@central/ui';
import { CircleCheck, CircleX, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { CelulaDoPadrao, ColunaDoPadrao, LinhaDoPadrao } from '../tipos.ts';

const CLASSE_DA_CELULA = {
  normal: '',
  alterada: 'bg-status-warning-soft',
  discreta: 'text-muted-foreground',
} as const;

const SELO_EM_TEXTO: Readonly<Record<'ok' | 'warning' | 'danger', { Icone: LucideIcon; classe: string }>> = {
  ok: { Icone: CircleCheck, classe: 'text-status-ok' },
  warning: { Icone: TriangleAlert, classe: 'text-status-warning' },
  danger: { Icone: CircleX, classe: 'text-status-danger' },
};

const SEPARADOR = ' · ';

function SeloComoTexto({
  celula,
  selo,
}: {
  readonly celula: CelulaDoPadrao;
  readonly selo: 'ok' | 'warning' | 'danger';
}) {
  const { Icone, classe } = SELO_EM_TEXTO[selo];
  return (
    <span className={`flex items-center gap-1.5 font-semibold ${classe}`}>
      <Icone aria-hidden="true" className="size-4 shrink-0" />
      {celula.texto}
    </span>
  );
}

function Conteudo({
  celula,
  estiloDoSelo,
}: {
  readonly celula: CelulaDoPadrao;
  readonly estiloDoSelo: 'selo' | 'texto';
}) {
  if (celula.selo !== 'nenhum') {
    return estiloDoSelo === 'texto' ? (
      <SeloComoTexto celula={celula} selo={celula.selo} />
    ) : (
      <SeloDeStatus estado={celula.selo} palavra={celula.texto} />
    );
  }
  const [inicio, ...resto] = celula.texto.split(SEPARADOR);
  if (celula.situacao === 'discreta' && resto.length > 0) {
    return (
      <>
        <strong className="font-semibold text-foreground">{inicio}</strong>
        {SEPARADOR}
        {resto.join(SEPARADOR)}
      </>
    );
  }
  return (
    <>
      {celula.situacao === 'alterada' ? <span aria-hidden="true">• </span> : null}
      {celula.texto}
      {celula.situacao === 'alterada' ? <span className="sr-only"> (alterado no rascunho)</span> : null}
    </>
  );
}

export function TabelaDoPadrao(props: {
  readonly rotulo: string;
  readonly colunas: ReadonlyArray<ColunaDoPadrao>;
  readonly linhas: ReadonlyArray<LinhaDoPadrao>;
  readonly larguras: ReadonlyArray<string>;
  readonly colunasDiscretas: ReadonlyArray<number>;
  readonly estiloDoSelo: 'selo' | 'texto';
}) {
  const discretas = props.colunasDiscretas;
  return (
    <div className="overflow-x-auto border border-border bg-card">
      <table aria-label={props.rotulo} className="w-full table-fixed border-collapse text-sm">
        <colgroup>
          {props.colunas.map(({ rotulo }, posicao) => (
            <col key={rotulo} className={props.larguras[posicao]} />
          ))}
        </colgroup>
        <thead>
          <tr className="bg-secondary text-xs font-semibold text-muted-foreground">
            {props.colunas.map(({ rotulo, alinhamento }) => (
              <th
                key={rotulo}
                scope="col"
                className={`px-4 py-2.5 ${alinhamento === 'direita' ? 'text-right' : 'text-left'}`}
              >
                {rotulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {props.linhas.map((linha) => (
            <tr key={linha.id} className="border-t border-border">
              {linha.celulas.map((celula, posicao) => {
                const coluna = props.colunas[posicao];
                const discreta = celula.situacao === 'normal' && discretas.includes(posicao);
                const situacao = discreta ? 'discreta' : celula.situacao;
                const classes = `px-4 py-3 ${coluna?.alinhamento === 'direita' ? 'text-right tabular-nums' : 'text-left'} ${CLASSE_DA_CELULA[situacao]}`;
                return posicao === 0 ? (
                  <th key={coluna?.rotulo ?? posicao} scope="row" className={`${classes} font-semibold`}>
                    <Conteudo celula={celula} estiloDoSelo={props.estiloDoSelo} />
                  </th>
                ) : (
                  <td key={coluna?.rotulo ?? posicao} className={classes}>
                    <Conteudo celula={celula} estiloDoSelo={props.estiloDoSelo} />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
