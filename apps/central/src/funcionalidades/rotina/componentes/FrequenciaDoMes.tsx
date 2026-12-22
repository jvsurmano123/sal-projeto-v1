import type { SituacaoDaFrequencia } from '@central/dominio';
import { Cartao, ConteudoDaLeitura, textoDoNumero } from '../../comum';
import { useFrequenciaDoMes } from '../dados/leituras.ts';

const ROTULO_DA_SITUACAO: Readonly<Record<SituacaoDaFrequencia, string>> = {
  abaixo: 'abaixo do contratado',
  dentro: 'dentro do contratado',
  acima: 'acima do contratado',
};

function AvisoDaConta({ ilegiveis }: { readonly ilegiveis: number }) {
  if (ilegiveis === 0) return null;
  return (
    <p role="alert" className="border-l-3 border-destructive bg-status-danger-soft p-3 text-sm text-foreground">
      {ilegiveis === 1
        ? '1 visita do mês não abriu e ficou fora desta conta.'
        : `${String(ilegiveis)} visitas do mês não abriram e ficaram fora desta conta.`}
    </p>
  );
}

export function FrequenciaDoMes({ hoje }: { readonly hoje: string }) {
  const leitura = useFrequenciaDoMes(hoje);
  return (
    <Cartao titulo="Contratado × realizado no mês">
      <ConteudoDaLeitura leitura={leitura} rotulo="Carregando a frequência do mês">
        {({ clientes, ilegiveis }) => (
          <>
            <AvisoDaConta ilegiveis={ilegiveis} />
            <ul className="flex flex-col">
              {clientes.map((cliente) => (
                <li
                  key={cliente.clienteId}
                  className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border px-4 py-3 last:border-b-0"
                >
                  <span className="text-sm font-medium text-foreground">{cliente.clienteNome}</span>
                  {cliente.contratado === null || cliente.situacao === null ? (
                    <span className="text-[13px] text-muted-foreground">contrato não cadastrado</span>
                  ) : (
                    <span className="flex items-baseline gap-2 text-sm tabular-nums text-foreground">
                      {textoDoNumero(cliente.realizado)} de {textoDoNumero(cliente.contratado)}
                      <span className="text-[13px] text-muted-foreground">{ROTULO_DA_SITUACAO[cliente.situacao]}</span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </ConteudoDaLeitura>
    </Cartao>
  );
}
