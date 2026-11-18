import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import {
  LayoutDashboard, Map as MapIcon, Tractor, Archive,
  ArrowRightLeft, ShieldCheck, Package, CircleUser, Settings,
  Warehouse, RefreshCw, History, Skull,
} from 'lucide-react';
import type { Profile, Breed, Lot, Pasture, Supplement } from '@/types';
import { CowIcon } from '@/components/icons/CowIcon';
import { BirthFormModal } from '@/features/herd/components/BirthFormModal';
import { DeathFormModal } from '@/features/mortality/components/DeathFormModal';
import { useBirths } from '@/features/herd/hooks/useBirths';
import { useMortality } from '@/features/mortality/hooks/useMortality';
import { lotesAtivos } from '@/entities/lots/arquivamento';
import { lotesParaEscrita } from '@/entities/lots/provisorio';
import { useTabelaLocal } from '@/hooks/useBancoLocal';
import { ordenarPorNome } from '@/lib/bancoLocal';
import { useEstadoDoCampo } from '@/features/herd/hooks/useEstadoDoCampo';
import { montarLotes, semEscopo } from '@/features/herd/utils/lotesLocais';
import { SemDadosDoCampo } from '@/components/SemDadosDoCampo';
import { CardProntoParaCampo } from '@/features/field/components/CardProntoParaCampo';
import { podeAcessar } from '@/features/auth/permissoes';

interface MobileHomeProps {
  profile: Profile | null;
}

interface MenuItem {
  to?: string;
  /** Rota cuja permissão (PAPEIS_POR_ROTA) decide quem vê o item; padrão: `to`. */
  rota?: string;
  icon: React.ElementType;
  label: string;
  desc: string;
  action?: () => void;
}

