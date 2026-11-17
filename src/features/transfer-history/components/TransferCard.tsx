import React from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  MoveRight,
  Calendar,
  User,
  CheckCircle2,
  XCircle,
  Clock,
  ChevronDown,
  ChevronUp,
  Trash2,
  Undo2,
} from 'lucide-react';
import type { Transferencia, TransferenciaDestinoAcao } from '@/types';

/** Rótulo da ação registrada pelo servidor em cada destino (registros antigos não têm). */
const ACAO_DESTINO_LABEL: Record<TransferenciaDestinoAcao, string> = {
  somado: 'Somado ao lote existente',
  criado: 'Lote novo criado',
  movido: 'Lote movido',
};

interface TransferCardProps {
  transferencia: Transferencia;
  onExpand: () => void;
  isExpanded: boolean;
  onDelete: () => void;
  onUndo: () => void;
  isDeleting: boolean;
  isUndoing: boolean;
  profileRole?: string;
  formatarData: (dataISO: string) => string;
}

const getStatusIcon = (status: string) => {
  switch (status) {
    case 'concluida':
    case 'aprovada':
      return <CheckCircle2 size={20} className="text-signal" />;
    case 'falha':
    case 'rejeitada':
      return <XCircle size={20} className="text-destructive" />;
    case 'pendente':
      return <Clock size={20} className="text-muted-foreground" />;
    case 'aguardando_aprovacao':
    case 'parcialmente_aprovada':
      return <Clock size={20} className="text-muted-foreground" />;
    default:
      return <Clock size={20} className="text-muted-foreground" />;
  }
};

const getStatusLabel = (status: string, revertedAt?: string | null) => {
  if (revertedAt) return 'Desfeita';
  switch (status) {
    case 'concluida':
      return 'Concluída';
    case 'aprovada':
      return 'Aprovada';
    case 'falha':
      return 'Falhou';
    case 'rejeitada':
      return 'Rejeitada';
    case 'pendente':
      return 'Pendente';
    case 'aguardando_aprovacao':
      return 'Aguardando Aprovação';
    case 'parcialmente_aprovada':
      return 'Parcialmente Aprovada';
    default:
      return status;
  }
};

const getStatusVariant = (
  status: string,
  revertedAt?: string | null
): 'default' | 'destructive' | 'secondary' | 'outline' => {
  if (revertedAt) return 'secondary';
  switch (status) {
    case 'concluida':
    case 'aprovada':
      return 'default';
    case 'falha':
    case 'rejeitada':
      return 'destructive';
    case 'pendente':
      return 'outline';
    default:
      return 'secondary';
  }
};

