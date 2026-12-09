import { isIP } from "node:net";

const CONTROL_CHARS_RE = /[\p{Cc}\u2028\u2029]/gu;

function expandIpv6(ip: string): number[] | null {
  const lower = ip.toLowerCase();
  const doubleColonParts = lower.split("::");
  if (doubleColonParts.length > 2) {
    return null;
  }

  const parseSide = (side: string): number[] | null => {
    if (!side) {
      return [];
    }
    const tokens = side.split(":");
    const hextets: number[] = [];
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (token.includes(".")) {
        if (i !== tokens.length - 1 || isIP(token) !== 4) {
          return null;
        }
        const octets = token.split(".").map((part) => Number(part));
        hextets.push((octets[0] << 8) | octets[1], (octets[2] << 8) | octets[3]);
      } else {
        const value = Number.parseInt(token, 16);
        if (Number.isNaN(value) || value < 0 || value > 0xffff) {
          return null;
        }
        hextets.push(value);
      }
    }
    return hextets;
  };

  if (doubleColonParts.length === 1) {
    const full = parseSide(doubleColonParts[0]);
    return full && full.length === 8 ? full : null;
  }

  const left = parseSide(doubleColonParts[0]);
  const right = parseSide(doubleColonParts[1]);
  if (!left || !right) {
    return null;
  }

  const missing = 8 - (left.length + right.length);
  if (missing < 1) {
    return null;
  }

  return [...left, ...new Array<number>(missing).fill(0), ...right];
}

/**
 * Validates and anonymizes an IPv4 (/24) or IPv6 (/48) address for GDPR-compliant logging.
 * Invalid inputs fall back to "unknown".
 */
export function anonymizeIp(rawIp: string): string {
  const trimmed = rawIp.trim();
  const version = isIP(trimmed);

  if (version === 4) {
    const octets = trimmed.split(".");
    octets[3] = "0";
    return octets.join(".");
  }

  if (version === 6) {
    const hextets = expandIpv6(trimmed);
    if (!hextets) {
      return "unknown";
    }

    // Preserve IPv4-mapped IPv6 addresses (::ffff:a.b.c.d) with /24 masking
    const isIpv4Mapped =
      hextets[0] === 0 &&
      hextets[1] === 0 &&
      hextets[2] === 0 &&
      hextets[3] === 0 &&
      hextets[4] === 0 &&
      hextets[5] === 0xffff;

    if (isIpv4Mapped) {
      const o1 = hextets[6] >> 8;
      const o2 = hextets[6] & 0xff;
      const o3 = hextets[7] >> 8;
      return `::ffff:${o1}.${o2}.${o3}.0`;
    }

    // Mask IPv6 to /48 (keep first 3 hextets, zero remaining 5)
    const prefix = hextets.slice(0, 3).map((h) => h.toString(16));
    while (prefix.length > 0 && prefix[prefix.length - 1] === "0") {
      prefix.pop();
    }
    return `${prefix.join(":")}::`;
  }

  return "unknown";
}

/**
 * Strips ASCII/Unicode control characters and line separators to prevent log injection.
 */
export function sanitizeLogValue(value: string): string {
  return value.replace(CONTROL_CHARS_RE, "");
}

/**
 * Safely resolves the client address from SvelteKit's event.getClientAddress(),
 * falling back to "unknown" if the adapter throws (e.g. missing ADDRESS_HEADER).
 */
export function getSafeClientAddress(getClientAddress: () => string): string {
  try {
    return getClientAddress() || "unknown";
  } catch {
    return "unknown";
  }
}

export function formatVisitorLog(getClientAddress: () => string, url: string): string {
  const anonymizedIp = anonymizeIp(getSafeClientAddress(getClientAddress));
  const sanitizedUrl = sanitizeLogValue(url);
  return `Visitor connected: ${anonymizedIp} requested ${sanitizedUrl}`;
}
