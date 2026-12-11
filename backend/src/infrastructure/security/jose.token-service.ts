import { SignJWT, jwtVerify } from "jose";
import type { TokenPayload, TokenService } from "../../application/ports.js";

function parseDurationToSeconds(input: string): number {
  const m = input.match(/^(\d+)([smhd])$/);
  if (!m) {
    const asNumber = Number(input);
    if (Number.isFinite(asNumber) && asNumber > 0) return Math.floor(asNumber);
    throw new Error(`Invalid duration: ${input}`);
  }
  const value = Number(m[1]);
  const unit = m[2];
  const mult = unit === "s" ? 1 : unit === "m" ? 60 : unit === "h" ? 3600 : 86400;
  return value * mult;
}

export class JoseTokenService implements TokenService {
  private readonly secret: Uint8Array;
  private readonly expiresInSeconds: number;

  constructor(
    secret: string,
    expiresIn: string,
    private readonly issuer = "event-ticket-booking",
  ) {
    this.secret = new TextEncoder().encode(secret);
    this.expiresInSeconds = parseDurationToSeconds(expiresIn);
  }

  async sign(payload: TokenPayload): Promise<string> {
    return new SignJWT({ role: payload.role, email: payload.email })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(payload.sub)
      .setIssuer(this.issuer)
      .setIssuedAt()
      .setExpirationTime(`${this.expiresInSeconds}s`)
      .sign(this.secret);
  }

  async verify(token: string): Promise<TokenPayload> {
    const { payload } = await jwtVerify(token, this.secret, { issuer: this.issuer });
    const sub = payload.sub;
    const role = payload.role;
    const email = payload.email;
    if (
      typeof sub !== "string" ||
      (role !== "USER" && role !== "ADMIN") ||
      typeof email !== "string"
    ) {
      throw new Error("Invalid token payload");
    }
    return { sub, role, email };
  }
}
