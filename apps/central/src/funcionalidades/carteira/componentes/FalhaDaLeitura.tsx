import { Botao } from '@central/ui';
import { Indisponivel } from '../../comum/componentes/Indisponivel.tsx';

export function FalhaDaLeitura(props: {
  readonly erro: { readonly codigo: string; readonly motivo?: string };
  readonly oQue: string;
  readonly aoTentarDeNovo: () => void;
}) {
  if (props.erro.codigo === 'indisponivel') {
    return (
      <Indisponivel motivo={props.erro.motivo ?? `A leitura de ${props.oQue.toLowerCase()} ainda não vem do banco.`} />
    );
  }
  const semSinal = props.erro.codigo === 'sem_conexao';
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
            ? `${props.oQue} precisa de internet. Confira a conexão e tente de novo.`
            : `Não deu para abrir ${props.oQue.toLowerCase()} agora. Tente de novo em alguns minutos.`}
        </p>
      </div>
      <Botao variante="secundario" onClick={props.aoTentarDeNovo}>
        Tentar de novo
      </Botao>
    </div>
  );
}
