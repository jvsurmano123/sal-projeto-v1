import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { authService } from '../services/authService';
import Logo from '@/components/Logo';

export const LoginForm: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await authService.signIn(email, password);
      window.location.href = '/';
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="bg-card border border rounded-none shadow-[inset_0_1px_#ffffff0a,0_24px_48px_-32px_#000c] text-center">
      <CardContent className="p-8">
        <div className="mb-10">
          <div className="flex justify-center mb-4">
            <Logo className="w-full max-w-[220px]" />
          </div>
          <h2 className="text-sm font-extrabold text-signal tracking-[2px] uppercase">
            CONTROLADORIA
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 text-left">
          <div>
            <Label className="text-[0.7rem] font-extrabold text-signal uppercase tracking-[1px] block mb-2">
              E-MAIL
            </Label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seu@email.com"
              required
              className="bg-transparent border text-card-foreground rounded-none px-3.5 py-3 text-sm font-medium placeholder:text-muted-foreground focus:border-ring focus:ring-1 focus:ring-ring"
            />
          </div>

          <div>
            <Label className="text-[0.7rem] font-extrabold text-signal uppercase tracking-[1px] block mb-2">
              SENHA
            </Label>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              className="bg-transparent border text-card-foreground rounded-none px-3.5 py-3 text-sm font-medium placeholder:text-muted-foreground focus:border-ring focus:ring-1 focus:ring-ring"
            />
          </div>

          {error && (
            <p className="text-destructive text-[0.8rem] font-semibold">{error}</p>
          )}

          <Button
            type="submit"
            disabled={loading}
            className="w-full h-[54px] bg-primary text-card-foreground border-transparent rounded-none font-medium text-[0.875rem] hover:bg-secondary transition-all active:scale-[0.97]"
          >
            {loading ? 'Entrando...' : 'ACESSAR PAINEL ESTRATÉGICO'}
          </Button>
        </form>

        <div className="mt-8 pt-6 border-t border">
          <p className="text-[0.85rem] text-muted-foreground mb-3">
            Novo na Máxima?{' '}
            <Link to="/signup" className="text-signal font-extrabold no-underline hover:translate-x-1 transition-transform">
              Cadastre sua fazenda
            </Link>
          </p>
          <p className="text-[0.75rem] text-muted-foreground">
            Solicite seu acesso direto ao administrador se for colaborador.
          </p>
        </div>
      </CardContent>
    </Card>
  );
};
