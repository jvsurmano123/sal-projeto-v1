import { NumeroComUnidade } from '@central/ui';
import { ChevronDown, Info } from 'lucide-react';
import type { InsumoDoCampo } from '@central/dominio';
import { numero } from '../../../componentes/formatos.ts';
import type { OpcaoDeBatida, ResumoDaBatida, ValoresDaBatida } from './calculosDaBatida.ts';
import { NUMERO_DE_CAMPO } from './classesDeCampo.ts';
import { ExtrasDaBatida } from './ExtrasDaBatida.tsx';
import { TabelaDeIngredientes } from './TabelaDeIngredientes.tsx';
import { AvisoDoLimite } from '../../../componentes/AvisoDoLimite.tsx';
import { marcasDoLimite } from '../../../componentes/limiteDoTexto.ts';

export type PropsCamposDaBatida = {
  readonly opcoes: ReadonlyArray<OpcaoDeBatida>;
  readonly opcao: OpcaoDeBatida;
  readonly insumos: ReadonlyArray<InsumoDoCampo>;
  readonly valores: ValoresDaBatida;
  readonly resumo: ResumoDaBatida;
  readonly aoTrocarSuplemento: (suplementoId: string) => void;
  readonly aoMudar: (parte: Partial<ValoresDaBatida>) => void;
};

function AvisoDeFormulaNova({ opcao }: { readonly opcao: OpcaoDeBatida }) {
  return (
    <p className="-mx-4 -mt-4 flex items-start gap-2.5 border-b border-border bg-status-info-soft px-4 py-3.5 text-base leading-5">
      <Info aria-hidden="true" size={22} className="shrink-0 text-status-info" />
      <span className="flex flex-col gap-0.5">
        <strong className="font-semibold text-status-info">Fórmula nova a partir desta batida</strong>
        <span>{`${opcao.suplemento.nome} · versão ${String(opcao.formula.numero)}: ${opcao.formula.motivo}.`}</span>
      </span>
    </p>
  );
}

function AvisoDeFalta({ faltando }: { readonly faltando: ReadonlyArray<string> }) {
  if (faltando.length === 0) return null;
  return (
    <p role="alert" className="border-l-[3px] border-status-danger bg-status-danger-soft p-3 text-base leading-5">
      {`Falta ${faltando.join(', ')}. Se o estoque físico está certo, lance uma `}
      <strong>Entrada de estoque</strong> antes; ou reduza a quantidade.
    </p>
  );
}

function ResumoDosSacos({ opcao, resumo }: { readonly opcao: OpcaoDeBatida; readonly resumo: ResumoDaBatida }) {
  const { pesoDoSacoKg } = opcao.suplemento;
  if (resumo.sacos === null) return null;
  return (
    <section
      aria-label="Resumo da batida"
      className="flex flex-col gap-1 bg-secondary p-3 text-base leading-5.5 tabular-nums"
    >
      <h2 className="font-body text-base leading-5.5 font-semibold">Resumo da batida</h2>
      <p className="flex justify-between">
        Total de ingredientes <span>{`${numero(resumo.total, 1)} kg`}</span>
      </p>
      <p className="flex justify-between">
        {pesoDoSacoKg === null ? 'Sacos' : `Sacos de ${numero(pesoDoSacoKg)} kg`}
        <span>{numero(resumo.sacos)}</span>
      </p>
    </section>
  );
}

function SeletorDeSuplemento({
  opcoes,
  opcao,
  aoTrocar,
}: Pick<PropsCamposDaBatida, 'opcoes' | 'opcao'> & { readonly aoTrocar: (id: string) => void }) {
  return (
    <label className="flex flex-col gap-1.5 text-base leading-5 font-semibold">
      Suplemento
      <span className="relative flex">
        <select
          value={opcao.suplemento.id}
          onChange={({ target }) => {
            aoTrocar(target.value);
          }}
          className="h-14 w-full appearance-none border-2 border-input bg-card pr-11 pl-3.5 text-[17px] leading-5.5 font-normal"
        >
          {opcoes.map(({ suplemento, formula }) => (
            <option key={suplemento.id} value={suplemento.id}>
              {`${suplemento.nome} · v${String(formula.numero)}`}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden="true" size={20} className="pointer-events-none absolute top-4 right-3.5" />
      </span>
    </label>
  );
}

export function CamposDaBatida(props: PropsCamposDaBatida) {
  const { opcoes, opcao, insumos, valores, resumo, aoTrocarSuplemento, aoMudar } = props;
  const { pesoDoSacoKg } = opcao.suplemento;
  return (
    <>
      {resumo.formulaNova ? <AvisoDeFormulaNova opcao={opcao} /> : null}
      <div className="flex flex-col gap-4.5 pt-0">
        <SeletorDeSuplemento opcoes={opcoes} opcao={opcao} aoTrocar={aoTrocarSuplemento} />
        <div className="flex flex-col gap-1.5">
          <NumeroComUnidade
            className={NUMERO_DE_CAMPO}
            rotulo="Quantos sacos vai fabricar?"
            unidade={pesoDoSacoKg === null ? 'sacos' : `sacos de ${numero(pesoDoSacoKg)} kg`}
            inputMode="numeric"
            value={valores.sacosTexto}
            onChange={({ target }) => {
              aoMudar({ sacosTexto: target.value });
            }}
          />
          <p className="text-base leading-5">Os ingredientes saem da fórmula. Ajuste se precisar.</p>
        </div>
        <TabelaDeIngredientes linhas={resumo.linhas} />
        <ExtrasDaBatida
          insumos={insumos}
          extras={valores.extras}
          aoMudar={(extras) => {
            aoMudar({ extras });
          }}
        />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="observacao-da-batida" className="text-base leading-5 font-semibold">
            Observação <span className="font-normal">(se quiser)</span>
          </label>
          <textarea
            id="observacao-da-batida"
            rows={1}
            {...marcasDoLimite('observacao-da-batida', valores.observacao)}
            value={valores.observacao}
            onChange={({ target }) => {
              aoMudar({ observacao: target.value });
            }}
            placeholder="Detalhes, ajustes…"
            className="min-h-14 resize-none border-2 border-input aria-invalid:border-destructive bg-card px-3.5 py-3.5 text-base leading-5 placeholder:text-muted-foreground focus-visible:border-foreground focus-visible:outline-none"
          />
          <AvisoDoLimite campoId="observacao-da-batida" texto={valores.observacao} />
        </div>
        <ResumoDosSacos opcao={opcao} resumo={resumo} />
        <AvisoDeFalta faltando={resumo.faltando} />
      </div>
    </>
  );
}
