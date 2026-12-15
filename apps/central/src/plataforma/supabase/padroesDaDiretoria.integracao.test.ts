import type { Database, Json } from '@central/contratos';
import { criarFuso, paraDiaDaFazenda } from '@central/dominio';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, describe, expect, it } from 'vitest';
import { SENHA_LOCAL_DO_SEED } from '../../../../../scripts/semear-banco.mjs';
import { codigoDoAutenticador } from '../../../tests/acesso/codigoDoAutenticador';
import { relogioDoAparelho } from '../relogio';
import { lerDiasDoAvisoDeRenovacao } from './avisoDeRenovacaoSupabase';
import { criarClienteSupabase, type ClienteSupabase } from './clienteSupabase';

const FAZENDA_DO_CONSULTOR = '5eed0003-0000-4000-8000-000000000001';
const DIRETORIA = 'diretoria-tecnica@maxima.test';
const CONSULTOR = 'consultor@maxima.test';
const DIA_DISTANTE = '2099-01-01';

type Servico = SupabaseClient<Database, 'central'>;
type Tipo = 'alertas' | 'roteiro_visita';
type Registro = { readonly [chave: string]: Json | undefined };

const fatores: Array<{ readonly cliente: ClienteSupabase; readonly id: string }> = [];
const originais = new Map<Tipo, Json>();

function exigir(nome: string): string {
  const valor = process.env[nome];
  if (valor === undefined || valor === '') {
    throw new Error(`O teste de integração precisa de ${nome} do Supabase local (pnpm -s banco:status -o env).`);
  }
  return valor;
}

