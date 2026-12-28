/**
 * Canonical API error envelope (backlog T-02): `{code, message, fields?}`.
 * Messages are Spanish because the UI renders them; codes are stable English.
 */

export const VALIDATION_ERROR_CODE = "VALIDATION_ERROR";
export const INTERNAL_ERROR_CODE = "INTERNAL_ERROR";
export const NOT_FOUND_CODE = "NOT_FOUND";
export const PAYLOAD_TOO_LARGE_CODE = "PAYLOAD_TOO_LARGE";
export const UNSUPPORTED_MEDIA_TYPE_CODE = "UNSUPPORTED_MEDIA_TYPE";
export const RATE_LIMITED_CODE = "RATE_LIMITED";

export const VALIDATION_ERROR_MESSAGE = "Revisa los campos marcados.";
export const INTERNAL_ERROR_MESSAGE = "Algo ha ido mal. Inténtalo de nuevo.";
export const NOT_FOUND_MESSAGE = "No encontramos ese dato.";
export const PAYLOAD_TOO_LARGE_MESSAGE = "No hemos podido guardar: el envío es demasiado grande.";
export const UNSUPPORTED_MEDIA_TYPE_MESSAGE = "Formato de envío no admitido.";
export const RATE_LIMITED_MESSAGE = "Demasiadas peticiones. Espera un momento.";

export interface ApiErrorBody {
  readonly code: string;
  readonly message: string;
  readonly fields?: Record<string, string>;
}

/** Client-error envelope by HTTP status; anything unmapped 4xx is a validation error. */
const CLIENT_ERROR_BODIES: Record<number, ApiErrorBody> = {
  404: { code: NOT_FOUND_CODE, message: NOT_FOUND_MESSAGE },
  413: { code: PAYLOAD_TOO_LARGE_CODE, message: PAYLOAD_TOO_LARGE_MESSAGE },
  415: { code: UNSUPPORTED_MEDIA_TYPE_CODE, message: UNSUPPORTED_MEDIA_TYPE_MESSAGE },
  429: { code: RATE_LIMITED_CODE, message: RATE_LIMITED_MESSAGE },
};

/**
 * Envelope for errors raised by Fastify or by unknown causes. Keeps the
 * original 4xx status and picks a truthful code/message for it.
 */
export function clientErrorBody(statusCode: number): ApiErrorBody {
  if (statusCode >= 500) {
    return { code: INTERNAL_ERROR_CODE, message: INTERNAL_ERROR_MESSAGE };
  }
  return (
    CLIENT_ERROR_BODIES[statusCode] ?? {
      code: VALIDATION_ERROR_CODE,
      message: VALIDATION_ERROR_MESSAGE,
    }
  );
}

/**
 * Expected, client-facing failure. Routes throw it and the app-level error
 * handler serializes it; anything else becomes a 500 without internals.
 */
export class ApiError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.name = "ApiError";
  }

  static validation(fields?: Record<string, string>): ApiError {
    return new ApiError(400, VALIDATION_ERROR_CODE, VALIDATION_ERROR_MESSAGE, fields);
  }

  toBody(): ApiErrorBody {
    return this.fields
      ? { code: this.code, message: this.message, fields: this.fields }
      : { code: this.code, message: this.message };
  }
}