export const TransferCard: React.FC<TransferCardProps> = ({
  transferencia,
  onExpand,
  isExpanded,
  onDelete,
  onUndo,
  isDeleting,
  isUndoing,
  profileRole,
  formatarData,
}) => {
  const destinos = transferencia.destinos ?? [];
  const nomesDestinos = destinos.map((d) => d.pasture_destino_nome).join(', ');
  const podeDesfazer =
    profileRole === 'admin' &&
    !transferencia.reverted_at &&
    (transferencia.status === 'concluida' ||
      transferencia.status === 'aprovada');

  return (
    <Card
      className={`overflow-hidden transition-all ${
        isExpanded ? 'ring-1 ring-signal' : ''
      }`}
    >
      {/* Header clicável */}
      <div
        className={`flex items-center justify-between gap-4 p-4 cursor-pointer transition-colors hover:bg-accent/30 ${
          isExpanded ? 'bg-accent/10' : ''
        }`}
        onClick={onExpand}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onExpand();
          }
        }}
      >
        <div className="flex items-center gap-3 flex-1 min-w-0">
          {transferencia.reverted_at ? (
            <Undo2 size={20} className="text-muted-foreground shrink-0" />
          ) : (
            <span className="shrink-0">{getStatusIcon(transferencia.status)}</span>
          )}

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap mb-1">
              <span className="text-sm font-bold text-foreground">
                {transferencia.tipo === 'total'
                  ? 'Transferência Total'
                  : 'Transferência Parcial'}
              </span>
              <Badge
                variant={getStatusVariant(
                  transferencia.status,
                  transferencia.reverted_at
                )}
                className="text-[0.65rem] uppercase tracking-wider"
              >
                {getStatusLabel(
                  transferencia.status,
                  transferencia.reverted_at
                )}
              </Badge>
            </div>

            <div className="flex items-center gap-4 flex-wrap text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Calendar size={12} />
                {formatarData(transferencia.created_at)}
              </span>
              <span className="flex items-center gap-1.5">
                <User size={12} />
                {transferencia.usuario_nome}
              </span>
              <span className="font-semibold text-foreground">
                {transferencia.quantidade_total}{' '}
                {transferencia.quantidade_total === 1 ? 'animal' : 'animais'}
              </span>
              <span
                className={`flex items-center gap-1.5 font-semibold text-signal`}
              >
                {transferencia.retiro_origem_nome
                  ? `${transferencia.retiro_origem_nome} (${transferencia.pasture_origem_nome})`
                  : transferencia.pasture_origem_nome || 'Origem'}
                <MoveRight size={12} />
                {transferencia.retiro_destino_nome
                  ? nomesDestinos
                    ? `${transferencia.retiro_destino_nome} (${nomesDestinos})`
                    : transferencia.retiro_destino_nome
                  : nomesDestinos || 'Destino'}
              </span>
              {transferencia.lote_origem_nome && (
                <span className="font-semibold text-foreground">
                  Lote {transferencia.lote_origem_nome}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {profileRole === 'admin' && podeDesfazer && (
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 border-signal text-signal"
              onClick={(e) => {
                e.stopPropagation();
                onUndo();
              }}
              disabled={isUndoing}
              title="Desfazer transferência (reverte lotes)"
            >
              <Undo2 size={16} />
            </Button>
          )}
          {profileRole === 'admin' && (
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 border-destructive text-destructive"
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              disabled={isDeleting}
              title="Apagar registro do histórico"
            >
              <Trash2 size={16} />
            </Button>
          )}
          {isExpanded ? (
            <ChevronUp size={20} />
          ) : (
            <ChevronDown size={20} />
          )}
        </div>
      </div>

      {/* Detalhes expandidos */}
      {isExpanded && (
        <div className="px-4 pb-4 border-t">
          <div className="pt-4 space-y-4">
            {/* Origem */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider mb-2">
                Origem
              </h3>
              <div className="flex justify-between items-center p-3 border rounded-lg bg-muted/30">
                <div className="flex flex-col">
                  <span className="text-sm font-semibold">
                    {transferencia.pasture_origem_nome || 'Pasto de Origem'}
                  </span>
                  {transferencia.retiro_origem_nome && (
                    <span className="text-xs text-muted-foreground">
                      Retiro: {transferencia.retiro_origem_nome}
                    </span>
                  )}
                  {transferencia.lote_origem_nome && (
                    <span className="text-xs text-muted-foreground">
                      Lote: <strong className="text-foreground">{transferencia.lote_origem_nome}</strong>
                    </span>
                  )}
                  {transferencia.lote_origem_arquivado && (
                    <span className="text-xs text-muted-foreground">
                      O lote de origem ficou sem animais e foi arquivado.
                    </span>
                  )}
                </div>
                <span className="text-sm font-bold text-destructive">
                  -{transferencia.quantidade_total}{' '}
                  {transferencia.quantidade_total === 1 ? 'animal' : 'animais'}
                </span>
              </div>
            </div>

            {/* Destinos */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider mb-2">
                Destinos ({destinos.length})
              </h3>
              <div className="space-y-2">
                {destinos.length === 0 && (
                  <p className="text-xs text-muted-foreground m-0">
                    {transferencia.retiro_destino_nome
                      ? 'Os pastos de destino são definidos na aprovação.'
                      : 'Sem destinos registrados.'}
                  </p>
                )}
                {destinos.map((destino, index) => (
                  <div
                    key={index}
                    className="flex justify-between items-center gap-3 p-3 border rounded-none bg-muted/30"
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <MoveRight
                        size={16}
                        className="text-signal shrink-0 mt-0.5"
                      />
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm font-semibold">
                          {destino.pasture_destino_nome}
                        </span>
                        {destino.lote_destino_nome && (
                          <span className="text-xs text-muted-foreground">
                            Lote: <strong className="text-foreground">{destino.lote_destino_nome}</strong>
                          </span>
                        )}
                        {destino.acao && ACAO_DESTINO_LABEL[destino.acao] && (
                          <span className="text-xs text-muted-foreground">
                            {ACAO_DESTINO_LABEL[destino.acao]}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="text-sm font-bold text-signal shrink-0">
                      +{destino.quantidade}{' '}
                      {destino.quantidade === 1 ? 'animal' : 'animais'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Mensagem de erro */}
            {transferencia.erro_mensagem && (
              <div className="p-3 border border-destructive rounded-lg bg-destructive/10 text-destructive text-sm">
                <strong>Erro:</strong> {transferencia.erro_mensagem}
              </div>
            )}

            {/* Revertida */}
            {transferencia.reverted_at && (
              <div className="p-3 border border-dashed rounded-lg bg-muted/30 text-sm text-muted-foreground">
                <strong className="text-foreground">
                  Transferência desfeita
                </strong>{' '}
                por um administrador em{' '}
                {formatarData(transferencia.reverted_at)}. Contagens de lotes
                foram revertidas.
              </div>
            )}

            {/* Sincronizado */}
            {transferencia.synced_at && (
              <p className="text-xs text-muted-foreground text-right">
                Sincronizado em {formatarData(transferencia.synced_at)}
              </p>
            )}
          </div>
        </div>
      )}
    </Card>
  );
};
