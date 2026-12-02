import type { ForrageiraDoPadrao, PadraoDaPastagem } from '@central/aplicacao';
import { useId, type ReactNode } from 'react';
import type { CampoAjustavel, ErrosDoFormulario, FormularioDoAjuste } from './formularioDoAjuste.ts';
import { numero, percentual } from './formatos.ts';

const LINHA = 'flex items-center gap-4 border-t border-border px-5 py-2 text-sm leading-5 tabular-nums';
const PARAMETRO = 'w-[220px] shrink-0 text-foreground';
const PADRAO = 'w-[120px] shrink-0 text-right text-muted-foreground';
const ESTE_PASTO = 'w-[160px] shrink-0 text-right text-muted-foreground';
const BORDA_DO_CAMPO = { valido: 'border border-input', invalido: 'border-2 border-destructive' } as const;

const NOME_DO_CAMPO: Readonly<Record<CampoAjustavel, string>> = {
  producaoPotencial: 'Produção no ano',
  diferimento: 'Diferimento para a seca',
};

type SituacaoDoCampo = 'ajustado' | 'padrao';

type PropsDaLinha = {
  readonly campo: CampoAjustavel;
  readonly padrao: number | undefined;
  readonly formulario: FormularioDoAjuste;
  readonly situacao: SituacaoDoCampo;
  readonly erros: ErrosDoFormulario;
  readonly aoMudar: (formulario: FormularioDoAjuste) => void;
};

function Unidade({ children }: { readonly children: ReactNode }) {
  return <span className="text-xs text-muted-foreground">{children}</span>;
}

function MensagemDoCampo({
  id,
  erro,
  recuo,
}: {
  readonly id: string;
  readonly erro: string | undefined;
  readonly recuo: string;
}) {
  if (erro === undefined) return null;
  return (
    <p id={id} className={`pt-1 text-rotulo text-destructive ${recuo}`}>
      {erro}
    </p>
  );
}

function ValorDoPasto({ id, ...props }: PropsDaLinha & { readonly id: string }) {
  const { campo, formulario } = props;
  const erro = props.erros[campo];
  const fundo = props.situacao === 'ajustado' ? 'bg-status-warning-soft' : 'bg-card';
  return (
    <span className="flex w-[160px] shrink-0 justify-end">
      <span
        className={`flex h-8 w-full items-center justify-end gap-1.5 px-2.5 ${BORDA_DO_CAMPO[erro === undefined ? 'valido' : 'invalido']} ${fundo}`}
      >
        <input
          id={`${id}-valor`}
          inputMode="numeric"
          value={formulario.valores[campo]}
          aria-invalid={erro === undefined ? undefined : true}
          aria-describedby={erro === undefined ? undefined : `${id}-erro`}
          onChange={(evento) => {
            props.aoMudar({ ...formulario, valores: { ...formulario.valores, [campo]: evento.target.value } });
          }}
          className="w-full min-w-0 bg-transparent text-right font-semibold text-foreground outline-none"
        />
        {props.situacao === 'ajustado' ? (
          <span className="shrink-0 text-xs font-semibold whitespace-nowrap text-status-warning">• ajustado</span>
        ) : null}
      </span>
    </span>
  );
}

function MotivoDoAjuste({ id, ...props }: PropsDaLinha & { readonly id: string }) {
  const { campo, formulario } = props;
  const erro = props.erros[`motivo_${campo}`];
  return (
    <span className="flex flex-1">
      <label htmlFor={`${id}-motivo`} className="sr-only">
        Motivo do ajuste: {NOME_DO_CAMPO[campo]}
      </label>
      <input
        id={`${id}-motivo`}
        value={formulario.motivos[campo]}
        placeholder={props.situacao === 'ajustado' ? 'Motivo do ajuste (obrigatório)' : 'Sem ajuste'}
        aria-invalid={erro === undefined ? undefined : true}
        aria-describedby={erro === undefined ? undefined : `${id}-erro-motivo`}
        onChange={(evento) => {
          props.aoMudar({ ...formulario, motivos: { ...formulario.motivos, [campo]: evento.target.value } });
        }}
        className={`h-8 w-full min-w-0 bg-card px-2.5 text-[13px] text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-foreground ${BORDA_DO_CAMPO[erro === undefined ? 'valido' : 'invalido']}`}
      />
    </span>
  );
}

function LinhaAjustavel(props: PropsDaLinha) {
  const id = useId();
  const { campo } = props;
  return (
    <div className="flex flex-col border-t border-border px-5 py-2">
      <div className="flex items-center gap-4 text-sm leading-5 tabular-nums">
        <label htmlFor={`${id}-valor`} className={PARAMETRO}>
          {NOME_DO_CAMPO[campo]} <Unidade>kg MS/ha</Unidade>
        </label>
        <span className={PADRAO}>{props.padrao === undefined ? '—' : numero(props.padrao)}</span>
        <ValorDoPasto id={id} {...props} />
        <MotivoDoAjuste id={id} {...props} />
      </div>
      <MensagemDoCampo id={`${id}-erro`} erro={props.erros[campo]} recuo="pl-[372px]" />
      <MensagemDoCampo id={`${id}-erro-motivo`} erro={props.erros[`motivo_${campo}`]} recuo="pl-[552px]" />
    </div>
  );
}

