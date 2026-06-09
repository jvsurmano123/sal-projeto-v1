import { useState } from 'react';
import { useTheme } from '@/contexts/ThemeContext';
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

        {/* Footer */}
        <footer className="text-center text-xs text-muted-foreground pt-6 border-t border-border">
          Rota de desenvolvimento — /dev/components — Acessível sem autenticação
        </footer>
      </div>
    </div>
  );
}
