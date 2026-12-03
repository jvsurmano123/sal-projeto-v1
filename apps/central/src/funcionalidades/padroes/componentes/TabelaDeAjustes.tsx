import type { PadraoDeManejoDaFazenda } from '@central/aplicacao';
import { Check } from 'lucide-react';
import {
  formatarValorDoParametro,
  PARAMETROS_AJUSTAVEIS,
  valorDoPadrao,
  type ParametroAjustavel,
} from './parametrosAjustaveis.ts';

const TITULO = 'text-xs leading-4 font-semibold text-muted-foreground tabular-nums';

const DATA_NA_FAZENDA = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Cuiaba', dateStyle: 'short' });

function LinhaDoAjuste(props: {
  readonly padrao: PadraoDeManejoDaFazenda;
  readonly parametro: ParametroAjustavel;
  readonly valor: number;
}) {
  const { parametro, padrao } = props;
  return (
    <tr className="border-t border-border align-middle">
      <th scope="row" className="px-4 py-3 text-left">
        <span className="block text-sm leading-5 font-semibold text-foreground">{parametro.rotulo}</span>
        <span className="block text-xs leading-4 font-normal text-muted-foreground">Parâmetros de manejo</span>
      </th>
      <td className="px-4 py-3 text-sm leading-5 text-foreground">Fazenda toda</td>
      <td className="px-4 py-3 text-right tabular-nums">
        <span className="block text-sm leading-5 text-muted-foreground">
          {formatarValorDoParametro(parametro.campo, valorDoPadrao(padrao.parametrosDoPadrao, parametro.campo))}
        </span>
        <span className="block text-xs leading-4 text-muted-foreground">v{padrao.versaoUsada.numero}</span>
      </td>
      <td className="px-4 py-3 text-right text-sm leading-5 font-semibold text-foreground tabular-nums">
        {formatarValorDoParametro(parametro.campo, props.valor)}
      </td>
      <td className="px-4 py-3">
        <span className="block text-sm leading-5 text-foreground">"{padrao.ajuste?.ajuste.justificativa}"</span>
        <span className="block text-xs leading-4 text-muted-foreground">
          Registrado em {padrao.ajuste === null ? '' : DATA_NA_FAZENDA.format(padrao.ajuste.registradoEm)}
        </span>
      </td>
      <td className="px-4 py-3">
        <span className="inline-flex items-center gap-1 rounded-[3px] bg-status-ok-soft px-2 py-0.5 text-xs leading-4 font-semibold text-status-ok">
          <Check aria-hidden="true" className="size-3.5" />
          Em vigor
        </span>
      </td>
    </tr>
  );
}

export function TabelaDeAjustes(props: { readonly padrao: PadraoDeManejoDaFazenda }) {
  const { ajuste } = props.padrao;
  if (ajuste === null) return null;
  const ajustados = PARAMETROS_AJUSTAVEIS.flatMap((parametro) => {
    const valor = ajuste.ajuste.valores[parametro.campo];
    return valor === undefined ? [] : [{ parametro, valor }];
  });
  return (
    <table className="w-full border border-border bg-card">
      <caption className="sr-only">Ajustes locais em vigor nesta fazenda</caption>
      <thead className="bg-secondary">
        <tr className="h-9">
          <th scope="col" className={`w-[170px] px-4 text-left ${TITULO}`}>
            Parâmetro
          </th>
          <th scope="col" className={`w-[150px] px-4 text-left ${TITULO}`}>
            Onde
          </th>
          <th scope="col" className={`w-[130px] px-4 text-right ${TITULO}`}>
            Padrão Máxima
          </th>
          <th scope="col" className={`w-[120px] px-4 text-right ${TITULO}`}>
            Valor da fazenda
          </th>
          <th scope="col" className={`px-4 text-left ${TITULO}`}>
            Justificativa
          </th>
          <th scope="col" className={`w-[150px] px-4 text-left ${TITULO}`}>
            Situação
          </th>
        </tr>
      </thead>
      <tbody>
        {ajustados.map(({ parametro, valor }) => (
          <LinhaDoAjuste key={parametro.campo} padrao={props.padrao} parametro={parametro} valor={valor} />
        ))}
      </tbody>
    </table>
  );
}
