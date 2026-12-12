const formato = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

// 80000 -> "$ 80.000"
export function pesos(valor) {
  return formato.format(Number(valor) || 0).replace(/\s/g, ' ');
}
