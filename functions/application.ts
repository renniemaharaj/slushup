import {
  acknowledgementVersion,
  applicationAction,
  applicationFields,
  type ApplicationFieldKey,
  type FormErrors
} from '../src/lib/application/fields.ts';

type BindingValue = string | number;

interface Statement {
  bind(...values: BindingValue[]): Statement;
  first<T>(): Promise<T | null>;
}

export interface ApplicationEnv {
  APPLICATIONS?: { prepare(query: string): Statement };
  APPLICATION_ORIGIN?: string;
  API_ORIGIN?: string;
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET?: string;
}

const maxBodySize = 16 * 1024;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function json(body: object, status = 200, cache = 'no-store', headers = {}) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff', ...headers }
  });
}

type ApiContext = { request: Request; env: ApplicationEnv };

export function applicationRoute(
  method: 'GET' | 'POST',
  handle: (context: ApiContext) => Promise<Response>
) {
  return async (context: ApiContext) => {
    const { request, env } = context;
    const apiOrigin = new URL(request.url).origin;
    const origin = request.headers.get('Origin');
    if (!env.API_ORIGIN || apiOrigin !== env.API_ORIGIN) {
      return json({ message: 'Endpoint unavailable.' }, 404);
    }

    const allowedOrigin =
      env.APPLICATION_ORIGIN &&
      (origin === env.APPLICATION_ORIGIN ||
        origin === env.APPLICATION_ORIGIN.replace('https://', 'https://www.'));

    if ((method === 'POST' || origin) && !allowedOrigin) {
      return json({ message: 'Use the official application page.' }, 403);
    }

    let response: Response;
    if (request.method === 'OPTIONS') {
      response = new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Methods': method,
          'Access-Control-Allow-Headers': 'Content-Type',
          'Access-Control-Max-Age': '600'
        }
      });
    } else if (request.method !== method) {
      response = json({ message: 'Method not allowed.' }, 405, 'no-store', { Allow: method });
    } else {
      response = await handle(context);
    }

    response.headers.set('Vary', 'Origin');
    if (allowedOrigin && origin) {
      response.headers.set('Access-Control-Allow-Origin', origin);
    }
    return response;
  };
}

export async function getIntake(env: ApplicationEnv) {
  if (
    !env.APPLICATIONS ||
    !env.TURNSTILE_SITE_KEY ||
    !env.TURNSTILE_SECRET ||
    !env.APPLICATION_ORIGIN
  ) {
    return null;
  }

  return env.APPLICATIONS.prepare(
    `SELECT is_open AND (submission_limit IS NULL OR received < submission_limit) AS open,
            announcement FROM intake_settings WHERE id = 1`
  ).first<{ open: number; announcement: string }>();
}

export async function readPayload(request: Request): Promise<unknown> {
  if (Number(request.headers.get('Content-Length')) > maxBodySize) {
    throw new RangeError();
  }

  const reader = request.body?.getReader();
  if (!reader) {
    throw new SyntaxError();
  }

  const body = new Uint8Array(maxBodySize);
  let size = 0;

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) {
        break;
      }

      if (size + value.length > maxBodySize) {
        void reader.cancel().catch(() => {});
        throw new RangeError();
      }

      body.set(value, size);
      size += value.length;
    }
  } finally {
    reader.releaseLock();
  }

  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(body.subarray(0, size)));
}

