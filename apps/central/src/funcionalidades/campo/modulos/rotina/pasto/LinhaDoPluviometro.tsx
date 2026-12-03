import { CaixaDeNumero } from '../compartilhado/CaixaDeNumero.tsx';
import { numero } from '../../../componentes/formatos.ts';

type Props = {
  readonly nome: string;
  readonly totalDoMes: number;
  readonly texto: string;
  readonly aoMudar: (texto: string) => void;
};

export function LinhaDoPluviometro({ nome, totalDoMes, texto, aoMudar }: Props) {
  const lido = texto.trim() !== '';
  const casas = Number.isInteger(totalDoMes) ? 0 : 1;
  return (
    <li className="flex min-h-18 items-center gap-2 border-b border-border px-3 py-2 last:border-b-0">
      <div className="flex min-w-0 grow flex-col">
        <h2 className="font-body text-base leading-5 font-semibold">{nome}</h2>
        <p className="text-base leading-5 tabular-nums">
          {`${lido ? '' : 'não lido hoje · '}mês: ${numero(totalDoMes, casas)} mm`}
        </p>
      </div>
      <CaixaDeNumero
        compacta
        forte={lido}
        tracejada={!lido}
        nome={`Chuva em ${nome}`}
        unidade="mm"
        valor={texto}
        aoMudar={aoMudar}
        className="w-36 shrink-0"
      />
    </li>
  );
}
