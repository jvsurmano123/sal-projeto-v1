import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { RoleBadge, roleLabels, roleColors } from './RoleBadge';
import { RetiroManager } from './RetiroManager';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import { UserCircle, Trash2 } from 'lucide-react';
import type { Profile } from '@/types';

interface TeamCardProps {
  member: Profile;
  currentUserId: string | undefined;
  profile: Profile | null;
  retiros: any[];
  onRoleUpdate: (userId: string, role: Profile['role']) => void;
  onRemoveMember: (userId: string, userName: string) => void;
  onAddRetiro: (profileId: string, retiroId: string) => void;
  onRemoveRetiro: (id: string) => void;
  isSubmitting: boolean;
}

export const TeamCard: React.FC<TeamCardProps> = ({
  member, currentUserId, profile, retiros,
  onRoleUpdate, onRemoveMember, onAddRetiro, onRemoveRetiro, isSubmitting
}) => {
  return (
    <Card className="bg-[#13110e] border border-[#ffffff29] rounded-[16px] overflow-hidden">
      <CardContent className="p-4 space-y-4">
        {/* Colaborador */}
        <div className="space-y-1">
          <p className="text-[0.65rem] font-extrabold text-[#c8c7c2] uppercase tracking-[0.06em] mb-2.5">
            Colaborador
          </p>
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-[#e8e2d3] border border-[#ffffff29] flex items-center justify-center shrink-0">
              <UserCircle size={24} className="text-[#13110e]" />
            </div>
            <div>
              <p className="font-extrabold text-[#fafafa] text-base">
                {member.full_name} {member.id === currentUserId ? '(Você)' : ''}
              </p>
              <p className="text-[0.75rem] text-[#9a9994] font-semibold">
                {new Date(member.created_at).toLocaleDateString('pt-BR')}
              </p>
            </div>
          </div>
        </div>

        {/* Cargo */}
        <div className="space-y-1">
          <p className="text-[0.65rem] font-extrabold text-[#c8c7c2] uppercase tracking-[0.06em] mb-2.5">
            Cargo e acesso
          </p>
          {member.id === currentUserId ? (
            <RoleBadge role={member.role} isCurrentUser />
          ) : (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="w-full h-[44px] text-[0.85rem] font-bold text-[#fafafa] bg-[#13110e] border border-[#ffffff29] hover:bg-[#1c1a16] rounded-[12px]">
                  <RoleBadge role={member.role} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="bg-[#13110e] border border-[#ffffff29] rounded-[12px]">
                {Object.entries(roleLabels).map(([val, label]) => (
                  <DropdownMenuItem
                    key={val}
                    className="text-[#fafafa] hover:bg-[#1c1a16] cursor-pointer"
                    onClick={() => onRoleUpdate(member.id, val as Profile['role'])}
                  >
                    <div className="w-2 h-2 rounded-full mr-2" style={{ backgroundColor: roleColors[val] }} />
                    {label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {member.role === 'foreman' && (
            <RetiroManager
              memberId={member.id}
              retiroCapatazes={(member as any).retiro_capatazes}
              retiros={retiros}
              isAdmin={profile?.role === 'admin'}
              onAddRetiro={onAddRetiro}
              onRemoveRetiro={onRemoveRetiro}
            />
          )}
        </div>

        {/* Status */}
        <div className="space-y-1">
          <p className="text-[0.65rem] font-extrabold text-[#c8c7c2] uppercase tracking-[0.06em] mb-2.5">
            Status
          </p>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-[#c9e265]" />
            <span className="text-[0.75rem] text-[#c9e265] font-extrabold">ATIVO</span>
          </div>
        </div>

        {/* Gerenciar */}
        {member.id !== currentUserId && (
          <div className="flex justify-end pt-2 border-t border-[#ffffff29]">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-[#f9423d] hover:bg-[rgba(249,66,61,0.12)] rounded-lg"
                  title="Remover da fazenda"
                >
                  <Trash2 size={18} />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent className="bg-[#13110e] border border-[#ffffff29] rounded-[24px]">
                <AlertDialogHeader>
                  <AlertDialogTitle className="text-[#fafafa] text-lg font-bold">
                    Remover colaborador?
                  </AlertDialogTitle>
                  <AlertDialogDescription className="text-[#9a9994]">
                    Deseja realmente remover <strong>{member.full_name}</strong> da equipe?
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel className="bg-transparent border border-[#ffffff29] text-[#fafafa] rounded-[9999px] hover:bg-[#1c1a16]">
                    Cancelar
                  </AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => onRemoveMember(member.id, member.full_name)}
                    disabled={isSubmitting}
                    className="bg-[#f9423d] text-white rounded-[9999px] hover:bg-[#d32f2f]"
                  >
                    {isSubmitting ? 'Removendo...' : 'Remover'}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
