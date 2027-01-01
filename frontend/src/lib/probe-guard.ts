import dns from "node:dns/promises";
import net from "node:net";

export interface ResolvedTarget {
  parsed: URL;
  pinnedIp: string;
  family: 4 | 6;
}

const BLOCKED_IPV4: ReadonlyArray<readonly [string, number]> = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3],
];

// Special-use ranges inside 2000::/3: Teredo and protocol assignments, documentation, 6to4.
const BLOCKED_IPV6: ReadonlyArray<readonly [string, number]> = [
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16],
  ["3fff::", 20],
];

const blockedIPv4 = new net.BlockList();
for (const [address, prefix] of BLOCKED_IPV4) blockedIPv4.addSubnet(address, prefix, "ipv4");

const blockedIPv6 = new net.BlockList();
for (const [address, prefix] of BLOCKED_IPV6) blockedIPv6.addSubnet(address, prefix, "ipv6");

const globalUnicastIPv6 = new net.BlockList();
globalUnicastIPv6.addSubnet("2000::", 3, "ipv6");

const BLOCKED_HOST_SUFFIXES = [".localhost", ".local", ".internal"];

/** True unless the literal address is globally routable unicast. IPv4-mapped IPv6 is always rejected. */
export function isDisallowedIP(rawIp: string): boolean {
  const ip = rawIp.replace(/^\[|\]$/g, "");
  if (net.isIPv4(ip)) return blockedIPv4.check(ip, "ipv4");
  if (net.isIPv6(ip)) {
    return !globalUnicastIPv6.check(ip, "ipv6") || blockedIPv6.check(ip, "ipv6");
  }
  return true;
}

/** Validates a probe URL, resolves DNS, rejects any non-public answer, and pins one address. */
export async function resolveAndValidateTarget(rawUrl: string): Promise<ResolvedTarget | null> {
  if (!URL.canParse(rawUrl)) return null;
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  if (parsed.username || parsed.password) return null;

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (!host || host === "localhost" || BLOCKED_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))) {
    return null;
  }

  if (net.isIP(host) !== 0) {
    if (isDisallowedIP(host)) return null;
    return { parsed, pinnedIp: host, family: net.isIPv6(host) ? 6 : 4 };
  }

  const records = await dns.lookup(host, { all: true }).catch(() => []);
  if (records.length === 0 || records.some((record) => isDisallowedIP(record.address))) return null;
  return { parsed, pinnedIp: records[0].address, family: records[0].family === 6 ? 6 : 4 };
}
