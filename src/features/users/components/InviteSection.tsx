import React, { useCallback, useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Copy, Check, Link2, Loader2, Ban, CloudOff } from 'lucide-react';
import { toast } from 'sonner';
import { estaOnline, mensagemDeErro } from '@/lib/acoesOnline';
import { linkDoConvite } from '@/features/auth/services/conviteService';
import type { Profile } from '@/types';
import { usersService, type Convite } from '../services/usersService';
import { roleLabels } from './RoleBadge';

interface InviteSectionProps {
  profile: Profile | null;
}

/** Papéis que podem ser convidados (o mais comum primeiro). */
const PAPEIS_CONVITE: Profile['role'][] = ['cowboy', 'supplementer', 'foreman', 'controller', 'admin'];

/** Cargos que só podem ser convidados com o e-mail da pessoa (o servidor também exige). */
const PAPEIS_EXIGEM_EMAIL: Profile['role'][] = ['admin', 'foreman', 'controller'];

/** Convite de administrador vale no máximo 1 dia (regra do servidor). */
const VALIDADE_ADMIN_DIAS = 1;

const EMAIL_VALIDO = /^[^@\s]+@[^@\s]+$/;

const VALIDADES = [
  { dias: 1, rotulo: '1 dia' },
  { dias: 7, rotulo: '7 dias' },
  { dias: 30, rotulo: '30 dias' },
];

