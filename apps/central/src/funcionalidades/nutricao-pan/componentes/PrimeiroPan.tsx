import { Botao } from '@central/ui';
import type { AcaoEmAndamento } from '@central/ui';

type PropsDoPrimeiroPan = {
  readonly ano: number;
  readonly cabecasHoje: number;
  readonly categorias: number;
  readonly emAndamento: AcaoEmAndamento;
  readonly erro: string | undefined;
  readonly aoPreencherComUsoAtual: () => void;
  readonly aoComecarEmBranco: () => void;
};

const AJUDA = 'font-body text-xs leading-4 text-muted-foreground';

export function PrimeiroPan(props: PropsDoPrimeiroPan) {
  const ocupado = props.emAndamento !== 'nenhuma';
  return (
    <section className="flex max-w-[440px] flex-col gap-4 border border-border bg-card p-6">
      <h3 className="font-display text-titulo-2 font-semibold text-foreground">
        Ainda não há PAN de {String(props.ano)}
      </h3>
      <p className="font-body text-sm leading-5 text-muted-foreground">
        As cabeças vêm do rebanho de hoje ({props.cabecasHoje.toLocaleString('pt-BR')} cab em {String(props.categorias)}{' '}
        categorias). Falta escolher o suplemento e o g/cab/dia de cada categoria em cada mês.
      </p>
      <div className="flex flex-col gap-1.5">
        <Botao
          className="w-full justify-center"
          carregando={props.emAndamento === 'salvando'}
          textoCarregando="Preenchendo…"
          disabled={ocupado}
          onClick={props.aoPreencherComUsoAtual}
        >
          Preencher com o uso atual
        </Botao>
        <p className={AJUDA}>
          Usa o suplemento que os lotes de cada categoria recebem hoje no app, com o consumo de referência, nos 12
          meses. Você ajusta depois, mês a mês.
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <Botao
          variante="secundario"
          className="w-full justify-center"
          disabled={ocupado}
          onClick={props.aoComecarEmBranco}
        >
          Começar em branco
        </Botao>
        <p className={AJUDA}>A grade fica vazia e você preenche célula por célula.</p>
      </div>
      {props.erro === undefined ? null : (
        <p role="alert" className="font-body text-rotulo text-destructive">
          {props.erro}
        </p>
      )}
      <p className={AJUDA}>Do segundo PAN em diante, este quadro não aparece: a nova versão parte da anterior.</p>
    </section>
  );
}
