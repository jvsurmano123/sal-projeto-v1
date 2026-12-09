import type { DecisaoDeAutorizacao, LoteDoCampo, PacoteDoCampo } from '@central/dominio';
import { cabecasDoLote } from '@central/dominio';
import { numero } from '../../../componentes/formatos.ts';
import { dataCurta, nomeDoPasto, vedacaoDoPasto } from '../apoioDoRebanho.ts';
import { AvisoDoRebanho } from '../componentes/AvisoDoRebanho.tsx';
import {
  lotesNoPasto,
  quantidadeDoDestino,
  somaDosDestinos,
  type DestinoEmEdicao,
  type EstadoDaTransferencia,
} from './estadoDaTransferencia.ts';

export type PropsPassoRevisao = {
  readonly foto: PacoteDoCampo;
  readonly origem: LoteDoCampo;
  readonly dia: string;
  readonly estado: EstadoDaTransferencia;
  readonly precisaDeAprovacao: boolean;
  readonly decisao: DecisaoDeAutorizacao | null;
};

const SOBRETITULO = 'font-body text-base leading-4 font-semibold tracking-widest uppercase';

function textoDoDestino(foto: PacoteDoCampo, origem: LoteDoCampo, destino: DestinoEmEdicao): string {
  const ocupados = lotesNoPasto(foto, destino.pastoId, origem.id);
  const pasto = nomeDoPasto(foto, destino.pastoId);
  if (ocupados.length > 0 && destino.escolha === 'juntar') {
    const alvo = ocupados.find(({ id }) => id === destino.juntarComLoteId) ?? ocupados[0];
    return `${pasto} · junta com ${alvo?.nome ?? 'o lote'}`;
  }
  const nome = destino.novoNome.trim() === '' ? origem.nome : destino.novoNome.trim();
  return `${pasto} · lote ${nome}`;
}

function VaiPara({ foto, origem, estado }: Pick<PropsPassoRevisao, 'foto' | 'origem' | 'estado'>) {
  const total = cabecasDoLote(origem);
  return (
    <div className="flex flex-col gap-2 border border-border bg-card p-3.5">
      <h3 className={SOBRETITULO}>Vai para</h3>
      {estado.destinos.map((destino) => (
        <p key={destino.chave} className="flex justify-between gap-3 text-base leading-5">
          <span>{textoDoDestino(foto, origem, destino)}</span>
          <span className="font-semibold tabular-nums">
            {numero(quantidadeDoDestino(estado.modo, destino, total) ?? 0)}
          </span>
        </p>
      ))}
      <p className="flex justify-between border-t-2 border-foreground pt-2 text-base leading-5 font-semibold">
        <span>Total</span>
        <span className="tabular-nums">{numero(somaDosDestinos(estado, total))}</span>
      </p>
    </div>
  );
}

export function PassoRevisao({ foto, origem, dia, estado, precisaDeAprovacao, decisao }: PropsPassoRevisao) {
  const total = cabecasDoLote(origem);
  const soma = somaDosDestinos(estado, total);
  const vedados = estado.destinos.flatMap((destino) => {
    const vedacao = vedacaoDoPasto(foto, destino.pastoId, dia);
    return vedacao === undefined ? [] : [{ pasto: nomeDoPasto(foto, destino.pastoId), fim: vedacao.fim }];
  });
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5 border border-border bg-card p-3.5">
        <h3 className={SOBRETITULO}>Sai de</h3>
        <p className="text-[17px] leading-5.5 font-semibold">{`${nomeDoPasto(foto, origem.pastoId)} · ${origem.nome}`}</p>
        <p className="text-base leading-5">
          {soma >= total
            ? `${numero(total)} cab · lote inteiro sai do pasto`
            : `${numero(soma)} de ${numero(total)} cab saem do pasto`}
        </p>
      </div>
      <VaiPara foto={foto} origem={origem} estado={estado} />
      {vedados.map(({ pasto, fim }) => (
        <AvisoDoRebanho key={pasto} tom="atencao">
          {`${pasto} está `}
          <strong>{`vedado até ${dataCurta(fim)}`}</strong>.
        </AvisoDoRebanho>
      ))}
      {precisaDeAprovacao ? (
        <AvisoDoRebanho tom="informativo">
          <strong>Precisa de aprovação</strong> do capataz do retiro de destino. O gerente ou o dono só pode receber
          depois de 2 dias. Os animais só mudam de pasto depois da aprovação.
        </AvisoDoRebanho>
      ) : decisao === 'pode' ? (
        <AvisoDoRebanho tom="informativo">
          <strong>Vai direto, sem aprovação</strong>: é dentro do mesmo retiro, então os animais mudam de pasto na hora.
        </AvisoDoRebanho>
      ) : null}
    </div>
  );
}
