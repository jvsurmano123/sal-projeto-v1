import { falha, sucesso, type Resultado } from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { NotaDoIndicadorDaTelaDeVisao } from '../pagina-do-cliente/index.ts';
import { lerLinhaDeBaseDoPbc, type ConsultaDaJanelaDaLinhaDeBase } from './antesEDepoisDoPbc.ts';
import type { BaseDoPbc } from './auxiliaresDoPbc.ts';
import type { LeituraDoPbc } from './leituraDoPbc.ts';
import { montarLeituraDoPbc, type ComplementosDoPbc, type RegistrosDoPbc } from './montagemDoPbc.ts';
import type { LeituraDosPastos } from './pastosDoPbc.ts';

export type SemAcessoAoPbc = { readonly codigo: 'sem_acesso_ao_pbc' };

export type FalhaDaLeituraDoPbc = FalhaDeConexao | SemAcessoAoPbc;

export type PedidoDosComplementosDoPbc = {
  readonly fazendaId: string;
  readonly versaoDoPan: string | null;
  readonly mes: number;
  readonly modoDosReais: 'ver' | 'nao_ver';
};

export type NotasEImplantacaoDoPbc = {
  readonly notas: ReadonlyArray<NotaDoIndicadorDaTelaDeVisao>;
  readonly implantadaEm: string | null;
};

export type FonteDoPbc = {
  readonly lerBase: (fazendaId: string) => Promise<Resultado<BaseDoPbc, FalhaDaLeituraDoPbc>>;
  readonly lerPastagem: (fazendaId: string) => Promise<Resultado<LeituraDosPastos, FalhaDeConexao>>;
  readonly lerComplementos: (
    pedido: PedidoDosComplementosDoPbc,
  ) => Promise<Resultado<ComplementosDoPbc, FalhaDeConexao>>;
  readonly lerNotasEImplantacao: (fazendaId: string) => Promise<Resultado<NotasEImplantacaoDoPbc, FalhaDeConexao>>;
  readonly consultarJanelaDaLinhaDeBase: (fazendaId: string) => ConsultaDaJanelaDaLinhaDeBase;
};

async function lerRegistros(
  fonte: FonteDoPbc,
  fazendaId: string,
  base: BaseDoPbc,
): Promise<Resultado<RegistrosDoPbc, FalhaDeConexao>> {
  const lidos = await fonte.lerNotasEImplantacao(fazendaId);
  if (!lidos.ok) return lidos;
  const linhaDeBase = await lerLinhaDeBaseDoPbc(
    { implantadaEm: lidos.valor.implantadaEm, hojeIso: base.hojeIso, eventosRecentes: base.rebanhoEventos },
    fonte.consultarJanelaDaLinhaDeBase(fazendaId),
  );
  if (!linhaDeBase.ok) return linhaDeBase;
  return sucesso({ notas: lidos.valor.notas, linhaDeBase: linhaDeBase.valor });
}

export function criarLerLeituraDoPbc(fonte: FonteDoPbc) {
  return async (fazendaId: string): Promise<Resultado<LeituraDoPbc, FalhaDaLeituraDoPbc>> => {
    const base = await fonte.lerBase(fazendaId);
    if (!base.ok) return base;
    const [pastagem, registros] = await Promise.all([
      fonte.lerPastagem(fazendaId),
      lerRegistros(fonte, fazendaId, base.valor),
    ]);
    if (!pastagem.ok) return falha(pastagem.erro);
    if (!registros.ok) return falha(registros.erro);
    const complementos = await fonte.lerComplementos({
      fazendaId,
      versaoDoPan: base.valor.versaoDoPan,
      mes: base.valor.mes,
      modoDosReais: base.valor.reais ? 'ver' : 'nao_ver',
    });
    if (!complementos.ok) return falha(complementos.erro);
    return sucesso(
      montarLeituraDoPbc(base.valor, pastagem, { complementos: complementos.valor, registros: registros.valor }),
    );
  };
}
