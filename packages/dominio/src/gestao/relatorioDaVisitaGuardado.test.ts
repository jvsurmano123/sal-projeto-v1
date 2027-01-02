import { describe, expect, it } from 'vitest';
import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import {
  conferirEntregaDoRelatorio,
  congelarRelatorio,
  novidadeDepoisDaEntrega,
  podeEntregarORelatorio,
} from './entregaDoRelatorio.ts';
import { codigo, daFazenda, daMaxima, donoDaFazenda, FAZENDA, por, SEM_VINCULO } from './gestaoDeTeste.ts';
import { decidirRelatorio, podeEscreverORelatorio, type ComandoDoRelatorio } from './relatorioDaVisitaGuardado.ts';
import { fontesDeTeste, fotoDe, respondido, VISITA_DE_TESTE } from './relatorioDeTeste.ts';
import { montarRelatorio } from './relatorioMontado.ts';

const RESPONSAVEL = daMaxima('consultor_responsavel');
const SECUNDARIO = daMaxima('consultor_secundario');
const FOTOS = [fotoDe('f1', 'limpo'), fotoDe('painel', null, 'odometro_inicial')];
const BASE = { atual: null, visita: VISITA_DE_TESTE, fotos: FOTOS };
const SALVAR: ComandoDoRelatorio = { tipo: 'salvar_resumo', resumo: 'Texto', lido: null };
const PRIMEIRO = decidirRelatorio(BASE, SALVAR, por(RESPONSAVEL));
const GUARDADO = PRIMEIRO.ok ? PRIMEIRO.valor : null;

type CasoDoPapel = readonly [papel: string, usuario: UsuarioParaAutorizar, pode: ReadonlyArray<'escreve' | 'entrega'>];

const PAPEIS: ReadonlyArray<CasoDoPapel> = [
  ['responsável', RESPONSAVEL, ['escreve', 'entrega']],
  ['secundário', SECUNDARIO, []],
  ['gestor da região', daMaxima('gestor_regiao'), ['entrega']],
  ['diretoria', daMaxima('diretoria'), ['entrega']],
  ['diretoria técnica', daMaxima('diretoria_tecnica'), ['entrega']],
  ['suporte', daMaxima('suporte'), []],
  ['dono', donoDaFazenda(), []],
  ['administrador', daFazenda('admin'), []],
  ['gerente', daFazenda('gerente'), []],
  ['capataz', daFazenda('capataz'), []],
  ['vaqueiro', daFazenda('vaqueiro'), []],
  ['suplementador', daFazenda('suplementador'), []],
  ['leitura', daFazenda('leitura'), []],
  ['sem vínculo', SEM_VINCULO, []],
];

describe('SAA-267 · placar 20 · quem escreve e quem entrega o relatório', () => {
  it.each(PAPEIS)('%s, em visita de outra pessoa', (_, usuario, pode) => {
    const visita = { fazendaId: FAZENDA, consultorId: 'outra-pessoa' };
    expect(podeEscreverORelatorio(usuario, visita).ok).toBe(pode.includes('escreve'));
    expect(podeEntregarORelatorio(usuario, FAZENDA).ok).toBe(pode.includes('entrega'));
  });

  it('o secundário escreve o da visita que fez, e continua sem entregar', () => {
    expect(podeEscreverORelatorio(SECUNDARIO, { fazendaId: FAZENDA, consultorId: SECUNDARIO.id }).ok).toBe(true);
    expect(codigo(podeEntregarORelatorio(SECUNDARIO, FAZENDA))).toBe('acao_fora_do_perfil');
  });

  it('ter feito a visita não basta sem vínculo com a fazenda', () => {
    const visita = { fazendaId: 'outra-fazenda', consultorId: SECUNDARIO.id };
    expect(codigo(podeEscreverORelatorio(SECUNDARIO, visita))).toBe('sem_vinculo_com_a_fazenda');
  });
});

