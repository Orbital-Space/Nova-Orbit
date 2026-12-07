const crypto = require('crypto');

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const PKCS8_ED25519_PREFIX = Buffer.from('302e020100300506032b657004220420', 'hex');

const base32Decode = (input) => {
  let bits = 0;
  let value = 0;
  const output = [];
  for (const ch of input) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) throw new Error('Invalid Base32 character in Stellar key');
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(output);
};

const base32Encode = (buffer) => {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return out;
};

const crc16xmodem = (data) => {
  let crc = 0x0000;
  for (const byte of data) {
    let code = (crc >>> 8) & 0xff;
    code ^= byte & 0xff;
    code ^= code >>> 4;
    crc = ((crc << 8) & 0xffff) ^ code ^ ((code << 5) & 0xffff) ^ ((code << 12) & 0xffff);
  }
  return Buffer.from([crc & 0xff, (crc >>> 8) & 0xff]);
};

/**
 * Derive a Stellar G... public key from an Ed25519 S... secret seed using Node crypto.
 */
const derivePublicKeyFromSecret = (secretKey) => {
  const decoded = base32Decode(secretKey);
  if (decoded.length !== 35 || decoded[0] !== 18 << 3) {
    throw new Error('Invalid Stellar secret seed');
  }
  const payload = decoded.subarray(0, 33);
  const checksum = decoded.subarray(33);
  if (!checksum.equals(crc16xmodem(payload))) {
    throw new Error('Invalid Stellar secret seed checksum');
  }

  const seed = decoded.subarray(1, 33);
  const privateKey = crypto.createPrivateKey({
    key: Buffer.concat([PKCS8_ED25519_PREFIX, seed]),
    format: 'der',
    type: 'pkcs8',
  });
  const rawPub = crypto
    .createPublicKey(privateKey)
    .export({ format: 'der', type: 'spki' })
    .subarray(-32);

  const pubPayload = Buffer.concat([Buffer.from([6 << 3]), rawPub]);
  const fullPub = Buffer.concat([pubPayload, crc16xmodem(pubPayload)]);
  return base32Encode(fullPub);
};

const HORIZON_BY_NETWORK = {
  testnet: 'https://horizon-testnet.stellar.org',
  futurenet: 'https://horizon-futurenet.stellar.org',
  mainnet: 'https://horizon.stellar.org',
  local: 'http://localhost:8000',
};

const FRIENDBOT_BY_NETWORK = {
  testnet: 'https://friendbot.stellar.org',
  futurenet: 'https://friendbot-futurenet.stellar.org',
  local: 'http://localhost:8000/friendbot',
};

const fetchHorizonBalance = async (publicKey, network = 'testnet', fetchImpl = fetch) => {
  const baseUrl = HORIZON_BY_NETWORK[network] || HORIZON_BY_NETWORK.testnet;
  const res = await fetchImpl(`${baseUrl}/accounts/${encodeURIComponent(publicKey)}`);
  if (!res.ok) return null;
  const data = await res.json();
  const native = (data.balances || []).find((b) => b.asset_type === 'native');
  return native?.balance || null;
};

const fundAccountViaFriendbot = async (publicKey, network = 'testnet', fetchImpl = fetch) => {
  const friendbotUrl = FRIENDBOT_BY_NETWORK[network];
  if (!friendbotUrl) {
    throw new Error(`Friendbot is not available on network: ${network}`);
  }
  const res = await fetchImpl(`${friendbotUrl}?addr=${encodeURIComponent(publicKey)}`);
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Friendbot failed (${res.status}): ${body}`);
  }
  return res.json();
};

module.exports = {
  derivePublicKeyFromSecret,
  fetchHorizonBalance,
  fundAccountViaFriendbot,
};
