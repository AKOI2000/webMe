import { z } from "zod";
import { SITE_KEY_PATTERN } from "./website.js";

/**
 * Wire format: what the browser SDK sends to the ingestion endpoint.
 * DRAFT v1. Server-side fields (visitor id, geo, device, received time)
 * are added during ingestion and are NOT accepted from the client,
 * except `visitor_id` in explicit opt-in identified mode.
 */

export const SCHEMA_VERSION = 1;

export const LIMITS = Object.freeze({
  maxBatchSize: 50,
  maxUrlLength: 2048,
  maxEventNameLength: 64,
  maxPropKeys: 30,
  maxPropKeyLength: 64,
  maxPropValueLength: 500,
  maxClockSkewMs: 24 * 60 * 60 * 1000,
});

/** Custom event names: letters, digits, spaces, `_`, `-`, `.`, `:`, `/`. */
const EVENT_NAME_RE = /^[\w .:/-]+$/;

/** Names reserved for events the SDK sends automatically. */
export const RESERVED_EVENT_NAMES = Object.freeze(["pageview"]);

const httpUrl = z
  .string()
  .max(LIMITS.maxUrlLength)
  .refine((value) => {
    try {
      const { protocol } = new URL(value);
      return protocol === "http:" || protocol === "https:";
    } catch {
      return false;
    }
  }, "must be an absolute http(s) URL");

const propValue = z.union([
  z.string().max(LIMITS.maxPropValueLength),
  z.number(),
  z.boolean(),
]);

export const PropsSchema = z
  .record(z.string().min(1).max(LIMITS.maxPropKeyLength), propValue)
  .refine(
    (props) => Object.keys(props).length <= LIMITS.maxPropKeys,
    `at most ${LIMITS.maxPropKeys} properties`
  );

const baseEvent = {
  /** Public, per-environment site key (e.g. "pk_live_..."). */
  site_key: z.string().regex(SITE_KEY_PATTERN, "malformed site key"),
  url: httpUrl,
  referrer: httpUrl.optional(),
  title: z.string().max(300).optional(),
  screen_width: z.number().int().min(0).max(20000).optional(),
  /** Client clock, ms since epoch. Server keeps its own receive time too. */
  timestamp: z.number().int().positive().optional(),
  /** Only honoured when the site enables identified mode. */
  visitor_id: z.string().min(1).max(128).optional(),
  /** Debug events are shown in the live debug view and excluded from reports. */
  debug: z.boolean().optional(),
};

export const PageviewEventSchema = z.object({
  ...baseEvent,
  type: z.literal("pageview"),
});

export const CustomEventSchema = z.object({
  ...baseEvent,
  type: z.literal("custom"),
  name: z
    .string()
    .min(1)
    .max(LIMITS.maxEventNameLength)
    .regex(EVENT_NAME_RE, "invalid characters in event name")
    .refine(
      (name) => !RESERVED_EVENT_NAMES.includes(name.toLowerCase()),
      "event name is reserved"
    ),
  props: PropsSchema.optional(),
});

export const EventSchema = z.discriminatedUnion("type", [
  PageviewEventSchema,
  CustomEventSchema,
]);

export const BatchSchema = z.object({
  v: z.literal(SCHEMA_VERSION).optional(),
  events: z.array(EventSchema).min(1).max(LIMITS.maxBatchSize),
});

/**
 * Validate an incoming payload (a single event or a batch).
 * Returns a plain result object, so callers never need try/catch.
 *
 * @param {unknown} payload
 * @returns {{ ok: true, events: z.infer<typeof EventSchema>[] } |
 *           { ok: false, errors: { path: string, message: string }[] }}
 */
export function parseIncoming(payload) {
  const isBatch =
    payload !== null && typeof payload === "object" && "events" in payload;
  const result = isBatch
    ? BatchSchema.safeParse(payload)
    : EventSchema.safeParse(payload);

  if (!result.success) {
    return {
      ok: false,
      errors: result.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    };
  }
  return { ok: true, events: isBatch ? result.data.events : [result.data] };
}
