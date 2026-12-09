import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  anonymizeIp,
  formatVisitorLog,
  getSafeClientAddress,
  sanitizeLogValue
} from "./visitor-log.ts";

describe("anonymizeIp", () => {
  it("zeroes the last octet of IPv4 addresses (/24)", () => {
    assert.equal(anonymizeIp("198.51.100.42"), "198.51.100.0");
    assert.equal(anonymizeIp("127.0.0.1"), "127.0.0.0");
    assert.equal(anonymizeIp("0.0.0.0"), "0.0.0.0");
  });

  it("trims leading and trailing whitespace before validating", () => {
    assert.equal(anonymizeIp("  198.51.100.42  "), "198.51.100.0");
    assert.equal(anonymizeIp("\t2001:db8:85a3::8a2e:370:7334\n"), "2001:db8:85a3::");
  });

  it("expands and masks full and compressed IPv6 addresses to /48", () => {
    assert.equal(anonymizeIp("2001:0db8:85a3:0000:0000:8a2e:0370:7334"), "2001:db8:85a3::");
    assert.equal(anonymizeIp("2001:DB8:85A3::8a2e:370:7334"), "2001:db8:85a3::");
    assert.equal(anonymizeIp("2001:db8::1"), "2001:db8::");
    assert.equal(anonymizeIp("2001:0:1::1234"), "2001:0:1::");
    assert.equal(anonymizeIp("fe80::1234:5678"), "fe80::");
    assert.equal(anonymizeIp("::1"), "::");
    assert.equal(anonymizeIp("::"), "::");
  });

  it("anonymizes IPv4-mapped IPv6 addresses to /24", () => {
    assert.equal(anonymizeIp("::ffff:198.51.100.42"), "::ffff:198.51.100.0");
    assert.equal(anonymizeIp("::FFFF:127.0.0.1"), "::ffff:127.0.0.0");
  });

  it("falls back to unknown for invalid IP strings", () => {
    assert.equal(anonymizeIp(""), "unknown");
    assert.equal(anonymizeIp("   "), "unknown");
    assert.equal(anonymizeIp("198.51.100.42, 127.0.0.1"), "unknown");
    assert.equal(anonymizeIp("SPOOFED-MARKER requested http://forged.invalid/ |"), "unknown");
    assert.equal(anonymizeIp("999.999.999.999"), "unknown");
    assert.equal(anonymizeIp("2001:db8:::1"), "unknown");
    assert.equal(anonymizeIp("not-an-ip"), "unknown");
  });
});

describe("sanitizeLogValue", () => {
  it("strips ASCII control characters and line separators", () => {
    assert.equal(
      sanitizeLogValue("https://josis.art/work\r\nVisitor connected: 1.2.3.0 requested /admin"),
      "https://josis.art/workVisitor connected: 1.2.3.0 requested /admin"
    );
    assert.equal(
      sanitizeLogValue("https://josis.art/\x00\x07\x1b[31m\x1f\x7f\u2028\u2029work"),
      "https://josis.art/[31mwork"
    );
  });

  it("preserves normal URLs", () => {
    assert.equal(
      sanitizeLogValue("https://josis.art/de/work?ref=card#top"),
      "https://josis.art/de/work?ref=card#top"
    );
  });
});

describe("getSafeClientAddress", () => {
  it("returns the resolved address when available", () => {
    assert.equal(
      getSafeClientAddress(() => "198.51.100.42"),
      "198.51.100.42"
    );
  });

  it("returns unknown when getClientAddress throws or returns empty", () => {
    assert.equal(
      getSafeClientAddress(() => {
        throw new Error("Address header was specified with ADDRESS_HEADER=x-real-ip but is absent");
      }),
      "unknown"
    );
    assert.equal(
      getSafeClientAddress(() => ""),
      "unknown"
    );
  });
});

describe("formatVisitorLog", () => {
  it("formats a safe single-line log entry", () => {
    assert.equal(
      formatVisitorLog(() => "198.51.100.42 ", "https://josis.art/work\r\nforged"),
      "Visitor connected: 198.51.100.0 requested https://josis.art/workforged"
    );
    assert.equal(
      formatVisitorLog(() => {
        throw new Error("missing header");
      }, "https://josis.art/"),
      "Visitor connected: unknown requested https://josis.art/"
    );
  });
});
