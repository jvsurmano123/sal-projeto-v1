import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { authService } from '../services/authService';
import Logo from '@/components/Logo';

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
        if (farm) setInvitedFarm(farm);
        else if (nameParam) setInvitedFarm({ id: activeInvite, name: decodeURIComponent(nameParam) });
      });
    }
  }, [searchParams]);

  const inviteFarmId = invitedFarm?.id || searchParams.get('invite') || localStorage.getItem('pending_invite');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const authData = await authService.signUp(email, password);
      if (!authData.user) throw new Error('Erro ao criar usuário');

      let farmId = inviteFarmId;
      if (!farmId) {
        const farm = await authService.createFarm(farmName, authData.user.id);
        farmId = farm.id;
      }

      await authService.upsertProfile({
        id: authData.user.id,
        farm_id: farmId,
        full_name: fullName,
        role: inviteFarmId ? 'cowboy' : 'admin',
        created_at: new Date().toISOString()
      });

      localStorage.removeItem('pending_invite');
      navigate('/');
    } catch (err: any) {
      setError(err.message || err.error?.message || 'Erro ao criar conta');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="bg-[#13110e] border border-[#ffffff29] rounded-[24px] shadow-[inset_0_1px_#ffffff0a,0_24px_48px_-32px_#000c] text-center w-full max-w-[460px]">
      <CardContent className="p-8">
        <div className="mb-8">
          <div className="flex justify-center mb-3">
            <Logo className="w-full max-w-[200px]" />
          </div>
          <h2 className="text-sm font-extrabold text-[#c9e265] tracking-[2px] uppercase">
            {inviteFarmId ? 'ACESSO DE COLABORADOR' : 'CADASTRO DE OPERAÇÃO'}
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-left">
          <div className={cn("grid gap-4", inviteFarmId ? "grid-cols-1" : "grid-cols-2 max-md:grid-cols-1")}>
            <div>
              <Label className="text-[0.65rem] font-extrabold text-[#c9e265] uppercase tracking-[1px] block mb-1.5">
                NOME COMPLETO
              </Label>
              <Input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Seu Nome"
                required
                className="bg-transparent border-[#ffffff29] text-[#fafafa] rounded-none px-3 py-2.5 text-sm font-medium placeholder:text-[#7a7a76] focus:border-[#c1e64d] focus:ring-1 focus:ring-[#c1e64d]"
              />
            </div>
            {!inviteFarmId && (
              <div>
                <Label className="text-[0.65rem] font-extrabold text-[#c9e265] uppercase tracking-[1px] block mb-1.5">
                  NOME DA FAZENDA
                </Label>
                <Input
                  type="text"
                  value={farmName}
                  onChange={(e) => setFarmName(e.target.value)}
                  placeholder="Ex: Fazenda Santa Maria"
                  required
                  className="bg-transparent border-[#ffffff29] text-[#fafafa] rounded-none px-3 py-2.5 text-sm font-medium placeholder:text-[#7a7a76] focus:border-[#c1e64d] focus:ring-1 focus:ring-[#c1e64d]"
                />
              </div>
            )}
          </div>

          <div>
            <Label className="text-[0.65rem] font-extrabold text-[#c9e265] uppercase tracking-[1px] block mb-1.5">
              E-MAIL CORPORATIVO
            </Label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seu@email.com"
              required
              className="bg-transparent border-[#ffffff29] text-[#fafafa] rounded-none px-3 py-2.5 text-sm font-medium placeholder:text-[#7a7a76] focus:border-[#c1e64d] focus:ring-1 focus:ring-[#c1e64d]"
            />
          </div>

          <div>
            <Label className="text-[0.65rem] font-extrabold text-[#c9e265] uppercase tracking-[1px] block mb-1.5">
              SENHA DE ACESSO
            </Label>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              minLength={6}
              className="bg-transparent border-[#ffffff29] text-[#fafafa] rounded-none px-3 py-2.5 text-sm font-medium placeholder:text-[#7a7a76] focus:border-[#c1e64d] focus:ring-1 focus:ring-[#c1e64d]"
            />
          </div>

          {error && <p className="text-[#f9423d] text-[0.8rem] font-semibold">{error}</p>}

          {inviteFarmId && (
            <div className="p-3 rounded-xl border border-[#c9e265] bg-[rgba(118,171,61,0.05)] text-left">
              <p className="text-[#c9e265] font-extrabold text-[0.65rem] uppercase mb-1">CONVITE CONFIRMADO</p>
              <p className="text-[0.8rem] text-[#fafafa] font-semibold">Você está entrando para a equipe da:</p>
              <p className="text-base font-black text-[#fafafa] mt-0.5">
                {invitedFarm?.name || 'Fazenda Parceira'}
              </p>
            </div>
          )}

          <Button
            type="submit"
            disabled={loading}
            className="w-full h-[54px] bg-[#18181a] text-[#fafafa] border-transparent rounded-[9999px] font-medium text-[0.875rem] hover:bg-[#1c1a16] transition-all active:scale-[0.97]"
          >
            {loading ? 'Configurando...' : (inviteFarmId ? 'FINALIZAR REGISTRO' : 'CRIAR CONTA E FAZENDA')}
          </Button>
        </form>

        <div className="mt-6 pt-5 border-t border-[#ffffff29]">
          <p className="text-[0.85rem] text-[#9a9994]">
            {inviteFarmId ? 'Pertence a outra fazenda?' : 'Já possui acesso?'}
            <Link to={inviteFarmId ? '/signup' : '/login'} className="text-[#c9e265] font-extrabold no-underline hover:translate-x-1 transition-transform ml-1">
              {inviteFarmId ? 'Criar minha própria fazenda' : 'Fazer Login'}
            </Link>
          </p>
        </div>
      </CardContent>
    </Card>
  );
};
