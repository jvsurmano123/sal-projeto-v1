export function baixarPdf(nome: string, base64: string): void {
  const bytes = Uint8Array.from(atob(base64), (letra) => letra.charCodeAt(0));
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const ancora = document.createElement('a');
  ancora.href = url;
  ancora.download = nome;
  ancora.click();
  URL.revokeObjectURL(url);
}
