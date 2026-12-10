import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { D2 } from './idsDoD2Contrato.ts';
import { relogioDoServidor } from './relogio.ts';

function diaDeHoje(): Date {
  return new Date(relogioDoServidor.agora());
}

function daquiAUmAno(): string {
  const hoje = diaDeHoje();
  const futuro = new Date(hoje.getTime());
  futuro.setUTCFullYear(hoje.getUTCFullYear() + 1);
  return futuro.toISOString().slice(0, 10);
}

export async function registrarAjusteDeMortalidade(cliente: ClienteDoServidor, autor: string): Promise<void> {
  const { error } = await cliente.rpc('registrar_ajuste_dos_alertas_da_fazenda', {
    p_fazenda_id: D2.fazenda,
    p_valores: { 'mortalidade.percentual': 1000 },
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

async function publicarVersaoDeAlertas(cliente: ClienteDoServidor, autor: string): Promise<void> {
  const publicada = await cliente
    .from('padrao_versao')
    .update({
      estado: 'publicada',
      vigente_desde: daquiAUmAno(),
      publicado_por: autor,
      publicado_em: '2026-12-10T12:00:00.000Z',
    })
    .eq('id', D2.versaoNaoVigente);
  if (publicada.error !== null) throw new Error(`D2.1: ${publicada.error.message}`);
}

export async function criarVersaoDeAlertasNaoVigente(cliente: ClienteDoServidor, autor: string): Promise<void> {
  const numero = (await proximoNumeroDeAlertas(cliente)) + 1;
  const versao = await cliente.from('padrao_versao').insert({
    id: D2.versaoNaoVigente,
    tipo: 'alertas',
    numero,
  });
  if (versao.error !== null) throw new Error(`D2.1: ${versao.error.message}`);
  const documento = await cliente.from('padrao_documento').insert({
    id: D2.documentoNaoVigente,
    padrao_versao_id: D2.versaoNaoVigente,
    padrao_tipo: 'alertas',
    conteudo: {
      tipo: 'alertas',
      itens: [
        { id: 'mortalidade', limite: '> 100 % ao ano (12 meses)' },
        { id: 'estoque', limite: 'dura < 1000 dias' },
      ],
    },
  });
  if (documento.error !== null) throw new Error(`D2.1: ${documento.error.message}`);
  await publicarVersaoDeAlertas(cliente, autor);
}
