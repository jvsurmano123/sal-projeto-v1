/**
 * Escrita do Plano tático: SÓ ONLINE, direto no Supabase (sem outbox).
 *
 * O plano é simulação de escritório (admin/consultor), não lançamento de
 * campo: não vale o custo de enfileirar e reconciliar offline. As telas
 * desabilitam os botões sem internet; aqui só gravamos e traduzimos os erros
 * do banco para mensagens em português. Permissão de verdade: RLS (migration 20261127120000_plano_tatico).
 */
import { supabase } from '@/lib/supabase';
import type { EntradaPlanejada, SistemaTerminacao } from '../types';

/** Campos que o formulário de entrada grava (o resto o banco preenche). */
export type DadosEntrada = Pick<
  EntradaPlanejada,
  | 'sistema_id'
  | 'retiro_id'
  | 'data_entrada'
  | 'cabecas'
  | 'dias'
  | 'categoria'
  | 'sexo'
  | 'peso_entrada_kg'
  | 'gmd_kg'
  | 'observacao'
>;

/** Campos que o formulário de sistema grava. */
export type DadosSistema = Pick<SistemaTerminacao, 'nome' | 'dias_padrao' | 'capacidade'>;

export const MENSAGEM_SISTEMA_COM_ENTRADAS = 'Este sistema já tem entradas: desative em vez de apagar';
export const MENSAGEM_VINCULO_INEXISTENTE =
  'O sistema ou o retiro escolhido não existe mais. Atualize a página e escolha de novo.';
export const MENSAGEM_SISTEMA_DUPLICADO = 'Já existe um sistema com esse nome nesta fazenda.';
export const MENSAGEM_SEM_PERMISSAO = 'Seu papel não pode alterar o Plano tático.';
export const MENSAGEM_SEM_INTERNET = 'Editar o plano exige internet';
/** UPDATE/DELETE barrado pela RLS (ou linha apagada por outra pessoa): 0 linhas, sem erro. */
export const MENSAGEM_NADA_ALTERADO = 'Sem permissão ou o item não existe mais';

interface ErroDoBanco {
  code?: string;
  message?: string;
}

/** Erro já traduzido para mostrar ao usuário. */
export class ErroPlanoTatico extends Error {
  readonly codigo?: string;
  constructor(mensagem: string, codigo?: string) {
    super(mensagem);
    this.name = 'ErroPlanoTatico';
    this.codigo = codigo;
  }
}

function traduzir(erro: ErroDoBanco, padrao: string, mensagemDeVinculo: string): ErroPlanoTatico {
  switch (erro.code) {
    case '23503':
      return new ErroPlanoTatico(mensagemDeVinculo, erro.code);
    case '23505':
      return new ErroPlanoTatico(MENSAGEM_SISTEMA_DUPLICADO, erro.code);
    case '42501':
      return new ErroPlanoTatico(MENSAGEM_SEM_PERMISSAO, erro.code);
    default:
      return new ErroPlanoTatico(erro.message ? `${padrao} ${erro.message}` : padrao, erro.code);
  }
}

/** Sem internet nem tenta: o botão já deveria estar desabilitado. */
function exigirInternet(): void {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new ErroPlanoTatico(MENSAGEM_SEM_INTERNET);
  }
}

interface Resposta {
  data?: unknown;
  error: ErroDoBanco | null;
}

/** O id do formulário já está no banco: um envio anterior gravou e a resposta se perdeu. */
class JaGravado extends Error {}

/** Insere; se aquele id já foi gravado, aplica os dados atuais por cima (não duplica). */
async function inserirSemDuplicar(inserir: () => Promise<void>, atualizar: () => Promise<void>): Promise<void> {
  try {
    await inserir();
  } catch (err) {
    if (!(err instanceof JaGravado)) throw err;
    await atualizar();
  }
}

/**
 * Roda a consulta e traduz o erro. Com `exigirLinhas`, a consulta precisa
 * vir com `.select()`: UPDATE/DELETE que a RLS barra não dá erro, devolve 0
 * linhas — isso também vira erro.
 */
