import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import { Map, Plus, X } from 'lucide-react';

interface RetiroManagerProps {
  memberId: string;
  retiroCapatazes: any[];
  retiros: any[];
  isAdmin: boolean;
  onAddRetiro: (profileId: string, retiroId: string) => void;
  onRemoveRetiro: (id: string) => void;
}

export const RetiroManager: React.FC<RetiroManagerProps> = ({
  memberId, retiroCapatazes, retiros, isAdmin, onAddRetiro, onRemoveRetiro
}) => {
  const [managing, setManaging] = useState(false);
  const availableRetiros = retiros.filter(
    r => !retiroCapatazes?.some((rc: any) => rc.retiro_id === r.id)
  );

  return (
    <div className="mt-3 space-y-2">
      <div className="flex flex-wrap gap-2">
        {retiroCapatazes?.map((rc: any) => (
          <div
            key={rc.retiro_id}
            className="flex items-center gap-2 px-2.5 py-2 rounded-[10px] bg-[#e8e2d3] border border-[#ffffff29] text-[0.75rem] font-bold text-[#5d4037] flex-1 min-w-[200px]"
          >
            <Map size={12} className="shrink-0" />
            <span className="flex-1 min-w-0 break-words">{rc.retiros?.name}</span>
            {isAdmin && (
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0 w-8 h-8 rounded-[10px] text-[#f9423d] hover:bg-[rgba(249,66,61,0.1)]"
                onClick={() => onRemoveRetiro(rc.id)}
                aria-label="Remover vínculo com retiro"
              >
                <X size={16} strokeWidth={2.25} />
              </Button>
            )}
          </div>
        ))}
      </div>

      {isAdmin && (
        managing ? (
          <div className="flex flex-wrap gap-2 items-center">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  className="flex-1 min-w-[200px] h-[44px] text-[0.8rem] border border-[#ffffff29] bg-[#13110e] text-[#fafafa] hover:bg-[#1c1a16]"
                >
                  Vincular a...
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="bg-[#13110e] border border-[#ffffff29] rounded-[12px]">
                {availableRetiros.map(r => (
                  <DropdownMenuItem
                    key={r.id}
                    className="text-[#fafafa] hover:bg-[#1c1a16] cursor-pointer"
                    onClick={() => { onAddRetiro(memberId, r.id); setManaging(false); }}
                  >
                    <Map size={14} className="mr-2" />
                    {r.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              variant="ghost"
              size="icon"
              className="w-11 h-11 text-[#9a9994] hover:bg-[#1c1a16]"
              onClick={() => setManaging(false)}
            >
              <X size={18} />
            </Button>
          </div>
        ) : (
          <Button
            variant="outline"
            className="w-full h-[44px] border-dashed border-[#ffffff29] text-[#9a9994] text-[0.75rem] font-bold hover:text-[#c9e265] hover:border-[#c9e265] rounded-[10px]"
            onClick={() => setManaging(true)}
          >
            <Plus size={14} className="mr-1.5" />
            Vincular Retiro
          </Button>
        )
      )}
    </div>
  );
};
