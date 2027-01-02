import type { Database } from '@central/contratos';
import { paraInstante, type PapelDaPessoaNaFazenda } from '@central/dominio';
import { createClient } from '@supabase/supabase-js';
import { abrirCentral, ADMIN_DA_FAZENDA_DE_TESTE, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import { permissoesDaPessoaNaFazenda } from '../../../app/permissoesDeTeste';
import { criarLeitorDaFazendaDoDonoSupabase } from './leitorDaFazendaDoDonoSupabase.ts';

const PROJETO = 'https://projeto.supabase.co';

export const AGORA_DO_BANCO_DE_TESTE = paraInstante(Date.parse('2026-12-22T15:00:00Z'));

export type RespostasDeTeste = Readonly<Record<string, unknown>>;

function responder(respostas: RespostasDeTeste, endereco: URL): Response {
  const nome = endereco.pathname.replace(/^\/(rest|functions|storage)\/v1\/(object\/sign\/)?/, '');
  const resposta = respostas[nome];
  if (resposta === undefined) return Response.json({ message: 'falhou' }, { status: 400 });
  return Response.json(resposta);
}

export function bancoDeTeste(respostas: RespostasDeTeste) {
  const pedidos: URL[] = [];
  const cliente = createClient<Database, 'central'>(PROJETO, 'chave-publica-de-teste', {
    db: { schema: 'central' },
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (entrada) => {
        const endereco = new URL(entrada instanceof Request ? entrada.url : entrada.toString());
        pedidos.push(endereco);
        return Promise.resolve(responder(respostas, endereco));
      },
    },
  });
  return { cliente, pedidos };
}

export const FAZENDA_NO_BANCO: RespostasDeTeste = {
  'rpc/ve_pbc_e_entregas': true,
  'rpc/ve_valores_em_reais': true,
  'rpc/pessoas_da_fazenda': [
    { usuario_id: 'consultora', nome: 'Ana Prado' },
    { usuario_id: 'capataz', nome: 'João Lima' },
  ],
  'rpc/eventos_para_avaliar': [],
  'rpc/marcar_entrega_lida': null,
  fazenda: [{ fuso: 'America/Cuiaba', cliente_id: 'cliente-1' }],
  cliente: [{ nome: 'Agropecuária' }],
  visita: [],
  entrega: [],
  documento_versao: [],
  documento: [],
  entrega_leitura: [],
  pedido_de_aprovacao: [],
  evento: [],
  acao_do_plano: [],
};

type Abertura = {
  readonly papel: PapelDaPessoaNaFazenda;
  readonly trecho: string;
  readonly respostas: RespostasDeTeste;
};

export function abrirFazendaComBanco({ papel, trecho, respostas }: Abertura) {
  const { cliente, pedidos } = bancoDeTeste({ ...FAZENDA_NO_BANCO, ...respostas });
  const relogio = { agora: () => AGORA_DO_BANCO_DE_TESTE };
  abrirCentral({
    flags: CENTRAL_COMPLETA,
    caminho: `/fazenda/f1/${trecho}`,
    estadoInicial: { tipo: 'ativa', sessao: { usuarioId: ADMIN_DA_FAZENDA_DE_TESTE.usuarioId } },
    fazendasDaPessoa: [
      {
        fazendaId: 'f1',
        nome: 'Serra Dourada',
        clienteNome: 'Agropecuária',
        papel,
        permissoes: permissoesDaPessoaNaFazenda(papel),
      },
    ],
    fazendaDoDono: criarLeitorDaFazendaDoDonoSupabase(cliente, relogio, PROJETO),
  });
  return { pedidos };
}
