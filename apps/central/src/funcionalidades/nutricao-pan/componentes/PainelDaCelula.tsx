import type { ResumoDoPan, SuplementoDaFazenda } from '@central/aplicacao';
import {
  custoPorCabecaDia,
  diasDoMes,
  quilosDaCelula,
  type CabecasDaCategoria,
  type CelulaPlanejada,
} from '@central/dominio';
import { NumeroComUnidade } from '@central/ui';
import { useId } from 'react';
import type { PosicaoNaGrade } from '../entrada.ts';
import { celulaDoMes } from '../exibicao.ts';
import {
  formatarInteiro,
  formatarQuilos,
  formatarReais,
  formatarReaisPorKg,
  NOMES_DAS_CATEGORIAS,
  nomeDoMes,
} from '../textos.ts';

export const SEM_SUPLEMENTACAO = 'sem_suplementacao';
export const SEM_PLANO = 'vazia';

export type EventosDoPainel = {
  readonly aoMudarCabecas: (alvo: PosicaoNaGrade, texto: string) => void;
  readonly aoEscolherSuplemento: (alvo: PosicaoNaGrade, escolha: string) => void;
  readonly aoMudarConsumo: (alvo: PosicaoNaGrade, texto: string) => void;
};

type PropsDoPainel = {
  readonly selecionada: PosicaoNaGrade | undefined;
  readonly resumo: ResumoDoPan;
  readonly suplementos: ReadonlyArray<SuplementoDaFazenda>;
  readonly rebanhoDeHoje: ReadonlyArray<CabecasDaCategoria>;
  readonly eventos: EventosDoPainel;
};

const CAIXA = 'flex flex-1 basis-0 flex-col gap-2 border border-border bg-card p-4';
const SOBRETITULO = 'font-body text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase';
const AJUDA = 'font-body text-xs leading-4 text-muted-foreground';

function escolhaDaCelula(planejada: CelulaPlanejada | undefined): string {
  const celula = planejada?.celula;
  if (celula === undefined || celula.tipo === 'vazia') return SEM_PLANO;
  return celula.tipo === 'suplemento' ? celula.suplemento : SEM_SUPLEMENTACAO;
}

function ContaDoMes({ resumo, planejada }: { readonly resumo: ResumoDoPan; readonly planejada: CelulaPlanejada }) {
  if (planejada.celula.tipo !== 'suplemento') return null;
  const { consumo, suplemento } = planejada.celula;
  const quilos = quilosDaCelula(planejada.cabecas, consumo, diasDoMes(resumo.versao.ano, planejada.mes));
  const custoPorKg = resumo.versao.suplementos.find((daVersao) => daVersao.suplemento === suplemento)?.custoPorKg;
  if (typeof custoPorKg !== 'number')
    return (
      <p className="font-body text-xs leading-4 text-foreground">= {formatarQuilos(quilos)} kg no mês · sem preço</p>
    );
  const porCabeca = custoPorCabecaDia(consumo, custoPorKg);
  const textoPorCabeca = typeof porCabeca === 'number' ? ` · ${formatarReais(porCabeca)}/cab/dia` : '';
  return (
    <p className="font-body text-xs leading-4 text-foreground">
      = {formatarQuilos(quilos)} kg no mês · {formatarReaisPorKg(custoPorKg)}
      {textoPorCabeca}
    </p>
  );
}

function referenciaDoSuplemento(suplementos: ReadonlyArray<SuplementoDaFazenda>, escolha: string): string {
  const referencia = suplementos.find(({ id }) => id === escolha)?.consumoDeReferencia;
  if (referencia === undefined) return 'Inteiro de 1 a 5.000';
  if (referencia === null) return 'Sem referência na fórmula · inteiro de 1 a 5.000';
  return `Referência da fórmula: ${formatarInteiro(referencia)} g · inteiro de 1 a 5.000`;
}

type PropsDosCampos = Omit<PropsDoPainel, 'selecionada'> & { readonly selecionada: PosicaoNaGrade };

