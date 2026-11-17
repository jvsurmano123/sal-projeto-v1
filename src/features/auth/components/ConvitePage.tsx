import React, { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import type { Profile } from '@/types';
import { authService } from '../services/authService';
import {
  conviteService,
  esquecerConvitePendente,
  guardarConvitePendente,
  mensagemErroConvite,
} from '../services/conviteService';
import { AuthLayout } from './AuthLayout';

interface ConvitePageProps {
  /** Há sessão ativa? */
  logado: boolean;
  profile: Profile | null;
}

type Estado =
  | { tipo: 'aceitando' }
  | { tipo: 'aceito' }
  | { tipo: 'erro'; mensagem: string };

/**
 * Rota `/convite/:token`.
 *
 * - Sem sessão: guarda o token e leva ao cadastro (o token vai em `options.data`).
 * - Logado e sem fazenda: chama `aceitar_convite` e entra na fazenda.
 * - Logado e já com fazenda: avisa que o convite não se aplica.
 */
export const ConvitePage: React.FC<ConvitePageProps> = ({ logado, profile }) => {
  const { token = '' } = useParams<{ token: string }>();
  const [estado, setEstado] = useState<Estado>({ tipo: 'aceitando' });
  const jaTentou = useRef(false);

  const podeAceitar = logado && !!profile && !profile.farm_id && !!token;

  useEffect(() => {
    if (!podeAceitar || jaTentou.current || !profile) return;
    jaTentou.current = true;
    (async () => {
      try {
        await conviteService.aceitarConvite(token);
        esquecerConvitePendente();
        setEstado({ tipo: 'aceito' });
        await authService.recarregarPerfil(profile.id);
        window.location.assign('/');
      } catch (err) {
        if ((err as { code?: string })?.code === 'CONVITE_INVALIDO') esquecerConvitePendente();
        setEstado({ tipo: 'erro', mensagem: mensagemErroConvite(err, 'Não foi possível aceitar o convite.') });
      }
    })();
  }, [podeAceitar, profile, token]);

  if (!logado) {
    if (token) guardarConvitePendente(token);
    return <Navigate to={`/signup?convite=${encodeURIComponent(token)}`} replace />;
  }

  if (!profile) {
    return (
      <AuthLayout>
        <div className="flex items-center justify-center gap-3 py-16 text-muted-foreground" role="status">
          <Loader2 size={20} className="animate-spin" /> Carregando seu perfil...
        </div>
      </AuthLayout>
    );
  }

  if (profile.farm_id) {
    return (
      <AuthLayout>
        <Card className="border rounded-none">
          <CardHeader>
            <CardTitle className="text-xl font-bold">Você já faz parte de uma fazenda</CardTitle>
            <CardDescription>
              Este convite é para quem ainda não tem fazenda. Para mudar de fazenda, fale com o administrador.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild className="w-full rounded-none"><Link to="/">Ir para o início</Link></Button>
          </CardContent>
        </Card>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <Card className="border rounded-none">
        <CardHeader>
          <CardTitle className="text-xl font-bold">Convite</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {estado.tipo === 'aceitando' && (
            <p className="flex items-center gap-2 text-muted-foreground" role="status">
              <Loader2 size={16} className="animate-spin" /> Aceitando convite...
            </p>
          )}
          {estado.tipo === 'aceito' && (
            <p className="flex items-center gap-2 text-signal font-semibold" role="status">
              <CheckCircle2 size={16} /> Convite aceito! Abrindo a fazenda...
            </p>
          )}
          {estado.tipo === 'erro' && (
            <>
              <p className="flex items-start gap-2 text-destructive font-medium" role="alert">
                <XCircle size={16} className="mt-0.5 shrink-0" /> {estado.mensagem}
              </p>
              <Button asChild variant="outline" className="w-full rounded-none">
                <Link to="/">Voltar</Link>
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </AuthLayout>
  );
};
