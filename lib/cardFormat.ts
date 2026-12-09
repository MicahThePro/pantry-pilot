export function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
}

export function formatCardExpiry(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export function formatCvc(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 4);
}

export function isCardFormComplete(input: {
  name: string;
  card: string;
  expiry: string;
  cvc: string;
}): boolean {
  const digits = input.card.replace(/\D/g, '');
  const expiryDigits = input.expiry.replace(/\D/g, '');
  return (
    input.name.trim().length > 1 &&
    digits.length >= 15 &&
    expiryDigits.length === 4 &&
    input.cvc.replace(/\D/g, '').length >= 3
  );
}
