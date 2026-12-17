import CloseRounded from "@mui/icons-material/CloseRounded";
import { Alert, Dialog, TextField } from "@mui/material";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { useState, type CSSProperties } from "react";
import { errorMessage } from "../../lib/api";
import { formatCents, totalsByCurrency } from "../../lib/money";
import type { PublicPortal, PublicPortalExtra } from "../../types";
import { DEMO_TOKEN, demoAnswerExtra } from "./demoPortal";
import { NameField, publicApi, rememberName, storedName } from "./portalShared";

const days = (count: number) => `${count} ${count === 1 ? "day" : "days"}`;

/** An unanswered price in the "Waiting for you" list. */
export function ExtraToAnswer({
  extra,
  onOpen,
}: {
  extra: PublicPortalExtra;
  onOpen: () => void;
}) {
  return (
    <li className="pp-review-item">
      <div className="pp-review-text">
        <h3>{extra.title}</h3>
        <p className="pp-meta">
          <span className="pp-price">
            {formatCents(extra.amountCents, extra.currency)}
          </span>
          <span>Extra work</span>
          {extra.extraDays && <span>Adds {days(extra.extraDays)}</span>}
        </p>
        {extra.note && <p className="pp-review-desc">{extra.note}</p>}
      </div>
      <button type="button" className="pp-btn pp-btn-primary" onClick={onOpen}>
        Accept or decline
      </button>
    </li>
  );
}

