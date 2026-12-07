import { isLocalLocation } from '../src/lib/maps/location.ts';
import { decryptTrackingToken, issueTrackingToken, sha256, trackingUrl } from './tracking-token.ts';
import type { ProgrammeCapacity } from '../src/lib/application/programme.ts';
import {
  acknowledgementVersion,
  applicationAction,
  applicationFields,
  type ApplicationFieldKey,
  type FormErrors
} from '../src/lib/application/fields.ts';

import { normalizeReferralCode, referralDetailsMax } from '../src/lib/application/referrals.mjs';

type BindingValue = string | number | null;

interface Statement {
  bind(...values: BindingValue[]): Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
}

export interface ApplicationEnv {
  APPLICATIONS?: { prepare(query: string): Statement };
  APPLICATION_ORIGIN?: string;
  API_ORIGIN?: string;
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET?: string;
  TRACKING_KEY?: string;
  INTAKE_RATE?: { fetch(request: Request): Promise<Response> };
}

const maxBodySize = 16 * 1024;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const securityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; form-action 'none'",
  'Strict-Transport-Security': 'max-age=31536000',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow'
};

export function json(body: object, status = 200, cache = 'no-store', headers = {}) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': cache, ...securityHeaders, ...headers }
  });
}

type ApiContext = { request: Request; env: ApplicationEnv };

export function applicationRoute(
  method: 'GET' | 'POST',
  handle: (context: ApiContext) => Promise<Response>,
  rateGroup = method === 'POST' ? 'applications' : 'intake'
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

    if ((method === 'POST' || request.method === 'OPTIONS' || origin) && !allowedOrigin) {
      return json({ message: 'Use the official application page.' }, 403);
    }

    let response: Response;
    if (request.method === 'OPTIONS') {
      response = new Response(null, {
        status: 204,
        headers: {
          ...securityHeaders,
          'Cache-Control': 'no-store',
          'Access-Control-Allow-Methods': method,
          'Access-Control-Allow-Headers': 'Content-Type',
          'Access-Control-Max-Age': '600'
        }
      });
    } else if (request.method !== method) {
      response = json({ message: 'Method not allowed.' }, 405, 'no-store', {
        Allow: `${method}, OPTIONS`
      });
    } else {
      try {
        const ip =
          request.headers.get('CF-Connecting-IP') ??
          (apiOrigin === 'http://127.0.0.1:8788' ? '127.0.0.1' : '');
        if (!env.INTAKE_RATE || !ip) {
          throw new Error('Rate limiter unavailable');
        }

        const limit = await env.INTAKE_RATE.fetch(
          new Request(`https://intake-rate/${rateGroup}`, {
            method: 'POST',
            headers: { 'X-Client-IP': ip },
            signal: AbortSignal.timeout(3000)
          })
        );

        if (limit.status === 429) {
          response = json(
            { message: 'Too many requests. Please try again in a minute.' },
            429,
            'no-store',
            { 'Retry-After': '60' }
          );
        } else if (limit.status === 204) {
          response = await handle(context);
        } else {
          throw new Error('Rate limiter unavailable');
        }
      } catch {
        response = json({ message: 'The application service is temporarily unavailable.' }, 503);
      }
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
    `SELECT capacity, occupied, remaining, completed, accepted, awaiting, open, availability, announcement
     FROM programme_capacity`
  ).first<ProgrammeCapacity & { announcement: string }>();
}

