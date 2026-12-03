import type { DadosDoContratoDaTelaDeCadastro } from '@central/aplicacao';
import { Cartao, FaixaDeNumeros, Numero } from '../../cliente/index.ts';

function ResumoDoContrato({ conteudo }: { readonly conteudo: DadosDoContratoDaTelaDeCadastro }) {
  const andamento =
    conteudo.visitasPrevistas === 0 ? 0 : Math.round((conteudo.visitasFeitas / conteudo.visitasPrevistas) * 100);
  const porMes = `${String(conteudo.visitasPorMes)} ${conteudo.visitasPorMes === 1 ? 'visita' : 'visitas'} por mês`;
  return (
    <>
      <FaixaDeNumeros>
        <Numero
          rotulo="Vigência"
          valor={`${conteudo.vigenciaInicio} a ${conteudo.vigenciaFim}`}
          detalhe={`Renova em ${String(conteudo.renovaEmDias)} dias`}
          tom={conteudo.renovaEmDias <= 30 ? 'warning' : 'neutro'}
        />
        <Numero rotulo="Plano" valor={conteudo.plano} detalhe={porMes} />
        <Numero
          rotulo="Visitas no contrato"
          valor={`${String(conteudo.visitasFeitas)} de ${String(conteudo.visitasPrevistas)}`}
          detalhe={`${String(andamento)}% das previstas`}
        />
      </FaixaDeNumeros>
      <div
        role="progressbar"
        aria-label="Visitas feitas"
        aria-valuemin={0}
        aria-valuemax={conteudo.visitasPrevistas}
        aria-valuenow={conteudo.visitasFeitas}
        className="h-2 w-full bg-secondary"
      >
        <div className="h-full bg-primary" style={{ width: `${String(Math.min(andamento, 100))}%` }} />
      </div>
    </>
  );
}

export function CorpoDoContrato({ conteudo }: { readonly conteudo: DadosDoContratoDaTelaDeCadastro }) {
  return (
    <>
      <ResumoDoContrato conteudo={conteudo} />
      <Cartao titulo="Escopo">
        <ul aria-label="Escopo" className="flex flex-wrap gap-2">
          {conteudo.escopo.map((item) => (
            <li
              key={item}
              className="rounded-[3px] border border-border bg-secondary px-2.5 py-1 text-[13px] font-medium"
            >
              {item}
            </li>
          ))}
        </ul>
      </Cartao>
      <Cartao titulo="Consultores">
        <ul aria-label="Consultores" className="flex flex-col divide-y divide-border text-sm leading-5">
          {conteudo.consultores.map((consultor) => (
            <li key={consultor.nome} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
              <span className="font-semibold text-foreground">{consultor.nome}</span>
              <span className="text-muted-foreground">{consultor.papel}</span>
            </li>
          ))}
        </ul>
      </Cartao>
    </>
  );
}
