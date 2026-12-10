import { z } from 'zod';
import { esquemaDaAcaoDoPacote } from './pacoteDaRotina.ts';
import { esquemaDoRoteiroDeVisita } from '../padroesDocumentais.ts';

const agenda = z.strictObject({
  id: z.uuid(),
  dia: z.iso.date(),
  hora: z.string(),
  objetivo: z.string(),
  situacao: z.enum(['agendada', 'em_andamento', 'concluida', 'cancelada']),
});

export const esquemaDoPacoteDoConsultor = z.strictObject({
  roteiro: esquemaDoRoteiroDeVisita,
  agenda: z.array(agenda),
  acoes: z.array(esquemaDaAcaoDoPacote),
});
