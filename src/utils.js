export function cleanText(value, fieldName, { min = 1, max = 100 } = {}) {
  if (typeof value !== "string") {
    throw Object.assign(new Error(`${fieldName} is required.`), { status: 400 });
  }
  const cleaned = value.trim();
  if (cleaned.length < min || cleaned.length > max) {
    throw Object.assign(
      new Error(`${fieldName} must be between ${min} and ${max} characters.`),
      { status: 400 },
    );
  }
  return cleaned;
}

export function optionalText(value, fieldName, max = 250) {
  if (value === undefined || value === null || value === "") return null;
  return cleanText(value, fieldName, { max });
}

export function positiveNumber(value, fieldName) {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number) || number <= 0) {
    throw Object.assign(new Error(`${fieldName} must be a positive number.`), { status: 400 });
  }
  return number;
}

export function positiveInteger(value, fieldName) {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(number) || number <= 0) {
    throw Object.assign(new Error(`${fieldName} must be a positive integer.`), { status: 400 });
  }
  return number;
}

export function enumValue(value, values, fieldName) {
  if (!values.includes(value)) {
    throw Object.assign(new Error(`${fieldName} is invalid.`), { status: 400 });
  }
  return value;
}

export function requireDate(value, fieldName) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw Object.assign(new Error(`${fieldName} must be a valid date.`), { status: 400 });
  }
  return date;
}
