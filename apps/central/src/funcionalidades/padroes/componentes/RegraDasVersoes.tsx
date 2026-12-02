const PASSOS = [
  {
    numero: 1,
    destaque: 'Cálculos vivos mudam na hora',
    resto: ' (carga suporte, alertas, semáforo).',
    cores: 'bg-status-ok-soft text-status-ok',
  },
  {
    numero: 2,
    destaque: 'Planos publicados mantêm a versão',
    resto: ' que usaram (D-047).',
    cores: 'bg-status-info-soft text-status-info',
  },
  {
    numero: 3,
    destaque: 'Consultores afetados recebem aviso',
    resto: ' e revisam se quiserem.',
    cores: 'bg-status-warning-soft text-status-warning',
  },
] as const;

export function RegraDasVersoes() {
  return (
    <ol aria-label="O que acontece ao publicar" className="flex gap-6 border border-border bg-card px-5 py-4">
      {PASSOS.map((passo) => (
        <li key={passo.numero} className="flex grow basis-0 gap-2.5">
          <span
            aria-hidden="true"
            className={`flex size-7 shrink-0 items-center justify-center rounded-full text-[13px] leading-4 font-bold ${passo.cores}`}
          >
            {passo.numero}
          </span>
          <span className="text-sm leading-5 text-foreground">
            <span className="font-semibold">{passo.destaque}</span>
            {passo.resto}
          </span>
        </li>
      ))}
    </ol>
  );
}
