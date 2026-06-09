import React, { useState } from 'react';
import { toast } from 'sonner';
import { Skeleton } from '@/components/ui/skeleton';
import { SupplementForm } from './SupplementForm';
import { SupplementCard } from './SupplementCard';
import { useSupplements } from '../hooks/useSupplements';
import { supplementsService } from '../services/supplementsService';
import type { Profile } from '@/types';

interface SupplementsPageProps {
  profile: Profile | null;
}

export const SupplementsPage: React.FC<SupplementsPageProps> = ({ profile }) => {
  const [newName, setNewName] = useState('');
  const [newConsumption, setNewConsumption] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: supplements, loading: supplementsLoading, refresh: refreshSupplements } = useSupplements(profile);

  const loading = supplementsLoading || isSubmitting;

  const handleCreate = async () => {
    if (!newName || !newConsumption || !profile?.farm_id) return;
    setIsSubmitting(true);
    try {
      await supplementsService.create(profile.farm_id, newName, parseFloat(newConsumption));
      setNewName('');
      setNewConsumption('');
      toast.success('Suplemento configurado com sucesso!');
      await refreshSupplements();
    } catch (error: any) {
      toast.error('Erro ao criar suplemento: ' + error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setIsSubmitting(true);
    try {
      await supplementsService.delete(id);
      toast.info('Suplemento removido do catálogo.');
      await refreshSupplements();
    } catch (error: any) {
      toast.error('Erro ao excluir: ' + error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading && supplements.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#080706]">
        <div className="flex flex-col items-center gap-4">
          <Skeleton className="w-8 h-8 rounded-full bg-[#1c1a16]" />
          <span className="text-[#fafafa] font-bold">Catalogando nutrição...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="reveal">
      <header className="page-header mb-8">
        <div className="header-main">
          <h1 className="page-title">Nutrição</h1>
          <p className="page-subtitle">Ecossistema de produtos e metas estratégicas para alta produtividade.</p>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SupplementForm
          newName={newName}
          setNewName={setNewName}
          newConsumption={newConsumption}
          setNewConsumption={setNewConsumption}
          onCreate={handleCreate}
          isSubmitting={isSubmitting}
        />

        <div className="bg-[#13110e] border border-[#ffffff29] rounded-[24px] p-6">
          <div className="flex items-center gap-2 mb-6 pb-6 border-b border-[#ffffff29]">
            <h3 className="text-[0.75rem] font-extrabold uppercase tracking-[1.5px] text-[#c8c7c2] flex items-center gap-2">
              <span className="inline-block">Portfólio Nutricional Ativo</span>
            </h3>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
            {supplements.map((s) => (
              <SupplementCard
                key={s.id}
                supplement={s}
                onDelete={handleDelete}
                isSubmitting={isSubmitting}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