export const MobileHome: React.FC<MobileHomeProps> = ({ profile }) => {
  const navigate = useNavigate();
  const firstName = profile?.full_name?.split(' ')[0] || 'Usuário';

  const [isBirthModalOpen, setIsBirthModalOpen] = useState(false);
  const [isDeathModalOpen, setIsDeathModalOpen] = useState(false);

  const { loading: birthsLoading, registerBirth } = useBirths(profile);
  const { isSubmitting: isDeathSubmitting, registerDeath } = useMortality({ profile });

  // Lotes, pastos e raças vêm do banco local (pacote de campo): os modais de
  // nascimento e morte abrem com dados mesmo offline.
  const { escopo, semDadosLocais, recarregar } = useEstadoDoCampo(profile);
  const { linhas: lotesLocais } = useTabelaLocal('lots', escopo);
  const { linhas: pastosLocais } = useTabelaLocal('pastures', escopo);
  const { linhas: suplementosLocais } = useTabelaLocal('supplements', escopo);
  const { linhas: racasLocais } = useTabelaLocal('breeds', escopo);

  const pastures = useMemo(
    () => ordenarPorNome(pastosLocais.map((p) => ({ id: p.id, name: p.name }))),
    [pastosLocais],
  );
  const lots = useMemo(
    () =>
      montarLotes(
        lotesLocais.map((l) => semEscopo(l) as Lot),
        pastosLocais.map((p) => semEscopo(p) as Pasture),
        suplementosLocais.map((s) => semEscopo(s) as Supplement),
      ),
    [lotesLocais, pastosLocais, suplementosLocais],
  );
  const breeds = useMemo<Breed[]>(
    () => ordenarPorNome(racasLocais.map((r) => semEscopo(r) as Breed)),
    [racasLocais],
  );

  const ITEMS: MenuItem[] = [
    { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard', desc: 'Indicadores e gráficos' },
    { to: '/pastos', icon: MapIcon, label: 'Pastos', desc: 'Mapa e gestão' },
    { to: '/rebanho', icon: CowIcon, label: 'Rebanho', desc: 'Lotes e nascimentos' },
    { to: '/transferencia', icon: ArrowRightLeft, label: 'Transferir', desc: 'Movimentação' },
    { to: '/campo', icon: Tractor, label: 'Modo Campo', desc: 'Suplementação' },
    { to: '/confinamento', icon: Warehouse, label: 'Confinamento', desc: 'Desempenho e custos' },
    { to: '/reposicao', icon: RefreshCw, label: 'Reposição', desc: 'Compra de animais' },
    { to: '/historico', icon: Archive, label: 'Histórico', desc: 'Relatórios' },
    { to: '/transferencias', icon: History, label: 'Transferências', desc: 'Histórico' },
    { to: '/suplementos', icon: Package, label: 'Suplementos', desc: 'Fábrica e estoque' },
    { to: '/aprovacoes', icon: ShieldCheck, label: 'Aprovações', desc: 'Transferências pendentes' },
    { to: '/usuarios', icon: CircleUser, label: 'Equipe', desc: 'Usuários' },
    { to: '/configuracoes', icon: Settings, label: 'Config.', desc: 'Ajustes do sistema' },
    { icon: CowIcon, label: 'Nascimento', desc: 'Registrar bezerro', rota: '/rebanho', action: () => setIsBirthModalOpen(true) },
    { icon: Skull, label: 'Morte', desc: 'Registrar baixa', rota: '/rebanho', action: () => setIsDeathModalOpen(true) },
  ];

  // Mesma tabela do guard de rotas: nascimento e morte seguem a permissão de /rebanho.
  const visibleItems = ITEMS.filter((item) => {
    const rota = item.rota ?? item.to;
    return !!rota && podeAcessar(rota, profile?.role);
  });

  return (
    <div className="min-h-screen bg-background pb-2">
      {/* Header */}
      <div className="px-4 pt-6 pb-5 border-b border-border mb-5">
        <h1 className="text-2xl font-black uppercase tracking-widest text-foreground">
          MÁXIMA
        </h1>
        <p className="text-xs font-semibold text-muted-foreground mt-1">
          Olá, {firstName}
        </p>
      </div>

      {/* Sem pacote no aparelho: o aviso de "sem dados" já diz o que fazer. Com
          pacote: o card compacto de "Pronto para o campo" (status + idade + detalhes). */}
      {semDadosLocais ? (
        <div className="px-4 mb-5">
          <SemDadosDoCampo compacto onTentarDeNovo={() => { void recarregar(); }} />
        </div>
      ) : (
        <div className="px-4 mb-5 empty:hidden">
          <CardProntoParaCampo profile={profile} />
        </div>
      )}

      {/* Module Grid */}
      <div className="px-4">
        <div className="grid grid-cols-2 gap-3">
          {visibleItems.map((item) => (
            <button
              key={item.label}
              onClick={() => item.action ? item.action() : navigate(item.to!)}
              className="w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
            >
              <Card className="border-border bg-card hover:border-signal/50 hover:shadow-sm transition-all duration-200 active:scale-[0.97] cursor-pointer rounded-none">
                <CardContent className="flex flex-col items-center justify-center gap-3 p-5 min-h-[130px]">
                  <div className="flex items-center justify-center w-14 h-14 bg-secondary border border-border rounded-none">
                    <item.icon size={28} className="text-foreground" strokeWidth={1.5} />
                  </div>
                  <div className="text-center">
                    <span className="block text-sm font-bold text-foreground leading-tight">
                      {item.label}
                    </span>
                    <span className="block text-[0.55rem] font-semibold text-muted-foreground mt-0.5 uppercase tracking-wider">
                      {item.desc}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </button>
          ))}
        </div>
      </div>

      {/* Birth Form Modal */}
      <BirthFormModal
        isOpen={isBirthModalOpen}
        onClose={() => setIsBirthModalOpen(false)}
        onSubmit={registerBirth}
        pastures={pastures}
        breeds={breeds}
        isSubmitting={birthsLoading}
      />

      {/* Death Form Modal */}
      <DeathFormModal
        isOpen={isDeathModalOpen}
        onClose={() => setIsDeathModalOpen(false)}
        lots={lotesParaEscrita(lotesAtivos(lots))}
        onRegister={registerDeath}
        isSubmitting={isDeathSubmitting}
      />
    </div>
  );
};

export default MobileHome;
