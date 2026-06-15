import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { authService } from '../services/authService';
import { User, Mail, Lock, Building2, ArrowRight, Loader2, CheckCircle2 } from 'lucide-react';

export const SignupForm: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [farmName, setFarmName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [invitedFarm, setInvitedFarm] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    const inviteParam = searchParams.get('invite');
    const nameParam = searchParams.get('name');
    const storedInvite = localStorage.getItem('pending_invite');
    const activeInvite = inviteParam || storedInvite;

    if (activeInvite) {
      if (inviteParam) localStorage.setItem('pending_invite', inviteParam);
      authService.getFarmById(activeInvite).then((farm) => {
        if (farm) {
          setInvitedFarm({ id: activeInvite, name: nameParam || farm.name });
        }
      });
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await authService.signUp(email, password);
      navigate('/');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="border">
      <CardHeader className="space-y-2 pb-6">
        <CardTitle className="text-2xl font-bold">
          {invitedFarm ? 'Aceitar convite' : 'Criar conta'}
        </CardTitle>
        <CardDescription>
          {invitedFarm
            ? `Você foi convidado para fazer parte de "${invitedFarm.name}".`
            : 'Cadastre sua fazenda e comece a gerenciar.'}
        </CardDescription>
        {invitedFarm && (
          <Badge variant="secondary" className="gap-1.5 w-fit bg-signal/10 text-signal border-signal/20 mt-1">
            <CheckCircle2 size={14} />
            Convite de {invitedFarm.name}
          </Badge>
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

          {!invitedFarm && (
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
            {loading ? (<><Loader2 size={16} className="animate-spin" />Criando conta...</>) : (<>{invitedFarm ? 'Aceitar convite' : 'Criar conta'}<ArrowRight size={16} /></>)}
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
