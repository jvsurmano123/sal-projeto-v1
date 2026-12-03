import type { LoteDoCampo, PacoteDoCampo } from '@central/dominio';
import { CampoDeTexto } from '@central/ui';
import { Trash2 } from 'lucide-react';
import { dataCurta, vedacaoDoPasto } from '../apoioDoRebanho.ts';
import { AvisoDoRebanho } from '../componentes/AvisoDoRebanho.tsx';
import { CampoDeCabecas } from '../componentes/CampoDeCabecas.tsx';
import { CampoDeSelecao } from '../componentes/CampoDeSelecao.tsx';
import { EscolhaNoPastoOcupado } from './EscolhaNoPastoOcupado.tsx';
import { lotesNoPasto, pastosPossiveis, type DestinoEmEdicao, type ModoDeDestino } from './estadoDaTransferencia.ts';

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

function SeletorDoPasto({ foto, origem, destino, modo, numeroDoDestino, aoMudar, aoRemover }: PropsCartaoDeDestino) {
  return (
    <div className="flex items-end gap-3">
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
      {aoRemover === undefined ? null : (
        <button
          type="button"
          aria-label={`Remover destino ${String(numeroDoDestino)}`}
          onClick={aoRemover}
          className="flex size-12 shrink-0 items-center justify-center border-2 border-input focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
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
    <AvisoDoRebanho tom="atencao">
      <strong>{`Pasto vedado até ${dataCurta(vedacao.fim)}`}</strong>
      {` (${vedacao.motivo === 'reforma' ? 'reforma' : 'vedação'}). Pode transferir, mas ele está fora das contas de oferta.`}
    </AvisoDoRebanho>
  );
}

function NomeDoLoteNoDestino({
  origem,
  destino,
  aoMudar,
}: Pick<PropsCartaoDeDestino, 'origem' | 'destino' | 'aoMudar'>) {
  return (
    <>
      <CampoDeTexto
        rotulo="Nome do lote no destino"
        value={destino.novoNome}
        onChange={(evento) => {
          aoMudar({ novoNome: evento.target.value });
        }}
      />
      <p className="text-base leading-5">
        {`Será criado um lote com este nome. Em branco, vale o nome de origem (${origem.nome}).`}
      </p>
    </>
  );
}

export function CartaoDeDestino(props: PropsCartaoDeDestino) {
  const { foto, origem, destino, modo, dia, numeroDoDestino, aoMudar } = props;
  const ocupados = lotesNoPasto(foto, destino.pastoId, origem.id);
  const juntando = ocupados.length > 0 && destino.escolha === 'juntar';
  return (
    <section
      aria-label={`Destino ${String(numeroDoDestino)}`}
      className="flex flex-col gap-3 border-2 border-foreground bg-card p-3"
    >
      <SeletorDoPasto {...props} />
      {modo === 'dividir' ? (
        <CampoDeCabecas
          rotulo={`Quantos vão para o destino ${String(numeroDoDestino)}`}
          valor={destino.quantidade}
          aoMudar={(quantidade) => {
            aoMudar({ quantidade });
          }}
        />
      ) : null}
      <AvisoDoPastoVedado foto={foto} pastoId={destino.pastoId} dia={dia} />
      {ocupados.length > 0 ? (
        <EscolhaNoPastoOcupado ocupados={ocupados} destino={destino} juntando={juntando} aoMudar={aoMudar} />
      ) : null}
      {modo === 'dividir' && destino.pastoId !== '' && !juntando ? (
        <NomeDoLoteNoDestino origem={origem} destino={destino} aoMudar={aoMudar} />
      ) : null}
    </section>
  );
}
