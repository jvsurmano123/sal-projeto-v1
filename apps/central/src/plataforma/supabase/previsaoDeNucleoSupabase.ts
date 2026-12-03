import { falha, sucesso, type Resultado } from '@central/dominio';
import type { PrevisaoDeNucleoDaCarteira } from '../../funcionalidades/consultor/tipos.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { linhasOuFalha, quemSou } from './leitoresDoConsultorSupabase.ts';
import { previsaoDaCarteira } from './previsaoDaCarteira.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';

type Falha = { readonly codigo: string };

async function lerFazendasDaCarteira(cliente: ClienteSupabase) {
  const eu = await quemSou(cliente);
  if (!eu.ok) return eu;
  const vinculos = linhasOuFalha(
    await cliente
      .from('vinculo_fazenda')
      .select('fazenda (id, cliente_id, regiao_id, ativa, cliente (id, nome))')
      .eq('usuario_id', eu.valor),
  );
  if (!vinculos.ok) return vinculos;
  return sucesso(vinculos.valor.map(({ fazenda }) => fazenda).filter(({ ativa }) => ativa));
}

async function lerPlanos(cliente: ClienteSupabase, fazendas: ReadonlyArray<string>) {
  const ids = [...fazendas];
  const [documentos, itens, rebanho, suplementos, embalagens] = await Promise.all([
    cliente
      .from('documento')
      .select('fazenda_id, ano, versao_publicada_id')
      .eq('tipo', 'pan')
      .not('versao_publicada_id', 'is', null)
      .in('fazenda_id', ids),
    cliente
      .from('pan_item')
      .select('documento_versao_id, categoria_id, mes, g_cab_dia, suplemento_id')
      .in('fazenda_id', ids),
    cliente
      .from('pan_rebanho_planejado')
      .select('documento_versao_id, categoria_id, mes, cabecas')
      .in('fazenda_id', ids),
    cliente.from('suplemento').select('id, nome').in('fazenda_id', ids),
    cliente.from('embalagem').select('suplemento_id, peso_kg').eq('ativo', true).in('fazenda_id', ids),
  ]);
  const falhou = [documentos, itens, rebanho, suplementos, embalagens].find(({ error }) => error !== null);
  if (falhou !== undefined) return falha(falhaDaConsulta(falhou.status));
  return sucesso({
    documentos: documentos.data ?? [],
    itens: itens.data ?? [],
    rebanho: rebanho.data ?? [],
    suplementos: suplementos.data ?? [],
    embalagens: embalagens.data ?? [],
  });
}

export async function lerPrevisaoDeNucleoSupabase(
  cliente: ClienteSupabase,
  hoje: string,
): Promise<Resultado<PrevisaoDeNucleoDaCarteira, Falha>> {
  const fazendas = await lerFazendasDaCarteira(cliente);
  if (!fazendas.ok) return fazendas;
  const planos = await lerPlanos(
    cliente,
    fazendas.valor.map(({ id }) => id),
  );
  if (!planos.ok) return planos;
  const { embalagens, ...nucleo } = planos.valor;
  const clientes = new Map(fazendas.valor.map(({ cliente: dono }) => [dono.id, dono]));
  return sucesso(
    previsaoDaCarteira({
      hoje,
      clientes: [...clientes.values()],
      nucleo: { ...nucleo, fazendas: fazendas.valor },
      embalagens,
    }),
  );
}
