import { NumeroComUnidade } from '@central/ui';
import { Info, TriangleAlert } from 'lucide-react';
import type { InsumoDoCampo } from '@central/dominio';
import { numero } from '../../../componentes/formatos.ts';
import type { OpcaoDeBatida, ResumoDaBatida, ValoresDaBatida } from './calculosDaBatida.ts';
import { ExtrasDaBatida } from './ExtrasDaBatida.tsx';
import { TabelaDeIngredientes } from './TabelaDeIngredientes.tsx';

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
    <p className="flex items-start gap-2 border-l-4 border-status-info bg-status-info-soft p-3 text-base leading-5">
      <Info aria-hidden="true" size={20} className="mt-0.5 shrink-0 text-status-info" />
      <span>
        <strong>Fórmula nova a partir desta batida.</strong>
        {` ${opcao.suplemento.nome} · versão ${String(opcao.formula.numero)}: ${opcao.formula.motivo}.`}
      </span>
    </p>
  );
}

function AvisoDeFalta({ faltando }: { readonly faltando: ReadonlyArray<string> }) {
  if (faltando.length === 0) return null;
  return (
    <p
      role="alert"
      className="flex items-start gap-2 border-l-4 border-status-danger bg-status-danger-soft p-3 text-base leading-5"
    >
      <TriangleAlert aria-hidden="true" size={20} className="mt-0.5 shrink-0 text-status-danger" />
      <span>
        {`Falta ${faltando.join(', ')}. Se o estoque físico está certo, lance uma `}
        <strong>Entrada de estoque</strong> antes; ou reduza a quantidade.
      </span>
    </p>
  );
}

function ResumoDosSacos({ opcao, resumo }: { readonly opcao: OpcaoDeBatida; readonly resumo: ResumoDaBatida }) {
  const { pesoDoSacoKg } = opcao.suplemento;
  if (resumo.sacos === null) return null;
  return (
    <section aria-label="Resumo da batida" className="flex flex-col gap-1 bg-secondary p-4 text-base leading-6">
      <h2 className="text-lg font-semibold">Resumo da batida</h2>
      <p className="flex justify-between">
        Total de ingredientes <span className="font-semibold tabular-nums">{`${numero(resumo.total, 1)} kg`}</span>
      </p>
      <p className="flex justify-between">
        {pesoDoSacoKg === null ? 'Sacos' : `Sacos de ${numero(pesoDoSacoKg)} kg`}
        <span className="font-semibold tabular-nums">{numero(resumo.sacos)}</span>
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
    <label className="flex flex-col gap-2 text-lg leading-6 font-semibold">
      Suplemento
      <select
        value={opcao.suplemento.id}
        onChange={({ target }) => {
          aoTrocar(target.value);
        }}
        className="h-14 border-2 border-input bg-card px-3 text-lg font-normal"
      >
        {opcoes.map(({ suplemento, formula }) => (
          <option key={suplemento.id} value={suplemento.id}>
            {`${suplemento.nome} · v${String(formula.numero)}`}
          </option>
        ))}
      </select>
    </label>
  );
}

export function CamposDaBatida(props: PropsCamposDaBatida) {
  const { opcoes, opcao, insumos, valores, resumo, aoTrocarSuplemento, aoMudar } = props;
  const { pesoDoSacoKg } = opcao.suplemento;
  return (
    <>
      {resumo.formulaNova ? <AvisoDeFormulaNova opcao={opcao} /> : null}
      <SeletorDeSuplemento opcoes={opcoes} opcao={opcao} aoTrocar={aoTrocarSuplemento} />
      <div className="flex flex-col gap-2">
        <NumeroComUnidade
          rotulo="Quantos sacos vai fabricar?"
          unidade={pesoDoSacoKg === null ? 'sacos' : `sacos de ${numero(pesoDoSacoKg)} kg`}
          inputMode="numeric"
          value={valores.sacosTexto}
          onChange={({ target }) => {
            aoMudar({ sacosTexto: target.value });
          }}
        />
        <p className="text-base leading-6">Os ingredientes saem da fórmula. Ajuste se precisar.</p>
      </div>
      <TabelaDeIngredientes linhas={resumo.linhas} />
      <ExtrasDaBatida
        insumos={insumos}
        extras={valores.extras}
        aoMudar={(extras) => {
          aoMudar({ extras });
        }}
      />
      <div className="flex flex-col gap-2">
        <label htmlFor="observacao-da-batida" className="text-lg leading-6 font-semibold">
          Observação <span className="font-normal">(se quiser)</span>
        </label>
        <textarea
          id="observacao-da-batida"
          rows={2}
          value={valores.observacao}
          onChange={({ target }) => {
            aoMudar({ observacao: target.value });
          }}
          placeholder="Detalhes, ajustes..."
          className="min-h-20 border-2 border-input bg-card p-3 text-base leading-6 focus-visible:border-foreground focus-visible:outline-none"
        />
      </div>
      <ResumoDosSacos opcao={opcao} resumo={resumo} />
      <AvisoDeFalta faltando={resumo.faltando} />
    </>
  );
}
