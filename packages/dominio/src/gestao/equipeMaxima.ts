import type { PapelNaEquipeMaxima } from '../autorizacao/acessoACentral.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';

export type LugarNaEquipeMaxima = {
  readonly papel: PapelNaEquipeMaxima;
  readonly regiaoId: string | null;
  readonly ativo: boolean;
};

export type MembroDaEquipeMaxima = {
  readonly usuarioId: string;
  readonly ativo: boolean;
  readonly lugares: ReadonlyArray<LugarNaEquipeMaxima>;
};

export type ComandoDaEquipeMaxima =
  | { readonly tipo: 'desativar' }
  | { readonly tipo: 'reativar' }
  | { readonly tipo: 'trocar_papel'; readonly papel: PapelNaEquipeMaxima; readonly regiaoId: string | null }
  | { readonly tipo: 'trocar_regiao'; readonly regiaoId: string };

export type RecusaDaEquipeMaxima =
  | { readonly codigo: 'registro_nao_encontrado' }
  | { readonly codigo: 'nao_muda_o_proprio_acesso' }
  | { readonly codigo: 'fora_do_alcance_na_equipe_maxima' }
  | { readonly codigo: 'ultima_diretoria_ativa' }
  | { readonly codigo: 'regiao_nao_combina_com_o_papel' }
  | { readonly codigo: 'situacao_nao_permite' };

export type ContextoDaEquipeMaxima = {
  readonly autor: MembroDaEquipeMaxima;
  readonly diretoriasAtivas: number;
};

export type DecisaoDaEquipeMaxima = {
  readonly membro: MembroDaEquipeMaxima;
  readonly cortaOAcesso: boolean;
  readonly devolveOAcesso: boolean;
  readonly liberaACarteira: boolean;
};

function lugaresAtivos(membro: MembroDaEquipeMaxima): ReadonlyArray<LugarNaEquipeMaxima> {
  return membro.ativo ? membro.lugares.filter((lugar) => lugar.ativo) : [];
}

function ehDaDiretoria(membro: MembroDaEquipeMaxima): boolean {
  return lugaresAtivos(membro).some((lugar) => lugar.papel === 'diretoria');
}

function regioesQueGerencia(membro: MembroDaEquipeMaxima): ReadonlyArray<string> {
  return lugaresAtivos(membro).flatMap((lugar) =>
    lugar.papel === 'gestor' && lugar.regiaoId !== null ? [lugar.regiaoId] : [],
  );
}

function ehConsultorDaRegiaoDoGestor(alvo: MembroDaEquipeMaxima, regioes: ReadonlyArray<string>): boolean {
  const ativos = alvo.lugares.filter((lugar) => lugar.ativo);
  return (
    ativos.length > 0 &&
    ativos.every((lugar) => lugar.papel === 'consultor' && lugar.regiaoId !== null && regioes.includes(lugar.regiaoId))
  );
}

function regiaoCombinaComOPapel(papel: PapelNaEquipeMaxima, regiaoId: string | null): boolean {
  if (papel === 'gestor') return regiaoId !== null;
  if (papel === 'consultor') return true;
  return regiaoId === null;
}

function alcancaOAlvo(
  autor: MembroDaEquipeMaxima,
  alvo: MembroDaEquipeMaxima,
  comando: ComandoDaEquipeMaxima,
): boolean {
  if (ehDaDiretoria(autor)) return true;
  const regioes = regioesQueGerencia(autor);
  if (regioes.length === 0 || !ehConsultorDaRegiaoDoGestor(alvo, regioes)) return false;
  if (comando.tipo === 'trocar_papel') return comando.papel === 'consultor' && regioesPermitidas(comando, regioes);
  if (comando.tipo === 'trocar_regiao') return regioes.includes(comando.regiaoId);
  return true;
}

function regioesPermitidas(comando: { readonly regiaoId: string | null }, regioes: ReadonlyArray<string>): boolean {
  return comando.regiaoId !== null && regioes.includes(comando.regiaoId);
}

function tiraAUltimaDiretoria(
  alvo: MembroDaEquipeMaxima,
  comando: ComandoDaEquipeMaxima,
  diretoriasAtivas: number,
): boolean {
  if (!ehDaDiretoria(alvo) || diretoriasAtivas > 1) return false;
  return comando.tipo === 'desativar' || (comando.tipo === 'trocar_papel' && comando.papel !== 'diretoria');
}

