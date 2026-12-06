-- The Worker now records events turned away by the per-key rate limit.
ALTER TYPE "RejectionReason" ADD VALUE 'rate_limited';
