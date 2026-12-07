export function FalhaAoAbrirACentral({ aoRecarregar }: { readonly aoRecarregar: () => void }) {
  return (
    <main
      role="alert"
      className="flex min-h-dvh flex-col items-start justify-center gap-4 bg-background p-6 font-body text-foreground"
    >
      <h1 className="font-display text-2xl">Não foi possível abrir a Central</h1>
      <p className="max-w-prose text-muted-foreground">
        O aplicativo não conseguiu carregar uma parte do próprio código. Se você está sem conexão, este aparelho ainda
        não terminou de guardar a Central para uso offline: conecte-se à internet e tente de novo.
      </p>
      <button
        type="button"
        onClick={aoRecarregar}
        className="rounded-none border border-border bg-primary px-4 py-2 font-medium text-primary-foreground"
      >
        Recarregar
      </button>
    </main>
  );
}
