import type { PacoteDoCampo, TransferenciaPendente } from '@central/dominio';
import { cn } from '@central/ui';
import { CircleCheck, TriangleAlert } from 'lucide-react';
import { numero } from '../../../componentes/formatos.ts';
import { NumeroDoCampo } from '../../../componentes/NumeroDoCampo.tsx';
import { dataCurta, nomeDoPasto } from '../../rebanho/apoioDoRebanho.ts';
import { useAprovacaoDaAlocacao } from './apoioDaAprovacao.ts';

const FOCO = 'focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground';

function nomeDoRetiroDaOrigem(foto: PacoteDoCampo, pastoId: string | null): string {
  const pasto = foto.pastos.find(({ id }) => id === pastoId);
  return foto.retiros.find(({ id }) => id === pasto?.retiroId)?.nome ?? nomeDoPasto(foto, pastoId);
}

export function CabecalhoDaChegada({
  pendente,
  foto,
}: {
  readonly pendente: TransferenciaPendente;
  readonly foto: PacoteDoCampo;
}) {
  const lote = foto.lotes.find(({ id }) => id === pendente.loteId);
  const evento = foto.eventos.find(({ id }) => id === pendente.eventoId);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[17px] leading-5.5 font-semibold">
          {`${lote?.nome ?? 'Lote'} · ${numero(pendente.cabecas)} cab`}
        </span>
        <span className="rounded-[3px] bg-status-info-soft px-2 py-0.5 text-base font-semibold text-status-info">
          Aguardando
        </span>
      </div>
      <p className="text-base leading-5">
        {`Vem do ${nomeDoRetiroDaOrigem(foto, pendente.pastoDeOrigemId)} · pedido em ${dataCurta(evento?.diaFato ?? '')}`}
      </p>
    </div>
  );
}

function ListaDePastos({
  pastos,
  quantidades,
  aoMudar,
}: {
  readonly pastos: ReturnType<typeof useAprovacaoDaAlocacao>['pastos'];
  readonly quantidades: ReturnType<typeof useAprovacaoDaAlocacao>['quantidades'];
  readonly aoMudar: (quantidades: ReturnType<typeof useAprovacaoDaAlocacao>['quantidades']) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      {pastos.map((pasto) => (
        <div key={pasto.id} className="flex items-end gap-2 border-2 border-foreground bg-card p-3">
          <div className="flex min-w-0 grow flex-col">
            <span className="text-base leading-5 font-semibold">{pasto.nome}</span>
            <span className="text-base leading-5">
              {pasto.areaHa === null ? 'sem área' : `${numero(pasto.areaHa)} ha`}
            </span>
          </div>
          <div className="w-24 shrink-0">
            <NumeroDoCampo
              rotulo="Cabeças"
              unidade="cab"
              inputMode="numeric"
              valor={quantidades[pasto.id] ?? ''}
              placeholder="0"
              aoMudar={(texto) => {
                aoMudar({ ...quantidades, [pasto.id]: texto });
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function AvisoDaSoma({ falta, total }: { readonly falta: number; readonly total: number }) {
  if (falta === 0) return null;
  return (
    <div className="flex items-start gap-2 border-l-3 border-status-danger bg-status-danger-soft p-3">
      <TriangleAlert aria-hidden="true" size={20} className="mt-0.5 shrink-0 text-status-danger" />
      <p className="text-base leading-5">
        {falta > 0
          ? `A soma deve ser ${numero(total)}. Faltam ${numero(falta)} animais.`
          : `A soma passa de ${numero(total)}. Sobram ${numero(-falta)} animais.`}
      </p>
    </div>
  );
}

function BotoesDaDecisao({
  estado,
  situacao,
  falta,
  motivo,
  aoRejeitar,
  aoAprovar,
}: {
  readonly estado: 'enviando' | 'pronto';
  readonly situacao: 'fecha' | 'falta';
  readonly falta: number;
  readonly motivo: string;
  readonly aoRejeitar: () => void;
  readonly aoAprovar: () => void;
}) {
  return (
    <div className="flex gap-2">
      <button
        type="button"
        disabled={estado === 'enviando' || motivo.trim() === ''}
        onClick={aoRejeitar}
        className={cn(
          'flex h-16 w-28 shrink-0 items-center justify-center border-2 border-destructive text-base font-semibold text-destructive disabled:opacity-50',
          FOCO,
        )}
      >
        Rejeitar
      </button>
      <button
        type="button"
        disabled={estado === 'enviando' || situacao === 'falta'}
        onClick={aoAprovar}
        className={cn(
          'flex h-16 grow flex-col items-center justify-center gap-0.5 bg-primary text-base font-semibold text-primary-foreground active:bg-success disabled:border-2 disabled:border-dashed disabled:border-input disabled:bg-secondary disabled:text-foreground',
          FOCO,
        )}
      >
        <span className="flex items-center gap-2">
          <CircleCheck aria-hidden="true" size={20} />
          Aprovar e alocar
        </span>
        {situacao === 'fecha' ? null : (
          <span className="text-base leading-5 font-normal">{`faltam ${numero(Math.max(falta, 0))}`}</span>
        )}
      </button>
    </div>
  );
}

export function FormularioDaAlocacao({
  pendente,
  aoVoltar,
}: {
  readonly pendente: TransferenciaPendente;
  readonly aoVoltar: () => void;
}) {
  const controle = useAprovacaoDaAlocacao(pendente);
  const falta = pendente.cabecas - controle.soma;
  return (
    <div className="flex flex-col gap-4">
      <div className="border-t-3 border-status-info bg-card p-3.5">
        <CabecalhoDaChegada pendente={pendente} foto={controle.foto} />
      </div>
      <h2 className="text-base leading-5 font-semibold">Em quais pastos vão ficar?</h2>
      <ListaDePastos pastos={controle.pastos} quantidades={controle.quantidades} aoMudar={controle.setQuantidades} />
      <AvisoDaSoma falta={falta} total={pendente.cabecas} />
      <label className="flex flex-col gap-1.5">
        <span className="text-base leading-5 font-semibold">Se for rejeitar, diga o motivo</span>
        <textarea
          rows={2}
          value={controle.motivo}
          onChange={({ target }) => {
            controle.setMotivo(target.value);
          }}
          placeholder="Descreva o motivo da rejeição…"
          className="min-h-14 resize-none border-2 border-input bg-card px-3.5 py-3 text-base leading-5 placeholder:text-muted-foreground focus-visible:border-foreground focus-visible:outline-none"
        />
      </label>
      <p className="text-base leading-5">
        O motivo aparece para quem lançou, no campo. Não escreva valores em R$ nem dados pessoais.
      </p>
      {controle.erro === null ? null : (
        <p role="alert" className="text-base font-medium text-destructive">
          {controle.erro}
        </p>
      )}
      <BotoesDaDecisao
        estado={controle.enviando ? 'enviando' : 'pronto'}
        situacao={falta === 0 ? 'fecha' : 'falta'}
        falta={falta}
        motivo={controle.motivo}
        aoRejeitar={() => void controle.decidir('rejeitado')}
        aoAprovar={() => void controle.decidir('aprovado')}
      />
      <button type="button" onClick={aoVoltar} className={cn('text-base font-semibold text-primary', FOCO)}>
        Voltar para a lista
      </button>
    </div>
  );
}
