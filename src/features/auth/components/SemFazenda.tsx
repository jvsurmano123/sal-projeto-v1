import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Building2, Link2, Loader2, LogOut } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { mensagemDeErro } from '@/lib/acoesOnline';
import type { Profile } from '@/types';
import { authService } from '../services/authService';
import {
  conviteService,
  esquecerConvitePendente,
  extrairTokenDoConvite,
  lerConvitePendente,
  mensagemErroConvite,
} from '../services/conviteService';
import { useSair } from '../hooks/useSair';
import { AuthLayout } from './AuthLayout';

interface SemFazendaProps {
  profile: Profile;
}

/** Atualiza o perfil no cache e recarrega o app já dentro da fazenda. */
async function entrarNaFazenda(userId: string) {
  await authService.recarregarPerfil(userId);
  window.location.assign('/');
}

/**
 * Tela para quem está logado mas ainda não tem fazenda (desktop e mobile).
 *
 * Duas saídas: criar uma fazenda (vira admin, RPC `criar_fazenda`) ou entrar
 * com um convite (RPC `aceitar_convite`). Se houver convite guardado de um
 * link `/convite/<token>`, ele é aceito automaticamente ao abrir a tela.
 */
export const SemFazenda: React.FC<SemFazendaProps> = ({ profile }) => {
  const [nomeFazenda, setNomeFazenda] = useState('');
  const [textoConvite, setTextoConvite] = useState(() => lerConvitePendente() ?? '');
  const [aba, setAba] = useState<'criar' | 'convite'>(() => (lerConvitePendente() ? 'convite' : 'criar'));
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const tentouConviteGuardado = useRef(false);
  const { pedirSaida, dialogoSaida } = useSair();
  const primeiroNome = profile.full_name?.split(' ')[0];

  const aceitar = async (token: string) => {
    setEnviando(true);
    setErro(null);
    try {
      await conviteService.aceitarConvite(token);
      esquecerConvitePendente();
      toast.success('Convite aceito! Bem-vindo à fazenda.');
      await entrarNaFazenda(profile.id);
    } catch (err) {
      const invalido = (err as { code?: string })?.code === 'CONVITE_INVALIDO';
      const msg = mensagemErroConvite(err, 'Não foi possível aceitar o convite.');
      setErro(msg);
      toast.error(msg);
      // Convite inválido/expirado não adianta tentar de novo.
      if (invalido) {
        esquecerConvitePendente();
        setTextoConvite('');
      }
    } finally {
      setEnviando(false);
    }
  };

  // Convite guardado (link aberto antes do login/cadastro): aceita uma vez, sozinho.
  useEffect(() => {
    const guardado = lerConvitePendente();
    if (!guardado || tentouConviteGuardado.current) return;
    tentouConviteGuardado.current = true;
    void aceitar(guardado);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCriarFazenda = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nomeFazenda.trim()) {
      setErro('Informe o nome da fazenda.');
      return;
    }
    setEnviando(true);
    setErro(null);
    try {
      await conviteService.criarFazenda(nomeFazenda);
      toast.success('Fazenda criada!');
      await entrarNaFazenda(profile.id);
    } catch (err) {
      const msg = mensagemDeErro(err, 'Não foi possível criar a fazenda.');
      setErro(msg);
      toast.error(msg);
    } finally {
      setEnviando(false);
    }
  };

  const handleAceitarConvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = extrairTokenDoConvite(textoConvite);
    if (!token) {
      setErro('Cole o link ou o código do convite.');
      return;
    }
    await aceitar(token);
  };

  return (
    <AuthLayout>
      <Card className="border rounded-none">
        <CardHeader className="space-y-2 pb-4">
          <CardTitle className="text-2xl font-bold">
            {primeiroNome ? `Olá, ${primeiroNome}` : 'Bem-vindo'}
          </CardTitle>
          <CardDescription>
            Sua conta ainda não está ligada a uma fazenda. Crie a sua ou entre com o convite que recebeu.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 pb-8">
          <Tabs value={aba} onValueChange={(v) => { setAba(v as 'criar' | 'convite'); setErro(null); }}>
            <TabsList className="w-full grid grid-cols-2">
              <TabsTrigger value="criar" className="font-bold text-sm gap-1.5">
                <Building2 size={14} /> Criar fazenda
              </TabsTrigger>
              <TabsTrigger value="convite" className="font-bold text-sm gap-1.5">
                <Link2 size={14} /> Tenho um convite
              </TabsTrigger>
            </TabsList>

            <TabsContent value="criar">
              <form onSubmit={handleCriarFazenda} className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label htmlFor="nome-fazenda" className="text-sm font-medium">Nome da fazenda</Label>
                  <Input
                    id="nome-fazenda"
                    value={nomeFazenda}
                    onChange={(e) => setNomeFazenda(e.target.value)}
                    placeholder="Fazenda São João"
                    className="h-11"
                  />
                  <p className="text-xs text-muted-foreground">Você será o administrador da fazenda.</p>
                </div>
                <Button type="submit" disabled={enviando} className="w-full h-12 font-semibold rounded-none">
                  {enviando ? <><Loader2 size={16} className="animate-spin" /> Criando...</> : 'Criar fazenda'}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="convite">
              <form onSubmit={handleAceitarConvite} className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label htmlFor="link-convite" className="text-sm font-medium">Link ou código do convite</Label>
                  <Input
                    id="link-convite"
                    value={textoConvite}
                    onChange={(e) => setTextoConvite(e.target.value)}
                    placeholder="https://.../convite/..."
                    className="h-11"
                  />
                  <p className="text-xs text-muted-foreground">
                    Peça o link ao administrador da fazenda. Cada convite vale para uma pessoa.
                  </p>
                </div>
                <Button type="submit" disabled={enviando} className="w-full h-12 font-semibold rounded-none">
                  {enviando ? <><Loader2 size={16} className="animate-spin" /> Entrando...</> : 'Entrar na fazenda'}
                </Button>
              </form>
            </TabsContent>
          </Tabs>

          {erro && (
            <div role="alert" className="bg-destructive/5 text-destructive text-sm font-medium rounded-none px-4 py-3 border-l-2 border-destructive">
              {erro}
            </div>
          )}

          <button
            type="button"
            onClick={() => void pedirSaida()}
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-destructive"
          >
            <LogOut size={14} /> Sair
          </button>
        </CardContent>
      </Card>
      {dialogoSaida}
    </AuthLayout>
  );
};
