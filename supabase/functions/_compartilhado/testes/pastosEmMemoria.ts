import { criarRelogioEmMemoria } from '@central/aplicacao/testes/emMemoria.ts';
import { criarPastagemEditavelEmMemoria } from '@central/aplicacao/testes/pastagemEmMemoria.ts';
import { sucesso } from '@central/dominio';
import { cabecasDeTeste, hectaresDeTeste, instanteDeTeste } from '@central/dominio/testes';
import { ligarCadastroDosPastos } from '../cadastroDosPastos.ts';
import { AGORA, FAZENDA_DA_CARTEIRA, type PerfilDeTeste } from './padroesEmMemoria.ts';

export const RETIRO = '0190f3a2-7c4e-7a10-9b1d-0000000000b1';
export const PASTO_VAZIO = '0190f3a2-7c4e-7a10-9b1d-0000000000a1';
export const PASTO_COM_GARROTES = '0190f3a2-7c4e-7a10-9b1d-0000000000a2';
export const PASTO_NOVO = '0190f3a2-7c4e-7a10-9b1d-0000000000a9';

function pasto(pastoId: string, nome: string) {
  return { pastoId, nome, retiroId: RETIRO, areaFormada: hectaresDeTeste(40) };
}

const REBANHO_COM_GARROTES = {
  lerLotesAtivos: () =>
    Promise.resolve(
      sucesso([
        {
          loteId: 'garrotes',
          nome: 'G-01',
          local: { tipo: 'pasto' as const, pastoId: PASTO_COM_GARROTES },
          composicao: [{ categoria: 'garrote' as const, cabecas: cabecasDeTeste(30) }],
        },
      ]),
    ),
};

export function montarServidorDosPastosEmMemoria(perfil: PerfilDeTeste) {
  const pastagem = criarPastagemEditavelEmMemoria(FAZENDA_DA_CARTEIRA, {
    pastos: [pasto(PASTO_VAZIO, 'Aroeira'), pasto(PASTO_COM_GARROTES, 'Angico')],
    parametros: [],
    vedacoes: [],
  });
  const servidor = ligarCadastroDosPastos((id) => Promise.resolve({ id, ...perfil }), {
    pastagem,
    cadastro: {
      lerRetiros: (fazendaId) =>
        Promise.resolve(fazendaId === FAZENDA_DA_CARTEIRA ? [{ id: RETIRO, nome: 'Sede' }] : []),
    },
    rebanho: REBANHO_COM_GARROTES,
    relogio: criarRelogioEmMemoria(instanteDeTeste(AGORA)),
    pastosDoModo: () => pastagem,
  });
  const nomes = async () => {
    const lidos = await pastagem.lerPastos(FAZENDA_DA_CARTEIRA);
    return lidos.ok ? lidos.valor.map(({ nome }) => nome) : [];
  };
  return { servidor, pastagem, nomes };
}
