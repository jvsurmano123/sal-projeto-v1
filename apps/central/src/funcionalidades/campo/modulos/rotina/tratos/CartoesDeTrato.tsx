import type { PacoteDoCampo, TratoDoCampo } from '@central/dominio';
import { cn } from '@central/ui';
import { numero } from '../../../componentes/formatos.ts';
import { CaixaDeNumero } from '../compartilhado/CaixaDeNumero.tsx';
import { textoDeQuantidade } from '../compartilhado/numeros.ts';
import { SeloDaRotina } from '../compartilhado/SeloDaRotina.tsx';
import { andamentoDoTrato } from './useBaixaDeTrato.ts';

const PERCENTUAL = 100;
const DIA_ZERO = 0;

function ultimoDiaDoMes({ ano, mes }: TratoDoCampo): string {
  const dia = new Date(Date.UTC(ano, mes, DIA_ZERO)).getUTCDate();
  return `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}`;
}

type PropsDoPlano = {
  readonly pacote: PacoteDoCampo;
  readonly trato: TratoDoCampo;
  readonly aberto: boolean;
  readonly aoEscolher: () => void;
};

export function PlanoDoTrato({ pacote, trato, aberto, aoEscolher }: PropsDoPlano) {
  const { feita, falta } = andamentoDoTrato(pacote, trato);
  const insumo = pacote.insumos.find(({ id }) => id === trato.insumoId)?.nome ?? 'Insumo';
  const pasto = pacote.pastos.find(({ id }) => id === trato.pastoId)?.nome ?? 'Pasto';
  const largura = Math.min(PERCENTUAL, Math.max(DIA_ZERO, (feita / trato.areaHa) * PERCENTUAL));
  return (
    <li>
      <button
        type="button"
        aria-pressed={aberto}
        disabled={falta <= 0}
        onClick={aoEscolher}
        className={cn(
          'flex w-full flex-col gap-2 border bg-card p-3.5 text-left focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary',
          aberto ? 'border-2 border-primary' : 'border-border',
        )}
      >
        <span className="flex items-start justify-between gap-2">
          <span className="text-lg leading-6 font-semibold">{`${trato.nome} · Pasto ${pasto}`}</span>
          {falta <= 0 ? <SeloDaRotina tom="ok" palavra="Feito" /> : null}
        </span>
        <span className="text-base leading-5 tabular-nums">
          {`Plano: ${textoDeQuantidade(trato.areaHa)} ha · ${insumo} ${numero(trato.doseKgHa)} kg/ha · até ${ultimoDiaDoMes(trato)}`}
        </span>
        <span aria-hidden="true" className="flex h-3 shrink-0 border border-foreground">
          <span className="bg-status-ok" style={{ width: `${String(largura)}%` }} />
        </span>
        <span className="flex justify-between text-base leading-5 tabular-nums">
          <span>{`Feito: ${textoDeQuantidade(feita)} ha`}</span>
          <span>{`Falta: ${textoDeQuantidade(Math.max(falta, DIA_ZERO))} ha`}</span>
        </span>
      </button>
    </li>
  );
}

type PropsDoFormulario = {
  readonly trato: TratoDoCampo;
  readonly insumo: string;
  readonly diaTexto: string;
  readonly areaTexto: string;
  readonly quilosTexto: string;
  readonly aoMudarArea: (texto: string) => void;
  readonly aoMudarQuilos: (texto: string) => void;
};

export function FormularioDoTrato(props: PropsDoFormulario) {
  const { trato, insumo, diaTexto, areaTexto, quilosTexto, aoMudarArea, aoMudarQuilos } = props;
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <p className="text-base leading-5 font-semibold">Dia em que fez</p>
        <p className="flex h-14 items-center border-2 border-input bg-card px-3 text-lg tabular-nums">{diaTexto}</p>
      </div>
      <div className="flex items-end gap-2">
        <CaixaDeNumero
          className="flex-1"
          rotulo="Área feita"
          nome={`Área feita em ${trato.nome}`}
          unidade="ha"
          valor={areaTexto}
          aoMudar={aoMudarArea}
        />
        <CaixaDeNumero
          className="flex-1"
          rotulo={`${insumo} usado`}
          nome={`Quantidade usada em ${trato.nome}`}
          unidade="kg"
          valor={quilosTexto}
          aoMudar={aoMudarQuilos}
        />
      </div>
    </>
  );
}
