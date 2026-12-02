/**
 * Frontend Logger
 * Simple logging utility for development and debugging
 */

const isDevelopment = import.meta.env.DEV;

type LogLevel = "info" | "warn" | "error" | "debug";

interface Logger {
  info: (message: string, data?: unknown) => void;
  warn: (message: string, data?: unknown) => void;
  error: (message: string, data?: unknown) => void;
  debug: (message: string, data?: unknown) => void;
}

function formatMessage(level: LogLevel, message: string): string {
  const timestamp = new Date().toISOString();
  return `[${timestamp}] [${level.toUpperCase()}] ${message}`;
}

const logger: Logger = {
  info: (message: string, data?: unknown) => {
    if (isDevelopment) {
      console.log(formatMessage("info", message), data);
    }
  },
  warn: (message: string, data?: unknown) => {
    console.warn(formatMessage("warn", message), data);
  },
  error: (message: string, data?: unknown) => {
    console.error(formatMessage("error", message), data);
  },
  debug: (message: string, data?: unknown) => {
    if (isDevelopment) {
      console.debug(formatMessage("debug", message), data);
    }
  },
};

export default logger;
