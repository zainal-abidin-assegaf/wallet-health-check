import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { TOKEN_2022_PROGRAM, TOKEN_PROGRAM } from "@/lib/solana";

describe("program ids", () => {
  it("match @solana/spl-token", () => {
    expect(TOKEN_PROGRAM).toBe(TOKEN_PROGRAM_ID.toBase58());
    expect(TOKEN_2022_PROGRAM).toBe(TOKEN_2022_PROGRAM_ID.toBase58());
  });
});
