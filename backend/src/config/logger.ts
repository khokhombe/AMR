/**
 * Logger Configuration
 * Simple console-based logger for development and production
 */

type LogLevel = "debug" | "info" | "warn" | "error";

interface LogEntry {
  level: LogLevel;
  timestamp: string;
  message: string;
  data?: unknown;
}

class Logger {
  private prefix = "[AMR]";

  private log(level: LogLevel, message: string, data?: unknown) {
    const timestamp = new Date().toISOString();
    const entry: LogEntry = {
      level,
      timestamp,
      message,
      data,
    };

    const formatted = `${this.prefix} [${level.toUpperCase()}] ${timestamp} ${message}`;

    switch (level) {
      case "debug":
        console.debug(formatted, data);
        break;
      case "info":
        console.info(formatted, data);
        break;
      case "warn":
        console.warn(formatted, data);
        break;
      case "error":
        console.error(formatted, data);
        break;
    }
  }

  debug(message: string, data?: unknown) {
    this.log("debug", message, data);
  }

  info(message: string, data?: unknown) {
    this.log("info", message, data);
  }

  warn(message: string, data?: unknown) {
    this.log("warn", message, data);
  }

  error(message: string, data?: unknown) {
    this.log("error", message, data);
  }
}

export const logger = new Logger();

export default logger;
