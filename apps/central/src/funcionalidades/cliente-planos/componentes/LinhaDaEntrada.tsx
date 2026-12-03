import type { EntradaDaTelaDePlanos } from '@central/aplicacao';
import { Botao } from '@central/ui';

export type AcaoDaEntrada = 'realizar' | 'editar' | 'cancelar' | 'voltar' | 'reativar' | 'apagar';

const TEXTO_DA_SITUACAO: Record<EntradaDaTelaDePlanos['situacao'], string> = {
  realizada: 'Realizada',
  planejada: 'Planejada',
  cancelada: 'Cancelada',
};

const COR_DA_SITUACAO: Record<EntradaDaTelaDePlanos['situacao'], string> = {
  realizada: 'text-status-ok',
  planejada: 'text-status-info',
  cancelada: 'text-muted-foreground',
};

const ACOES: Record<
  EntradaDaTelaDePlanos['situacao'],
  readonly { readonly acao: AcaoDaEntrada; readonly rotulo: string }[]
> = {
  planejada: [
    { acao: 'realizar', rotulo: 'Marcar realizada' },
    { acao: 'editar', rotulo: 'Editar' },
    { acao: 'cancelar', rotulo: 'Cancelar' },
  ],
  realizada: [
    { acao: 'voltar', rotulo: 'Voltar para planejada' },
    { acao: 'editar', rotulo: 'Editar' },
  ],
  cancelada: [
    { acao: 'reativar', rotulo: 'Reativar' },
    { acao: 'apagar', rotulo: 'Apagar' },
  ],
};

export function LinhaDaEntrada(props: {
  readonly entrada: EntradaDaTelaDePlanos;
  readonly nomeDoSistema: string;
  readonly aoAgir: (acao: AcaoDaEntrada) => void;
}) {
  const { entrada } = props;
  const reais = entrada.cabecasReais === null ? '' : ` · ${String(entrada.cabecasReais)} cab`;
  return (
    <tr className="border-t border-border">
      <td className="px-3 py-2">{entrada.data}</td>
      <td className="px-3 py-2">{props.nomeDoSistema}</td>
      <td className="px-3 py-2 text-right">{entrada.cabecas}</td>
      <td className="px-3 py-2 text-right">{entrada.dias}</td>
      <td className="px-3 py-2 text-right">{entrada.saida}</td>
      <td className={`px-3 py-2 font-semibold ${COR_DA_SITUACAO[entrada.situacao]}`}>
        {TEXTO_DA_SITUACAO[entrada.situacao]}
        {reais}
      </td>
      <td className="px-3 py-2">
        <div className="flex flex-wrap justify-end gap-x-3">
          {ACOES[entrada.situacao].map((item) => (
            <Botao
              key={item.acao}
              variante="texto"
              onClick={() => {
                props.aoAgir(item.acao);
              }}
            >
              {item.rotulo}
            </Botao>
          ))}
        </div>
      </td>
    </tr>
  );
}