async function executar(
  consulta: PromiseLike<Resposta>,
  padrao: string,
  exigirLinhas = false,
  mensagemDeVinculo = MENSAGEM_VINCULO_INEXISTENTE,
): Promise<void> {
  let resposta: Resposta;
  try {
    resposta = await consulta;
  } catch (err) {
    const mensagem = err instanceof Error ? err.message : String(err);
    throw new ErroPlanoTatico(`${padrao} ${mensagem}`);
  }
  if (resposta.error) {
    if (resposta.error.code === '23505' && resposta.error.message?.includes('_pkey')) throw new JaGravado();
    throw traduzir(resposta.error, padrao, mensagemDeVinculo);
  }
  if (exigirLinhas && (!Array.isArray(resposta.data) || resposta.data.length === 0)) {
    throw new ErroPlanoTatico(MENSAGEM_NADA_ALTERADO);
  }
}

// ─── Entradas planejadas ────────────────────────────────────────────────────

/** `criado_por` é preenchido pelo trigger do banco (migration do Plano tático); não é enviado. */
export async function criarEntrada(farmId: string, dados: DadosEntrada, id: string): Promise<void> {
  exigirInternet();
  await inserirSemDuplicar(
    () =>
      executar(
        supabase.from('entradas_planejadas').insert({ ...dados, id, farm_id: farmId }),
        'Não foi possível salvar a entrada.',
      ),
    () => atualizarEntrada(id, dados),
  );
}

export async function atualizarEntrada(id: string, dados: DadosEntrada): Promise<void> {
  exigirInternet();
  await executar(
    supabase.from('entradas_planejadas').update(dados).eq('id', id).select('id'),
    'Não foi possível salvar a entrada.',
    true,
  );
}

/** Marca como Realizada com a data e as cabeças que entraram de fato. */
export async function marcarRealizada(id: string, dataReal: string, cabecasReais: number): Promise<void> {
  exigirInternet();
  await executar(
    supabase
      .from('entradas_planejadas')
      .update({ situacao: 'realizada', data_entrada_real: dataReal, cabecas_reais: cabecasReais })
      .eq('id', id).select('id'),
    'Não foi possível marcar a entrada como realizada.',
    true,
  );
}

/** Cancela: sai das contas, mas continua registrada. */
export async function cancelarEntrada(id: string): Promise<void> {
  exigirInternet();
  await executar(
    supabase
      .from('entradas_planejadas')
      .update({ situacao: 'cancelada', data_entrada_real: null, cabecas_reais: null })
      .eq('id', id).select('id'),
    'Não foi possível cancelar a entrada.',
    true,
  );
}

/** Volta a entrada para Planejada (desfaz realizada/cancelada). */
export async function voltarParaPlanejada(id: string): Promise<void> {
  exigirInternet();
  await executar(
    supabase
      .from('entradas_planejadas')
      .update({ situacao: 'planejada', data_entrada_real: null, cabecas_reais: null })
      .eq('id', id).select('id'),
    'Não foi possível voltar a entrada para planejada.',
    true,
  );
}

export async function apagarEntrada(id: string): Promise<void> {
  exigirInternet();
  await executar(supabase.from('entradas_planejadas').delete().eq('id', id).select('id'), 'Não foi possível apagar a entrada.', true);
}

// ─── Sistemas de terminação ─────────────────────────────────────────────────

export async function criarSistema(farmId: string, dados: DadosSistema, id: string): Promise<void> {
  exigirInternet();
  await inserirSemDuplicar(
    () =>
      executar(
        supabase.from('sistemas_terminacao').insert({ ...dados, id, farm_id: farmId }),
        'Não foi possível salvar o sistema.',
      ),
    () => atualizarSistema(id, dados),
  );
}

export async function atualizarSistema(id: string, dados: DadosSistema): Promise<void> {
  exigirInternet();
  await executar(
    supabase.from('sistemas_terminacao').update(dados).eq('id', id).select('id'),
    'Não foi possível salvar o sistema.',
    true,
  );
}

/** Desativa (some da lista de lançamento, mantém as entradas) ou reativa. */
export async function definirSistemaAtivo(id: string, ativo: boolean): Promise<void> {
  exigirInternet();
  await executar(
    supabase.from('sistemas_terminacao').update({ ativo }).eq('id', id).select('id'),
    ativo ? 'Não foi possível reativar o sistema.' : 'Não foi possível desativar o sistema.',
    true,
  );
}

/** Apaga um sistema sem entradas. Com entradas, o banco recusa (23503). */
export async function apagarSistema(id: string): Promise<void> {
  exigirInternet();
  await executar(
    supabase.from('sistemas_terminacao').delete().eq('id', id).select('id'),
    'Não foi possível apagar o sistema.',
    true,
    MENSAGEM_SISTEMA_COM_ENTRADAS,
  );
}