function CampoDoSuplemento({
  selecionada,
  suplementos,
  escolha,
  eventos,
}: Pick<PropsDosCampos, 'selecionada' | 'suplementos' | 'eventos'> & { readonly escolha: string }) {
  const idDoSuplemento = useId();
  return (
    <>
      <label htmlFor={idDoSuplemento} className="font-body text-rotulo font-medium text-foreground">
        Suplemento
      </label>
      <select
        id={idDoSuplemento}
        key={`${selecionada.categoria}:${String(selecionada.mes)}:${escolha}`}
        defaultValue={escolha}
        onChange={(evento) => {
          eventos.aoEscolherSuplemento(selecionada, evento.currentTarget.value);
        }}
        className="h-10 w-full border border-input bg-card px-2.5 font-body text-sm leading-[18px] text-foreground focus-visible:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <option value={SEM_PLANO} disabled>
          Escolha o suplemento
        </option>
        {suplementos.map((suplemento) => (
          <option key={suplemento.id} value={suplemento.id}>
            {suplemento.nome}
          </option>
        ))}
        <option value={SEM_SUPLEMENTACAO}>Sem suplementação</option>
      </select>
      <p className={AJUDA}>Na lista também: “Sem suplementação”</p>
    </>
  );
}

function CamposDaCelula({ selecionada, resumo, suplementos, rebanhoDeHoje, eventos }: PropsDosCampos) {
  const planejada = celulaDoMes(resumo.versao, selecionada.categoria, selecionada.mes);
  const nome = NOMES_DAS_CATEGORIAS[selecionada.categoria];
  const hoje = rebanhoDeHoje.find(({ categoria }) => categoria === selecionada.categoria)?.cabecas ?? 0;
  const escolha = escolhaDaCelula(planejada);
  const consumo = planejada?.celula.tipo === 'suplemento' ? String(planejada.celula.consumo) : '';
  const cabecas = String(planejada?.cabecas ?? 0);
  const chave = `${selecionada.categoria}:${String(selecionada.mes)}`;
  return (
    <section aria-label="Célula selecionada" className={CAIXA}>
      <p className={SOBRETITULO}>{`${nome} · ${nomeDoMes(selecionada.mes)}`}</p>
      <NumeroComUnidade
        key={`cabecas:${chave}:${cabecas}`}
        rotulo="Cabeças planejadas"
        unidade="cab"
        inputMode="numeric"
        defaultValue={cabecas}
        onBlur={(evento) => {
          if (evento.currentTarget.value !== cabecas) eventos.aoMudarCabecas(selecionada, evento.currentTarget.value);
        }}
      />
      <p className={AJUDA}>
        Rebanho hoje: {formatarInteiro(hoje)} cab (lotes ativos de {nome.toLowerCase()})
      </p>
      <CampoDoSuplemento selecionada={selecionada} suplementos={suplementos} escolha={escolha} eventos={eventos} />
      <NumeroComUnidade
        key={`consumo:${chave}:${consumo}`}
        rotulo="Consumo-alvo"
        unidade="g/cab/dia"
        inputMode="numeric"
        defaultValue={consumo}
        disabled={escolha === SEM_SUPLEMENTACAO || escolha === SEM_PLANO}
        onBlur={(evento) => {
          if (evento.currentTarget.value !== consumo) eventos.aoMudarConsumo(selecionada, evento.currentTarget.value);
        }}
      />
      <p className={AJUDA}>{referenciaDoSuplemento(suplementos, escolha)}</p>
      {planejada === undefined ? null : <ContaDoMes resumo={resumo} planejada={planejada} />}
    </section>
  );
}

export function PainelDaCelula(props: PropsDoPainel) {
  if (props.selecionada === undefined) {
    return (
      <section aria-label="Célula selecionada" className={CAIXA}>
        <p className={SOBRETITULO}>Célula selecionada</p>
        <p className={AJUDA}>Escolha uma célula da grade para ver e mudar as cabeças, o suplemento e o consumo.</p>
      </section>
    );
  }
  return <CamposDaCelula {...props} selecionada={props.selecionada} />;
}
