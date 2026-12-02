import type { ParametrosDeManejoInformados } from '@central/dominio';
import { Calendar } from 'lucide-react';
import { useId } from 'react';
import { CampoDecimal, type SituacaoDoCampo } from './CampoDecimal.tsx';
import { Cartao, CabecalhoDoCartao } from './Cartao.tsx';
import { FaixaDeEpocas } from './FaixaDeEpocas.tsx';
import { dePercentual, emPercentual, formatarNumero, NOMES_DOS_MESES } from './formatos.ts';
import { MENSAGEM_DO_PARAMETRO } from './validacaoDoRascunho.ts';

type CampoDaOferta = 'ofertaDeForragemNasAguas' | 'ofertaDeForragemNaSeca' | 'consumoDoPesoVivo';

const CAMPOS_DA_OFERTA: ReadonlyArray<readonly [CampoDaOferta, string]> = [
  ['ofertaDeForragemNasAguas', 'OF nas águas'],
  ['ofertaDeForragemNaSeca', 'OF na seca'],
  ['consumoDoPesoVivo', 'Consumo'],
];

export type PropsDoEditorDeParametros = {
  readonly parametros: ParametrosDeManejoInformados;
  readonly base: ParametrosDeManejoInformados | undefined;
  readonly versaoBase: number | undefined;
  readonly campoInvalido: string | undefined;
  readonly desabilitado: 'sim' | 'nao';
  readonly aoMudar: (parametros: ParametrosDeManejoInformados) => void;
};

function situacaoDe(atual: number, base: number | undefined): SituacaoDoCampo {
  return base === undefined || Object.is(atual, base) ? 'igual' : 'alterado';
}

function MesDeInicioDasAguas(props: PropsDoEditorDeParametros) {
  const id = useId();
  const { mesDeInicioDasAguas } = props.parametros;
  const alterado = situacaoDe(mesDeInicioDasAguas, props.base?.mesDeInicioDasAguas) === 'alterado';
  return (
    <div className="flex flex-col gap-1.5 border-t border-border pt-4">
      <label htmlFor={id} className="text-sm leading-5 font-medium text-foreground">
        Mês de início das águas
      </label>
      <div className="flex items-center gap-4">
        <span
          className={`flex h-10 w-[180px] shrink-0 items-center gap-3 border border-input px-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring ${alterado ? 'bg-status-warning-soft' : 'bg-card'}`}
        >
          <Calendar aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <select
            id={id}
            value={mesDeInicioDasAguas}
            disabled={props.desabilitado === 'sim'}
            onChange={(evento) => {
              props.aoMudar({ ...props.parametros, mesDeInicioDasAguas: Number(evento.target.value) });
            }}
            className="h-full grow bg-transparent text-sm leading-5 text-foreground outline-none"
          >
            {NOMES_DOS_MESES.map((nome, indice) => (
              <option key={nome} value={indice + 1}>
                {nome}
              </option>
            ))}
          </select>
        </span>
        <FaixaDeEpocas mesDeInicioDasAguas={mesDeInicioDasAguas} />
      </div>
      <p className="text-xs leading-4 text-muted-foreground">
        A duração das águas vem dos dias de safra de cada forrageira (T-602).
      </p>
    </div>
  );
}

export function CartaoDaOferta(props: PropsDoEditorDeParametros) {
  return (
    <Cartao rotulo="Oferta de forragem e consumo">
      <CabecalhoDoCartao titulo="Oferta de forragem e consumo">
        Quanto capim cada kg de peso vivo precisa ter à disposição por dia, e quanto come. Padrão Máxima, ajustável por
        fazenda (D-916).
      </CabecalhoDoCartao>
      <div className="flex gap-4">
        {CAMPOS_DA_OFERTA.map(([campo, rotulo]) => {
          const situacao = situacaoDe(props.parametros[campo], props.base?.[campo]);
          const base = props.base?.[campo];
          return (
            <CampoDecimal
              key={campo}
              rotulo={rotulo}
              unidade="% PV"
              casas={1}
              valor={emPercentual(props.parametros[campo])}
              situacao={situacao}
              desabilitado={props.desabilitado}
              erro={props.campoInvalido === campo ? MENSAGEM_DO_PARAMETRO : undefined}
              dica={
                situacao === 'alterado' && base !== undefined
                  ? `era ${formatarNumero(emPercentual(base), 1)} na v${String(props.versaoBase)}`
                  : undefined
              }
              aoMudar={(valor) => {
                props.aoMudar({ ...props.parametros, [campo]: dePercentual(valor) });
              }}
            />
          );
        })}
      </div>
      <MesDeInicioDasAguas {...props} />
    </Cartao>
  );
}
