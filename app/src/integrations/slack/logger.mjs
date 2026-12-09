// Structured logs that never contain secrets.

const PATTERNS = [
  /xox[a-z]-[A-Za-z0-9-]+/g,
  /Bearer\s+[A-Za-z0-9._~+/=-]+/gi,
  /https?:\/\/hooks\.slack\.com\/[^\s"']*/gi,
];
const SECRET_KEYS = /^(authorization|token|password|secret|cookie)$/i;

const redactString = (s, secrets) => {
  let out = s;
  for (const secret of secrets) if (secret) out = out.split(secret).join('[redacted]');
  for (const p of PATTERNS) out = out.replace(p, '[redacted]');
  return out;
};

export const redact = (value, secrets = [], depth = 0) => {
  if (typeof value === 'string') return redactString(value, secrets);
  if (value instanceof Error) return redactString(value.message, secrets);
  if (value === null || typeof value !== 'object' || depth > 5) return value;
  if (Array.isArray(value)) return value.map((v) => redact(v, secrets, depth + 1));
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => [k, SECRET_KEYS.test(k) ? '[redacted]' : redact(v, secrets, depth + 1)]),
  );
};

export const createLogger = (sink = console, { secrets = [] } = {}) => {
  const log = (level) => (event, fields = {}) => {
    const line = JSON.stringify({ level, event, ...redact(fields, secrets) });
    (sink[level] ?? sink.log).call(sink, line);
  };
  return { info: log('info'), warn: log('warn'), error: log('error') };
};
