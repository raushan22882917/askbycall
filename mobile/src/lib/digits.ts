/** The ten digits of an Indian mobile number, or null. */
export function tenDigits(text: string | null | undefined) {
  const digits = (text ?? "").replace(/[\s().-]/g, "").replace(/^(\+91|0091|91(?=\d{10}$)|0(?=\d{10}$))/, "");
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}
