// Grant-scoped messages between a sponsor and an institution. They live in the
// backend, not on-chain, so each one is signed by the sender's wallet: the
// signature is what lets the backend check that the author is a party to the
// grant, without accounts or sessions.

import { ApiError } from "./api";

export const MAX_MESSAGE_LENGTH = 2000;

export interface GrantMessage {
  id: number;
  grant_id: number;
  /// Stellar address of the author: the grant's sponsor or institution.
  sender: string;
  /// The term the message is about, or null for the grant as a whole.
  term_index: number | null;
  body: string;
  /// Unix seconds.
  sent_at: number;
}

export type MessageDraft = Omit<GrantMessage, "id">;

export interface SignedMessage extends MessageDraft {
  /// Base64 signature over `messageSigningText`.
  signature: string;
}

/**
 * The exact text the wallet signs. Naming the network, grant, term and time
 * stops a signature being replayed against another grant or deployment; the
 * backend must rebuild this string byte for byte to verify it.
 */
export function messageSigningText(draft: MessageDraft, networkPassphrase: string): string {
  return [
    "Tuitio grant message",
    `Network: ${networkPassphrase}`,
    `Grant: ${draft.grant_id}`,
    `Term: ${draft.term_index ?? "none"}`,
    `Sent at: ${draft.sent_at}`,
    "",
    draft.body,
  ].join("\n");
}

/** Oldest first, so a thread reads top to bottom whatever order it arrived in. */
export function sortMessages(messages: GrantMessage[]): GrantMessage[] {
  return [...messages].sort((a, b) => a.sent_at - b.sent_at || a.id - b.id);
}

/**
 * True when the backend has no messaging endpoint. The thread is only shown on
 * a grant that has already loaded, so a 404 means the route, not the grant.
 */
export function isMessagingUnavailable(error: unknown): boolean {
  return error instanceof ApiError && [404, 405, 501].includes(error.status);
}

/** What to tell someone whose message did not go through. */
export function sendErrorMessage(error: unknown): string {
  if (isMessagingUnavailable(error)) {
    return "Messaging is not available on this backend yet.";
  }
  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 403) {
      return "The backend did not accept this wallet as a party to the grant.";
    }
    if (error.status === 429) return "Too many messages. Wait a moment and try again.";
    if (error.status >= 500) {
      // A timeout can hide a message that was in fact stored.
      return "The backend did not confirm the message. Check the thread before sending it again.";
    }
    return "The backend rejected this message.";
  }
  return error instanceof Error ? error.message : "Could not send the message.";
}