function servico(): Servico {
  return createClient<Database, 'central'>(exigir('API_URL'), exigir('SERVICE_ROLE_KEY'), {
    db: { schema: 'central' },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function hojeNaFazenda(): string {
  const fuso = criarFuso('America/Cuiaba');
  if (!fuso.ok) throw new Error('fuso inválido');
  return paraDiaDaFazenda(relogioDoAparelho.agora(), fuso.valor);
}

async function entrarComo(email: string): Promise<ClienteSupabase> {
  const cliente = criarClienteSupabase({ url: exigir('API_URL'), chavePublica: exigir('ANON_KEY') });
  const { error } = await cliente.auth.signInWithPassword({ email, password: SENHA_LOCAL_DO_SEED });
  if (error !== null) throw new Error(`Não entrou como ${email}: ${error.message}`);
  const inscricao = await cliente.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: `integracao-padroes-${String(relogioDoAparelho.agora())}`,
  });
  if (inscricao.error !== null) throw new Error(`Não ligou o autenticador de ${email}: ${inscricao.error.message}`);
  const confirmacao = await cliente.auth.mfa.challengeAndVerify({
    factorId: inscricao.data.id,
    code: codigoDoAutenticador(inscricao.data.totp.secret, Number(relogioDoAparelho.agora())),
  });
  if (confirmacao.error !== null) {
    throw new Error(`Não confirmou o autenticador de ${email}: ${confirmacao.error.message}`);
  }
  fatores.push({ cliente, id: inscricao.data.id });
  return cliente;
}

function ehRegistro(valor: Json | undefined): valor is Registro {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

async function conteudoVigente(tipo: Tipo): Promise<Registro> {
  const banco = servico();
  const versao = await banco.from('padrao_versao_vigente').select('id').eq('tipo', tipo).single();
  if (versao.error !== null) throw new Error(`Sem versão vigente de ${tipo}: ${versao.error.message}`);
  const documento = await banco
    .from('padrao_documento')
    .select('conteudo')
    .eq('padrao_versao_id', versao.data.id)
    .single();
  if (documento.error !== null) throw new Error(`Sem documento de ${tipo}: ${documento.error.message}`);
  const conteudo = documento.data.conteudo;
  if (!ehRegistro(conteudo)) throw new Error('conteúdo inválido');
  if (!originais.has(tipo)) originais.set(tipo, conteudo);
  return conteudo;
}

async function autorDaDiretoria(): Promise<string> {
  const lista = await servico().auth.admin.listUsers();
  const autor = lista.data.users.find((usuario) => usuario.email === DIRETORIA);
  if (autor === undefined) throw new Error(`O seed não tem ${DIRETORIA}.`);
  return autor.id;
}

async function publicar(tipo: Tipo, conteudo: Json, vigenteDesde: string): Promise<void> {
  const banco = servico();
  const autorId = await autorDaDiretoria();
  const ultima = await banco
    .from('padrao_versao')
    .select('numero')
    .eq('tipo', tipo)
    .order('numero', { ascending: false });
  if (ultima.error !== null) throw new Error(ultima.error.message);
  const { error } = await banco.rpc('publicar_padrao_documental', {
    p_tipo: tipo,
    p_numero: (ultima.data[0]?.numero ?? 0) + 1,
    p_conteudo: conteudo,
    p_vigente_desde: vigenteDesde,
    p_autor_id: autorId,
  });
  if (error !== null) throw new Error(`Não publicou ${tipo}: ${error.message}`);
}

function comItem(conteudo: Registro, id: string, campos: Registro): Registro {
  const itens = Array.isArray(conteudo['itens']) ? conteudo['itens'] : [];
  return {
    ...conteudo,
    itens: itens.map((item) => (ehRegistro(item) && item['id'] === id ? { ...item, ...campos } : item)),
  };
}

function primeiroId(secao: Registro): string {
  const itens = Array.isArray(secao['itens']) ? secao['itens'] : [];
  const item = itens[0];
  const id = ehRegistro(item) ? item['id'] : undefined;
  if (typeof id !== 'string') throw new Error('seção sem item');
  return id;
}

afterAll(async () => {
  const restauracoes = await Promise.allSettled(
    [...originais].map(([tipo, conteudo]) => publicar(tipo, conteudo, hojeNaFazenda())),
  );
  await Promise.allSettled(fatores.map(({ cliente, id }) => cliente.auth.mfa.unenroll({ factorId: id })));
  const falha = restauracoes.find((resultado) => resultado.status === 'rejected');
  if (falha !== undefined) throw new Error('Não restaurou um padrão publicado pelo teste.');
});

describe('T-607 · os limites dos alertas valem pela versão vigente (padrao_versao_vigente, mesma fonte do D2)', () => {
  it('a renovação passa a valer no dia da publicação e a versão futura não entra antes da vigência', async () => {
    const atual = await conteudoVigente('alertas');
    await publicar(
      'alertas',
      comItem(atual, 'renovacao', { limite: '45 dias antes do fim do contrato' }),
      hojeNaFazenda(),
    );
    await publicar(
      'alertas',
      comItem(atual, 'renovacao', { limite: '99 dias antes do fim do contrato' }),
      DIA_DISTANTE,
    );
    const diretoria = await entrarComo(DIRETORIA);
    const lido = await lerDiasDoAvisoDeRenovacao(diretoria)();
    expect(lido).toEqual({ ok: true, valor: 45 });
  });
});

describe('T-609 · o pacote do consultor (E1) lê o roteiro da versão vigente', () => {
  it('a pergunta editada chega ao pacote do consultor', async () => {
    const atual = await conteudoVigente('roteiro_visita');
    const secoes = Array.isArray(atual['secoes']) ? atual['secoes'] : [];
    const [primeira, ...resto] = secoes;
    if (!ehRegistro(primeira)) throw new Error('roteiro sem seção');
    const editada = comItem(primeira, primeiroId(primeira), {
      pergunta: 'Pergunta publicada pela diretoria no teste',
    });
    await publicar('roteiro_visita', { ...atual, secoes: [editada, ...resto] }, hojeNaFazenda());
    const consultor = await entrarComo(CONSULTOR);
    const pacote = await consultor.rpc('pacote_do_consultor', { p_fazenda_id: FAZENDA_DO_CONSULTOR });
    expect(pacote.error).toBeNull();
    expect(JSON.stringify(pacote.data)).toContain('Pergunta publicada pela diretoria no teste');
  });
});