export async function getReferralOptions(env: ApplicationEnv, rawCode: string | null) {
  const { results } = await env
    .APPLICATIONS!.prepare(
      `SELECT id, name, allows_details AS allowsDetails, CASE WHEN code = ? THEN 1 ELSE 0 END AS matched
     FROM referral_sources WHERE enabled = 1 ORDER BY sort_order, id`
    )
    .bind(normalizeReferralCode(rawCode))
    .all<{
      id: number;
      name: string;
      allowsDetails: number;
      matched: number;
    }>();

  return {
    referralSources: results.map(({ id, name, allowsDetails }) => ({
      id,
      name,
      allowsDetails: Boolean(allowsDetails)
    })),
    selectedReferralId: results.find(({ matched }) => matched)?.id ?? null
  };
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

const acceptedKeys = new Set([
  ...applicationFields.map(({ key }) => key),
  'acknowledgement',
  'acknowledgementVersion',
  'academicInterest',
  'requestId',
  'token',
  'referralSourceId',
  'referralOther',
  'latitude',
  'longitude',
  'shareExact'
]);

export function validatePayload(payload: unknown) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return null;
  }

  const raw = payload as Record<string, unknown>;
  if (
    Object.keys(raw).some((key) => !acceptedKeys.has(key)) ||
    (raw.academicInterest !== undefined && typeof raw.academicInterest !== 'boolean')
  ) {
    return null;
  }

  const fields = {} as Record<ApplicationFieldKey, string>;
  const errors: FormErrors = {};

  for (const field of applicationFields) {
    const input = raw[field.key];
    const value = typeof input === 'string' ? input.trim() : '';
    const optional = 'optional' in field;

    fields[field.key] = value;
    if ((input !== undefined && typeof input !== 'string') || (!optional && !value)) {
      errors[field.key] = `Enter ${field.label.toLowerCase().replace(/\?$/, '')}.`;
    } else if (
      value.length > field.max ||
      /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/.test(value)
    ) {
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

  if (!isLocalLocation(raw.latitude, raw.longitude)) {
    errors.coordinates = 'Select a business location on land in Trinidad and Tobago.';
  }
  if (raw.shareExact !== undefined && typeof raw.shareExact !== 'boolean') {
    errors.coordinates = 'Choose a valid location privacy option.';
  }

  const submittedSource = raw.referralSourceId;
  const hasReferral = submittedSource != null && submittedSource !== '';
  let referralSourceId = 0;
  if (typeof submittedSource === 'number') {
    referralSourceId = submittedSource;
  } else if (typeof submittedSource === 'string' && /^[1-9]\d{0,15}$/.test(submittedSource)) {
    referralSourceId = Number(submittedSource);
  }

  if (hasReferral && (!Number.isSafeInteger(referralSourceId) || referralSourceId < 1)) {
    errors.referralSourceId = 'Choose a source from the list or leave it blank.';
  }

  const referralOther = typeof raw.referralOther === 'string' ? raw.referralOther.trim() : '';
  if (
    (raw.referralOther !== undefined && typeof raw.referralOther !== 'string') ||
    referralOther.length > referralDetailsMax ||
    /[\u0000-\u001F\u007F-\u009F]/.test(referralOther)
  ) {
    errors.referralOther = `Enter up to ${referralDetailsMax} characters of plain text.`;
  }

  const requestId =
    typeof raw.requestId === 'string' && uuidPattern.test(raw.requestId) ? raw.requestId : '';
  const token = typeof raw.token === 'string' && /^[!-~]{1,2048}$/.test(raw.token) ? raw.token : '';

  return {
    fields,
    errors,
    requestId,
    token,
    academicInterest: raw.academicInterest === true,
    latitude: raw.latitude as number,
    longitude: raw.longitude as number,
    shareExact: raw.shareExact === true,
    referralSourceId: hasReferral ? referralSourceId : null,
    referralOther
  };
}

export async function verifyTurnstile(secret: string, token: string, hostname: string) {
  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret, response: token }),
    // Workers supports manual redirects. Reject them below without forwarding the secret.
    redirect: 'manual',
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
  const businessKey = await sha256(identity);
  const reference = `LUT28-${crypto.randomUUID().replaceAll('-', '').toUpperCase()}`;
  const { token, hash, cipher } = await issueTrackingToken(env.TRACKING_KEY, reference);

  // The intake gate, uniqueness checks and history trigger share one SQLite statement.
  const saved = await db
    .prepare(
      `WITH choice (source_id, details) AS (VALUES (?, ?))
    INSERT INTO applications (
      reference, request_id, business_key, applicant_name, business_name, email, telephone,
      location, industry, description, website, social, requirements, referral,
      academic_interest, acknowledgement_version, referral_source_id, referral_other,
      latitude, longitude, share_exact, tracking_hash, tracking_cipher
    )
    SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, choice.source_id, choice.details, ?, ?, ?, ?, ?
    FROM programme_capacity CROSS JOIN choice WHERE open = 1
      AND ((choice.source_id IS NULL AND choice.details = '') OR EXISTS (
        SELECT 1 FROM referral_sources WHERE id = choice.source_id AND enabled = 1
        AND (choice.details = '' OR allows_details = 1)
      ))
    ON CONFLICT DO NOTHING RETURNING reference`
    )
    .bind(
      data.referralSourceId,
      data.referralOther,
      reference,
      data.requestId,
      businessKey,
      ...applicationFields.map(({ key }) => data.fields[key]),
      Number(data.academicInterest),
      acknowledgementVersion,
      data.latitude,
      data.longitude,
      Number(data.shareExact),
      hash,
      cipher
    )
    .first<{ reference: string }>();

  if (saved) {
    return json({ ...saved, trackingUrl: trackingUrl(env.APPLICATION_ORIGIN!, token) }, 201);
  }

  const prior = await db
    .prepare(
      `SELECT
      prior.reference, prior.tracking_cipher, prior.tracking_revoked, prior.tracking_revision,
      EXISTS (SELECT 1 FROM applications WHERE business_key = ?) AS duplicate,
      open, capacity, occupied, remaining, completed, accepted, awaiting, availability,
      ((? IS NULL AND ? = '') OR EXISTS (
        SELECT 1 FROM referral_sources WHERE id = ? AND enabled = 1
        AND (? = '' OR allows_details = 1)
      )) AS valid_referral
      FROM programme_capacity
      LEFT JOIN applications AS prior ON prior.request_id = ? AND prior.business_key = ?`
    )
    .bind(
      businessKey,
      data.referralSourceId,
      data.referralOther,
      data.referralSourceId,
      data.referralOther,
      data.requestId,
      businessKey
    )
    .first<
      ProgrammeCapacity & {
        reference: string | null;
        tracking_cipher: string | null;
        tracking_revoked: number;
        tracking_revision: number;
        duplicate: number;
        valid_referral: number;
      }
    >();

  if (prior?.reference) {
    const priorToken =
      prior.tracking_cipher && !prior.tracking_revoked && !prior.tracking_revision
        ? await decryptTrackingToken(env.TRACKING_KEY, prior.reference, prior.tracking_cipher)
        : null;
    return json({
      reference: prior.reference,
      trackingUrl: priorToken ? trackingUrl(env.APPLICATION_ORIGIN!, priorToken) : null
    });
  }
  if (!prior?.open) {
    let programme: ProgrammeCapacity | undefined;
    if (prior) {
      const { capacity, occupied, remaining, completed, accepted, awaiting, availability } = prior;
      programme = {
        capacity,
        occupied,
        remaining,
        completed,
        accepted,
        awaiting,
        availability,
        open: false
      };
    }
    const full = programme?.availability === 'full';
    return json(
      {
        code: full ? 'capacity_full' : 'intake_paused',
        message: full
          ? 'The programme is full. Your application was not submitted. Please try again when a place becomes available.'
          : 'Intake is temporarily paused. Your application was not submitted. Please try again when applications reopen.',
        closed: true,
        programme
      },
      409
    );
  }

  if (!prior.valid_referral) {
    return json(
      {
        message: 'Choose an available referral source or leave it blank.',
        errors: { referralSourceId: 'Choose an available source or leave it blank.' }
      },
      422
    );
  }

  if (prior.duplicate) {
    return json(
      {
        message:
          'An application already exists for this email address and business name together. Use your original reference when contacting us.'
      },
      409
    );
  }

  return json({ message: 'Reload the application page and try again.' }, 409);
}