function papelAtual(alvo: MembroDaEquipeMaxima): PapelNaEquipeMaxima | null {
  return lugaresAtivos(alvo)[0]?.papel ?? alvo.lugares[0]?.papel ?? null;
}

function trocarLugar(
  alvo: MembroDaEquipeMaxima,
  papel: PapelNaEquipeMaxima,
  regiaoId: string | null,
): MembroDaEquipeMaxima {
  const outros = alvo.lugares
    .filter((lugar) => lugar.papel !== papel || lugar.regiaoId !== regiaoId)
    .map((lugar) => ({ ...lugar, ativo: false }));
  return { ...alvo, lugares: [...outros, { papel, regiaoId, ativo: true }] };
}

function aplicar(alvo: MembroDaEquipeMaxima, comando: ComandoDaEquipeMaxima): MembroDaEquipeMaxima | null {
  if (comando.tipo === 'desativar') return alvo.ativo ? { ...alvo, ativo: false } : null;
  if (comando.tipo === 'reativar') return alvo.ativo ? null : { ...alvo, ativo: true };
  if (!alvo.ativo) return null;
  if (comando.tipo === 'trocar_papel') return trocarLugar(alvo, comando.papel, comando.regiaoId);
  const papel = papelAtual(alvo);
  return papel === null ? null : trocarLugar(alvo, papel, comando.regiaoId);
}

function deixaDeSerConsultor(antes: MembroDaEquipeMaxima, depois: MembroDaEquipeMaxima): boolean {
  const consultorAntes = lugaresAtivos(antes).some((lugar) => lugar.papel === 'consultor');
  const consultorDepois = lugaresAtivos(depois).some((lugar) => lugar.papel === 'consultor');
  return consultorAntes && !consultorDepois;
}

function papelEDestino(comando: ComandoDaEquipeMaxima, alvo: MembroDaEquipeMaxima) {
  if (comando.tipo === 'trocar_papel') return { papel: comando.papel, regiaoId: comando.regiaoId };
  if (comando.tipo === 'trocar_regiao') return { papel: papelAtual(alvo), regiaoId: comando.regiaoId };
  return null;
}

function destinoInvalido(comando: ComandoDaEquipeMaxima, alvo: MembroDaEquipeMaxima): boolean {
  const destino = papelEDestino(comando, alvo);
  if (destino === null) return false;
  return destino.papel === null || !regiaoCombinaComOPapel(destino.papel, destino.regiaoId);
}

function recusaAntesDeAplicar(
  alvo: MembroDaEquipeMaxima,
  comando: ComandoDaEquipeMaxima,
  { autor, diretoriasAtivas }: ContextoDaEquipeMaxima,
): RecusaDaEquipeMaxima | null {
  if (alvo.usuarioId === autor.usuarioId) return { codigo: 'nao_muda_o_proprio_acesso' };
  if (!alcancaOAlvo(autor, alvo, comando)) return { codigo: 'fora_do_alcance_na_equipe_maxima' };
  if (destinoInvalido(comando, alvo)) return { codigo: 'regiao_nao_combina_com_o_papel' };
  if (tiraAUltimaDiretoria(alvo, comando, diretoriasAtivas)) return { codigo: 'ultima_diretoria_ativa' };
  return null;
}

export function decidirGestaoDaEquipeMaxima(
  alvo: MembroDaEquipeMaxima | null,
  comando: ComandoDaEquipeMaxima,
  contexto: ContextoDaEquipeMaxima,
): Resultado<DecisaoDaEquipeMaxima, RecusaDaEquipeMaxima> {
  if (alvo === null) return falha({ codigo: 'registro_nao_encontrado' });
  const recusa = recusaAntesDeAplicar(alvo, comando, contexto);
  if (recusa !== null) return falha(recusa);
  const membro = aplicar(alvo, comando);
  if (membro === null) return falha({ codigo: 'situacao_nao_permite' });
  return sucesso({
    membro,
    cortaOAcesso: comando.tipo === 'desativar',
    devolveOAcesso: comando.tipo === 'reativar',
    liberaACarteira: comando.tipo === 'desativar' || deixaDeSerConsultor(alvo, membro),
  });
}

export function clientesQueSaemDoMembro(
  atribuicoes: ReadonlyArray<{ readonly clienteId: string; readonly consultorId: string }>,
  usuarioId: string,
): number {
  return new Set(atribuicoes.filter((a) => a.consultorId === usuarioId).map((a) => a.clienteId)).size;
}
