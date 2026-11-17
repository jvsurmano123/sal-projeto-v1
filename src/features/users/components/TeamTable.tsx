import React from 'react';
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  useReactTable,
} from '@tanstack/react-table';
import type {
  ColumnDef,
  SortingState,
  ColumnFiltersState,
} from '@tanstack/react-table';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { RoleBadge, roleLabels } from './RoleBadge';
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
import { Search, Trash2, UserCircle, ArrowUpDown } from 'lucide-react';
import type { Profile } from '@/types';

interface TeamTableProps {
  members: Profile[];
  currentUserId: string | undefined;
  profile: Profile | null;
  retiros: any[];
  onRoleUpdate: (userId: string, role: Profile['role']) => void;
  onRemoveMember: (userId: string, userName: string) => void;
  onAddRetiro: (profileId: string, retiroId: string) => void;
  onRemoveRetiro: (profileId: string, retiroId: string) => void;
  isSubmitting: boolean;
}

export const TeamTable: React.FC<TeamTableProps> = ({
  members, currentUserId, profile, retiros,
  onRoleUpdate, onRemoveMember, onAddRetiro, onRemoveRetiro, isSubmitting
}) => {
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);

  const columns: ColumnDef<Profile>[] = [
    {
      accessorKey: 'full_name',
      header: ({ column }) => (
        <Button variant="ghost" className="text-[0.65rem] font-extrabold text-muted-foreground uppercase tracking-[0.06em] hover:bg-transparent hover:text-card-foreground" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Colaborador
          <ArrowUpDown size={14} className="ml-1" />
        </Button>
      ),
      cell: ({ row }) => {
        const member = row.original;
        return (
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 bg-signal/10 border border-border flex items-center justify-center shrink-0">
              <UserCircle size={24} className="text-card-foreground" />
            </div>
            <div>
              <p className="font-extrabold text-card-foreground text-base">
                {member.full_name} {member.id === currentUserId ? '(Você)' : ''}
              </p>
              <p className="text-[0.75rem] text-muted-foreground font-semibold">
                ENTROU EM {new Date(member.created_at).toLocaleDateString('pt-BR')}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: 'role',
      header: 'Cargo e acesso',
      cell: ({ row }) => {
        const member = row.original;
        return (
          <div className="space-y-3">
            {member.id === currentUserId ? (
              <RoleBadge role={member.role} isCurrentUser />
            ) : (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="w-full max-w-[320px] h-[44px] text-[0.85rem] font-bold text-card-foreground bg-card border border hover:bg-secondary rounded-none">
                    <RoleBadge role={member.role} />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="bg-card border border rounded-none">
                  {Object.entries(roleLabels).map(([val, label]) => (
                    <DropdownMenuItem
                      key={val}
                      className="text-card-foreground hover:bg-secondary cursor-pointer"
                      onClick={() => onRoleUpdate(member.id, val as Profile['role'])}
                    >
                      <div className="w-2 h-2 rounded-none mr-2" style={{ backgroundColor: 'var(--signal)' }} />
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
        );
      },
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: () => (
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-none bg-signal" />
          <span className="text-[0.75rem] text-signal font-extrabold">ATIVO</span>
        </div>
      ),
    },
    {
      id: 'actions',
      header: 'Gerenciar',
      cell: ({ row }) => {
        const member = row.original;
        if (member.id === currentUserId) return null;
        return (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="text-destructive hover:bg-destructive/10 rounded-lg"
                title="Remover da fazenda"
              >
                <Trash2 size={18} />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="bg-card border border rounded-none">
              <AlertDialogHeader>
                <AlertDialogTitle className="text-card-foreground text-lg font-bold">
                  Remover colaborador?
                </AlertDialogTitle>
                <AlertDialogDescription className="text-muted-foreground">
                  Deseja realmente remover <strong>{member.full_name}</strong> da equipe? Esta ação é imediata.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="bg-transparent border border text-card-foreground rounded-none hover:bg-secondary">
                  Cancelar
                </AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => onRemoveMember(member.id, member.full_name)}
                  disabled={isSubmitting}
                  className="bg-destructive text-primary-foreground rounded-none hover:bg-destructive"
                >
                  {isSubmitting ? 'Removendo...' : 'Remover'}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        );
      },
    },
  ];

  const table = useReactTable({
    data: members,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    state: { sorting, columnFilters },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <div className="relative flex-1 min-w-[300px]">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome ou cargo..."
            value={(table.getColumn('full_name')?.getFilterValue() as string) ?? ''}
            onChange={(e) => table.getColumn('full_name')?.setFilterValue(e.target.value)}
            className="pl-12 h-[48px] bg-card border border text-card-foreground rounded-none text-base font-medium placeholder:text-muted-foreground focus:border-ring focus:ring-1 focus:ring-ring"
          />
        </div>
      </div>

      <div className="rounded-none border border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className="border-b border hover:bg-transparent">
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id} className="text-[0.65rem] font-extrabold text-muted-foreground uppercase tracking-[0.06em] py-5 px-8">
                    {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id} className="border-b border hover:bg-secondary transition-colors">
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className="py-6 px-8">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center text-muted-foreground">
                  Nenhum colaborador encontrado.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};
