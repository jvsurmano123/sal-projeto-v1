import { falha, sucesso } from '@central/dominio';
import type { ExemplosDoAcesso } from '../../../funcionalidades/acesso/portas.ts';

const CODIGO_DE_EXEMPLO = '481206';
const CONVITE_DE_EXEMPLO = 'K7P-2QX';

export const exemplosDoAcesso: ExemplosDoAcesso = {
  pedirCodigo: () => Promise.resolve(sucesso(null)),
  conferirCodigo: (codigo) =>
    Promise.resolve(codigo === CODIGO_DE_EXEMPLO ? sucesso(null) : falha({ codigo: 'codigo_errado' })),
  lerConvite: (codigo) =>
    Promise.resolve(
      codigo.toUpperCase() === CONVITE_DE_EXEMPLO
        ? sucesso({
            quemConvidou: 'João Ferraz',
            fazenda: 'Fazenda Boa Vista · Agropecuária Santa Luzia',
            papel: 'Capataz · retiro Sede',
            validade: '07/12',
            celular: '(64) 9••••-3324',
          })
        : falha({ codigo: 'convite_invalido' }),
    ),
  lerTermo: () =>
    Promise.resolve(
      sucesso({
        versao: 'versão 3 · 01/11/2026',
        resumo:
          'Os dados da fazenda são seus. A Máxima usa números sem o nome da fazenda para comparar regiões e melhorar os padrões.',
        paragrafos: [
          'Ao aceitar, você também aceita o uso dos dados da fazenda sem o nome (anonimizados) nos comparativos da Máxima, como prevê o contrato.',
          'Fica registrado quem aceitou, a versão do termo, a data e a hora. Se o termo mudar, pedimos de novo.',
        ],
      }),
    ),
};
