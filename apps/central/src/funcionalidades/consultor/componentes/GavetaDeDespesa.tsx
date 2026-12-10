import { Botao } from '@central/ui';
import { AvisoDoEnvio, Gaveta, type SituacaoDoEnvio } from '../../comum';
import type { ClienteDaDespesa, VisitaDaDespesa } from '../tipos.ts';
import { CorpoDaDespesa } from './CamposDaDespesa.tsx';
import type { DespesaDoFormulario } from './formularioDaDespesa.ts';
import { useFormularioDaDespesa } from './useFormularioDaDespesa.ts';

export type { DespesaDoFormulario } from './formularioDaDespesa.ts';

function RodapeDaGaveta(props: {
  readonly aoFechar: () => void;
  readonly aoSalvar: () => void;
  readonly estado: 'parado' | 'enviando';
}) {
  return (
    <>
      <Botao variante="secundario" onClick={props.aoFechar}>
        Cancelar
      </Botao>
      <Botao carregando={props.estado === 'enviando'} onClick={props.aoSalvar}>
        Lançar despesa
      </Botao>
    </>
  );
}

export function GavetaDeDespesa(props: {
  readonly visitas: ReadonlyArray<VisitaDaDespesa>;
  readonly clientes: ReadonlyArray<ClienteDaDespesa>;
  readonly hoje: string;
  readonly valorPorKm: number | null;
  readonly situacao: SituacaoDoEnvio;
  readonly aoSalvar: (despesa: DespesaDoFormulario) => void;
  readonly aoFechar: () => void;
}) {
  const gaveta = useFormularioDaDespesa(props);
  return (
    <Gaveta
      titulo="Lançar despesa"
      aoFechar={props.aoFechar}
      rodape={
        <RodapeDaGaveta
          aoFechar={props.aoFechar}
          estado={props.situacao.tipo === 'enviando' ? 'enviando' : 'parado'}
          aoSalvar={() => {
            gaveta.salvar(props.aoSalvar);
          }}
        />
      }
    >
      <CorpoDaDespesa gaveta={gaveta} visitas={props.visitas} valorPorKm={props.valorPorKm} />
      <AvisoDoEnvio situacao={props.situacao} />
    </Gaveta>
  );
}