function formatarDataHora(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

async function copiarTexto(texto: string): Promise<boolean> {
  try {
    if (!navigator.clipboard) return false;
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}

/**
 * Convites da fazenda (só admin).
 *
 * O admin escolhe o papel e a validade; o servidor gera um token aleatório
 * (`criar_convite`) e o link fica `/convite/<token>`. Para administrador,
 * capataz e controlador o e-mail da pessoa é obrigatório e o convite só vale
 * para ele (administrador: no máximo 1 dia); nos demais cargos é opcional.
 * O link é uma credencial: a tela avisa para enviar só à pessoa certa.
 * A lista mostra os convites ativos, que podem ser revogados.
 */
export const InviteSection: React.FC<InviteSectionProps> = ({ profile }) => {
  const [papel, setPapel] = useState<Profile['role']>('cowboy');
  const [validadeEscolhida, setValidadeEscolhida] = useState(7);
  const [email, setEmail] = useState('');
  const [erroForm, setErroForm] = useState<string | null>(null);
  const [criando, setCriando] = useState(false);
  const [ultimoConvite, setUltimoConvite] = useState<{ link: string; expiraEm: string; papel: Profile['role']; email?: string | null } | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [convites, setConvites] = useState<Convite[]>([]);
  const [carregandoLista, setCarregandoLista] = useState(false);
  const [revogandoId, setRevogandoId] = useState<string | null>(null);
  const online = estaOnline();
  const farmId = profile?.farm_id;
  const isAdmin = profile?.role === 'admin';
  const exigeEmail = PAPEIS_EXIGEM_EMAIL.includes(papel);
  const validadeDias = papel === 'admin' ? VALIDADE_ADMIN_DIAS : validadeEscolhida;
  const validadesDisponiveis = papel === 'admin' ? VALIDADES.filter((v) => v.dias === VALIDADE_ADMIN_DIAS) : VALIDADES;

  const carregarConvites = useCallback(async () => {
    if (!farmId || !isAdmin || !estaOnline()) return;
    setCarregandoLista(true);
    try {
      setConvites(await usersService.listarConvitesAtivos(farmId));
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Não foi possível carregar os convites.'));
    } finally {
      setCarregandoLista(false);
    }
  }, [farmId, isAdmin]);

  useEffect(() => {
    void carregarConvites();
  }, [carregarConvites]);

  if (!isAdmin) return null;

  const handleCriar = async () => {
    const emailLimpo = email.trim().toLowerCase();
    if (exigeEmail && !emailLimpo) {
      setErroForm('Informe o e-mail da pessoa: este cargo só pode ser convidado com e-mail.');
      return;
    }
    if (emailLimpo && !EMAIL_VALIDO.test(emailLimpo)) {
      setErroForm('E-mail inválido. Confira o endereço.');
      return;
    }
    setErroForm(null);
    setCriando(true);
    try {
      const resposta = await usersService.criarConvite(papel, validadeDias, emailLimpo || undefined);
      const link = linkDoConvite(resposta.token);
      setUltimoConvite({ link, expiraEm: resposta.expira_em, papel, email: resposta.email ?? (emailLimpo || null) });
      setCopiado(false);
      setEmail('');
      toast.success('Convite criado!');
      void carregarConvites();
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Não foi possível criar o convite.'));
    } finally {
      setCriando(false);
    }
  };

  const handleCopiar = async (link: string) => {
    if (await copiarTexto(link)) {
      setCopiado(true);
      toast.success('Link copiado!');
      setTimeout(() => setCopiado(false), 2000);
    } else {
      toast.error('Não foi possível copiar. Selecione o link e copie manualmente.');
    }
  };

  const handleRevogar = async (convite: Convite) => {
    setRevogandoId(convite.id);
    try {
      await usersService.revogarConvite(convite.id);
      toast.success('Convite revogado.');
      if (ultimoConvite?.link === linkDoConvite(convite.token)) setUltimoConvite(null);
      await carregarConvites();
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Não foi possível revogar o convite.'));
    } finally {
      setRevogandoId(null);
    }
  };

  const selectClass =
    'w-full h-11 bg-transparent border border-border rounded-none px-3 text-sm text-foreground focus:border-ring focus:ring-1 focus:ring-ring outline-none';

  return (
    <Card className="mt-10 bg-card border rounded-none p-6 md:p-8">
      <CardContent className="p-0 space-y-6">
        <div>
          <h3 className="text-[1.4rem] font-bold text-card-foreground mb-2 flex items-center gap-2">
            <Link2 size={20} className="text-signal" /> Convide novos membros
          </h3>
          <p className="text-base text-muted-foreground font-medium leading-relaxed">
            Gere um link de convite com o cargo da pessoa. Cada link vale para um cadastro e expira no prazo escolhido.
          </p>
          <p className="mt-2 text-sm font-semibold text-foreground">
            Quem tiver este link entra na fazenda com o cargo escolhido. Envie só para a pessoa certa.
          </p>
        </div>

        {!online && (
          <p className="flex items-center gap-2 text-sm font-semibold text-muted-foreground" role="status">
            <CloudOff size={16} /> Precisa de internet para criar ou revogar convites.
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <div className="space-y-2">
            <Label htmlFor="convite-papel" className="text-xs font-bold uppercase tracking-wide">Cargo</Label>
            <select
              id="convite-papel"
              value={papel}
              onChange={(e) => { setPapel(e.target.value as Profile['role']); setErroForm(null); }}
              className={selectClass}
            >
              {PAPEIS_CONVITE.map((r) => (
                <option key={r} value={r}>{roleLabels[r] ?? r}</option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="convite-validade" className="text-xs font-bold uppercase tracking-wide">Validade</Label>
            <select
              id="convite-validade"
              value={validadeDias}
              onChange={(e) => setValidadeEscolhida(Number(e.target.value))}
              className={selectClass}
            >
              {validadesDisponiveis.map((v) => (
                <option key={v.dias} value={v.dias}>{v.rotulo}</option>
              ))}
            </select>
          </div>
          <div className="space-y-2 sm:col-span-3">
            <Label htmlFor="convite-email" className="text-xs font-bold uppercase tracking-wide">
              E-mail da pessoa {exigeEmail ? '(obrigatório para este cargo)' : '(opcional)'}
            </Label>
            <Input
              id="convite-email"
              type="email"
              inputMode="email"
              autoComplete="off"
              placeholder="nome@exemplo.com"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setErroForm(null); }}
              className="h-11"
            />
            <p className="text-xs text-muted-foreground">
              Com e-mail, o convite só funciona para quem entrar com esse e-mail.
              {papel === 'admin' && ' Convite de administrador vale por 1 dia.'}
            </p>
          </div>
          <Button onClick={handleCriar} disabled={criando || !online} className="h-11 rounded-none font-bold gap-2 sm:col-span-3">
            {criando ? <Loader2 size={16} className="animate-spin" /> : <Link2 size={16} />}
            Gerar convite
          </Button>
        </div>

        {erroForm && (
          <p role="alert" className="text-sm font-semibold text-destructive">{erroForm}</p>
        )}

        {ultimoConvite && (
          <div className="space-y-2 border border-border p-4 bg-background">
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Convite para {roleLabels[ultimoConvite.papel] ?? ultimoConvite.papel} — válido até {formatarDataHora(ultimoConvite.expiraEm)}
              {ultimoConvite.email ? ` — só funciona para ${ultimoConvite.email}` : ''}
            </p>
            <div className="flex gap-2">
              <Input readOnly value={ultimoConvite.link} aria-label="Link do convite" className="h-11 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
              <Button variant="outline" onClick={() => handleCopiar(ultimoConvite.link)} className="h-11 rounded-none gap-2 shrink-0">
                {copiado ? <Check size={16} className="text-signal" /> : <Copy size={16} />}
                {copiado ? 'Copiado' : 'Copiar'}
              </Button>
            </div>
          </div>
        )}

        <div className="space-y-3">
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Convites ativos</p>
          {carregandoLista && <p className="text-sm text-muted-foreground">Carregando...</p>}
          {!carregandoLista && convites.length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhum convite ativo.</p>
          )}
          {convites.length > 0 && (
            <ul className="divide-y divide-border border border-border">
              {convites.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-foreground">
                      {roleLabels[c.role] ?? c.role}
                      {c.email ? <span className="font-medium text-muted-foreground"> · {c.email}</span> : null}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Criado em {formatarDataHora(c.created_at)} · expira em {formatarDataHora(c.expira_em)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" className="rounded-none gap-1.5" onClick={() => handleCopiar(linkDoConvite(c.token))}>
                      <Copy size={14} /> Copiar link
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-none gap-1.5 text-destructive hover:text-destructive"
                      disabled={!online || revogandoId === c.id}
                      onClick={() => handleRevogar(c)}
                    >
                      {revogandoId === c.id ? <Loader2 size={14} className="animate-spin" /> : <Ban size={14} />} Revogar
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
