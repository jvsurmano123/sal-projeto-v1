import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { BarraDeUso } from '../../comum';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import {
  CampoDePergunta,
  FontesDaResposta,
  ListaDeMensagens,
  type Mensagem,
} from '../componentes/ConversaComOAssistente.tsx';
import { TelaDeExemplo } from '../componentes/TelaDeExemplo.tsx';
import type { ConversaDoAssistente } from '../tipos.ts';

export const prancheta = 'T-110' as const;

const RESPOSTA_DE_EXEMPLO =
  'Resposta de exemplo: o assistente de verdade ainda não está ligado e nada saiu desta tela.';

function AcaoSugerida(props: { readonly conversa: ConversaDoAssistente; readonly aoDecidir: (texto: string) => void }) {
  const { titulo, detalhes } = props.conversa.acaoSugerida;
  return (
    <section className="flex flex-col gap-2 border border-dashed border-muted-foreground bg-secondary p-3">
      <h2 className="font-body text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">
        Ação sugerida · precisa da sua confirmação
      </h2>
      <p className="text-sm font-semibold">{titulo}</p>
      <p className="text-[13px] text-muted-foreground">{detalhes}</p>
      <div className="flex flex-wrap gap-2">
        <Botao
          onClick={() => {
            props.aoDecidir('A ação não foi criada.');
          }}
        >
          Confirmar e criar
        </Botao>
        <Botao
          variante="secundario"
          onClick={() => {
            props.aoDecidir('A ação não foi editada.');
          }}
        >
          Editar antes
        </Botao>
        <Botao
          variante="texto"
          onClick={() => {
            props.aoDecidir('A sugestão foi ignorada só nesta tela.');
          }}
        >
          Ignorar
        </Botao>
      </div>
    </section>
  );
}

function CorpoDoAssistente({ conversa }: { readonly conversa: ConversaDoAssistente }) {
  const [mensagens, setMensagens] = useState<ReadonlyArray<Mensagem>>([
    { id: 'p0', autor: 'voce', linhas: [conversa.pergunta] },
    { id: 'r0', autor: 'assistente', linhas: conversa.resposta },
  ]);
  const [texto, setTexto] = useState('');
  const [aviso, setAviso] = useState<string | null>(null);
  const enviar = () => {
    if (texto.trim() === '') return;
    const numero = String(mensagens.length);
    setMensagens((atual) => [
      ...atual,
      { id: `p${numero}`, autor: 'voce', linhas: [texto] },
      { id: `r${numero}`, autor: 'assistente', linhas: [RESPOSTA_DE_EXEMPLO] },
    ]);
    setTexto('');
  };
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="flex flex-col gap-4 border border-border bg-card">
        <p className="border-b border-border px-4 py-3 text-sm">
          Contexto: <span className="font-medium">{conversa.contexto}</span>
        </p>
        <div className="flex flex-col gap-4 px-4">
          <ListaDeMensagens mensagens={mensagens} />
          <AcaoSugerida conversa={conversa} aoDecidir={setAviso} />
          <AvisoDeExemplo mensagem={aviso} />
        </div>
        <CampoDePergunta
          texto={texto}
          aoMudar={setTexto}
          aoEnviar={enviar}
          aoFalar={() => {
            setAviso('A voz não gravou nada.');
          }}
        />
      </div>
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1 text-sm">
          <span>
            Cota de novembro · {conversa.cotaUsada} de {conversa.cotaTotal}
          </span>
          <BarraDeUso rotulo="Cota do assistente" percentual={(conversa.cotaUsada / conversa.cotaTotal) * 100} />
          <span className="text-[13px] text-muted-foreground">renova em {conversa.renovaEm}</span>
        </div>
        <FontesDaResposta conversa={conversa} aoEscolher={setTexto} />
      </div>
    </div>
  );
}

export function TelaAssistente() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDeExemplo
      ler={exemplos.consultor.lerConversa}
      sobretitulo="Só equipe Máxima · só online"
      titulo="Assistente"
      descricao="Enxerga só o que você enxerga · nada muda sem a sua confirmação"
    >
      {(conversa) => <CorpoDoAssistente conversa={conversa} />}
    </TelaDeExemplo>
  );
}
