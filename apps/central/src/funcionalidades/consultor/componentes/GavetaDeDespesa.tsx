import { Botao, SeloDeStatus } from '@central/ui';
import { AvisoDoEnvio, Gaveta, type SituacaoDoEnvio } from '../../comum';
import type { ClienteDaDespesa, LancamentoDeDespesa, VisitaDaDespesa } from '../tipos.ts';
import { CorpoDaDespesa } from './CamposDaDespesa.tsx';
import type { DespesaDoFormulario } from './formularioDaDespesa.ts';
import { useFormularioDaDespesa } from './useFormularioDaDespesa.ts';

export type { DespesaDoFormulario } from './formularioDaDespesa.ts';

function RodapeDaGaveta(props: {
  readonly aoFechar: () => void;
  readonly aoSalvar: () => void;
  readonly estado: 'parado' | 'enviando';
  readonly rotulo: string;
}) {
  return (
    <>
      <Botao variante="secundario" onClick={props.aoFechar}>
        Cancelar
      </Botao>
      <Botao carregando={props.estado === 'enviando'} onClick={props.aoSalvar}>
        {props.rotulo}
      </Botao>
    </>
  );
}

function MotivoDaRecusa({ corrigindo }: { readonly corrigindo: LancamentoDeDespesa | null }) {
  if (corrigindo === null) return null;
  return (
    <div className="flex flex-col gap-2 border border-border bg-status-danger-soft p-3 text-sm text-foreground">
      <SeloDeStatus estado="danger" palavra="Recusada" />
      <p>{corrigindo.motivo ?? 'O gestor recusou sem escrever o motivo.'}</p>
      <p className="text-muted-foreground">Ao reenviar, a despesa volta para o gestor aprovar.</p>
    </div>
  );
}

export function GavetaDeDespesa(props: {
  readonly visitas: ReadonlyArray<VisitaDaDespesa>;
  readonly clientes: ReadonlyArray<ClienteDaDespesa>;
  readonly hoje: string;
  readonly valorPorKm: number | null;
  readonly corrigindo: LancamentoDeDespesa | null;
  readonly situacao: SituacaoDoEnvio;
  readonly aoSalvar: (despesa: DespesaDoFormulario) => void;
  readonly aoFechar: () => void;
}) {
  const gaveta = useFormularioDaDespesa(props);
  return (
    <Gaveta
      titulo={props.corrigindo === null ? 'Lançar despesa' : 'Corrigir despesa recusada'}
      aoFechar={props.aoFechar}
      rodape={
        <RodapeDaGaveta
          aoFechar={props.aoFechar}
          estado={props.situacao.tipo === 'enviando' ? 'enviando' : 'parado'}
          rotulo={props.corrigindo === null ? 'Lançar despesa' : 'Reenviar para aprovação'}
          aoSalvar={() => {
            gaveta.salvar(props.aoSalvar);
          }}
        />
      }
    >
      <MotivoDaRecusa corrigindo={props.corrigindo} />
      <CorpoDaDespesa gaveta={gaveta} visitas={props.visitas} valorPorKm={props.valorPorKm} />
      <AvisoDoEnvio situacao={props.situacao} />
    </Gaveta>
  );
}