function LinhaDaFazenda(props: {
  readonly parametro: ReactNode;
  readonly padrao: string;
  readonly origem: string;
  readonly nota?: string;
}) {
  return (
    <div className={LINHA}>
      <span className={PARAMETRO}>{props.parametro}</span>
      <span className={PADRAO}>{props.padrao}</span>
      <span className={ESTE_PASTO}>{props.origem}</span>
      <span className="flex-1 text-[13px] text-muted-foreground">{props.nota}</span>
    </div>
  );
}

function LinhasDaFazenda({
  padrao,
  forrageira,
}: {
  readonly padrao: PadraoDaPastagem;
  readonly forrageira: ForrageiraDoPadrao | undefined;
}) {
  const { manejo } = padrao;
  return (
    <>
      <LinhaDaFazenda
        parametro="Oferta de forragem"
        padrao={`${percentual(manejo.ofertaDeForragemNasAguas)} · ${percentual(manejo.ofertaDeForragemNaSeca)}`}
        origem="da fazenda · águas · seca"
        nota="Ajusta-se em Parâmetros de manejo da fazenda"
      />
      <LinhaDaFazenda
        parametro={
          <>
            Consumo <Unidade>% do peso vivo</Unidade>
          </>
        }
        padrao={percentual(manejo.consumoDoPesoVivo)}
        origem="da fazenda"
      />
      <LinhaDaFazenda
        parametro="Dias de águas"
        padrao={forrageira === undefined ? '—' : numero(forrageira.parametros.diasDeSafra)}
        origem="da fazenda"
      />
    </>
  );
}

function CabecalhoDaProducao(props: {
  readonly forrageira: ForrageiraDoPadrao | undefined;
  readonly semAjuste: 'sem_ajuste' | 'com_ajuste';
  readonly aoVoltarAoPadrao: () => void;
}) {
  return (
    <>
      <div className="flex items-end justify-between px-5 pt-4 pb-3">
        <div className="flex flex-col gap-0.5">
          <h3 id="titulo-da-producao" className="text-titulo-3 font-semibold text-foreground">
            Produção de capim
          </h3>
          <p className="text-[13px] leading-4 text-muted-foreground">
            Vem da tabela padrão Máxima{props.forrageira === undefined ? '' : ` do ${props.forrageira.nome}`}. Ajuste só
            quando o pasto foge do padrão, sempre com o motivo.
          </p>
        </div>
        <button
          type="button"
          onClick={props.aoVoltarAoPadrao}
          disabled={props.semAjuste === 'sem_ajuste'}
          className="text-sm leading-[18px] font-medium whitespace-nowrap text-primary hover:underline disabled:cursor-not-allowed disabled:opacity-50"
        >
          Voltar tudo ao padrão
        </button>
      </div>
      <div className="flex items-center gap-4 bg-secondary px-5 py-2 text-xs leading-4 font-semibold text-foreground">
        <span className="w-[220px] shrink-0">Parâmetro</span>
        <span className="w-[120px] shrink-0 text-right">Padrão Máxima</span>
        <span className="w-[160px] shrink-0 text-right">Este pasto</span>
        <span className="flex-1">Motivo do ajuste</span>
      </div>
    </>
  );
}

export function TabelaDaProducao(props: {
  readonly forrageira: ForrageiraDoPadrao | undefined;
  readonly padrao: PadraoDaPastagem;
  readonly fracaoDeProducaoEfetiva: number;
  readonly formulario: FormularioDoAjuste;
  readonly ajustados: ReadonlyArray<CampoAjustavel>;
  readonly erros: ErrosDoFormulario;
  readonly aoMudar: (formulario: FormularioDoAjuste) => void;
  readonly aoVoltarAoPadrao: () => void;
}) {
  const { forrageira } = props;
  const linha = (campo: CampoAjustavel) => (
    <LinhaAjustavel
      campo={campo}
      padrao={forrageira?.parametros[campo]}
      formulario={props.formulario}
      situacao={props.ajustados.includes(campo) ? 'ajustado' : 'padrao'}
      erros={props.erros}
      aoMudar={props.aoMudar}
    />
  );
  const efetiva = props.fracaoDeProducaoEfetiva;
  return (
    <section aria-labelledby="titulo-da-producao" className="flex flex-col border border-border bg-card">
      <CabecalhoDaProducao
        forrageira={forrageira}
        semAjuste={props.ajustados.length === 0 ? 'sem_ajuste' : 'com_ajuste'}
        aoVoltarAoPadrao={props.aoVoltarAoPadrao}
      />
      {linha('producaoPotencial')}
      <LinhaDaFazenda
        parametro="Produção efetiva do ano"
        padrao="100%"
        origem={efetiva === 1 ? 'padrão' : percentual(efetiva)}
      />
      {linha('diferimento')}
      <LinhasDaFazenda padrao={props.padrao} forrageira={forrageira} />
    </section>
  );
}
