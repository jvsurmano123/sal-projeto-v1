import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { criarCadastro, criarDono, criarUsuario } from './motorDeDerivadosSupabase.fixtures.ts';

export const NPS_NO_FUSO = {
  clienteAntes: 'b9e00000-0000-4000-8000-000000000001',
  fazendaAntes: 'b9e10000-0000-4000-8000-000000000001',
  vinculoAntes: 'b9e20000-0000-4000-8000-000000000001',
  clienteNoTrimestre: 'b9e00000-0000-4000-8000-000000000002',
  fazendaNoTrimestre: 'b9e10000-0000-4000-8000-000000000002',
  vinculoNoTrimestre: 'b9e20000-0000-4000-8000-000000000002',
} as const;

type FazendaDoNpsNoFuso = {
  readonly clienteId: string;
  readonly fazendaId: string;
  readonly vinculoId: string;
  readonly cpf: string;
  readonly criadoEm: string;
  readonly email: string;
};

const FAZENDAS_DO_NPS_NO_FUSO: ReadonlyArray<FazendaDoNpsNoFuso> = [
  {
    clienteId: NPS_NO_FUSO.clienteAntes,
    fazendaId: NPS_NO_FUSO.fazendaAntes,
    vinculoId: NPS_NO_FUSO.vinculoAntes,
    cpf: '10000000011',
    criadoEm: '2026-10-01T02:00:00.000Z',
    email: 'nps-antes@contrato.teste',
  },
  {
    clienteId: NPS_NO_FUSO.clienteNoTrimestre,
    fazendaId: NPS_NO_FUSO.fazendaNoTrimestre,
    vinculoId: NPS_NO_FUSO.vinculoNoTrimestre,
    cpf: '10000000012',
    criadoEm: '2026-10-01T05:00:00.000Z',
    email: 'nps-no-trimestre@contrato.teste',
  },
];

async function criarFazendaDoNps(cliente: ClienteDoServidor, fazenda: FazendaDoNpsNoFuso): Promise<void> {
  await criarCadastro(cliente, {
    cliente: fazenda.clienteId,
    fazenda: fazenda.fazendaId,
    cpf: fazenda.cpf,
    nome: `Fazenda ${fazenda.email}`,
    criadoEm: fazenda.criadoEm,
  });
  const dono = await criarUsuario(cliente, { email: fazenda.email, nome: `Dono ${fazenda.email}` });
  await criarDono(cliente, {
    id: fazenda.vinculoId,
    usuarioId: dono,
    fazendaId: fazenda.fazendaId,
  });
}

export async function criarNpsNoFuso(cliente: ClienteDoServidor): Promise<void> {
  for (const fazenda of FAZENDAS_DO_NPS_NO_FUSO) await criarFazendaDoNps(cliente, fazenda);
}
