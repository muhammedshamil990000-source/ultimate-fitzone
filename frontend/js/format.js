(function (g) {
  const inrFmt = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  function formatINR(amount) {
    if (amount == null || Number.isNaN(Number(amount))) return '—';
    return inrFmt.format(Number(amount));
  }
  g.Format = { formatINR, code: 'INR' };
})(typeof window !== 'undefined' ? window : globalThis);
