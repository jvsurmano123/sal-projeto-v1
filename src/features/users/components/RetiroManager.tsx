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
  onRemoveRetiro: (profileId: string, retiroId: string) => void;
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
            className="flex items-center gap-2 px-2.5 py-2 border border bg-muted text-[0.75rem] font-bold text-muted-foreground flex-1 min-w-[200px]"
          >
            <Map size={12} className="shrink-0" />
            <span className="flex-1 min-w-0 break-words">{rc.retiros?.name}</span>
            {isAdmin && (
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0 w-8 h-8 rounded-none text-destructive hover:bg-destructive/10"
                onClick={() => onRemoveRetiro(memberId, rc.retiro_id)}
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
                  className="flex-1 min-w-[200px] h-[44px] text-[0.8rem] border border bg-card text-card-foreground hover:bg-secondary"
                >
                  Vincular a...
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="bg-card border border rounded-none">
                {availableRetiros.map(r => (
                  <DropdownMenuItem
                    key={r.id}
                    className="text-card-foreground hover:bg-secondary cursor-pointer"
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
              className="w-11 h-11 text-muted-foreground hover:bg-secondary"
              onClick={() => setManaging(false)}
            >
              <X size={18} />
            </Button>
          </div>
        ) : (
          <Button
            variant="outline"
            className="w-full h-[44px] border-dashed border text-muted-foreground text-[0.75rem] font-bold hover:text-signal hover:border-signal rounded-none"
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
