const BASE32_KEY_REGEX = /^[A-Z2-7]{55}$/;

export const isValidPublicKey = (key) => {
  return typeof key === 'string' && key.startsWith('G') && key.length === 56 && BASE32_KEY_REGEX.test(key.slice(1));
};

export const isValidSecretKey = (key) => {
  return typeof key === 'string' && key.startsWith('S') && key.length === 56 && BASE32_KEY_REGEX.test(key.slice(1));
};

export const isValidContractId = (id) => {
  return typeof id === 'string' && id.startsWith('C') && id.length === 56 && BASE32_KEY_REGEX.test(id.slice(1));
};

export const isValidProjectName = (name) => {
  return typeof name === 'string' && /^[a-z][a-z0-9-]{0,49}$/.test(name);
};

export const isValidAccountName = (name) => {
  return typeof name === 'string' && /^[a-zA-Z0-9_-]{1,32}$/.test(name.trim());
};

export const isPositiveAmount = (value) => {
  const num = Number(value);
  return Number.isFinite(num) && num > 0;
};
