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
            <ArrowLeft size={22} />
          </button>
          
          <div className="header-text-group">
            <h1 className="header-title-modern">
              <div className="icon-badge-modern">
                <ShieldCheck size={28} />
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
          min-height: 100vh;
          padding: var(--padding-page-mobile);
          background: var(--main-bg);
          position: relative;
          overflow: hidden;
        }

        @media (min-width: 768px) {
          .approvals-page-wrapper {
            padding: var(--padding-page-desktop);
          }
        }

        .page-container {
          max-width: 1000px;
          margin: 0 auto;
          position: relative;
          z-index: 1;
        }

        .approvals-header {
          display: flex;
          align-items: flex-start;
          gap: 20px;
          margin-bottom: 40px;
          animation: slideDownFade 0.6s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .back-btn-modern {
          background: var(--card-bg);
          border: 1px solid var(--glass-border);
          padding: 12px;
          border-radius: 14px;
          cursor: pointer;
          color: var(--text-primary);
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.2s ease;
          box-shadow: 0 4px 12px rgba(0,0,0,0.05);
        }

        .back-btn-modern:hover {
          transform: translateX(-4px);
          background: var(--primary-dark);
          color: white;
        }

        .header-title-modern {
          display: flex;
          align-items: center;
          gap: 16px;
          font-size: 2.25rem;
          font-weight: 900;
          color: var(--text-primary);
          margin: 0;
          letter-spacing: -0.03em;
        }

        .icon-badge-modern {
          background: var(--primary-neon);
          color: white;
          width: 52px;
          height: 52px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 16px;
          box-shadow: 0 8px 16px rgba(118, 171, 61, 0.25);
        }

        .header-subtitle-modern {
          color: var(--text-secondary);
          margin-top: 6px;
          font-size: 1.1rem;
          font-weight: 500;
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
          color: var(--text-secondary);
        }

        .spinner-modern {
          width: 40px;
          height: 40px;
          border: 3px solid var(--glass-border);
          border-top-color: var(--primary-neon);
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        @keyframes slideDownFade {
          from { opacity: 0; transform: translateY(-20px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @media (max-width: 640px) {
          .header-title-modern {
            font-size: 1.75rem;
          }
          .icon-badge-modern {
            width: 44px;
            height: 44px;
          }
          .icon-badge-modern svg {
            width: 22px;
            height: 22px;
          }
        }
      `}} />
    </div>
  );
};

export default ApprovalsPage;
