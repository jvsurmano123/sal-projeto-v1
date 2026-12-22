import { roteiroRespondido } from '@central/dominio';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { textoDaResposta } from '../dados/textoDaResposta.ts';
import { useRascunhosDoRoteiro } from '../dados/useRascunhosDoRoteiro.ts';
import type { VisitaComRelatorio } from '../dados/useVisitaAberta.ts';

type Copia = 'parada' | 'copiado' | 'falhou';

const TEXTO_DA_COPIA: Readonly<Record<Copia, string>> = {
  parada: '',
  copiado: 'Copiado.',
  falhou: 'Não deu para copiar. Selecione o texto e copie à mão.',
};

async function copiar(texto: string): Promise<Copia> {
  try {
    await navigator.clipboard.writeText(texto);
    return 'copiado';
  } catch {
    return 'falhou';
  }
}

export function RespostasQueSobraram(props: {
  readonly aberta: VisitaComRelatorio;
  readonly aoLevar?: ((texto: string) => void) | undefined;
}) {
  const { aberta, aoLevar } = props;
  const { visita, lido, usuario } = aberta;
  const [copia, setCopia] = useState<Copia>('parada');
  const rascunhos = useRascunhosDoRoteiro({ visitaId: visita.id, usuarioId: usuario.id });
  const { perguntas } = roteiroRespondido(visita.roteiro, lido.fontes.roteiro);
  const linhas = rascunhos.sobras(perguntas).map(({ itemId, pergunta, edicao }) => ({
    itemId,
    texto: `${pergunta?.pergunta ?? 'Pergunta de outro roteiro'}: ${textoDaResposta(edicao, pergunta, lido.fontes.pastos)}`,
  }));
  if (linhas.length === 0) return null;
  const texto = linhas.map((linha) => linha.texto).join('\n');
  return (
    <section
      aria-label="Respostas que não foram salvas"
      className="flex w-full max-w-[720px] flex-col gap-2 border-l-3 border-status-warning bg-status-warning-soft p-3 text-sm"
    >
      <p className="font-semibold">
        O check-out foi feito com respostas ainda não salvas neste computador. Elas não entram mais no roteiro.
      </p>
      <ul>
        {linhas.map((linha) => (
          <li key={linha.itemId} className="py-1 break-words whitespace-pre-line">
            {linha.texto}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        {aoLevar === undefined ? null : (
          <Botao
            className="h-11"
            onClick={() => {
              aoLevar(texto);
              rascunhos.descartarTudo();
            }}
          >
            Levar ao resumo
          </Botao>
        )}
        <Botao variante="secundario" className="h-11" onClick={() => void copiar(texto).then(setCopia)}>
          Copiar
        </Botao>
        <Botao variante="secundario" className="h-11" onClick={rascunhos.descartarTudo}>
          Descartar
        </Botao>
      </div>
      <p role="status" className="empty:hidden">
        {TEXTO_DA_COPIA[copia]}
      </p>
    </section>
  );
}
