import pino, { type DestinationStream, type Logger } from 'pino';
import pretty from 'pino-pretty';

const redactPaths = [
  'password',
  'token',
  'authorization',
  'cookie',
  'secret',
  'secretAccessKey',
  'accessKeyId',
  '*.password',
  '*.token',
  '*.authorization',
  '*.cookie',
  '*.secret',
  '*.secretAccessKey',
  '*.accessKeyId',
  'headers.authorization',
  'headers.cookie',
];

function shouldPrettyPrint() {
  if (process.env.LOG_FORMAT === 'json') {
    return false;
  }

  if (process.env.LOG_FORMAT === 'pretty') {
    return true;
  }

  return process.env.NODE_ENV !== 'production' || Boolean(process.stdout.isTTY);
}

function createDestination(): DestinationStream | undefined {
  if (!shouldPrettyPrint()) {
    return undefined;
  }

  return pretty({
    colorize: true,
    colorizeObjects: true,
    levelFirst: true,
    translateTime: 'SYS:HH:MM:ss',
    ignore: 'pid,hostname,module',
    sync: true,
    messageFormat: (log, messageKey) => {
      const message = String(log[messageKey] ?? '');
      const moduleName =
        typeof log.module === 'string' ? `[${log.module}] ` : '';

      return `${moduleName}${message}`;
    },
  });
}

const prettyPrint = shouldPrettyPrint();

export const logger: Logger = pino(
  {
    level:
      process.env.LOG_LEVEL ??
      (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
    redact: {
      paths: redactPaths,
      censor: '[Redacted]',
    },
    timestamp: prettyPrint
      ? pino.stdTimeFunctions.epochTime
      : pino.stdTimeFunctions.isoTime,
    base: prettyPrint ? null : { service: 'demo-creator' },
  },
  createDestination(),
);

export function createLogger(module: string) {
  return logger.child({ module });
}
