import type { CategoriaAnimal } from '@central/dominio';
import { GradeDoPan } from '../componentes/GradeDoPan.tsx';
import { GradeDoPanNoCelular } from '../componentes/GradeDoPanNoCelular.tsx';
import type { EventosDaCelula } from '../componentes/CelulaDaGrade.tsx';
import { RodapeDeConsumo } from '../componentes/RodapeDeConsumo.tsx';
import type { PanCarregado } from '../dados/usePanDaFazenda.ts';
import type { CelulaInvalida } from '../entrada.ts';
import type { PendenciaDoPan } from '../pendencias.ts';
import { useTela } from './useTelaDoCelular.ts';

type PropsDaGradeDaTela = {
  readonly pan: PanCarregado;
  readonly mesesDasAguas: ReadonlySet<number>;
  readonly invalidas: ReadonlyMap<string, CelulaInvalida>;
  readonly pendencias: ReadonlyArray<PendenciaDoPan>;
  readonly celular: {
    readonly categorias: ReadonlyArray<CategoriaAnimal>;
    readonly categoria: CategoriaAnimal | undefined;
    readonly aoTrocarCategoria: (categoria: CategoriaAnimal) => void;
  };
  readonly nomeDoSuplemento: (id: string) => string;
  readonly eventos: EventosDaCelula;
};

export function GradeDaTela({
  pan,
  mesesDasAguas,
  invalidas,
  pendencias,
  celular,
  nomeDoSuplemento,
  eventos,
}: PropsDaGradeDaTela) {
  const tela = useTela();
  const { resumo } = pan;
  if (tela === 'celular' && celular.categoria !== undefined) {
    return (
      <GradeDoPanNoCelular
        resumo={resumo}
        categorias={celular.categorias}
        categoria={celular.categoria}
        nomeDoSuplemento={nomeDoSuplemento}
        invalidas={invalidas}
        mesesDasAguas={mesesDasAguas}
        eventos={eventos}
        aoTrocarCategoria={celular.aoTrocarCategoria}
      />
    );
  }
  return (
    <GradeDoPan
      resumo={resumo}
      rebanhoDeHoje={pan.rebanhoDeHoje}
      nomeDoSuplemento={nomeDoSuplemento}
      invalidas={invalidas}
      mesesDasAguas={mesesDasAguas}
      eventos={eventos}
      rodape={
        <RodapeDeConsumo
          resumo={resumo}
          nomeDoSuplemento={nomeDoSuplemento}
          mesesParciais={new Set(pendencias.map(({ alvo }) => alvo.mes))}
        />
      }
    />
  );
}
