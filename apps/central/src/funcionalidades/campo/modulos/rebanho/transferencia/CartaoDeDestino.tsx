import type { LoteDoCampo, PacoteDoCampo } from '@central/dominio';
import { cabecasDoLote } from '@central/dominio';
import { cn } from '@central/ui';
import { Trash2 } from 'lucide-react';
import { dataCurta, lerInteiro, vedacaoDoPasto } from '../apoioDoRebanho.ts';
import { AvisoDoRebanho } from '../componentes/AvisoDoRebanho.tsx';
import { CampoDeSelecao } from '../../../componentes/CampoDeSelecao.tsx';
import { TextoDoCampo } from '../componentes/TextoDoCampo.tsx';
import { EscolhaNoPastoOcupado } from './EscolhaNoPastoOcupado.tsx';
import {
  lotesNoPasto,
  pastosPossiveis,
  quantidadeDoDestino,
  type DestinoEmEdicao,
  type ModoDeDestino,
} from './estadoDaTransferencia.ts';

export type PropsCartaoDeDestino = {
  readonly foto: PacoteDoCampo;
  readonly origem: LoteDoCampo;
  readonly destino: DestinoEmEdicao;
  readonly modo: ModoDeDestino;
  readonly dia: string;
  readonly numeroDoDestino: number;
  readonly aoMudar: (mudanca: Partial<DestinoEmEdicao>) => void;
  readonly aoRemover?: () => void;
};

function LinhaDoPasto({ foto, origem, destino, modo, numeroDoDestino, aoMudar, aoRemover }: PropsCartaoDeDestino) {
  return (
    <div className="flex items-end gap-2">
      <CampoDeSelecao
        className="min-w-0 flex-1"
        rotulo={`Pasto do destino ${String(numeroDoDestino)}`}
        valor={destino.pastoId}
        aoMudar={(pastoId) => {
          aoMudar({ pastoId, juntarComLoteId: '', escolha: 'juntar' });
        }}
        vazio="Escolha o pasto"
        opcoes={pastosPossiveis(foto, origem, modo).map((pasto) => ({ valor: pasto.id, rotulo: pasto.nome }))}
      />
      {modo === 'dividir' ? (
        <input
          type="text"
          inputMode="numeric"
          aria-label={`Quantos vão para o destino ${String(numeroDoDestino)}`}
          value={destino.quantidade}
          onChange={(evento) => {
            aoMudar({ quantidade: evento.target.value });
          }}
          className="h-14 w-18 shrink-0 rounded-none border-2 border-foreground bg-card text-center text-xl font-semibold tabular-nums focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        />
      ) : null}
      {aoRemover === undefined ? null : (
        <button
          type="button"
          aria-label={`Remover destino ${String(numeroDoDestino)}`}
          onClick={aoRemover}
          className="flex size-14 shrink-0 items-center justify-center border-2 border-input focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          <Trash2 aria-hidden="true" size={22} />
        </button>
      )}
    </div>
  );
}

function AvisoDoPastoVedado({
  foto,
  pastoId,
  dia,
}: {
  readonly foto: PacoteDoCampo;
  readonly pastoId: string;
  readonly dia: string;
}) {
  const vedacao = pastoId === '' ? undefined : vedacaoDoPasto(foto, pastoId, dia);
  if (vedacao === undefined) return null;
  return (
    <AvisoDoRebanho tom="atencao" forma="caixa">
      <strong>{`Pasto vedado até ${dataCurta(vedacao.fim)}`}</strong>
      {` (${vedacao.motivo === 'reforma' ? 'reforma' : 'vedação'}). Pode transferir, mas ele está fora das contas de oferta.`}
    </AvisoDoRebanho>
  );
}

type PropsNomeDoLote = {
  readonly vazio: boolean;
  readonly destino: DestinoEmEdicao;
  readonly aoMudar: (mudanca: Partial<DestinoEmEdicao>) => void;
};

function NomeDoLote({ vazio, destino, aoMudar }: PropsNomeDoLote) {
  return (
    <TextoDoCampo
      rotulo="Nome do lote no destino"
      valor={destino.novoNome}
      aoMudar={(novoNome) => {
        aoMudar({ novoNome });
      }}
      dica={`${vazio ? 'Pasto vazio: será' : 'Será'} criado um lote com este nome. Em branco, vale o nome de origem.`}
    />
  );
}

export function CartaoDeDestino(props: PropsCartaoDeDestino) {
  const { foto, origem, destino, modo, dia, numeroDoDestino, aoMudar } = props;
  const ocupados = lotesNoPasto(foto, destino.pastoId, origem.id);
  const juntando = ocupados.length > 0 && destino.escolha === 'juntar';
  const vedado = destino.pastoId !== '' && vedacaoDoPasto(foto, destino.pastoId, dia) !== undefined;
  const quantidade = quantidadeDoDestino(modo, destino, cabecasDoLote(origem)) ?? lerInteiro(destino.quantidade) ?? 0;
  return (
    <section
      aria-label={`Destino ${String(numeroDoDestino)}`}
      className={cn(
        'flex flex-col gap-2.5 border-2 bg-card p-3.5',
        vedado ? 'border-status-warning' : 'border-foreground',
      )}
    >
      <LinhaDoPasto {...props} />
      <AvisoDoPastoVedado foto={foto} pastoId={destino.pastoId} dia={dia} />
      {ocupados.length > 0 ? (
        <EscolhaNoPastoOcupado
          ocupados={ocupados}
          destino={destino}
          juntando={juntando}
          quantidade={quantidade}
          aoMudar={aoMudar}
        />
      ) : null}
      {destino.pastoId !== '' && !juntando && modo === 'dividir' ? (
        <NomeDoLote vazio={ocupados.length === 0} destino={destino} aoMudar={aoMudar} />
      ) : null}
    </section>
  );
}
