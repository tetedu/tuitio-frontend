import type { MessageKey } from "@/lib/i18n";
import { t } from "@/lib/i18n";

export const metadata = {
  title: `${t("help.title")} — ${t("app.name")}`,
  description: t("help.description"),
};

const ROLES = ["sponsor", "institution", "registry", "escrow"] as const;

const QUESTIONS: ReadonlyArray<{ id: string; question: MessageKey; answers: MessageKey[] }> = [
  {
    id: "escrow",
    question: "help.escrow.question",
    answers: ["help.escrow.answer1", "help.escrow.answer2"],
  },
  {
    id: "attestation",
    question: "help.attestation.question",
    answers: ["help.attestation.answer1"],
  },
  {
    id: "window",
    question: "help.window.question",
    answers: ["help.window.answer1", "help.window.answer2"],
  },
  {
    id: "dispute",
    question: "help.dispute.question",
    answers: ["help.dispute.answer1"],
  },
  {
    id: "cancel",
    question: "help.cancel.question",
    answers: ["help.cancel.answer1"],
  },
  {
    id: "suspended",
    question: "help.suspended.question",
    answers: ["help.suspended.answer1"],
  },
  {
    id: "start",
    question: "help.start.question",
    answers: ["help.start.answer1"],
  },
];

// The answers describe what the escrow and registry contracts enforce
// (tetedu/tuitio-contract). Revisit them when those rules change.
export default function HelpPage() {
  return (
    <div className="max-w-2xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t("help.title")}</h1>
        <p className="mt-2 text-sm text-neutral-400">{t("help.intro")}</p>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-medium">{t("help.rolesTitle")}</h2>
        <dl className="space-y-3 rounded-lg border border-neutral-800 bg-neutral-900/50 p-4 text-sm">
          {ROLES.map((role) => (
            <div key={role}>
              <dt className="font-medium">{t(`help.role.${role}.name`)}</dt>
              <dd className="mt-1 text-neutral-400">{t(`help.role.${role}.body`)}</dd>
            </div>
          ))}
        </dl>
      </section>

      {QUESTIONS.map(({ id, question, answers }) => (
        <section key={id} id={id} className="space-y-2">
          <h2 className="text-lg font-medium">{t(question)}</h2>
          {answers.map((answer) => (
            <p key={answer} className="text-sm text-neutral-400">
              {t(answer)}
            </p>
          ))}
        </section>
      ))}
    </div>
  );
}
