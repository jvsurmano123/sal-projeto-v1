import { falha, sucesso, type Resultado } from '@central/dominio';
import type { Autenticador, FalhaDeConexao } from '../autorizacao/portas.ts';
import type { FazendaComVinculo, LeitorDaCarteira } from './portas.ts';

export type FazendaDaCarteira = Omit<FazendaComVinculo, 'ativa'>;

export type ErroDaCarteira = FalhaDeConexao | { readonly codigo: 'sem_sessao' };

export type DependenciasDaCarteira = {
  readonly autenticador: Autenticador;
  readonly carteira: LeitorDaCarteira;
};

const ORDEM_ALFABETICA = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true });

function compararFazendas(uma: FazendaDaCarteira, outra: FazendaDaCarteira) {
  return ORDEM_ALFABETICA.compare(uma.clienteNome, outra.clienteNome) || ORDEM_ALFABETICA.compare(uma.nome, outra.nome);
}

function semRepetir(fazendas: ReadonlyArray<FazendaComVinculo>) {
  return [...new Map(fazendas.map((fazenda) => [fazenda.fazendaId, fazenda])).values()];
}

function paraFazendaDaCarteira(fazenda: FazendaComVinculo): FazendaDaCarteira {
  return {
    fazendaId: fazenda.fazendaId,
    nome: fazenda.nome,
    municipio: fazenda.municipio,
    uf: fazenda.uf,
    clienteId: fazenda.clienteId,
    clienteNome: fazenda.clienteNome,
  };
}

export async function lerFazendasDaSessao(
  dependencias: DependenciasDaCarteira,
): Promise<Resultado<ReadonlyArray<FazendaDaCarteira>, ErroDaCarteira>> {
  const estado = await dependencias.autenticador.lerSessao();
  if (estado.tipo !== 'ativa') return falha({ codigo: 'sem_sessao' });
  const lidas = await dependencias.carteira.lerFazendasComVinculo(estado.sessao.usuarioId);
  if (!lidas.ok) return lidas;
  const fazendas = semRepetir(lidas.valor)
    .filter((fazenda) => fazenda.ativa)
    .map(paraFazendaDaCarteira);
  return sucesso(fazendas.sort(compararFazendas));
}
