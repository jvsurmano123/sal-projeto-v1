import { useState } from 'react';
import { useTheme } from '@/contexts/ThemeContext';
import { toast } from 'sonner';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';

export default function DevComponents() {
  const { theme, toggleTheme } = useTheme();
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background text-foreground p-6 md:p-10">
      <div className="max-w-5xl mx-auto space-y-10">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Componentes Shadcn — Teste</h1>
            <p className="text-muted-foreground text-sm mt-1">
              Validação visual de todos os 9 componentes shadcn/ui base
            </p>
          </div>
          <Button variant="outline" onClick={toggleTheme}>
            {theme === 'light' ? '🌙 Escuro' : '☀️ Claro'}
          </Button>
        </div>

        {/* Button Section */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold border-b border-border pb-2">Button</h2>
          <div className="flex flex-wrap gap-3">
            <Button>Default</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="destructive">Destructive</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="link">Link</Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm">Small</Button>
            <Button>Default</Button>
            <Button size="lg">Large</Button>
            <Button size="icon">★</Button>
          </div>
        </section>

        {/* Input Section */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold border-b border-border pb-2">Input</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Input placeholder="Digite algo..." />
            <Input placeholder="Desabilitado" disabled />
            <Input placeholder="Erro" className="border-destructive focus-visible:ring-destructive" />
          </div>
        </section>

        {/* Card Section */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold border-b border-border pb-2">Card</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Card Title</CardTitle>
                <CardDescription>Descrição do card com detalhes</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  Este é o conteúdo do card. Pode conter qualquer elemento.
                </p>
              </CardContent>
              <CardFooter className="flex gap-2">
                <Button size="sm">Ação</Button>
                <Button size="sm" variant="outline">Cancelar</Button>
              </CardFooter>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Segundo Card</CardTitle>
                <CardDescription>Exemplo adicional</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  Mais conteúdo para demonstrar layout responsivo.
                </p>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Badge Section */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold border-b border-border pb-2">Badge</h2>
          <div className="flex flex-wrap gap-3">
            <Badge>Default</Badge>
            <Badge variant="secondary">Secondary</Badge>
            <Badge variant="destructive">Destructive</Badge>
            <Badge variant="outline">Outline</Badge>
          </div>
        </section>

        {/* Skeleton Section */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold border-b border-border pb-2">Skeleton</h2>
          <div className="space-y-3">
            <Skeleton className="h-4 w-[250px]" />
            <Skeleton className="h-4 w-[200px]" />
            <Skeleton className="h-12 w-12 rounded-full" />
          </div>
        </section>

        {/* Dialog Section */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold border-b border-border pb-2">Dialog</h2>
          <Dialog>
            <DialogTrigger asChild>
              <Button>Abrir Dialog</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Dialog de Exemplo</DialogTitle>
                <DialogDescription>
                  Este é um dialog modal usando Radix UI. Pode conter formulários ou informações.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <Input placeholder="Nome" />
                <Input placeholder="Email" type="email" />
              </div>
              <DialogFooter>
                <Button variant="outline">Cancelar</Button>
                <Button>Salvar</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </section>

        {/* AlertDialog Section */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold border-b border-border pb-2">AlertDialog</h2>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive">Excluir Item</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Tem certeza?</AlertDialogTitle>
                <AlertDialogDescription>
                  Esta ação não pode ser desfeita. O item será permanentemente excluído.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction>Excluir</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </section>

        {/* Sheet Section */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold border-b border-border pb-2">Sheet</h2>
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetTrigger asChild>
              <Button variant="outline">Abrir Sheet</Button>
            </SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>Sheet Lateral</SheetTitle>
                <SheetDescription>
                  Painel lateral que abre da direita. Útil para detalhes ou formulários.
                </SheetDescription>
              </SheetHeader>
              <div className="space-y-3 py-4">
                <Input placeholder="Campo 1" />
                <Input placeholder="Campo 2" />
              </div>
              <SheetFooter>
                <Button onClick={() => setSheetOpen(false)}>Fechar</Button>
              </SheetFooter>
            </SheetContent>
          </Sheet>
        </section>

        {/* Drawer Section */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold border-b border-border pb-2">Drawer</h2>
          <Drawer>
            <DrawerTrigger asChild>
              <Button variant="outline">Abrir Drawer</Button>
            </DrawerTrigger>
            <DrawerContent>
              <DrawerHeader>
                <DrawerTitle>Drawer Inferior</DrawerTitle>
                <DrawerDescription>
                  Gaveta que abre de baixo. Ideal para ações em mobile.
                </DrawerDescription>
              </DrawerHeader>
              <div className="px-4 pb-4 space-y-3">
                <Input placeholder="Campo 1" />
                <Input placeholder="Campo 2" />
              </div>
              <DrawerFooter>
                <Button>Confirmar</Button>
                <DrawerClose asChild>
                  <Button variant="outline">Cancelar</Button>
                </DrawerClose>
              </DrawerFooter>
            </DrawerContent>
          </Drawer>
        </section>

        {/* Table Section */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold border-b border-border pb-2">Table</h2>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Pasto</TableHead>
                <TableHead>Quantidade</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Data</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className="font-medium">Pasto Alpha</TableCell>
                <TableCell>150</TableCell>
                <TableCell><Badge>Ativo</Badge></TableCell>
                <TableCell>09/06/2026</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Pasto Beta</TableCell>
                <TableCell>230</TableCell>
                <TableCell><Badge variant="secondary">Pendente</Badge></TableCell>
                <TableCell>08/06/2026</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Pasto Gamma</TableCell>
                <TableCell>80</TableCell>
                <TableCell><Badge variant="destructive">Inativo</Badge></TableCell>
                <TableCell>07/06/2026</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </section>

        {/* Select Section */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold border-b border-border pb-2">Select</h2>
          <Select>
            <SelectTrigger className="w-[280px]">
              <SelectValue placeholder="Selecione um pasto" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="alpha">Pasto Alpha</SelectItem>
              <SelectItem value="beta">Pasto Beta</SelectItem>
              <SelectItem value="gamma">Pasto Gamma</SelectItem>
            </SelectContent>
          </Select>
        </section>

        {/* Checkbox & Switch Section */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold border-b border-border pb-2">Checkbox &amp; Switch</h2>
          <div className="flex flex-wrap items-center gap-6">
            <div className="flex items-center gap-2">
              <Checkbox id="check1" />
              <label htmlFor="check1" className="text-sm font-medium">Opção 1</label>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox id="check2" defaultChecked />
              <label htmlFor="check2" className="text-sm font-medium">Opção 2</label>
            </div>
            <Separator orientation="vertical" className="h-6" />
            <div className="flex items-center gap-2">
              <Switch id="switch1" />
              <label htmlFor="switch1" className="text-sm font-medium">Notificações</label>
            </div>
            <div className="flex items-center gap-2">
              <Switch id="switch2" defaultChecked />
              <label htmlFor="switch2" className="text-sm font-medium">Modo escuro</label>
            </div>
          </div>
        </section>

        {/* Tabs Section */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold border-b border-border pb-2">Tabs</h2>
          <Tabs defaultValue="dados" className="w-full">
            <TabsList>
              <TabsTrigger value="dados">Dados</TabsTrigger>
              <TabsTrigger value="config">Configurações</TabsTrigger>
              <TabsTrigger value="historico">Histórico</TabsTrigger>
            </TabsList>
            <TabsContent value="dados" className="p-4 border rounded-md mt-2">
              <p className="text-sm text-muted-foreground">Conteúdo da aba de Dados. Informações gerais e métricas.</p>
            </TabsContent>
            <TabsContent value="config" className="p-4 border rounded-md mt-2">
              <p className="text-sm text-muted-foreground">Configurações do sistema. Preferências do usuário.</p>
            </TabsContent>
            <TabsContent value="historico" className="p-4 border rounded-md mt-2">
              <p className="text-sm text-muted-foreground">Histórico de ações e alterações recentes.</p>
            </TabsContent>
          </Tabs>
        </section>

        {/* Accordion Section */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold border-b border-border pb-2">Accordion</h2>
          <Accordion type="single" collapsible className="w-full">
            <AccordionItem value="item-1">
              <AccordionTrigger>O que é o SAL Distribuição?</AccordionTrigger>
              <AccordionContent>
                Sistema de gestão de alocação e distribuição de suplementos para pastos, com suporte a operações offline-first.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="item-2">
              <AccordionTrigger>Como funciona a sincronização?</AccordionTrigger>
              <AccordionContent>
                O sistema usa um service worker para cache offline e sincroniza automaticamente quando a conexão é restaurada.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="item-3">
              <AccordionTrigger>Suporte a mapas?</AccordionTrigger>
              <AccordionContent>
                Sim, usa Leaflet para visualização de pastos com tiles protegidos do CSS reset do Tailwind.
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </section>

        {/* Tooltip & Popover Section */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold border-b border-border pb-2">Tooltip &amp; Popover</h2>
          <div className="flex flex-wrap items-center gap-4">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="outline">Hover me</Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Tooltip de exemplo</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline">Open Popover</Button>
              </PopoverTrigger>
              <PopoverContent className="w-80">
                <div className="space-y-2">
                  <h4 className="font-medium leading-none">Popover</h4>
                  <p className="text-sm text-muted-foreground">
                    Conteúdo do popover com informações adicionais.
                  </p>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </section>

        {/* DropdownMenu Section */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold border-b border-border pb-2">DropdownMenu</h2>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">Abrir Menu</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuLabel>Minha Conta</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem>Perfil</DropdownMenuItem>
              <DropdownMenuItem>Configurações</DropdownMenuItem>
              <DropdownMenuItem>Sair</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </section>

        {/* Avatar Section */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold border-b border-border pb-2">Avatar</h2>
          <div className="flex items-center gap-4">
            <Avatar>
              <AvatarImage src="https://github.com/shadcn.png" alt="@shadcn" />
              <AvatarFallback>CN</AvatarFallback>
            </Avatar>
            <Avatar className="h-12 w-12">
              <AvatarFallback className="text-lg">JD</AvatarFallback>
            </Avatar>
            <Avatar className="h-16 w-16">
              <AvatarFallback className="text-xl">SAL</AvatarFallback>
            </Avatar>
          </div>
        </section>

        {/* Separator Section */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold border-b border-border pb-2">Separator</h2>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">Conteúdo acima do separador.</p>
            <Separator />
            <p className="text-sm text-muted-foreground">Conteúdo abaixo do separador.</p>
          </div>
        </section>

        {/* Sonner Section */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold border-b border-border pb-2">Sonner (Toast)</h2>
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={() => toast.success('Operação realizada com sucesso!')}>
              Toast Sucesso
            </Button>
            <Button variant="outline" onClick={() => toast.error('Algo deu errado.')}>
              Toast Erro
            </Button>
            <Button variant="outline" onClick={() => toast.info('Informação importante.')}>
              Toast Info
            </Button>
          </div>
        </section>

        {/* Textarea Section */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold border-b border-border pb-2">Textarea</h2>
          <Textarea placeholder="Digite suas observações aqui..." className="min-h-[100px]" />
        </section>

        {/* Loading States Section */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold border-b border-border pb-2">Loading States</h2>
          <div className="space-y-4">
            <div className="space-y-2">
              <Skeleton className="h-4 w-[250px]" />
              <Skeleton className="h-4 w-[200px]" />
              <Skeleton className="h-4 w-[300px]" />
            </div>
            <Skeleton className="h-[120px] w-full rounded-xl" />
            <Separator />
            <div className="flex items-center gap-3">
              <RefreshCw className="animate-spin text-muted-foreground" size={20} />
              <span className="text-sm text-muted-foreground">Carregando...</span>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="text-center text-xs text-muted-foreground pt-6 border-t border-border">
          Rota de desenvolvimento — /dev/components — 24 componentes shadcn/ui
        </footer>
      </div>
    </div>
  );
}
