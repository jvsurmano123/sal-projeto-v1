import { CapturaDeFoto } from '../../campo/componentes/CapturaDeFoto.tsx';
import { Entrada, Escolha, Marcador, textoEmReais } from '../../comum';
import type { useFormularioDaDespesa } from './useFormularioDaDespesa.ts';
import { RateioDaDespesa } from './RateioDaDespesa.tsx';
import type { VisitaDaDespesa } from '../tipos.ts';
import { TIPOS, tipoEscolhido, type Formulario } from './formularioDaDespesa.ts';
import type { ErrosDoFormulario } from './validacaoDaDespesa.ts';

const SEM_VISITA = '';

export function CamposGerais(props: {
  readonly formulario: Formulario;
  readonly visitas: ReadonlyArray<VisitaDaDespesa>;
  readonly erroDoDia: string | undefined;
  readonly atualizarVisita: (visitaId: string) => void;
  readonly mudar: (parte: Partial<Formulario>) => void;
}) {
  const opcoes = [
    ...props.visitas.map(({ id, rotulo }) => ({ valor: id, rotulo })),
    { valor: SEM_VISITA, rotulo: 'Sem visita' },
  ];
  return (
    <>
      <Escolha
        rotulo="Tipo"
        valor={props.formulario.tipo}
        opcoes={TIPOS}
        aoMudar={(tipo) => {
          props.mudar({ tipo: tipoEscolhido(tipo) });
        }}
      />
      <Escolha rotulo="Visita" valor={props.formulario.visita} opcoes={opcoes} aoMudar={props.atualizarVisita} />
      <Entrada
        rotulo="Dia (dd/mm)"
        valor={props.formulario.dia}
        aoMudar={(dia) => {
          props.mudar({ dia });
        }}
        erro={props.erroDoDia}
      />
      <Escolha
        rotulo="Quem paga esta despesa"
        valor={props.formulario.absorver ? 'absorver' : 'repassar'}
        opcoes={[
          { valor: 'repassar', rotulo: 'Repassar ao cliente' },
          { valor: 'absorver', rotulo: 'Absorver pela Máxima' },
        ]}
        aoMudar={(escolha) => {
          props.mudar({ absorver: escolha === 'absorver' });
        }}
      />
    </>
  );
}

export function CamposDoKm(props: {
  readonly formulario: Formulario;
  readonly valor: number | null;
  readonly valorPadrao: number | null;
  readonly ajuste: 'ajustado' | 'padrao';
  readonly erros: ErrosDoFormulario;
  readonly visita: VisitaDaDespesa | undefined;
  readonly mudar: (parte: Partial<Formulario>) => void;
}) {
  return (
    <>
      <Entrada
        rotulo="Km rodados (odômetro)"
        inputMode="decimal"
        valor={props.formulario.km}
        aoMudar={(km) => {
          props.mudar({ km });
        }}
        erro={props.erros.km ?? props.erros.valorPorKm}
      />
      <Entrada
        rotulo="Valor por km (R$)"
        inputMode="decimal"
        valor={props.formulario.valorPorKm}
        aoMudar={(valorPorKm) => {
          props.mudar({ valorPorKm });
        }}
      />
      {props.ajuste === 'ajustado' ? (
        <Entrada
          rotulo="Motivo do ajuste do km"
          valor={props.formulario.motivoDoAjuste}
          aoMudar={(motivoDoAjuste) => {
            props.mudar({ motivoDoAjuste });
          }}
          erro={props.erros.ajuste}
        />
      ) : null}
      <p className="text-sm text-muted-foreground">
        {props.valor === null ? 'sem base: informe os km' : `Km × valor por km = ${textoEmReais(props.valor)}`}
        {props.valorPadrao === null ? ' · sem km padrão publicado (D-978)' : ''}
      </p>
      <p className="text-sm text-muted-foreground">
        {props.visita?.fotoCaminho === null || props.visita === undefined
          ? 'Sem foto do odômetro nesta visita.'
          : 'Usa a foto do odômetro da visita, sem anexar de novo.'}
      </p>
    </>
  );
}

export function CamposDoRecibo(props: {
  readonly formulario: Formulario;
  readonly foto: string | null;
  readonly reciboGuardado: 'sim' | 'nao';
  readonly erros: ErrosDoFormulario;
  readonly trocarFoto: (foto: string | null) => void;
  readonly mudar: (parte: Partial<Formulario>) => void;
}) {
  return (
    <>
      <Entrada
        rotulo="Valor (R$)"
        inputMode="decimal"
        valor={props.formulario.valor}
        aoMudar={(valor) => {
          props.mudar({ valor });
        }}
        erro={props.erros.valor}
      />
      <Entrada
        rotulo="Detalhe"
        valor={props.formulario.detalhe}
        aoMudar={(detalhe) => {
          props.mudar({ detalhe });
        }}
      />
      <div className="flex flex-col gap-2 border border-border p-3">
        <span className="text-sm font-medium text-foreground">Foto do recibo</span>
        <CapturaDeFoto foto={props.foto} aoTrocar={props.trocarFoto} />
        {props.reciboGuardado === 'sim' ? (
          <p className="text-sm text-muted-foreground">Recibo já anexado. Tire outra foto só se quiser trocar.</p>
        ) : null}
        <Marcador
          rotulo="Sem comprovante"
          checked={props.formulario.semComprovante}
          aoMudar={(semComprovante) => {
            props.mudar({ semComprovante });
          }}
        />
        {props.formulario.semComprovante ? (
          <Entrada
            rotulo="Por que não há comprovante"
            valor={props.formulario.motivoSemComprovante}
            aoMudar={(motivoSemComprovante) => {
              props.mudar({ motivoSemComprovante });
            }}
            erro={props.erros.comprovante}
          />
        ) : null}
        {props.erros.recibo === undefined ? null : (
          <p role="alert" className="text-rotulo text-destructive">
            {props.erros.recibo}
          </p>
        )}
      </div>
    </>
  );
}

export function CorpoDaDespesa(props: {
  readonly gaveta: ReturnType<typeof useFormularioDaDespesa>;
  readonly visitas: ReadonlyArray<VisitaDaDespesa>;
  readonly valorPorKm: number | null;
}) {
  const { gaveta } = props;
  return (
    <>
      <CamposGerais
        formulario={gaveta.formulario}
        visitas={props.visitas}
        erroDoDia={gaveta.erros.dia}
        atualizarVisita={gaveta.atualizarVisita}
        mudar={gaveta.mudar}
      />
      {gaveta.formulario.tipo === 'Km (odômetro)' ? (
        <CamposDoKm
          formulario={gaveta.formulario}
          valor={gaveta.valor}
          valorPadrao={props.valorPorKm}
          ajuste={gaveta.ajustou ? 'ajustado' : 'padrao'}
          erros={gaveta.erros}
          visita={gaveta.visita}
          mudar={gaveta.mudar}
        />
      ) : (
        <>
          <CamposDoRecibo
            formulario={gaveta.formulario}
            foto={gaveta.foto}
            reciboGuardado={gaveta.reciboGuardado}
            erros={gaveta.erros}
            trocarFoto={gaveta.trocarFoto}
            mudar={gaveta.mudar}
          />
          <RateioDaDespesa
            partes={gaveta.formulario.partes}
            clientesDoDia={gaveta.clientesDoDia}
            valor={gaveta.valor}
            erros={gaveta.erros}
            sugerir={gaveta.sugerir}
            adicionar={gaveta.adicionar}
            mudarParte={gaveta.mudarParte}
            removerParte={gaveta.removerParte}
          />
        </>
      )}
    </>
  );
}
