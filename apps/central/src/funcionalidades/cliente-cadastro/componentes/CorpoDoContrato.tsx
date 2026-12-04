import type { DadosDoContratoDaTelaDeCadastro } from '@central/aplicacao';
import { CircleCheck, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

function Linha(props: { readonly rotulo: string; readonly children: ReactNode }) {
  return (
    <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-x-3 py-1 text-sm leading-6">
      <dt className="text-muted-foreground">{props.rotulo}</dt>
      <dd className="text-foreground">{props.children}</dd>
    </div>
  );
}

function Situacao({ conteudo }: { readonly conteudo: DadosDoContratoDaTelaDeCadastro }) {
  if (conteudo.plano === 'Sem contrato vigente') {
    return <span className="font-semibold text-muted-foreground">Sem contrato vigente</span>;
  }
  const atencao = conteudo.renovaEmDias <= 30;
  const Icone = atencao ? TriangleAlert : CircleCheck;
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-semibold ${atencao ? 'text-status-warning' : 'text-status-ok'}`}
    >
      <Icone aria-hidden="true" className="size-4 shrink-0" />
      {`Ativo · renova em ${String(conteudo.renovaEmDias)} dias`}
    </span>
  );
}

export function CorpoDoContrato({ conteudo }: { readonly conteudo: DadosDoContratoDaTelaDeCadastro }) {
  const porMes = `${String(conteudo.visitasPorMes)} por mês`;
  return (
    <section className="flex w-full max-w-[560px] flex-col gap-4 border border-border bg-card p-4 lg:p-5">
      <dl className="flex flex-col">
        <Linha rotulo="Vigência">
          <strong>{`${conteudo.vigenciaInicio} a ${conteudo.vigenciaFim}`}</strong>
        </Linha>
        <Linha rotulo="Situação">
          <Situacao conteudo={conteudo} />
        </Linha>
        <Linha rotulo="Plano">{conteudo.plano}</Linha>
        <Linha rotulo="Visitas">
          {`${porMes} · ${String(conteudo.visitasFeitas)} de ${String(conteudo.visitasPrevistas)} feitas`}
        </Linha>
        <Linha rotulo="Escopo">
          {conteudo.escopo.length === 0 ? (
            <span className="text-muted-foreground">Não informado no contrato.</span>
          ) : (
            <ul aria-label="Escopo" className="flex flex-wrap">
              {conteudo.escopo.map((item) => (
                <li key={item} className="after:content-[',_'] last:after:content-['']">
                  {item}
                </li>
              ))}
            </ul>
          )}
        </Linha>
        <Linha rotulo="Consultores">
          {conteudo.consultores.length === 0 ? (
            <span className="text-muted-foreground">Nenhum consultor vinculado.</span>
          ) : (
            <ul aria-label="Consultores" className="flex flex-wrap">
              {conteudo.consultores.map((consultor) => (
                <li key={consultor.nome} className="after:content-['_·_'] last:after:content-['']">
                  {`${consultor.nome} (${consultor.papel})`}
                </li>
              ))}
            </ul>
          )}
        </Linha>
      </dl>
      <p className="bg-secondary px-3 py-2.5 text-[13px] leading-[18px] text-muted-foreground">
        O valor do contrato não aparece para o consultor. Gestor e diretoria veem em Contratos.
      </p>
    </section>
  );
}
