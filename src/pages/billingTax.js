export function getGstin(...values) {
  return values.find((value) => typeof value === "string" && value.trim())?.trim() || "";
}

export function getTaxLines(taxAmount, taxRate, gstin) {
  const amount = Number(taxAmount);
  const totalPaise = Math.round(amount * 100);
  if (!Number.isFinite(amount) || totalPaise <= 0) return [];

  if (!getGstin(gstin)) {
    return [{ label: "Tax", amount: totalPaise / 100 }];
  }

  const rate = taxRate == null || taxRate === "" ? NaN : Number(taxRate);
  const rateLabel = Number.isFinite(rate)
    ? ` (${(rate / 2).toLocaleString("en-IN", { maximumFractionDigits: 3 })}%)`
    : "";
  const cgstPaise = Math.floor(totalPaise / 2);

  return [
    { label: `CGST${rateLabel}`, amount: cgstPaise / 100 },
    { label: `SGST${rateLabel}`, amount: (totalPaise - cgstPaise) / 100 },
  ];
}
