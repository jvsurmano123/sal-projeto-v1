import type { DadosDoHistoricoDeDistribuicoesDaTelaDeRotina } from '@central/aplicacao';
import { Cartao, FaixaDeNumeros, Numero, inteiroPtBr } from '../../cliente/index.ts';

export function ResumoDasDistribuicoes(props: { readonly conteudo: DadosDoHistoricoDeDistribuicoesDaTelaDeRotina }) {
  const { conteudo } = props;
  const faltaram = conteudo.pastosSemDistribuicao.length;
  const atendidos = conteudo.pastosNoTotal - faltaram;
  return (
    <FaixaDeNumeros>
      <Numero
        rotulo="Sacos no período"
        valor={inteiroPtBr(conteudo.sacosNoPeriodo)}
        unidade="sacos"
        detalhe={conteudo.periodo}
      />
      <Numero
        rotulo="Total movimentado"
        valor={inteiroPtBr(conteudo.sacosNoPeriodo * conteudo.kgPorSaco)}
        unidade="kg"
        detalhe={`${String(conteudo.kgPorSaco)} kg por saco`}
      />
      <Numero
        rotulo="Pastos atendidos"
        valor={`${String(atendidos)} de ${String(conteudo.pastosNoTotal)}`}
        tom={faltaram === 0 ? 'ok' : 'warning'}
        detalhe={faltaram === 0 ? 'Todos atendidos' : `Sem distribuição: ${conteudo.pastosSemDistribuicao.join(', ')}`}
      />
    </FaixaDeNumeros>
  );
}

export function NotaDeAtualizacao(props: { readonly minutos: number }) {
  return (
    <Cartao className="p-3 lg:p-3">
      <p role="status" className="text-[13px] leading-[18px] text-muted-foreground">
        {props.minutos > 10
          ? `Dados desatualizados: última leitura há ${String(props.minutos)} min. Toque em Atualizar.`
          : `Atualizado há ${String(props.minutos)} min.`}
      </p>
    </Cartao>
  );
}
