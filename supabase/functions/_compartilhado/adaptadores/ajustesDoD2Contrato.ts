import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { D2 } from './idsDoD2Contrato.ts';
import { relogioDoServidor } from './relogio.ts';

export async function registrarAjusteDeMortalidade(
  cliente: ClienteDoServidor,
  autor: string,
  percentual = 1000,
): Promise<void> {
  const { error } = await cliente.rpc('registrar_ajuste_dos_alertas_da_fazenda', {
    p_fazenda_id: D2.fazenda,
    p_valores: { 'mortalidade.percentual': percentual },
    p_justificativa: 'Contrato D2.1',
    p_autor_id: autor,
  });
  if (error !== null) throw new Error(`D2.1: ${error.message}`);
}

async function proximoNumeroDeAlertas(cliente: ClienteDoServidor): Promise<number> {
  const { data, error } = await cliente
    .from('padrao_versao')
    .select('numero')
    .eq('tipo', 'alertas')
    .eq('estado', 'publicada')
    .order('numero', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error !== null) throw new Error(`D2.1: ${error.message}`);
  return data?.numero ?? 0;
}

type VersaoDeAlertas = {
  readonly versaoId: string;
  readonly documentoId: string;
  readonly mortalidade: string;
  readonly estoque: string;
  readonly vigenteDesde: string;
};

async function publicarVersaoDeAlertas(
  cliente: ClienteDoServidor,
  autor: string,
  versao: VersaoDeAlertas,
): Promise<void> {
  const publicada = await cliente
    .from('padrao_versao')
    .update({
      estado: 'publicada',
      vigente_desde: versao.vigenteDesde,
      publicado_por: autor,
      publicado_em: '2026-12-10T12:00:00.000Z',
    })
    .eq('id', versao.versaoId);
  if (publicada.error !== null) throw new Error(`D2.1: ${publicada.error.message}`);
}

async function criarVersaoDeAlertas(cliente: ClienteDoServidor, autor: string, versao: VersaoDeAlertas): Promise<void> {
  const numero = (await proximoNumeroDeAlertas(cliente)) + 1;
  const criada = await cliente.from('padrao_versao').insert({ id: versao.versaoId, tipo: 'alertas', numero });
  if (criada.error !== null) throw new Error(`D2.1: ${criada.error.message}`);
  const documento = await cliente.from('padrao_documento').insert({
    id: versao.documentoId,
    padrao_versao_id: versao.versaoId,
    padrao_tipo: 'alertas',
    conteudo: {
      tipo: 'alertas',
      itens: [
        { id: 'mortalidade', limite: versao.mortalidade },
        { id: 'estoque', limite: versao.estoque },
      ],
    },
  });
  if (documento.error !== null) throw new Error(`D2.1: ${documento.error.message}`);
  await publicarVersaoDeAlertas(cliente, autor, versao);
}

function diaDeHoje(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Cuiaba' }).format(new Date(relogioDoServidor.agora()));
}

function daquiAUmAno(): string {
  const hoje = new Date(`${diaDeHoje()}T12:00:00.000Z`);
  const futuro = new Date(hoje.getTime());
  futuro.setUTCFullYear(hoje.getUTCFullYear() + 1);
  return futuro.toISOString().slice(0, 10);
}

export async function criarVersaoDeAlertasNaoVigente(cliente: ClienteDoServidor, autor: string): Promise<void> {
  await criarVersaoDeAlertas(cliente, autor, {
    versaoId: D2.versaoNaoVigente,
    documentoId: D2.documentoNaoVigente,
    mortalidade: '> 100 % ao ano (12 meses)',
    estoque: 'dura < 1000 dias',
    vigenteDesde: daquiAUmAno(),
  });
}

export async function criarVersaoDeAlertasDeHoje(
  cliente: ClienteDoServidor,
  autor: string,
  vigenteDesde: string,
): Promise<void> {
  await criarVersaoDeAlertas(cliente, autor, {
    versaoId: D2.versaoDeHoje,
    documentoId: D2.documentoDeHoje,
    mortalidade: '> 100 % ao ano (12 meses)',
    estoque: 'dura < 10 dias',
    vigenteDesde,
  });
}
