import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import { exigirPapel, type ContextoDoComando, type RecusaDoComando } from './registro.ts';

export type TrocaTemporariaDoCliente = {
  readonly consultorId: string;
  readonly inicio: string;
  readonly fim: string;
};

export type CarteiraDoCliente = {
  readonly id: string;
  readonly versao: number;
  readonly fazendaIds: ReadonlyArray<string>;
  readonly responsavelId: string | null;
  readonly secundarioId: string | null;
  readonly trocaTemporaria: TrocaTemporariaDoCliente | null;
};

export type ComandoDaCarteira =
  | { readonly tipo: 'trocar_responsavel'; readonly consultorId: string; readonly inicio: string }
  | { readonly tipo: 'trocar_secundario'; readonly consultorId: string | null; readonly inicio: string }
  | { readonly tipo: 'troca_temporaria'; readonly consultorId: string; readonly inicio: string; readonly fim: string };

export type RecusaDaCarteira =
  | RecusaDoComando
  | { readonly codigo: 'sem_mudanca' }
  | { readonly codigo: 'responsavel_igual_ao_secundario' }
  | { readonly codigo: 'inicio_no_passado' }
  | { readonly codigo: 'fim_antes_do_inicio' };

type Decisao = Resultado<CarteiraDoCliente, RecusaDaCarteira>;

const QUEM_DISTRIBUI = ['gestor_regiao', 'diretoria'] as const;
const MS_POR_DIA = 86_400_000;
const TAMANHO_DO_DIA = 10;

function recusaDeQuem(autor: UsuarioParaAutorizar, fazendaIds: ReadonlyArray<string>): RecusaDaCarteira | null {
  if (fazendaIds.length === 0) return { codigo: 'sem_vinculo_com_a_fazenda' };
  for (const fazendaId of fazendaIds) {
    const permitido = exigirPapel(autor, fazendaId, QUEM_DISTRIBUI);
    if (!permitido.ok) return permitido.erro;
  }
  return null;
}

function ontemDe(agora: string): string {
  return new Date(Date.parse(agora) - MS_POR_DIA).toISOString().slice(0, TAMANHO_DO_DIA);
}

function trocarFixo(atual: CarteiraDoCliente, comando: Exclude<ComandoDaCarteira, { tipo: 'troca_temporaria' }>) {
  const responsavel = comando.tipo === 'trocar_responsavel';
  const anterior = responsavel ? atual.responsavelId : atual.secundarioId;
  const outro = responsavel ? atual.secundarioId : atual.responsavelId;
  if (comando.consultorId === anterior) return falha({ codigo: 'sem_mudanca' } as const);
  if (comando.consultorId !== null && comando.consultorId === outro) {
    return falha({ codigo: 'responsavel_igual_ao_secundario' } as const);
  }
  const campo = responsavel ? { responsavelId: comando.consultorId } : { secundarioId: comando.consultorId };
  return sucesso({ ...atual, ...campo, versao: atual.versao + 1 });
}

function trocarPorUmTempo(atual: CarteiraDoCliente, comando: Extract<ComandoDaCarteira, { tipo: 'troca_temporaria' }>) {
  if (comando.fim <= comando.inicio) return falha({ codigo: 'fim_antes_do_inicio' } as const);
  if (atual.responsavelId === null || atual.trocaTemporaria !== null) {
    return falha({ codigo: 'situacao_nao_permite' } as const);
  }
  if (comando.consultorId === atual.responsavelId) return falha({ codigo: 'sem_mudanca' } as const);
  const { consultorId, inicio, fim } = comando;
  return sucesso({ ...atual, trocaTemporaria: { consultorId, inicio, fim }, versao: atual.versao + 1 });
}

export function decidirCarteira(
  atual: CarteiraDoCliente | null,
  comando: ComandoDaCarteira,
  { autor, agora }: ContextoDoComando,
): Decisao {
  if (atual === null) return falha({ codigo: 'registro_nao_encontrado' });
  const recusa = recusaDeQuem(autor, atual.fazendaIds);
  if (recusa !== null) return falha(recusa);
  if (comando.inicio < ontemDe(agora)) return falha({ codigo: 'inicio_no_passado' });
  return comando.tipo === 'troca_temporaria' ? trocarPorUmTempo(atual, comando) : trocarFixo(atual, comando);
}
