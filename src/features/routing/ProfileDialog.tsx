"use client";

/**
 * A manager edits what an agent is matched on (FE-CRM-011, FBG-061).
 * The backend refuses freelancers from outside the organization; the team list doesn't tell them apart from
 * freelance agents who belong to it, so the dialog says so up front. Sends only what changed.
 * Languages are picked from a list and saved as codes, as on the agent's own profile (FBG-157).
 */
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Choice";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Input";
import { LanguageList } from "@/components/ui/LanguageList";
import { Alert } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { toLanguageCodes } from "@/lib/format/language";
import {
  LIST_MAX, SPECIALIZATIONS, TEXT_FIELDS, VALUE_MAX, listProblem, parseLines, profileDiff, useUpdateAgentRouting,
  type AgentProfile, type TeamAgent,
} from "./api";

/** What the agent's own profile accepts. */
const LANGUAGES_MAX = 10;
const PLACE_FIELDS = ["cities", "areas"] as const;

export function ProfileDialog({ orgId, agent, onClose }: { orgId: string; agent: TeamAgent; onClose: () => void }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("routing.team");
  const toast = useToast();
  const update = useUpdateAgentRouting(orgId);
  const [text, setText] = useState(() => ({ cities: agent.cities.join("\n"), areas: agent.areas.join("\n") }));
  // Names typed before there were codes count as their code, so opening the dialog changes nothing.
  const savedLanguages = toLanguageCodes(agent.languages);
  const [languages, setLanguages] = useState(savedLanguages);
  const [specs, setSpecs] = useState<string[]>(agent.specializations);

  const edited: AgentProfile = {
    cities: parseLines(text.cities),
    areas: parseLines(text.areas),
    languages,
    specializations: specs,
  };
  const freelance = agent.employment_type === "freelance";
  const changes = profileDiff({ ...agent, languages: savedLanguages }, edited);
  const server = update.error ? toApiError(update.error) : null;
  const problem = (f: (typeof PLACE_FIELDS)[number]) => {
    const p = listProblem(edited[f]);
    return p ? t(`profile.${p}`, { max: p === "tooMany" ? LIST_MAX : VALUE_MAX }) : server?.fields[f]?.[0];
  };
  const invalid = PLACE_FIELDS.some((f) => listProblem(edited[f]));
  const unplaced = server && ![...TEXT_FIELDS, "specializations"].some((f) => server.fields[f]);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={t("profile.title", { name: agent.name })} description={t("profile.body")}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (invalid || update.isPending || Object.keys(changes).length === 0) return;
            update.mutate(
              { agentId: agent.agent_id, changes },
              {
                onSuccess: () => {
                  toast({ tone: "success", title: t("profile.saved", { name: agent.name }) });
                  onClose();
                },
              },
            );
          }}
        >
          {freelance && <Alert tone="info" title={t("profile.freelance")} />}
          {PLACE_FIELDS.map((f) => (
            <Field key={f} label={t(f)} helper={t("profile.oneLine")} error={problem(f)}>
              <Textarea
                rows={3}
                dir="auto"
                value={text[f]}
                readOnly={update.isPending}
                onChange={(e) => {
                  setText((v) => ({ ...v, [f]: e.target.value }));
                  update.reset();
                }}
              />
            </Field>
          ))}
          <LanguageList
            label={t("languages")}
            help={t("profile.languagesHelp")}
            values={languages}
            max={LANGUAGES_MAX}
            disabled={update.isPending}
            error={server?.fields.languages?.[0]}
            onChange={(v) => {
              setLanguages(v);
              update.reset();
            }}
          />
          <Field label={t("specializationsLabel")} group error={server?.fields.specializations?.[0]}>
            <div className="grid sm:grid-cols-2">
              {SPECIALIZATIONS.map((s) => (
                <Checkbox
                  key={s}
                  label={t(`specializations.${s}`)}
                  checked={specs.includes(s)}
                  disabled={update.isPending}
                  onChange={(e) => {
                    const on = e.target.checked;
                    setSpecs((v) => (on ? [...v, s] : v.filter((x) => x !== s)));
                    update.reset();
                  }}
                />
              ))}
            </div>
          </Field>
          {unplaced && <Alert tone="danger" title={t("failed")}>{freelance && server.status === 400 ? t("profile.freelanceRefused") : errorMessage(update.error)}</Alert>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              {t("cancel")}
            </Button>
            <Button type="submit" loading={update.isPending} disabled={invalid || Object.keys(changes).length === 0}>
              {t("profile.save")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
