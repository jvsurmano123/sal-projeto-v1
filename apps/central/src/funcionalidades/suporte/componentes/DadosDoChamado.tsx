import type { DadosTecnicosDoChamado } from '@central/dominio';
import { useCallback, type ReactNode } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { AvisoDeFalha, diaEHora, useLeitura } from '../../comum';
import type { ChamadoDoSuporte, RespostaDoSuporte } from '../tipos.ts';

function Secao({ titulo, children }: { readonly titulo: string; readonly children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">{titulo}</h3>
      {children}
    </section>
  );
}

function Lista({ itens }: { readonly itens: ReadonlyArray<readonly [string, string]> }) {
  return (
    <dl className="grid grid-cols-[minmax(0,140px)_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
      {itens.map(([rotulo, valor]) => (
        <div key={rotulo} className="contents">
          <dt className="text-muted-foreground">{rotulo}</dt>
          <dd className="break-words text-foreground">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ResumoDoChamado({ chamado }: { readonly chamado: ChamadoDoSuporte }) {
  return (
    <>
      <Lista
        itens={[
          ['Quem reportou', chamado.autorNome],
          ['Aberto em', diaEHora(chamado.criadoEm)],
          ['Tela', chamado.rota],
        ]}
      />
      <Secao titulo="Descrição">
        <p className="text-sm whitespace-pre-wrap text-foreground">{chamado.descricao}</p>
      </Secao>
    </>
  );
}

export function DadosTecnicos({ tecnicos }: { readonly tecnicos: DadosTecnicosDoChamado | null }) {
  return (
    <Secao titulo="Dados técnicos">
      {tecnicos === null ? (
        <p className="text-sm text-muted-foreground">Sem dados técnicos.</p>
      ) : (
        <Lista
          itens={[
            ['Versão', tecnicos.versao],
            ['Aparelho', tecnicos.aparelho],
            ['Tamanho da tela', tecnicos.tela],
            ['Conexão', tecnicos.conexao === 'online' ? 'Com sinal' : 'Sem sinal'],
            ['Último erro', tecnicos.ultimoErro ?? 'Nenhum'],
          ]}
        />
      )}
    </Secao>
  );
}

export function CapturaDoChamado({ chamadoId }: { readonly chamadoId: string }) {
  const { suporte } = useCasosDeUso();
  const ler = useCallback(() => suporte.lerCaptura(chamadoId), [suporte, chamadoId]);
  const leitura = useLeitura(ler);
  const { situacao } = leitura;
  return (
    <Secao titulo="Captura de tela">
      {situacao.tipo === 'carregando' ? (
        <span
          role="status"
          aria-label="Abrindo a captura…"
          className="h-40 animate-pulse bg-secondary [animation-duration:1.5s] motion-reduce:animate-none"
        />
      ) : null}
      {situacao.tipo === 'falhou' ? <AvisoDeFalha erro={situacao.erro} aoTentar={leitura.atualizar} /> : null}
      {situacao.tipo === 'pronta' && situacao.valor.tipo === 'sem_captura' ? (
        <p className="text-sm text-muted-foreground">Sem captura de tela.</p>
      ) : null}
      {situacao.tipo === 'pronta' && situacao.valor.tipo === 'imagem' ? (
        <img
          src={situacao.valor.url}
          alt="Captura da tela enviada no chamado"
          className="max-h-[480px] w-full border border-border bg-secondary object-contain"
        />
      ) : null}
    </Secao>
  );
}

export function RespostaDada({ resposta }: { readonly resposta: RespostaDoSuporte }) {
  return (
    <Secao titulo="Resposta do suporte">
      <p className="text-sm whitespace-pre-wrap text-foreground">{resposta.texto}</p>
      <p className="text-xs text-muted-foreground">
        {`Respondido por ${resposta.respondidoPor ?? 'suporte'} em ${diaEHora(resposta.respondidoEm)}`}
      </p>
    </Secao>
  );
}
