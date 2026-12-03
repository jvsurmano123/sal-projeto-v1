import type { SituacaoDoSalvar } from './useSalvarLancamento.ts';

export function ErroDoLancamento({ situacao }: { readonly situacao: SituacaoDoSalvar }) {
  if (situacao.tipo !== 'erro') return null;
  return (
    <p
      role="alert"
      className="border-l-4 border-status-danger bg-status-danger-soft p-3 text-base leading-5 font-semibold text-status-danger"
    >
      {situacao.mensagem}
    </p>
  );
}