describe('SAA-267 · placar 12 · salvar o resumo', () => {
  it('cria com a versão 1 e soma uma a cada gravação', () => {
    expect(GUARDADO).toMatchObject({ id: VISITA_DE_TESTE.id, versao: 1, resumo: 'Texto', fotos: [] });
    const segundo = decidirRelatorio(
      { ...BASE, atual: GUARDADO },
      { tipo: 'salvar_resumo', resumo: 'Texto novo', lido: 'Texto' },
      por(RESPONSAVEL),
    );
    expect(segundo).toMatchObject({ valor: { versao: 2, resumo: 'Texto novo' } });
  });

  it('não sobrescreve o que outra pessoa escreveu, e aceita repetir o mesmo texto', () => {
    const base = { ...BASE, atual: GUARDADO };
    const salvar = (resumo: string) =>
      codigo(decidirRelatorio(base, { tipo: 'salvar_resumo', resumo, lido: null }, por(RESPONSAVEL)));
    expect(salvar('Outro texto')).toBe('resumo_mudou');
    expect(salvar('Texto')).toBe('ok');
  });

  it('só depois do check-out, e só em visita que existe', () => {
    const aberta = { ...VISITA_DE_TESTE, situacao: 'em_andamento' } as const;
    expect(codigo(decidirRelatorio({ ...BASE, visita: aberta }, SALVAR, por(RESPONSAVEL)))).toBe(
      'situacao_nao_permite',
    );
    expect(codigo(decidirRelatorio({ ...BASE, visita: null }, SALVAR, por(RESPONSAVEL)))).toBe(
      'registro_nao_encontrado',
    );
    expect(codigo(decidirRelatorio(BASE, SALVAR, por(SECUNDARIO)))).toBe('nao_e_o_responsavel');
  });
});

describe('SAA-267 · placar 13 · escolher fotos', () => {
  const escolher = (fotoId: string) =>
    decidirRelatorio(
      { ...BASE, atual: GUARDADO },
      { tipo: 'escolher_fotos', escolhas: [{ fotoId, vai: true }] },
      por(RESPONSAVEL),
    );

  it('guarda a escolha sem mexer no resumo', () => {
    expect(escolher('f1')).toMatchObject({ valor: { resumo: 'Texto', fotos: [{ fotoId: 'f1', vai: true }] } });
  });

  it.each(['painel', 'de-outra-visita'])('recusa a foto %s', (fotoId) => {
    expect(codigo(escolher(fotoId))).toBe('foto_fora_do_relatorio');
  });
});

describe('SAA-267 · placares 12 e 16 · entregar e perceber o que veio depois', () => {
  const fontes = fontesDeTeste([respondido('limpo', 'problema')], { guardado: GUARDADO, fotos: FOTOS });
  const montado = montarRelatorio(fontes);
  const entrega = { relatorio: congelarRelatorio(montado) };

  it('sem resumo ou sem check-out não entrega', () => {
    const semResumo = montarRelatorio({ ...fontes, visita: { ...fontes.visita, relatorio: ' ' }, guardado: null });
    const conferir = (visita: typeof VISITA_DE_TESTE, relatorio = montado, quem = RESPONSAVEL) =>
      codigo(conferirEntregaDoRelatorio(quem, visita, relatorio));
    expect(conferir(VISITA_DE_TESTE)).toBe('ok');
    expect(conferir(VISITA_DE_TESTE, semResumo)).toBe('resumo_obrigatorio');
    expect(conferir({ ...VISITA_DE_TESTE, checkoutEm: null })).toBe('visita_sem_checkout');
    expect(conferir(VISITA_DE_TESTE, montado, SECUNDARIO)).toBe('acao_fora_do_perfil');
  });

  it('distingue dado que chegou de texto ou foto que mudou', () => {
    const guardado = GUARDADO === null ? null : { ...GUARDADO, resumo: 'Texto revisto' };
    expect(novidadeDepoisDaEntrega(entrega, montado)).toBeNull();
    expect(novidadeDepoisDaEntrega(entrega, montarRelatorio({ ...fontes, guardado }))).toBe('texto_ou_fotos');
    const comFoto = montarRelatorio({ ...fontes, fotos: [...FOTOS, fotoDe('f2', 'limpo')] });
    expect(novidadeDepoisDaEntrega(entrega, comFoto)).toBe('dados_novos');
  });

  it('entrega antiga, sem relatório congelado, não gera aviso', () => {
    expect(novidadeDepoisDaEntrega({ relatorio: null }, montado)).toBeNull();
  });
});
