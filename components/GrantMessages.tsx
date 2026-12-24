"use client";

// Off-chain conversation between a grant's sponsor and institution, for sorting
// out milestones and attestation requirements before anyone has to dispute.

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { signTextWithFreighter, useWallet } from "./WalletProvider";
import { api, type Grant } from "@/lib/api";
import { env } from "@/lib/env";
import { formatTimestamp, shortAddress } from "@/lib/format";
import {
  MAX_MESSAGE_LENGTH,
  isMessagingUnavailable,
  messageSigningText,
  sendErrorMessage,
  sortMessages,
  type GrantMessage,
} from "@/lib/messages";

export const MESSAGE_POLL_MS = 15_000;

export function GrantMessages({ grant }: { grant: Grant }) {
  const { address } = useWallet();

  if (address !== grant.sponsor && address !== grant.institution) {
    return (
      <p className="text-sm text-neutral-400">
        {address
          ? "Only this grant's sponsor and institution can use its messages."
          : "Connect the sponsor or institution wallet to message about this grant."}
      </p>
    );
  }
  // Keyed so switching wallets drops the previous party's draft.
  return <Thread key={`${grant.grant_id}:${address}`} grant={grant} address={address} />;
}

function Thread({ grant, address }: { grant: Grant; address: string }) {
  const [messages, setMessages] = useState<GrantMessage[] | null>(null);
  const [loadState, setLoadState] = useState<"ok" | "failed" | "unavailable">("ok");

  const load = useCallback(async () => {
    try {
      setMessages(sortMessages(await api.messages(grant.grant_id)));
      setLoadState("ok");
    } catch (e) {
      setLoadState(isMessagingUnavailable(e) ? "unavailable" : "failed");
    }
  }, [grant.grant_id]);

  const unavailable = loadState === "unavailable";
  useEffect(() => {
    if (unavailable) return;
    let timer: ReturnType<typeof setTimeout>;
    let cancelled = false;
    const tick = async () => {
      if (!document.hidden) await load();
      if (!cancelled) timer = setTimeout(tick, MESSAGE_POLL_MS);
    };
    timer = setTimeout(tick, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [load, unavailable]);

  if (unavailable) {
    return (
      <p className="text-sm text-neutral-400">
        Messaging is not available on this backend yet.
      </p>
    );
  }

  return (
    <div className="space-y-4 rounded-lg border border-neutral-800 bg-neutral-900/50 p-4">
      {loadState === "failed" && (
        <p role="alert" className="text-xs text-red-400">
          Could not load messages. Retrying shortly.
        </p>
      )}
      {messages === null && loadState === "ok" && (
        <p className="text-sm text-neutral-400">Loading messages…</p>
      )}
      {messages?.length === 0 && (
        <p className="text-sm text-neutral-400">
          No messages yet. Use this thread to agree on milestones and what an
          attestation needs to show.
        </p>
      )}
      {messages !== null && messages.length > 0 && (
        <ol
          aria-label="Grant messages"
          aria-live="polite"
          tabIndex={0}
          className="flex max-h-96 flex-col gap-3 overflow-y-auto"
        >
          {messages.map((m) => (
            <Message key={m.id} message={m} grant={grant} own={m.sender === address} />
          ))}
        </ol>
      )}
      <Composer grant={grant} address={address} onSettled={load} />
    </div>
  );
}

function Message({
  message,
  grant,
  own,
}: {
  message: GrantMessage;
  grant: Grant;
  own: boolean;
}) {
  const author =
    message.sender === grant.sponsor
      ? "Sponsor"
      : message.sender === grant.institution
        ? "Institution"
        : shortAddress(message.sender);
  return (
    <li
      className={`max-w-[85%] rounded-lg px-3 py-2 ${own ? "self-end bg-sky-500/15" : "self-start bg-neutral-800"}`}
    >
      <div className="flex flex-wrap gap-x-2 text-xs text-neutral-400">
        <span className="font-medium text-neutral-300">{own ? `${author} (you)` : author}</span>
        {message.term_index !== null && <span>Term {message.term_index}</span>}
        <span>{formatTimestamp(message.sent_at)}</span>
      </div>
      <p className="mt-1 whitespace-pre-wrap break-words text-sm">{message.body}</p>
    </li>
  );
}

function Composer({
  grant,
  address,
  onSettled,
}: {
  grant: Grant;
  address: string;
  /// Called after every attempt that reached the backend, including failed ones.
  onSettled: () => Promise<void>;
}) {
  const [body, setBody] = useState("");
  const [term, setTerm] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(event: FormEvent) {
    event.preventDefault();
    const text = body.trim();
    if (!text || sending) return;
    setSending(true);
    setError(null);
    try {
      const draft = {
        grant_id: grant.grant_id,
        sender: address,
        term_index: term === "" ? null : Number(term),
        body: text,
        sent_at: Math.floor(Date.now() / 1000),
      };
      const signature = await signTextWithFreighter(
        messageSigningText(draft, env.networkPassphrase),
        env.networkPassphrase,
        address,
      );
      try {
        await api.sendMessage({ ...draft, signature });
        setBody("");
      } finally {
        await onSettled();
      }
    } catch (e) {
      setError(sendErrorMessage(e));
    } finally {
      setSending(false);
    }
  }

  const field =
    "rounded-md border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-neutral-200 placeholder:text-neutral-500 focus:border-neutral-600";

  return (
    <form onSubmit={send} className="space-y-2">
      <textarea
        aria-label="Message"
        placeholder="Write a message…"
        rows={3}
        maxLength={MAX_MESSAGE_LENGTH}
        value={body}
        disabled={sending}
        onChange={(e) => setBody(e.target.value)}
        className={`w-full ${field}`}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <select
          aria-label="What the message is about"
          value={term}
          disabled={sending}
          onChange={(e) => setTerm(e.target.value)}
          className={field}
        >
          <option value="">Whole grant</option>
          {Array.from({ length: grant.terms_total }, (_, i) => (
            <option key={i} value={i}>
              Term {i}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-3">
          <span className="text-xs text-neutral-500">
            {body.length}/{MAX_MESSAGE_LENGTH}
          </span>
          <button
            type="submit"
            disabled={sending || !body.trim()}
            className="rounded-md bg-sky-700 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-sky-800 disabled:opacity-40"
          >
            {sending ? "Sending…" : "Sign and send"}
          </button>
        </div>
      </div>
      <p className="text-xs text-neutral-500">
        Signing is free and sends no transaction. Messages are stored off-chain and
        are not encrypted, so leave out sensitive student details.
      </p>
      {error && (
        <p role="alert" className="text-xs text-red-400">
          {error}
        </p>
      )}
    </form>
  );
}
