const inrFmt = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

function formatINR(amount) {
  return inrFmt.format(Number(amount));
}

module.exports = { formatINR };
