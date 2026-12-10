import {
  autorizar,
  falha,
  sucesso,
  validarPlanoTatico,
  type FazendaParaAutorizar,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import { z } from 'zod';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import type { PedidoDeGravacaoDoPlanoTatico, ServidorDoPlanoTatico } from '../_compartilhado/planoTatico.ts';
import { falhaNaFuncao, type FalhaNaFuncao } from '../_compartilhado/resposta.ts';

const sistema = z.strictObject({
  id: z.string().min(1),
  nome: z.string(),
  diasPadrao: z.number().int().positive().nullable(),
  capacidade: z.number().int().positive().nullable(),
  ativo: z.boolean(),
});

const entrada = z.strictObject({
  id: z.string().min(1),
  categoriaId: z.uuid(),
  sistemaId: z.string().min(1),
  data: z.string().min(1),
  cabecas: z.number().int().positive(),
  dias: z.number().int().positive(),
  situacao: z.enum(['planejada', 'realizada', 'cancelada']),
  cabecasReais: z.number().int().positive().nullable(),
  pesoMedioKg: z.number().positive().nullable().default(null),
});

const esquema = z.strictObject({
  fazendaId: z.uuid(),
  ano: z.number().int().min(2000).max(2100),
  acao: z.enum(['rascunho', 'publicar']),
  revisao: z.number().int().min(0).optional(),
  periodo: z.string(),
  capacidadeDoConfinamento: z.number().min(0),
  sistemaDoConfinamento: z.string(),
  sistemas: z.array(sistema),
  entradas: z.array(entrada),
  meses: z.array(z.unknown()),
});

type Pedido = z.infer<typeof esquema>;

function recusa(codigo: string): Resultado<never, FalhaNaFuncao> {
  return falha(falhaNaFuncao('regra', { codigo }));
}

function acaoDoPedido(pedido: PedidoDeGravacaoDoPlanoTatico) {
  return pedido.acao === 'publicar'
    ? ({ tipo: 'publicar_plano_tatico' } as const)
    : ({ tipo: 'editar_plano_tatico' } as const);
}

function conferirAutorizacao(
  pedido: Pedido,
  autor: UsuarioParaAutorizar,
  fazenda: FazendaParaAutorizar,
): Resultado<never, FalhaNaFuncao> | undefined {
  const permitido = autorizar(autor, acaoDoPedido(pedido), fazenda);
  return permitido.ok ? undefined : falha(falhaDoCasoDeUso(permitido.erro));
}

async function conferirPlano(
  servidor: ServidorDoPlanoTatico,
  pedido: Pedido,
): Promise<Resultado<never, FalhaNaFuncao> | undefined> {
  const categorias = await servidor.lerCategoriasPermitidas(pedido.fazendaId);
  const validado = validarPlanoTatico(
    {
      capacidadeDoConfinamento: pedido.capacidadeDoConfinamento,
      sistemas: pedido.sistemas,
      entradas: pedido.entradas,
    },
    categorias,
  );
  return validado.ok ? undefined : recusa(validado.erro.codigo);
}

export function definirGuardarPlanoTatico(
  servidor: ServidorDoPlanoTatico,
): DefinicaoDaFuncao<Pedido, { readonly versao: number; readonly publicada: boolean }> {
  return {
    nome: 'guardar-plano-tatico',
    entrada: esquema,
    executar: async (pedido, { usuario }) => {
      const [autor, fazenda] = await Promise.all([
        servidor.lerUsuarioParaAutorizar(usuario.id),
        servidor.lerFazenda(pedido.fazendaId),
      ]);
      if (fazenda === undefined) return falha(falhaNaFuncao('sem_permissao', { codigo: 'sem_vinculo_com_a_fazenda' }));
      const semPermissao = conferirAutorizacao(pedido, autor, fazenda);
      if (semPermissao !== undefined) return semPermissao;
      const planoInvalido = await conferirPlano(servidor, pedido);
      if (planoInvalido !== undefined) return planoInvalido;
      const gravado = await servidor.gravar(pedido, { autorId: usuario.id, fuso: fazenda.fuso });
      if (!gravado.ok) return gravado;
      return sucesso({ versao: gravado.valor.versao, publicada: gravado.valor.publicada });
    },
  };
}