export function validatePayload(payload: unknown) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return null;
  }

  const raw = payload as Record<string, unknown>;
  const fields = {} as Record<ApplicationFieldKey, string>;
  const errors: FormErrors = {};

  for (const field of applicationFields) {
    const input = raw[field.key];
    const value = typeof input === 'string' ? input.trim() : '';
    const optional = 'optional' in field;

    fields[field.key] = value;
    if ((input !== undefined && typeof input !== 'string') || (!optional && !value)) {
      errors[field.key] = `Enter ${field.label.toLowerCase().replace(/\?$/, '')}.`;
    } else if (value.length > field.max || value.includes('\0')) {
      errors[field.key] = `Use at most ${field.max} characters and enter plain text.`;
    }
  }

  const digits = fields.telephone.replace(/\D/g, '');
  if (
    !errors.telephone &&
    (!/^[+\d(). x-]+$/i.test(fields.telephone) || digits.length < 7 || digits.length > 20)
  ) {
    errors.telephone = 'Enter a valid telephone number including the area code.';
  }
  if (!errors.email && !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(fields.email)) {
    errors.email = 'Enter a valid email address.';
  }
  if (fields.website && !errors.website) {
    const website = URL.canParse(fields.website) ? new URL(fields.website) : null;
    if (
      !website ||
      !['https:', 'http:'].includes(website.protocol) ||
      website.username ||
      website.password
    ) {
      errors.website = 'Enter a full website address beginning with https:// or http://.';
    }
  }
  if (raw.acknowledgement !== true || raw.acknowledgementVersion !== acknowledgementVersion) {
    errors.acknowledgement =
      'Confirm that you have read the programme terms and privacy notice. Reload if those terms have changed.';
  }

  const requestId =
    typeof raw.requestId === 'string' && uuidPattern.test(raw.requestId) ? raw.requestId : '';
  const token = typeof raw.token === 'string' && raw.token.length <= 2048 ? raw.token : '';

  return { fields, errors, requestId, token, academicInterest: raw.academicInterest === true };
}

export async function verifyTurnstile(secret: string, token: string, hostname: string) {
  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret, response: token }),
    signal: AbortSignal.timeout(5000)
  });

  if (!response.ok) {
    throw new Error('Verification unavailable');
  }

  const result = (await response.json()) as {
    success?: boolean;
    hostname?: string;
    action?: string;
  };
  return (
    result.success === true && result.hostname === hostname && result.action === applicationAction
  );
}

export async function saveApplication(
  env: ApplicationEnv,
  data: NonNullable<ReturnType<typeof validatePayload>>
) {
  const db = env.APPLICATIONS!;
  const normalizedBusiness = data.fields.businessName
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\s+/g, ' ');
  const identity = JSON.stringify([data.fields.email.toLowerCase(), normalizedBusiness]);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(identity));
  const businessKey = new Uint8Array(digest).toHex();
  const reference = `LUT28-${crypto.randomUUID().replaceAll('-', '').toUpperCase()}`;

  // The intake gate, uniqueness checks and history trigger share one SQLite statement.
  const saved = await db
    .prepare(
      `INSERT INTO applications (
      reference, request_id, business_key, applicant_name, business_name, email, telephone,
      location, industry, description, website, social, requirements, referral,
      academic_interest, acknowledgement_version
    )
    SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
    FROM intake_settings WHERE id = 1 AND is_open = 1
      AND (submission_limit IS NULL OR received < submission_limit)
    ON CONFLICT DO NOTHING RETURNING reference`
    )
    .bind(
      reference,
      data.requestId,
      businessKey,
      ...applicationFields.map(({ key }) => data.fields[key]),
      Number(data.academicInterest),
      acknowledgementVersion
    )
    .first<{ reference: string }>();

  if (saved) {
    return json(saved, 201);
  }

  const prior = await db
    .prepare(
      `SELECT
      (SELECT reference FROM applications WHERE request_id = ? AND business_key = ?) AS reference,
      is_open AND (submission_limit IS NULL OR received < submission_limit) AS open
      FROM intake_settings WHERE id = 1`
    )
    .bind(data.requestId, businessKey)
    .first<{ reference: string | null; open: number }>();

  if (prior?.reference) {
    return json({ reference: prior.reference });
  }
  if (!prior?.open) {
    return json(
      { message: 'Applications are currently closed. Please check back later.', closed: true },
      409
    );
  }

  return json(
    {
      message:
        'An application could not be created. If you have already applied for this business, use your original reference when contacting us.'
    },
    409
  );
}
