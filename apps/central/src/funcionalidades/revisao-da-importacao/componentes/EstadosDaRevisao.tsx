import { Botao } from '@central/ui';

function Bloco({ largura, altura }: { readonly largura: string; readonly altura: string }) {
  return (
    <span
      aria-hidden="true"
      className={`block animate-pulse bg-secondary [animation-duration:1.5s] motion-reduce:animate-none ${largura} ${altura}`}
    />
  );
}

export function EsperaDaRevisao() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-6">
      <span className="sr-only">Abrindo a revisão da importação…</span>
      <div className="flex flex-col gap-1">
        <Bloco largura="w-64" altura="h-4" />
        <Bloco largura="w-96" altura="h-[38px]" />
        <Bloco largura="w-[560px]" altura="h-[18px]" />
      </div>
      <div className="flex gap-4">
        <Bloco largura="flex-1" altura="h-[92px]" />
        <Bloco largura="flex-1" altura="h-[92px]" />
      </div>
      <Bloco largura="w-full" altura="h-64" />
      <Bloco largura="w-full" altura="h-56" />
    </div>
  );
}

export function FalhaDaRevisao(props: { readonly codigo: string; readonly aoTentarDeNovo: () => void }) {
  const semSinal = props.codigo === 'sem_conexao';
  return (
    <div className="flex max-w-[560px] flex-col items-start gap-4">
      <div
        role="alert"
        className={`flex flex-col gap-0.5 self-stretch border-l-3 p-3 ${semSinal ? 'border-status-offline bg-status-offline-soft' : 'border-destructive bg-status-danger-soft'}`}
      >
        <p className={`text-sm leading-5 font-semibold ${semSinal ? 'text-status-offline' : 'text-destructive'}`}>
          {semSinal ? 'Sem sinal' : 'O servidor não respondeu'}
        </p>
        <p className="text-[13px] leading-[18px] text-foreground">
          {semSinal
            ? 'A revisão da importação precisa de internet. Confira a conexão e tente de novo.'
            : 'Não deu para abrir a revisão da importação agora. Tente de novo em alguns minutos.'}
        </p>
      </div>
      <Botao variante="secundario" onClick={props.aoTentarDeNovo}>
        Tentar de novo
      </Botao>
    </div>
  );
}
