import type { CurvaDeGanhoDoGrupoInformada } from '@central/dominio';
import { Botao } from '@central/ui';
import { nomeDoGrupo } from './formatos.ts';

export function LinhaSemCurva(props: {
  readonly grupo: string;
  readonly modelo: CurvaDeGanhoDoGrupoInformada | undefined;
  readonly desabilitado: 'sim' | 'nao';
  readonly aoPreencher: (curva: CurvaDeGanhoDoGrupoInformada) => void;
}) {
  const { modelo } = props;
  return (
    <div className="mx-6 mt-2 mb-4 flex h-11 shrink-0 items-center border border-dashed border-input px-4">
      <span className="w-[144px] shrink-0 text-sm leading-5 font-semibold text-foreground">
        {nomeDoGrupo(props.grupo)}
      </span>
      <span className="grow basis-0 text-sm leading-5 text-muted-foreground">
        sem curva · o lote fica "sem projeção de ganho"
      </span>
      {modelo === undefined ? null : (
        <Botao
          variante="texto"
          disabled={props.desabilitado === 'sim'}
          onClick={() => {
            props.aoPreencher({ grupo: props.grupo, curva: modelo.curva });
          }}
        >
          Preencher a partir de {nomeDoGrupo(modelo.grupo)} →
        </Botao>
      )}
    </div>
  );
}
