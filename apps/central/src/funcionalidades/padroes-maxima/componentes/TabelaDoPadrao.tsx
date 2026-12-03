import { SeloDeStatus } from '@central/ui';
import type { CelulaDoPadrao, ColunaDoPadrao, LinhaDoPadrao } from '../tipos.ts';

const CLASSE_DA_CELULA = {
  normal: '',
  alterada: 'bg-status-warning-soft',
  discreta: 'text-muted-foreground',
} as const;

function Conteudo({ celula }: { readonly celula: CelulaDoPadrao }) {
  if (celula.selo !== 'nenhum') return <SeloDeStatus estado={celula.selo} palavra={celula.texto} />;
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
}) {
  return (
    <div className="overflow-x-auto border border-border bg-card">
      <table aria-label={props.rotulo} className="w-full border-collapse text-sm">
        <thead>
          <tr className="bg-secondary text-xs font-semibold text-muted-foreground">
            {props.colunas.map(({ rotulo, alinhamento }) => (
              <th
                key={rotulo}
                scope="col"
                className={`px-3 py-2 ${alinhamento === 'direita' ? 'text-right' : 'text-left'}`}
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
                const classes = `px-3 py-2.5 ${coluna?.alinhamento === 'direita' ? 'text-right tabular-nums' : 'text-left'} ${CLASSE_DA_CELULA[celula.situacao]}`;
                return posicao === 0 ? (
                  <th key={coluna?.rotulo ?? posicao} scope="row" className={`${classes} font-semibold`}>
                    <Conteudo celula={celula} />
                  </th>
                ) : (
                  <td key={coluna?.rotulo ?? posicao} className={classes}>
                    <Conteudo celula={celula} />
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
