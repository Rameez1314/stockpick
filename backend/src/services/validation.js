// Errors with an HTTP status. Routes turn these into JSON error responses.
export class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const badRequest = (message) => new AppError(400, message);
export const notFound = (message) => new AppError(404, message);
export const conflict = (message) => new AppError(409, message);

export function requireText(value, label, maxLength = 100) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) throw badRequest(`${label} is required.`);
  if (text.length > maxLength) throw badRequest(`${label} must be at most ${maxLength} characters.`);
  return text;
}

export function optionalText(value, label, maxLength = 255) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') throw badRequest(`${label} must be text.`);
  const text = value.trim();
  if (text.length > maxLength) throw badRequest(`${label} must be at most ${maxLength} characters.`);
  return text || null;
}

// Accepts whole numbers given as numbers or numeric strings (form inputs).
function toInteger(value, label) {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof number !== 'number' || !Number.isInteger(number)) {
    throw badRequest(`${label} must be a whole number.`);
  }
  return number;
}

export function nonNegativeInteger(value, label) {
  const number = toInteger(value, label);
  if (number < 0) throw badRequest(`${label} cannot be negative.`);
  return number;
}

export function positiveInteger(value, label) {
  const number = toInteger(value, label);
  if (number <= 0) throw badRequest(`${label} must be greater than zero.`);
  return number;
}

// Route ids arrive as strings; anything that is not a whole number matches no row.
export function toId(value) {
  const number = Number(value);
  return Number.isInteger(number) ? number : 0;
}
