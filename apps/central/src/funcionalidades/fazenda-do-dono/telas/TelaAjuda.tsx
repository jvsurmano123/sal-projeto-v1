import { SeloDeStatus } from '@central/ui';
import { WifiOff } from 'lucide-react';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, Entrada, Vazio } from '../../comum';
import { TelaDaFazenda } from '../componentes/TelaDaFazenda.tsx';
import type { AjudaDaFazenda, TemaDeAjuda } from '../tipos.ts';

export const prancheta = 'T-410' as const;

function perguntasQueBatem(tema: TemaDeAjuda, termo: string) {
  const busca = termo.trim().toLowerCase();
  return tema.perguntas.filter((item) => `${item.pergunta} ${item.resposta}`.toLowerCase().includes(busca));
}

function TemaDaAjuda({ tema, termo }: { readonly tema: TemaDeAjuda; readonly termo: string }) {
  const perguntas = perguntasQueBatem(tema, termo);
  if (perguntas.length === 0) return null;
  return (
    <Cartao
      titulo={tema.titulo}
      acao={tema.soOnline === 'sim' ? <SeloDeStatus estado="offline" palavra="Só online" icone={WifiOff} /> : undefined}
    >
      {perguntas.map((item) => (
        <details key={item.pergunta} className="border-t border-border py-2 text-sm">
          <summary className="min-h-11 cursor-pointer font-medium md:min-h-8">{item.pergunta}</summary>
          <p className="pt-1 text-muted-foreground">{item.resposta}</p>
        </details>
      ))}
    </Cartao>
  );
}

function CorpoDaAjuda({ ajuda }: { readonly ajuda: AjudaDaFazenda }) {
  const [termo, setTermo] = useState('');
  const achou = ajuda.temas.some((tema) => perguntasQueBatem(tema, termo).length > 0);
  return (
    <>
      <Entrada rotulo="Buscar na ajuda" type="search" valor={termo} aoMudar={setTermo} />
      {achou ? (
        ajuda.temas.map((tema) => <TemaDaAjuda key={tema.id} tema={tema} termo={termo} />)
      ) : (
        <Vazio titulo="Nenhuma pergunta encontrada">Tente outra palavra.</Vazio>
      )}
      <Cartao titulo="Fale com a sua consultora">
        <p className="text-sm">{ajuda.consultora}</p>
      </Cartao>
    </>
  );
}

export function TelaAjuda() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDaFazenda
      ler={exemplos.fazenda.lerAjuda}
      area="Administração"
      titulo="Ajuda"
      descricao="Perguntas frequentes e tutoriais."
    >
      {(ajuda) => <CorpoDaAjuda ajuda={ajuda} />}
    </TelaDaFazenda>
  );
}
