import { DOMINIO_INTERNO } from '@central/dominio';
import type { EnviadorDeEmail } from '../email/portas.ts';

export type CriarEnviadorDeEmail = () => EnviadorDeEmail | Promise<EnviadorDeEmail>;

export async function verificarContratoDoEnviadorDeEmail(criar: CriarEnviadorDeEmail): Promise<void> {
  const enviador = await criar();

  const enviado = await enviador.enviar({
    para: 'pessoa@fazenda.teste',
    assunto: 'Assunto de teste',
    texto: 'Corpo de teste',
  });
  if (!enviado.ok) throw new Error('o envio para um e-mail comum devia ser aceito');

  const interno = await enviador.enviar({
    para: `pessoa@${DOMINIO_INTERNO}`,
    assunto: 'Assunto de teste',
    texto: 'Corpo de teste',
  });
  if (interno.ok || interno.erro.codigo !== 'destinatario_interno') {
    throw new Error('o envio para o domínio interno devia ser recusado com destinatario_interno');
  }
}
