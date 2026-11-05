/**
 * The hash chain of a Verfahrensakte. Every decision is sealed with
 * sha256("amtsgedaechtnis/entscheidung/v1\n" + canonical(entry)), where the
 * canonical form lists the fields in a fixed order and includes the
 * predecessor's hash. The reducer seals with @noble/hashes (pure, sync);
 * the browser re-verifies with WebCrypto, an independent implementation.
 */
import { sha256 } from "@noble/hashes/sha2";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils";

export const HASH_DOMAIN = "amtsgedaechtnis/entscheidung/v1\n";

export type SealableEntscheidung = {
  id: string;
  schritt: number;
  userTaskKey: string;
  elementId: string;
  aufgabe: string;
  akteur: string;
  rolle: string | null | undefined;
  entscheidung: string;
  begruendung: string | null | undefined;
  regel: string | null | undefined;
  regelauswertungId: string | null | undefined;
  vorherigerZustand: string;
  vierAugenErfuellt: boolean;
  entschiedenAm: string;
  logPosition: string;
  vorgaengerHash: string | null | undefined;
};

/** The exact text that is hashed: a JSON array in a fixed field order. */
export function canonicalEntscheidung(e: SealableEntscheidung): string {
  return (
    HASH_DOMAIN +
    JSON.stringify([
      e.id,
      e.schritt,
      e.userTaskKey,
      e.elementId,
      e.aufgabe,
      e.akteur,
      e.rolle ?? null,
      e.entscheidung,
      e.begruendung ?? null,
      e.regel ?? null,
      e.regelauswertungId ?? null,
      e.vorherigerZustand,
      e.vierAugenErfuellt,
      e.entschiedenAm,
      e.logPosition,
      e.vorgaengerHash ?? null,
    ])
  );
}

export function entscheidungHash(e: SealableEntscheidung): string {
  return bytesToHex(sha256(utf8ToBytes(canonicalEntscheidung(e))));
}

export type ChainCheck =
  | { ok: true; count: number }
  | { ok: false; schritt: number; reason: "hash" | "link" };

/** Checks every seal and every link with a given sha256 (hex) function. */
export async function verifyChain(
  entries: (SealableEntscheidung & { hash: string })[],
  hashHex: (text: string) => Promise<string> | string,
): Promise<ChainCheck> {
  let prev: string | null = null;
  for (const e of entries) {
    if ((e.vorgaengerHash ?? null) !== prev)
      return { ok: false, schritt: e.schritt, reason: "link" };
    if ((await hashHex(canonicalEntscheidung(e))) !== e.hash)
      return { ok: false, schritt: e.schritt, reason: "hash" };
    prev = e.hash;
  }
  return { ok: true, count: entries.length };
}

/** sha256 hex via WebCrypto (browser and Node ≥ 20). */
export async function webCryptoSha256(text: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
