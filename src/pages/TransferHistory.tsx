import React, { useEffect, useState } from 'react';
import { TransferService } from '../services/transferService';
import type { Profile, Transferencia } from '../types';
import { MoveRight, Calendar, User, CheckCircle2, XCircle, Clock, ChevronDown, ChevronUp, Trash2, Undo2 } from 'lucide-react';

interface TransferHistoryProps {
  profile: Profile | null;
}

const TransferHistory: React.FC<TransferHistoryProps> = ({ profile }) => {
  const [transferencias, setTransferencias] = useState<Transferencia[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [undoingId, setUndoingId] = useState<string | null>(null);

  useEffect(() => {
    carregarTransferencias();
  }, []);

  const carregarTransferencias = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await TransferService.listarTransferencias();
      setTransferencias(data);
    } catch (err: any) {
      setError(err.message || 'Erro ao carregar transferências');
    } finally {
      setLoading(false);
    }
  };

  const formatarData = (dataISO: string) => {
    const data = new Date(dataISO);
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(data);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'concluida':
      case 'aprovada':
        return <CheckCircle2 size={20} style={{ color: 'var(--success)' }} />;
      case 'falha':
      case 'rejeitada':
        return <XCircle size={20} style={{ color: 'var(--error)' }} />;
      case 'pendente':
        return <Clock size={20} style={{ color: 'var(--warning)' }} />;
      case 'aguardando_aprovacao':
      case 'parcialmente_aprovada':
        return <Clock size={20} style={{ color: 'var(--accent-brown)' }} />;
      default:
        return <Clock size={20} style={{ color: 'var(--text-muted)' }} />;
    }
  };

  const getStatusLabel = (status: string, revertedAt?: string | null) => {
    if (revertedAt) return 'Desfeita';
    switch (status) {
      case 'concluida':
      case 'aprovada':
        return 'Aprovada';
      case 'falha':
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

  const getStatusColor = (status: string, revertedAt?: string | null) => {
    if (revertedAt) return 'var(--text-muted)';
    switch (status) {
      case 'concluida':
      case 'aprovada':
        return 'var(--success)';
      case 'falha':
      case 'rejeitada':
        return 'var(--error)';
      case 'pendente':
        return 'var(--warning)';
      case 'aguardando_aprovacao':
      case 'parcialmente_aprovada':
        return 'var(--accent-brown)';
      default:
        return 'var(--text-muted)';
    }
  };

  const podeDesfazer = (t: (typeof transferencias)[0]) =>
    profile?.role === 'admin' &&
    !t.reverted_at &&
    (t.status === 'concluida' || t.status === 'aprovada');

  const handleDesfazerTransferencia = async (id: string) => {
    if (profile?.role !== 'admin') return;

    const confirmar = window.confirm(
      'Desfazer esta transferência? Os animais voltarão ao pasto de origem e serão retirados dos pastos de destino. Esta ação só pode ser feita uma vez.'
    );
    if (!confirmar) return;

    try {
      setUndoingId(id);
      const res = await TransferService.desfazerTransferencia(id);
      if (!res.success) {
        window.alert(res.message || 'Não foi possível desfazer a transferência');
        return;
      }
      await carregarTransferencias();
      if (expandedId === id) {
        setExpandedId(null);
      }
    } catch (err: any) {
      window.alert(err?.message || 'Erro ao desfazer transferência');
    } finally {
      setUndoingId(null);
    }
  };

  const handleExcluirTransferencia = async (id: string) => {
    if (profile?.role !== 'admin') return;

    const confirmar = window.confirm('Tem certeza que deseja apagar esta transferência? Esta ação não pode ser desfeita.');
    if (!confirmar) return;

    try {
      setDeletingId(id);
      await TransferService.excluirTransferencia(id);
      setTransferencias(prev => prev.filter(t => t.id !== id));
      if (expandedId === id) {
        setExpandedId(null);
      }
    } catch (err: any) {
      window.alert(err?.message || 'Erro ao apagar transferência');
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return (
      <div style={{
        padding: '24px',
        maxWidth: '1200px',
        margin: '0 auto',
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '400px',
          color: 'var(--text-secondary)',
          fontSize: '0.95rem',
        }}>
          Carregando histórico...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{
        padding: '24px',
        maxWidth: '1200px',
        margin: '0 auto',
      }}>
        <div style={{
          background: 'var(--bg-secondary)',
          border: '1px solid var(--error)',
          borderRadius: '12px',
          padding: '20px',
          color: 'var(--error)',
          textAlign: 'center',
        }}>
          <XCircle size={32} style={{ marginBottom: '12px' }} />
          <p style={{ fontSize: '0.95rem', fontWeight: 600 }}>{error}</p>
          <button
            onClick={carregarTransferencias}
            style={{
              marginTop: '16px',
              padding: '8px 16px',
              background: 'var(--error)',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
              fontSize: '0.9rem',
              fontWeight: 600,
            }}
          >
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{
      padding: '24px',
      maxWidth: '1200px',
      margin: '0 auto',
    }}>
      {/* Header */}
      <div style={{
        marginBottom: '24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '16px',
      }}>
        <div>
          <h1 style={{
            fontSize: '1.75rem',
            fontWeight: 800,
            color: 'var(--text-primary)',
            marginBottom: '4px',
            fontFamily: 'var(--font-display)',
          }}>
            Histórico de Transferências
          </h1>
          <p style={{
            fontSize: '0.9rem',
            color: 'var(--text-secondary)',
          }}>
            {transferencias.length} {transferencias.length === 1 ? 'transferência registrada' : 'transferências registradas'}
          </p>
        </div>
        <button
          onClick={carregarTransferencias}
          style={{
            padding: '10px 20px',
            background: 'var(--accent)',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
            fontSize: '0.9rem',
            fontWeight: 600,
            transition: 'all 0.2s ease',
          }}
        >
          Atualizar
        </button>
      </div>

      {/* Lista de Transferências */}
      {transferencias.length === 0 ? (
        <div style={{
          background: 'var(--bg-secondary)',
          border: '1px solid var(--border)',
          borderRadius: '12px',
          padding: '40px 20px',
          textAlign: 'center',
          color: 'var(--text-secondary)',
        }}>
          <MoveRight size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
          <p style={{ fontSize: '1rem', fontWeight: 600 }}>
            Nenhuma transferência registrada
          </p>
          <p style={{ fontSize: '0.85rem', marginTop: '8px' }}>
            As transferências realizadas aparecerão aqui
          </p>
        </div>
      ) : (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}>
          {transferencias.map((transferencia) => {
            const isExpanded = expandedId === transferencia.id;

            return (
              <div
                key={transferencia.id}
                style={{
                  background: 'var(--white, var(--bg-secondary))',
                  border: `1px solid ${
                    isExpanded ? 'var(--primary-neon, var(--accent))' : 'var(--glass-border, var(--border))'
                  }`,
                  borderRadius: '16px',
                  overflow: 'hidden',
                  transition: 'all 0.2s ease',
                  boxShadow: isExpanded
                    ? '0 10px 28px rgba(12, 38, 24, 0.14)'
                    : '0 4px 12px rgba(12, 38, 24, 0.08)',
                }}
              >
                {/* Header da Transferência */}
                <div
                  onClick={() => setExpandedId(isExpanded ? null : transferencia.id)}
                  style={{
                    padding: '18px 22px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '16px',
                    transition: 'background 0.2s ease',
                    background: isExpanded
                      ? 'linear-gradient(135deg, rgba(118, 171, 61, 0.10) 0%, rgba(40, 59, 47, 0.04) 100%)'
                      : 'var(--white, var(--bg-primary))',
                  }}
                  onMouseEnter={(e) => {
                    if (isExpanded) return;
                    e.currentTarget.style.background =
                      'linear-gradient(135deg, rgba(118, 171, 61, 0.08) 0%, rgba(40, 59, 47, 0.03) 100%)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = isExpanded
                      ? 'linear-gradient(135deg, rgba(118, 171, 61, 0.10) 0%, rgba(40, 59, 47, 0.04) 100%)'
                      : 'var(--white, var(--bg-primary))';
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
                    {transferencia.reverted_at ? (
                      <Undo2 size={20} style={{ color: 'var(--text-muted)' }} />
                    ) : (
                      getStatusIcon(transferencia.status)
                    )}

                    <div style={{ flex: 1 }}>
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        flexWrap: 'wrap',
                        marginBottom: '4px',
                      }}>
                        <span style={{
                          fontSize: '0.95rem',
                          fontWeight: 700,
                          color: 'var(--text-primary)',
                        }}>
                          {transferencia.tipo === 'total' ? 'Transferência Total' : 'Transferência Parcial'}
                        </span>
                        <span style={{
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          color: getStatusColor(transferencia.status, transferencia.reverted_at),
                          textTransform: 'uppercase',
                          letterSpacing: '0.08em',
                          padding: '4px 10px',
                          background: `${getStatusColor(transferencia.status, transferencia.reverted_at)}15`,
                          border: `1px solid ${getStatusColor(transferencia.status, transferencia.reverted_at)}33`,
                          borderRadius: '999px',
                        }}>
                          {getStatusLabel(transferencia.status, transferencia.reverted_at)}
                        </span>
                      </div>

                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '16px',
                        flexWrap: 'wrap',
                        fontSize: '0.85rem',
                        color: 'var(--text-secondary)',
                      }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <Calendar size={14} />
                          {formatarData(transferencia.created_at)}
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <User size={14} />
                          {transferencia.usuario_nome}
                        </span>
                        <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                          {transferencia.quantidade_total} {transferencia.quantidade_total === 1 ? 'animal' : 'animais'}
                        </span>
                        <span style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          color: 'var(--accent)',
                          fontWeight: 600
                        }}>
                          {transferencia.retiro_origem_nome ? `${transferencia.retiro_origem_nome} (${transferencia.pasture_origem_nome})` : (transferencia.pasture_origem_nome || 'Origem')}
                          <MoveRight size={14} style={{ margin: '0 4px' }} />
                          {transferencia.retiro_destino_nome ? `${transferencia.retiro_destino_nome} (${transferencia.destinos.map(d => d.pasture_destino_nome).join(', ')})` : (transferencia.destinos.map(d => d.pasture_destino_nome).join(', ') || 'Destino')}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {profile?.role === 'admin' && podeDesfazer(transferencia) && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDesfazerTransferencia(transferencia.id);
                        }}
                        disabled={undoingId === transferencia.id}
                        title="Desfazer transferência (reverte lotes)"
                        style={{
                          width: '34px',
                          height: '34px',
                          borderRadius: '8px',
                          border: '1px solid var(--accent)',
                          background: undoingId === transferencia.id ? 'var(--bg-secondary)' : 'rgba(118, 171, 61, 0.12)',
                          color: 'var(--accent)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: undoingId === transferencia.id ? 'not-allowed' : 'pointer',
                          opacity: undoingId === transferencia.id ? 0.6 : 1,
                        }}
                      >
                        <Undo2 size={16} />
                      </button>
                    )}
                    {profile?.role === 'admin' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleExcluirTransferencia(transferencia.id);
                        }}
                        disabled={deletingId === transferencia.id}
                        title="Apagar registro do histórico"
                        style={{
                          width: '34px',
                          height: '34px',
                          borderRadius: '8px',
                          border: '1px solid var(--error)',
                          background: deletingId === transferencia.id ? 'var(--bg-secondary)' : 'var(--error)15',
                          color: 'var(--error)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: deletingId === transferencia.id ? 'not-allowed' : 'pointer',
                          opacity: deletingId === transferencia.id ? 0.6 : 1,
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                    {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                  </div>
                </div>

                {/* Detalhes Expandidos */}
                {isExpanded && (
                  <div style={{
                    padding: '0 22px 22px 22px',
                    borderTop: '1px solid var(--glass-border, var(--border))',
                    background: 'var(--bg-primary)',
                  }}>
                    <div style={{ paddingTop: '16px' }}>
                      {/* Origem */}
                      <div style={{ marginBottom: '16px' }}>
                        <h3 style={{
                          fontSize: '0.85rem',
                          fontWeight: 700,
                          color: 'var(--text-primary)',
                          marginBottom: '8px',
                          textTransform: 'uppercase',
                          letterSpacing: '0.05em',
                        }}>
                          Origem
                        </h3>
                        <div style={{
                          padding: '12px',
                          background: 'var(--bg-primary)',
                          borderRadius: '8px',
                          border: '1px solid var(--border)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                        }}>
                          <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <span style={{
                              fontSize: '0.9rem',
                              fontWeight: 600,
                              color: 'var(--text-primary)',
                            }}>
                              {transferencia.pasture_origem_nome || 'Pasto de Origem'}
                            </span>
                            {transferencia.retiro_origem_nome && (
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                Retiro: {transferencia.retiro_origem_nome}
                              </span>
                            )}
                          </div>
                          <span style={{
                            fontSize: '0.9rem',
                            fontWeight: 700,
                            color: 'var(--error)',
                          }}>
                            -{transferencia.quantidade_total} {transferencia.quantidade_total === 1 ? 'animal' : 'animais'}
                          </span>
                        </div>
                      </div>

                      {/* Destinos */}
                      <h3 style={{
                        fontSize: '0.85rem',
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                        marginBottom: '12px',
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                      }}>
                        Destinos ({transferencia.destinos.length})
                      </h3>

                      <div style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                      }}>
                        {transferencia.destinos.map((destino, index) => (
                          <div
                            key={index}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: '12px',
                              background: 'var(--bg-primary)',
                              borderRadius: '8px',
                              border: '1px solid var(--border)',
                            }}
                          >
                            <div style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '8px',
                            }}>
                              <MoveRight size={16} style={{ color: 'var(--accent)' }} />
                              <span style={{
                                fontSize: '0.9rem',
                                fontWeight: 600,
                                color: 'var(--text-primary)',
                              }}>
                                {destino.pasture_destino_nome}
                              </span>
                            </div>
                            <span style={{
                              fontSize: '0.9rem',
                              fontWeight: 700,
                              color: 'var(--success)',
                            }}>
                              +{destino.quantidade} {destino.quantidade === 1 ? 'animal' : 'animais'}
                            </span>
                          </div>
                        ))}
                      </div>

                      {transferencia.erro_mensagem && (
                        <div style={{
                          marginTop: '12px',
                          padding: '12px',
                          background: 'var(--error)15',
                          border: '1px solid var(--error)',
                          borderRadius: '8px',
                          color: 'var(--error)',
                          fontSize: '0.85rem',
                        }}>
                          <strong>Erro:</strong> {transferencia.erro_mensagem}
                        </div>
                      )}

                      {transferencia.reverted_at && (
                        <div style={{
                          marginTop: '12px',
                          padding: '12px',
                          background: 'var(--bg-secondary)',
                          borderRadius: '8px',
                          border: '1px dashed var(--border)',
                          fontSize: '0.85rem',
                          color: 'var(--text-secondary)',
                        }}>
                          <strong style={{ color: 'var(--text-primary)' }}>Transferência desfeita</strong>
                          {' '}por um administrador em {formatarData(transferencia.reverted_at)}. Contagens de lotes foram revertidas.
                        </div>
                      )}

                      {transferencia.synced_at && (
                        <div style={{
                          marginTop: '12px',
                          fontSize: '0.8rem',
                          color: 'var(--text-muted)',
                          textAlign: 'right',
                        }}>
                          Sincronizado em {formatarData(transferencia.synced_at)}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default TransferHistory;
