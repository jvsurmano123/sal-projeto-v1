import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { authService } from '../services/authService';
import { Mail, Lock, Loader2, ArrowRight } from 'lucide-react';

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
    <Card className="border">
      <CardHeader className="space-y-1 pb-6">
        <CardTitle className="text-2xl font-bold">Acessar painel</CardTitle>
        <CardDescription>
          Entre com seu e-mail e senha para acessar a controladoria.
        </CardDescription>
      </CardHeader>

      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-5 pb-6">
          <div className="space-y-2.5">
            <Label htmlFor="email" className="text-sm font-medium">E-mail</Label>
            <div className="relative">
              <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                required
                className="pl-10 h-11"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password" className="text-sm font-medium">Senha</Label>
            </div>
            <div className="relative">
              <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="pl-10 h-11"
              />
            </div>
          </div>

          {error && (
            <div className="bg-destructive/5 text-destructive text-sm font-medium rounded-none px-4 py-3 border-l-2 border-destructive">
              {error}
            </div>
          )}
        </CardContent>

        <CardFooter className="flex-col gap-5 pb-8">
          <Button
            type="submit"
            disabled={loading}
            className="w-full h-12 font-semibold text-base"
          >
            {loading ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Entrando...
              </>
            ) : (
              <>
                Acessar painel
                <ArrowRight size={16} />
              </>
            )}
          </Button>

          <p className="text-sm text-muted-foreground text-center">
            Novo na Máxima?{' '}
            <Link to="/signup" className="text-signal font-semibold hover:underline underline-offset-4">
              Cadastre sua fazenda
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
};
