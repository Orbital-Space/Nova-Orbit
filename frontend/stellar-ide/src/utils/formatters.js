export const formatAddress = (address, prefixLen = 4, suffixLen = 4) => {
  if (!address || typeof address !== 'string') return '';
  if (address.length <= prefixLen + suffixLen + 3) return address;
  return `${address.slice(0, prefixLen)}...${address.slice(-suffixLen)}`;
};

export const formatXlm = (amount, decimals = 2) => {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '0.00 XLM';
  return `${num.toFixed(decimals)} XLM`;
};

export const formatTimestamp = (isoOrDate) => {
  if (!isoOrDate) return '';
  const date = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) return String(isoOrDate);
  return date.toLocaleString();
};

export const formatBytes = (bytes) => {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export const unescapeAgentText = (text) => {
  if (typeof text !== 'string') return String(text ?? '');
  return text
    .replace(/\\n/g, '\n')
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, '\\');
};
