import { beforeAll, describe, expect, it } from 'vitest';
import { SENHA_LOCAL_DO_SEED } from '../../../../../../scripts/semear-banco.mjs';
import { analisarPastagens } from '@central/dominio';
import { relogioDoAparelho } from '../../relogio.ts';
import { criarClienteSupabase, type ClienteSupabase } from '../clienteSupabase.ts';
import { criarLeitorDaFazendaDoDonoSupabase } from '../fazendaDoDono/leitorDaFazendaDoDonoSupabase.ts';
import { criarLeitorDePastagemSupabase } from '../leitorDePastagemSupabase.ts';
import { criarLeitorDaAnaliseDaPastagem, criarLeitorDasAreasEChuva } from './leitorDasAreasEChuva.ts';
import { criarLeitorDoMapa } from './leitorDoMapa.ts';
import { lerPastosDaFazenda } from './lerPastosDaFazenda.ts';
import { pastosDaTela } from './pastosDaTela.ts';

function exigir(nome: string): string {
  const valor = process.env[nome];
  if (valor === undefined || valor === '') {
    throw new Error(`O teste de integração precisa de ${nome} do Supabase local (pnpm -s banco:status -o env).`);
  }
  return valor;
}

async function entrarComo(email: string): Promise<ClienteSupabase> {
  const cliente = criarClienteSupabase({ url: exigir('API_URL'), chavePublica: exigir('ANON_KEY') });
  const { error } = await cliente.auth.signInWithPassword({ email, password: SENHA_LOCAL_DO_SEED });
  if (error !== null) throw new Error(`Não entrou como ${email}: ${error.message}`);
  return cliente;
}

let cliente: ClienteSupabase;
let fazendaId: string;

beforeAll(async () => {
  cliente = await entrarComo('admin@serradourada.test');
  const fazenda = await cliente.from('fazenda').select('id').limit(1).maybeSingle();
  if (fazenda.error !== null || fazenda.data === null) throw new Error('O seed não tem fazenda visível para o admin.');
  fazendaId = fazenda.data.id;
});

describe('E7 · pastagem real no Supabase local', () => {
  it('T-230 · o mapa lê os pastos reais, sem OSM e com a época do suporte vinda do manejo (D-959, D-203)', async () => {
    const mapa = await criarLeitorDoMapa({ cliente, relogio: relogioDoAparelho })(fazendaId);

    expect(mapa.ok).toBe(true);
    if (!mapa.ok) return;
    expect(mapa.valor.origem).toBe('real');
    expect(mapa.valor.conteudo.mapaBase.urlDosTiles).toBe('');
    expect(mapa.valor.conteudo.pastos.length).toBeGreaterThan(0);
    expect(mapa.valor.conteudo.mapaOffline.tamanho).not.toBe('');
    expect(mapa.valor.conteudo.epocaDoSuporte).not.toBe('sem base · nenhum pasto com forrageira');
  });

  it('T-232 · D-913 · o suporte vem da tabela padrão da forrageira com o ajuste do pasto', async () => {
    const leitura = await lerPastosDaFazenda({ cliente, relogio: relogioDoAparelho }, fazendaId);

    expect(leitura.ok).toBe(true);
    if (!leitura.ok) return;
    const pastos = pastosDaTela(leitura.valor);
    expect(pastos.length).toBeGreaterThan(0);
    expect(pastos.some((pasto) => pasto.suporteUaHa > 0)).toBe(true);
    expect(pastos.every((pasto) => pasto.areaHa > 0)).toBe(true);
  });

  it('T-235 · as áreas integradas e a chuva respondem com o leitor real', async () => {
    const areas = await criarLeitorDasAreasEChuva({ cliente, relogio: relogioDoAparelho })(fazendaId);

    expect(areas.ok).toBe(true);
    if (!areas.ok) return;
    expect(areas.valor.origem).toBe('real');
    expect(Array.isArray(areas.valor.conteudo.areas)).toBe(true);
    expect(Array.isArray(areas.valor.conteudo.pluviometros)).toBe(true);
  });

  it('T-236 · a análise calcula a eficiência de área com o leitor real (D-844)', async () => {
    const leitura = await lerPastosDaFazenda({ cliente, relogio: relogioDoAparelho }, fazendaId);
    expect(leitura.ok).toBe(true);
    if (!leitura.ok) return;
    const pastos = pastosDaTela(leitura.valor);
    const analise = analisarPastagens(
      pastos.map((pasto) => ({
        areaHa: pasto.areaHa,
        areaEfetivaHa: pasto.areaEfetivaHa,
        infestacao: pasto.perfilDeInvasoras === 'sem base' ? null : pasto.nivelDeInfestacao,
      })),
      { boa: 80, media: 60 },
    );
    const lida = await criarLeitorDaAnaliseDaPastagem({ cliente, relogio: relogioDoAparelho })(fazendaId);

    expect(lida.ok).toBe(true);
    if (!lida.ok) return;
    expect(lida.valor.conteudo.eficienciaDeArea).toBeCloseTo(analise.eficienciaDeArea ?? 0, 6);
    expect(lida.valor.conteudo.semAvaliacao).toBe(analise.pastosComAvaliacao === 0);
  });

  it('T-231 · a ficha do pasto lê avaliações, tratos, vedações e a linha do tempo', async () => {
    const leitura = await lerPastosDaFazenda({ cliente, relogio: relogioDoAparelho }, fazendaId);
    expect(leitura.ok).toBe(true);
    if (!leitura.ok) return;
    const [pasto] = leitura.valor.pastos;
    expect(pasto).toBeDefined();
    if (pasto === undefined) return;
    const leitor = criarLeitorDePastagemSupabase(cliente);
    const ficha = await leitor.lerFichaDoPasto(fazendaId, pasto.id);

    expect(ficha.ok).toBe(true);
    if (!ficha.ok) return;
    expect(Array.isArray(ficha.valor.tratos)).toBe(true);
    expect(Array.isArray(ficha.valor.linhaDoTempo)).toBe(true);
    expect(['sem_planejamento', 'em_aberto', 'cumprida', 'parcial']).toContain(
      ficha.valor.comparacaoDaVedacao.situacao,
    );
  });

  it('D-884 · D-352 · o dono lê os pastos reais e a versão entregue, sem carga suporte viva', async () => {
    const leitor = criarLeitorDaFazendaDoDonoSupabase(cliente, relogioDoAparelho);
    const pastagem = await leitor.lerPastagem(fazendaId);

    expect(pastagem.ok).toBe(true);
    if (!pastagem.ok) return;
    expect(pastagem.valor.origem).toBe('banco');
    expect(Array.isArray(pastagem.valor.conteudo.pastos)).toBe(true);
    expect(pastagem.valor.conteudo.versaoEntregue).toBeNull();
    expect(
      pastagem.valor.conteudo.pastos.every((pasto) => pasto.lotacao === 'sem_entrega' || pasto.lotacao === 'vedado'),
    ).toBe(true);
  });
});
