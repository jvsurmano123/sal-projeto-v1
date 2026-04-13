import React from 'react';
import { ShieldCheck, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import TransferApprovals from '../components/transfers/TransferApprovals';
import type { Profile } from '../types';

interface ApprovalsPageProps {
  profile: Profile | null;
}

const ApprovalsPage: React.FC<ApprovalsPageProps> = ({ profile }) => {
  const navigate = useNavigate();

  return (
    <div className="approvals-page-wrapper">
      <div className="bg-grafismo-m" />
      
      <div className="page-container">
        <header className="approvals-header">
          <button
            onClick={() => navigate(-1)}
            className="back-btn-modern"
            aria-label="Voltar"
          >
            <ArrowLeft size={20} />
          </button>
          
          <div className="header-text-group">
            <h1 className="header-title-modern">
              <div className="icon-badge-modern">
                <ShieldCheck size={24} />
              </div>
              Aprovações
            </h1>
            <p className="header-subtitle-modern">
              Gerencie pedidos de transferência entre seus retiros
            </p>
          </div>
        </header>
  
        <main className="approvals-content-modern">
          {profile ? (
            <TransferApprovals profile={profile} />
          ) : (
            <div className="loading-state-card">
              <div className="spinner-modern" />
              <p>Carregando perfil do usuário...</p>
            </div>
          )}
        </main>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        .approvals-page-wrapper {
          width: 100%;
          position: relative;
        }

        .page-container {
          max-width: 1400px; /* Alinhado com o padrão do App */
          margin: 0 auto;
          position: relative;
          z-index: 1;
        }

        .approvals-header {
          display: flex;
          align-items: center;
          gap: 24px;
          margin-bottom: 32px;
          animation: slideDownFade 0.6s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .back-btn-modern {
          background: var(--card-bg);
          border: 1px solid var(--glass-border);
          width: 44px;
          height: 44px;
          border-radius: 12px;
          cursor: pointer;
          color: var(--text-primary);
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.2s ease;
          flex-shrink: 0;
        }

        .back-btn-modern:hover {
          background: var(--primary-dark);
          color: white;
          transform: translateX(-4px);
        }

        .header-text-group {
          flex: 1;
        }

        .header-title-modern {
          display: flex;
          align-items: center;
          gap: 12px;
          font-size: 2rem;
          font-weight: 800;
          color: var(--text-primary);
          margin: 0;
          letter-spacing: -0.02em;
        }

        .icon-badge-modern {
          background: var(--primary-neon);
          color: white;
          width: 44px;
          height: 44px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 12px;
          box-shadow: 0 4px 12px rgba(118, 171, 61, 0.2);
        }

        .header-subtitle-modern {
          color: var(--text-secondary);
          margin: 6px 0 0 0;
          font-size: 1rem;
          font-weight: 500;
          line-height: 1.4;
          max-width: 600px;
        }

        .loading-state-card {
          background: var(--card-bg);
          border: 1px solid var(--glass-border);
          border-radius: 20px;
          padding: 60px;
          text-align: center;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 20px;
        }

        @keyframes slideDownFade {
          from { opacity: 0; transform: translateY(-10px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @media (max-width: 1024px) {
          .approvals-header {
            gap: 16px;
          }
          .header-title-modern {
            font-size: 1.5rem;
          }
          .header-subtitle-modern {
            font-size: 0.9rem;
          }
        }

        @media (max-width: 640px) {
          .approvals-header {
            flex-direction: column;
            align-items: flex-start;
            gap: 16px;
          }
          
          .back-btn-modern {
            width: 40px;
            height: 40px;
          }

          .header-title-modern {
            font-size: 1.25rem;
            gap: 8px;
          }

          .icon-badge-modern {
            width: 36px;
            height: 36px;
          }

          .icon-badge-modern svg {
            width: 18px;
            height: 18px;
          }
        }

      `}} />
    </div>
  );
};

export default ApprovalsPage;
