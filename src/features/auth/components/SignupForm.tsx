import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { authService } from '../services/authService';
import { esquecerConvitePendente, guardarConvitePendente, lerConvitePendente } from '../services/conviteService';
import { User, Mail, Lock, Building2, ArrowRight, Loader2, CheckCircle2 } from 'lucide-react';

/** O Supabase devolve um usuário sem identidades quando o e-mail já tem conta (com confirmação ligada). */
function emailJaCadastrado(data: { user?: { identities?: unknown[] | null } | null }): boolean {
  return Array.isArray(data.user?.identities) && data.user!.identities!.length === 0;
}

const MSG_EMAIL_EXISTENTE = 'Este e-mail já tem conta. Entre com ele no login';

/** Token vindo de `/signup?convite=<token>` (redirecionado por `/convite/<token>`) ou guardado antes. */
function tokenInicial(params: URLSearchParams): string | null {
  const daUrl = params.get('convite');
  if (daUrl) {
    guardarConvitePendente(daUrl);
    return daUrl;
  }
  return lerConvitePendente();
}

export const SignupForm: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [farmName, setFarmName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aguardandoConfirmacao, setAguardandoConfirmacao] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [inviteToken, setInviteToken] = useState<string | null>(() => tokenInicial(searchParams));

  const descartarConvite = () => {
    esquecerConvitePendente();
    setInviteToken(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const data = await authService.signUp({ email, password, fullName, farmName, inviteToken });
      if (emailJaCadastrado(data)) {
        // Nada foi criado. O convite continua guardado e é aceito depois do login.
        setError(inviteToken ? `${MSG_EMAIL_EXISTENTE}: o convite será aplicado depois.` : `${MSG_EMAIL_EXISTENTE}.`);
        return;
      }
      if (inviteToken && data.session && data.user) {
        // O trigger só usa o convite se ele for válido. Se a conta nasceu sem
        // fazenda, o token fica guardado: a tela "sem fazenda" tenta aceitá-lo
        // e explica por que não vale (expirado, revogado ou já usado).
        const perfil = await authService.recarregarPerfil(data.user.id);
        if (perfil?.farm_id) esquecerConvitePendente();
      }
      if (!data.session) {
        // Projeto exige confirmação de e-mail: não há sessão ainda.
        setAguardandoConfirmacao(true);
        return;
      }
      navigate('/');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (/already registered|already exists/i.test(msg)) {
        setError(inviteToken ? `${MSG_EMAIL_EXISTENTE}: o convite será aplicado depois.` : `${MSG_EMAIL_EXISTENTE}.`);
      } else {
        setError(msg || 'Não foi possível criar a conta.');
      }
    } finally {
      setLoading(false);
    }
  };

  if (aguardandoConfirmacao) {
    return (
      <Card className="border">
        <CardHeader className="space-y-2 pb-6">
          <CardTitle className="text-2xl font-bold">Confirme seu e-mail</CardTitle>
          <CardDescription>
            Enviamos um link de confirmação para <strong>{email}</strong>. Depois de confirmar, é só entrar.
          </CardDescription>
        </CardHeader>
        <CardFooter className="pb-8">
          <Button asChild className="w-full h-12 font-semibold text-base">
            <Link to="/login">Ir para o login</Link>
          </Button>
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card className="border">
      <CardHeader className="space-y-2 pb-6">
        <CardTitle className="text-2xl font-bold">
          {inviteToken ? 'Aceitar convite' : 'Criar conta'}
        </CardTitle>
        <CardDescription>
          {inviteToken
            ? 'Crie sua conta para entrar na fazenda que convidou você.'
            : 'Cadastre sua fazenda e comece a gerenciar.'}
        </CardDescription>
        {inviteToken && (
          <div className="flex flex-wrap items-center gap-3 mt-1">
            <Badge variant="secondary" className="gap-1.5 w-fit bg-signal/10 text-signal border-signal/20">
              <CheckCircle2 size={14} />
              Convite recebido
            </Badge>
            <button
              type="button"
              onClick={descartarConvite}
              className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              Prefiro criar uma fazenda nova
            </button>
            <p className="w-full text-xs text-muted-foreground">
              Use o mesmo e-mail para o qual o convite foi enviado. Convites com e-mail definido não valem para outro endereço.
            </p>
          </div>
        )}
      </CardHeader>

      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4 pb-6">
          <div className="space-y-2.5">
            <Label htmlFor="fullName" className="text-sm font-medium">Nome completo</Label>
            <div className="relative">
              <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Seu nome" required className="pl-10 h-11" />
            </div>
          </div>

          <div className="space-y-2.5">
            <Label htmlFor="signup-email" className="text-sm font-medium">E-mail</Label>
            <div className="relative">
              <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input id="signup-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="seu@email.com" required className="pl-10 h-11" />
            </div>
          </div>

          <div className="space-y-2.5">
            <Label htmlFor="signup-password" className="text-sm font-medium">Senha</Label>
            <div className="relative">
              <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input id="signup-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 6 caracteres" required minLength={6} className="pl-10 h-11" />
            </div>
          </div>

          {!inviteToken && (
            <div className="space-y-2.5">
              <Label htmlFor="farmName" className="text-sm font-medium">Nome da fazenda</Label>
              <div className="relative">
                <Building2 size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input id="farmName" value={farmName} onChange={(e) => setFarmName(e.target.value)} placeholder="Fazenda São João" required className="pl-10 h-11" />
              </div>
            </div>
          )}

          {error && (
            <div className="bg-destructive/5 text-destructive text-sm font-medium rounded-none px-4 py-3 border-l-2 border-destructive">
              {error}
            </div>
          )}
        </CardContent>

        <CardFooter className="flex-col gap-5 pb-8">
          <Button type="submit" disabled={loading} className="w-full h-12 font-semibold text-base">
            {loading ? (<><Loader2 size={16} className="animate-spin" />Criando conta...</>) : (<>{inviteToken ? 'Aceitar convite' : 'Criar conta'}<ArrowRight size={16} /></>)}
          </Button>
          <p className="text-sm text-muted-foreground text-center">
            Já tem conta?{' '}
            <Link to="/login" className="text-signal font-semibold hover:underline underline-offset-4">Fazer login</Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
};
