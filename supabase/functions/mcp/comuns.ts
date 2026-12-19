import { esquemaDeBuscarPeloAgente, esquemaSemEntrada } from '@central/contratos';
import { sucesso, type UsuarioParaAutorizar, type VinculoComAFazenda } from '@central/dominio';
import type { LeiturasDoAgente } from '../_compartilhado/agente.ts';
import { criarFerramenta, visivelPara, type FerramentaDoAgente } from './ferramentas.ts';

function papelDoVinculo(vinculo: VinculoComAFazenda): string {
  return vinculo.papel === 'usuario_fazenda' ? vinculo.perfil : vinculo.papel;
}

function quemSou(autor: UsuarioParaAutorizar) {
  return {
    usuarioId: autor.id,
    equipeMaxima: [...autor.equipeMaxima],
    vinculos: autor.vinculos.map((vinculo) => ({ fazendaId: vinculo.fazendaId, papel: papelDoVinculo(vinculo) })),
  };
}

function quemSouEu(): FerramentaDoAgente {
  return criarFerramenta(
    {
      nome: 'quem_sou_eu',
      titulo: 'Quem sou eu',
      descricao:
        'Diz quem está conectado: o papel na equipe Máxima (consultor, gestor, diretoria, suporte) e o papel em cada fazenda.',
      leitura: true,
      visivel: visivelPara.todos,
    },
    esquemaSemEntrada,
    (_entrada, { autor }) => Promise.resolve(sucesso(quemSou(autor))),
  );
}

function minhasFazendas(leituras: LeiturasDoAgente): FerramentaDoAgente {
  return criarFerramenta(
    {
      nome: 'minhas_fazendas',
      titulo: 'Minhas fazendas',
      descricao: 'Lista as fazendas que a pessoa conectada pode ver, com o id, o nome, o município e o cliente.',
      leitura: true,
      visivel: visivelPara.todos,
    },
    esquemaSemEntrada,
    async (_entrada, { token }) => sucesso({ fazendas: await leituras.minhasFazendas(token) }),
  );
}

function buscarNaCentral(leituras: LeiturasDoAgente): FerramentaDoAgente {
  return criarFerramenta(
    {
      nome: 'buscar_na_central',
      titulo: 'Buscar na Central',
      descricao:
        'Procura pelo nome clientes, fazendas, lotes, pastos, entregas e documentos que a pessoa pode ver. Devolve o id de cada um.',
      leitura: true,
      visivel: visivelPara.todos,
    },
    esquemaDeBuscarPeloAgente,
    async (pedido, { token }) => sucesso({ encontrados: await leituras.buscar(token, pedido) }),
  );
}

export function ferramentasComuns(leituras: LeiturasDoAgente): ReadonlyArray<FerramentaDoAgente> {
  return [quemSouEu(), minhasFazendas(leituras), buscarNaCentral(leituras)];
}
