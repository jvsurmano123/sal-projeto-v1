import { falha, sucesso } from '@central/dominio';
import { ligarNotasDoPbc, type ServidorDasNotasDoPbc, type ServidorDoPbcEmPdf } from '../pbc.ts';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDoServidor, criarClienteDoUsuario } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';
import { criarLeitorDoUsuarioSupabase } from './leitorDoUsuarioSupabase.ts';
import { gerarPdfDoPbc } from './pdf-da-entrega/pbcEmPdf.ts';
import { relogioDoServidor } from './relogio.ts';
import { criarRepositorioDasNotasDoPbcSupabase } from './repositorioDasNotasDoPbcSupabase.ts';

function campo(valor: unknown, nome: string): unknown {
  if (typeof valor !== 'object' || valor === null || !(nome in valor)) return undefined;
  return Reflect.get(valor, nome);
}

function texto(valor: unknown, padrao: string): string {
  return typeof valor === 'string' && valor.trim() !== '' ? valor : padrao;
}

function alertasCriticosAbertos(alertas: unknown): number {
  if (!Array.isArray(alertas)) return 0;
  return alertas.filter((alerta) => campo(alerta, 'situacao') === 'aberto' && campo(alerta, 'gravidade') === 'critico')
    .length;
}

export function cabecalhoDoPbcDaRpc(retorno: unknown) {
  const fazenda = campo(retorno, 'fazenda');
  return {
    fazenda: texto(campo(fazenda, 'nome'), 'Fazenda'),
    cliente: texto(campo(campo(fazenda, 'cliente'), 'nome'), 'Cliente'),
    consultora: texto(campo(retorno, 'consultora'), 'Equipe Máxima'),
    alertasCriticos: alertasCriticosAbertos(campo(retorno, 'alertas')),
  };
}

export function comporNotasDoPbc(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDasNotasDoPbc {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarNotasDoPbc(criarLeitorDoUsuarioSupabase(cliente), criarRepositorioDasNotasDoPbcSupabase(cliente));
}

function criarLeitorDoCabecalho(ambiente: AmbienteDoServidor): ServidorDoPbcEmPdf['lerCabecalho'] {
  return async (fazendaId, token) => {
    const resposta = await criarClienteDoUsuario(ambiente, token).rpc('pbc_da_fazenda', { p_fazenda_id: fazendaId });
    if (resposta.error !== null) return falha(falhaDoSupabase(resposta.status));
    if (resposta.data === null) return falha({ codigo: 'sem_vinculo_com_a_fazenda' });
    return sucesso(cabecalhoDoPbcDaRpc(resposta.data));
  };
}

function criarLeitorDasNotas(ambiente: AmbienteDoServidor): ServidorDoPbcEmPdf['lerNotas'] {
  return async (fazendaId, token) => {
    const resposta = await criarClienteDoUsuario(ambiente, token)
      .from('nota_do_pbc')
      .select('texto, autor_nome, criado_em, visibilidade')
      .eq('fazenda_id', fazendaId)
      .order('criado_em', { ascending: false })
      .limit(50);
    if (resposta.error !== null) return falha(falhaDoSupabase(resposta.status));
    return sucesso(
      resposta.data.map((linha) => ({
        texto: linha.texto,
        autor: linha.autor_nome,
        criadaEm: linha.criado_em,
        visibilidade: linha.visibilidade === 'privada' ? ('privada' as const) : ('publica' as const),
      })),
    );
  };
}

export function comporPbcEmPdf(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDoPbcEmPdf {
  return {
    lerUsuarioParaAutorizar: criarLeitorDoUsuarioSupabase(criarClienteDoServidor(ambiente)),
    lerCabecalho: criarLeitorDoCabecalho(ambiente),
    lerNotas: criarLeitorDasNotas(ambiente),
    gerarPdf: gerarPdfDoPbc,
    agora: () => new Date(relogioDoServidor.agora()),
  };
}
