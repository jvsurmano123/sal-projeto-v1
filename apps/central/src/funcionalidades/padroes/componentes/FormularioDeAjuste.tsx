import type { AjusteLocalDaFazenda, ParametrosDeManejoInformados } from '@central/dominio';
import { Botao, NumeroComUnidade } from '@central/ui';
import { useId, useState } from 'react';
import { formatarNumero, lerNumero, NOMES_DOS_MESES } from './formatos.ts';
import {
  formatarValorDoParametro,
  parametroAjustavel,
  PARAMETROS_AJUSTAVEIS,
  valorDoPadrao,
  valorInformado,
  valorParaExibir,
  type CampoAjustavel,
} from './parametrosAjustaveis.ts';

export const MENSAGEM_DA_JUSTIFICATIVA =
  'Escreva por que esta fazenda foge do padrão. Fica registrado com seu nome e a data.';

export type PropsDoFormularioDeAjuste = {
  readonly padrao: ParametrosDeManejoInformados;
  readonly versaoDoPadrao: number;
  readonly valoresAtuais: AjusteLocalDaFazenda['valores'];
  readonly salvando: 'sim' | 'nao';
  readonly aoSalvar: (ajuste: AjusteLocalDaFazenda) => void;
  readonly aoCancelar: () => void;
};

const ROTULO = 'text-sm leading-5 font-medium text-foreground';

const CAIXA = 'h-10 w-full rounded-none border border-input bg-card px-3 text-sm leading-5 text-foreground';

function CampoDoValor(props: {
  readonly campo: CampoAjustavel;
  readonly texto: string;
  readonly aoMudar: (texto: string) => void;
}) {
  const id = useId();
  if (parametroAjustavel(props.campo).unidade === 'mês') {
    return (
      <div className="flex grow basis-0 flex-col gap-1.5">
        <label htmlFor={id} className={ROTULO}>
          Valor desta fazenda
        </label>
        <select
          id={id}
          value={props.texto}
          onChange={(evento) => {
            props.aoMudar(evento.target.value);
          }}
          className={CAIXA}
        >
          {NOMES_DOS_MESES.map((nome, indice) => (
            <option key={nome} value={String(indice + 1)}>
              {nome}
            </option>
          ))}
        </select>
      </div>
    );
  }
  return (
    <NumeroComUnidade
      className="grow basis-0"
      rotulo="Valor desta fazenda"
      unidade="% PV"
      value={props.texto}
      onChange={(evento) => {
        props.aoMudar(evento.target.value);
      }}
    />
  );
}

function textoInicial(campo: CampoAjustavel, valor: number) {
  const exibido = valorParaExibir(campo, valor);
  return parametroAjustavel(campo).unidade === 'mês' ? String(exibido) : formatarNumero(exibido, 1);
}

function Justificativa(props: {
  readonly texto: string;
  readonly erro: 'sim' | 'nao';
  readonly aoMudar: (texto: string) => void;
  readonly aoSair: () => void;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={ROTULO}>
        Justificativa (obrigatória)
      </label>
      <textarea
        id={id}
        value={props.texto}
        aria-invalid={props.erro === 'sim' || undefined}
        aria-describedby={props.erro === 'sim' ? `${id}-erro` : undefined}
        onChange={(evento) => {
          props.aoMudar(evento.target.value);
        }}
        onBlur={props.aoSair}
        className={`h-[72px] rounded-none bg-card px-3 py-2.5 text-sm leading-5 text-foreground ${props.erro === 'sim' ? 'border-2 border-destructive' : 'border border-input'}`}
      />
      {props.erro === 'sim' ? (
        <p id={`${id}-erro`} className="text-[13px] leading-[18px] text-destructive">
          {MENSAGEM_DA_JUSTIFICATIVA}
        </p>
      ) : null}
    </div>
  );
}

function SeletorDoParametro(props: {
  readonly campo: CampoAjustavel;
  readonly aoMudar: (campo: CampoAjustavel) => void;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={ROTULO}>
        Parâmetro
      </label>
      <select
        id={id}
        value={props.campo}
        onChange={(evento) => {
          const novo = PARAMETROS_AJUSTAVEIS.find((parametro) => parametro.campo === evento.target.value);
          if (novo !== undefined) props.aoMudar(novo.campo);
        }}
        className={CAIXA}
      >
        {PARAMETROS_AJUSTAVEIS.map((parametro) => (
          <option key={parametro.campo} value={parametro.campo}>
            {parametro.rotulo}
          </option>
        ))}
      </select>
    </div>
  );
}

function PadraoAoLado(props: { readonly versao: number; readonly texto: string }) {
  return (
    <div className="flex grow basis-0 flex-col gap-1.5">
      <span className={ROTULO}>Padrão Máxima</span>
      <span className="flex h-10 items-center justify-between border border-border bg-secondary px-3">
        <span className="text-[13px] leading-[18px] text-muted-foreground">Parâmetros de manejo v{props.versao}</span>
        <span className="text-sm leading-5 text-foreground tabular-nums">{props.texto}</span>
      </span>
    </div>
  );
}

export function FormularioDeAjuste(props: PropsDoFormularioDeAjuste) {
  const [campo, setCampo] = useState<CampoAjustavel>('ofertaDeForragemNaSeca');
  const [texto, setTexto] = useState(textoInicial(campo, valorDoPadrao(props.padrao, campo)));
  const [justificativa, setJustificativa] = useState('');
  const [saiuDaJustificativa, setSaiuDaJustificativa] = useState<'sim' | 'nao'>('nao');
  const valor = valorInformado(campo, lerNumero(texto));
  const semJustificativa = justificativa.trim() === '';
  const podeSalvar = !semJustificativa && Number.isFinite(valor) && props.salvando === 'nao';
  return (
    <form
      aria-label="Novo ajuste"
      className="flex w-[600px] shrink-0 flex-col border border-border bg-card"
      onSubmit={(evento) => {
        evento.preventDefault();
        if (podeSalvar) props.aoSalvar({ justificativa, valores: { ...props.valoresAtuais, [campo]: valor } });
      }}
    >
      <div className="flex flex-col gap-1 px-6 pt-5">
        <p className="text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">Novo ajuste</p>
        <h2 className="font-display text-titulo-2 font-semibold text-foreground">Fazenda toda</h2>
      </div>
      <div className="flex flex-col gap-4 px-6 py-5">
        <SeletorDoParametro
          campo={campo}
          aoMudar={(novo) => {
            setCampo(novo);
            setTexto(textoInicial(novo, valorDoPadrao(props.padrao, novo)));
          }}
        />
        <div className="flex items-end gap-4">
          <PadraoAoLado
            versao={props.versaoDoPadrao}
            texto={formatarValorDoParametro(campo, valorDoPadrao(props.padrao, campo))}
          />
          <CampoDoValor campo={campo} texto={texto} aoMudar={setTexto} />
        </div>
        <Justificativa
          texto={justificativa}
          erro={saiuDaJustificativa === 'sim' && semJustificativa ? 'sim' : 'nao'}
          aoMudar={setJustificativa}
          aoSair={() => {
            setSaiuDaJustificativa('sim');
          }}
        />
      </div>
      <div className="flex justify-end gap-3 bg-secondary px-6 py-4">
        <Botao variante="secundario" onClick={props.aoCancelar}>
          Cancelar
        </Botao>
        <Botao type="submit" disabled={!podeSalvar} carregando={props.salvando === 'sim'} textoCarregando="Salvando…">
          Salvar ajuste
        </Botao>
      </div>
    </form>
  );
}
