import type { LoteDoCampo, PacoteDoCampo } from '@central/dominio';
import { cabecasDoLote } from '@central/dominio';
import { numero } from '../../../componentes/formatos.ts';
import { dataCurta, nomeDoPasto, vedacaoDoPasto } from '../apoioDoRebanho.ts';
import { AvisoDoRebanho } from '../componentes/AvisoDoRebanho.tsx';
import {
  lotesNoPasto,
  quantidadeDoDestino,
  somaDosDestinos,
  type EstadoDaTransferencia,
} from './estadoDaTransferencia.ts';

export type PropsPassoRevisao = {
  readonly foto: PacoteDoCampo;
  readonly origem: LoteDoCampo;
  readonly dia: string;
  readonly estado: EstadoDaTransferencia;
  readonly precisaDeAprovacao: boolean;
  readonly online: boolean;
};

export function PassoRevisao({ foto, origem, dia, estado, precisaDeAprovacao, online }: PropsPassoRevisao) {
  const total = cabecasDoLote(origem);
  return (
    <div className="flex flex-col gap-3">
      <dl className="flex flex-col border border-border bg-card">
        <div className="flex flex-col gap-0.5 border-b border-border p-3">
          <dt className="text-base leading-5">Sai de</dt>
          <dd className="text-base leading-5 font-semibold">{`${origem.nome} · ${nomeDoPasto(foto, origem.pastoId)} · ${numero(total)} cab`}</dd>
        </div>
        {estado.destinos.map((destino) => {
          const ocupados = lotesNoPasto(foto, destino.pastoId, origem.id);
          const vedacao = vedacaoDoPasto(foto, destino.pastoId, dia);
          const juntando = ocupados.length > 0 && destino.escolha === 'juntar';
          return (
            <div key={destino.chave} className="flex flex-col gap-1 border-b border-border p-3 last:border-b-0">
              <dt className="text-base leading-5">Vai para</dt>
              <dd className="text-base leading-5 font-semibold">
                {`${nomeDoPasto(foto, destino.pastoId)} · ${numero(quantidadeDoDestino(estado.modo, destino, total) ?? 0)} cab`}
              </dd>
              <dd className="text-base leading-5">
                {juntando ? 'Junta com o lote que já está lá' : 'Fica em lote separado'}
              </dd>
              {vedacao === undefined ? null : (
                <dd>
                  <AvisoDoRebanho tom="atencao">{`Pasto vedado até ${dataCurta(vedacao.fim)}. Fora das contas de oferta.`}</AvisoDoRebanho>
                </dd>
              )}
            </div>
          );
        })}
        <div className="flex justify-between p-3 text-base leading-5">
          <dt>Total</dt>
          <dd className="font-semibold tabular-nums">{`${numero(somaDosDestinos(estado, total))} de ${numero(total)} cab`}</dd>
        </div>
      </dl>
      {precisaDeAprovacao ? (
        <AvisoDoRebanho tom="atencao">
          <strong>Precisa de aprovação.</strong> Esta transferência vira um pedido e só vale depois que o gestor
          aprovar.
        </AvisoDoRebanho>
      ) : null}
      {online ? null : (
        <AvisoDoRebanho tom="informativo">
          Sem sinal: a transferência fica salva no aparelho e vai quando conectar.
        </AvisoDoRebanho>
      )}
    </div>
  );
}