/** Everything the client has answered: the shared record of added work. */
export function ExtrasRecord({
  extras,
  onOpen,
}: {
  extras: PublicPortalExtra[];
  onOpen: (id: string) => void;
}) {
  const answered = extras.filter((extra) => extra.status !== "sent");
  if (!answered.length) return null;
  const accepted = answered.filter((extra) => extra.status === "approved");
  return (
    <section className="pp-extras" aria-labelledby="pp-extras-title">
      <div className="pp-work-head">
        <h2 id="pp-extras-title">Extra work</h2>
        {accepted.length > 0 && (
          <p className="pp-extras-total">
            {totalsByCurrency(accepted)} accepted
          </p>
        )}
      </div>
      <ul className="pp-review-list">
        {answered.map((extra) => (
          <li key={extra.id} className="pp-review-item">
            <div className="pp-review-text">
              <h3>
                <button
                  type="button"
                  className="pp-title-button"
                  onClick={() => onOpen(extra.id)}
                >
                  {extra.title}
                </button>
              </h3>
              <p className="pp-meta">
                <span className="pp-price">
                  {formatCents(extra.amountCents, extra.currency)}
                </span>
                <span
                  className={`pp-status ${extra.status === "approved" ? "is-approved" : "is-declined"}`}
                >
                  {extra.paid
                    ? "Paid"
                    : extra.status === "approved"
                      ? "Accepted"
                      : "Declined"}
                </span>
                <AnsweredBy extra={extra} />
              </p>
            </div>
            <PayLink extra={extra} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function AnsweredBy({ extra }: { extra: PublicPortalExtra }) {
  if (!extra.respondedBy || !extra.respondedAt) return null;
  return (
    <span>
      {extra.respondedBy},{" "}
      {format(new Date(extra.respondedAt), "MMM d, yyyy, HH:mm")}
    </span>
  );
}

function PayLink({ extra }: { extra: PublicPortalExtra }) {
  if (!extra.paymentUrl) return null;
  return (
    <a
      className="pp-btn pp-btn-primary"
      href={extra.paymentUrl}
      target="_blank"
      rel="noopener noreferrer"
    >
      Pay {formatCents(extra.amountCents, extra.currency)}
    </a>
  );
}

export function ExtraDialog({
  token,
  extra,
  brand,
  style,
  defaultName,
  onClose,
}: {
  token: string;
  extra: PublicPortalExtra;
  brand: string;
  style: CSSProperties;
  defaultName: string;
  onClose: () => void;
}) {
  const client = useQueryClient();
  const [name, setName] = useState(() => storedName() || defaultName);
  const [declining, setDeclining] = useState(false);
  const [message, setMessage] = useState("");
  const demo = token === DEMO_TOKEN;
  const answer = useMutation({
    mutationFn: async (kind: "approved" | "declined") => {
      if (demo) {
        client.setQueryData<PublicPortal>(
          ["portal", token],
          (data) => data && demoAnswerExtra(data, extra.id, kind, name.trim()),
        );
        return;
      }
      await publicApi.post(`/portal/${token}/extras/${extra.id}/respond`, {
        kind,
        authorName: name.trim(),
        message: kind === "declined" ? message.trim() : "",
      });
    },
    onSuccess: () => {
      if (!demo) rememberName(name.trim());
    },
    // Also after an error: it may have been answered or withdrawn elsewhere.
    onSettled: () => {
      if (!demo) client.invalidateQueries({ queryKey: ["portal", token] });
    },
  });
  // Show the answer at once, before the refreshed portal arrives.
  const status =
    extra.status !== "sent"
      ? extra.status
      : answer.isSuccess
        ? answer.variables
        : "sent";
  const price = formatCents(extra.amountCents, extra.currency);
  const ready = Boolean(name.trim()) && !answer.isPending;

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      scroll="body"
      aria-labelledby="pp-extra-title"
      slotProps={{ paper: { className: "pp-dialog", style } }}
    >
      <div className="pp-dialog-top">
        <p className="pp-meta">
          <span>Extra work, outside the original project</span>
        </p>
        <button
          type="button"
          className="pp-close"
          onClick={onClose}
          aria-label="Close"
        >
          <CloseRounded />
        </button>
      </div>
      <h2 className="pp-dialog-title" id="pp-extra-title">
        {extra.title}
      </h2>
      <div className="pp-dialog-body">
        <p className="pp-extra-price">
          <strong>{price}</strong>
          <span>
            {extra.extraDays
              ? `Adds ${days(extra.extraDays)} to the schedule`
              : "No change to the schedule"}
          </span>
        </p>
        {extra.note && <p className="pp-desc">{extra.note}</p>}
      </div>
      <div className="pp-respond">
        {status !== "sent" ? (
          <div className="pp-done" role="status">
            <strong>
              {extra.paid
                ? "Accepted and paid."
                : status === "approved"
                  ? `Accepted for ${price}.`
                  : "Declined."}
            </strong>
            <span>
              {extra.respondedAt ? (
                <AnsweredBy extra={extra} />
              ) : (
                `${brand} has been notified.`
              )}
            </span>
            {extra.paymentUrl && (
              <div className="pp-actions">
                <PayLink extra={extra} />
              </div>
            )}
          </div>
        ) : (
          <>
            {answer.isError && (
              <Alert severity="error" sx={{ mb: 1.5 }}>
                {errorMessage(answer.error)}
              </Alert>
            )}
            <div className="pp-form">
              <NameField name={name} onChange={setName} />
              {declining && (
                <TextField
                  label="Reason (optional)"
                  multiline
                  minRows={2}
                  autoFocus
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  slotProps={{ htmlInput: { maxLength: 1000 } }}
                />
              )}
            </div>
            <div className="pp-actions">
              {declining ? (
                <>
                  <button
                    type="button"
                    className="pp-btn pp-btn-primary"
                    disabled={!ready}
                    onClick={() => answer.mutate("declined")}
                  >
                    Decline this extra
                  </button>
                  <button
                    type="button"
                    className="pp-btn pp-btn-text"
                    onClick={() => setDeclining(false)}
                  >
                    Back
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="pp-btn pp-btn-primary"
                    disabled={!ready}
                    onClick={() => answer.mutate("approved")}
                  >
                    Accept {price}
                  </button>
                  <button
                    type="button"
                    className="pp-btn pp-btn-quiet"
                    disabled={answer.isPending}
                    onClick={() => setDeclining(true)}
                  >
                    Decline
                  </button>
                </>
              )}
            </div>
            <p className="pp-hint">
              {brand} starts this once you accept. Your name and the time are
              saved with your answer.
            </p>
          </>
        )}
      </div>
    </Dialog>
  );
}
