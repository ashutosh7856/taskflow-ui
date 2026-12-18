import CloseRounded from "@mui/icons-material/CloseRounded";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../lib/api";
import { formatCents, totalsByCurrency } from "../lib/money";
import type { Extra } from "../types";
import { usePortalSettings } from "./ClientPortalDialog";

const currencies = ["USD", "EUR", "GBP", "CAD", "AUD", "NZD", "SGD", "INR"];

/** What the form starts from when it's opened on a card. */
export interface ExtraDraft {
  cardId?: string;
  title?: string;
  note?: string;
}

type ScopeVerdict = {
  verdict: "inside" | "outside" | "unclear";
  reason: string;
  title: string;
  note: string;
};

const verdictStyle: Record<ScopeVerdict["verdict"], [string, string]> = {
  inside: ["Already included", "var(--tint-green)"],
  outside: ["Outside your scope", "var(--tint-orange)"],
  unclear: ["Your scope doesn’t say", "var(--tint-warn)"],
};

type ExtrasData = {
  items: Extra[];
  usage: { used: number; limit: number | null };
};

const statusLabel: Record<Extra["status"], [string, string]> = {
  sent: ["Waiting for client", "var(--tint-warn)"],
  approved: ["Accepted", "var(--tint-green)"],
  declined: ["Declined", "var(--tint-orange)"],
  withdrawn: ["Withdrawn", "var(--surface-3)"],
};

/** Price work outside the scope, send it, and see what's owed. */
export function ExtrasDialog({
  boardId,
  draft,
  onClose,
  onOpenPortal,
}: {
  boardId: string;
  /** null = closed. */
  draft: ExtraDraft | null;
  onClose: () => void;
  onOpenPortal: () => void;
}) {
  const open = draft !== null;
  const [sent, setSent] = useState<{ emailed: boolean } | null>(null);
  const close = () => {
    setSent(null);
    onClose();
  };
  const portal = usePortalSettings(boardId, open);
  const extras = useQuery({
    queryKey: ["extras", boardId],
    enabled: open,
    queryFn: async () =>
      (await api.get<ExtrasData>(`/boards/${boardId}/extras`)).data,
  });
  const items = extras.data?.items || [];
  const accepted = items.filter((item) => item.status === "approved");
  const unpaid = accepted.filter((item) => !item.paidAt);

  return (
    <Dialog
      open={open}
      onClose={close}
      fullWidth
      maxWidth="sm"
      PaperProps={{
        sx: {
          bgcolor: "var(--surface)",
          borderRadius: 3,
          boxShadow: "8px 8px 0 #181817",
        },
      }}
    >
      <DialogTitle sx={{ pb: 1, pr: 8 }}>
        <IconButton
          aria-label="Close"
          onClick={close}
          sx={{
            position: "absolute",
            top: 12,
            right: 12,
            width: 44,
            height: 44,
          }}
        >
          <CloseRounded />
        </IconButton>
        <Typography variant="h5" component="div">
          Price an extra
        </Typography>
        <Typography color="text.secondary" mt={0.5}>
          Your client accepts or declines the price before you start.
        </Typography>
      </DialogTitle>
      <DialogContent>
        {extras.isError || portal.isError ? (
          <Alert
            severity="error"
            action={
              <Button
                color="inherit"
                onClick={() => {
                  extras.refetch();
                  portal.refetch();
                }}
              >
                Try again
              </Button>
            }
          >
            We couldn’t load this project’s extras.
          </Alert>
        ) : !extras.data || !portal.data || !draft ? (
          <Stack gap={2} pt={1}>
            <Skeleton variant="rounded" height={56} />
            <Skeleton variant="rounded" height={56} />
            <Skeleton variant="rounded" height={96} />
          </Stack>
        ) : (
          <>
            {sent && (
              <Alert severity="success" sx={{ mb: 2 }}>
                {sent.emailed
                  ? `Sent. ${portal.data.clientEmail} has an email with the price.`
                  : "It’s in their portal now. No email went out, so send them the portal link yourself."}
              </Alert>
            )}
            {portal.data.enabled ? (
              <ExtraForm
                key={`${draft.cardId || ""}-${items.length}`}
                boardId={boardId}
                draft={draft}
                last={items[0]}
                clientEmail={portal.data.clientEmail}
                hasScope={Boolean(portal.data.scope?.trim())}
                onOpenPortal={onOpenPortal}
                usage={extras.data.usage}
                onSent={setSent}
              />
            ) : (
              <Alert
                severity="info"
                action={
                  <Button color="inherit" onClick={onOpenPortal}>
                    Set up
                  </Button>
                }
              >
                Share this project with your client first, so they have
                somewhere to answer.
              </Alert>
            )}
            {items.length > 0 && (
              <Box mt={4}>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="baseline"
                  flexWrap="wrap"
                  gap={1}
                >
                  <Typography variant="h6" component="h3">
                    On this project
                  </Typography>
                  {accepted.length > 0 && (
                    <Typography fontWeight={700}>
                      {totalsByCurrency(accepted)} accepted
                      {unpaid.length > 0 &&
                        `, ${totalsByCurrency(unpaid)} not paid yet`}
                    </Typography>
                  )}
                </Stack>
                <Stack component="ul" sx={{ listStyle: "none", p: 0, m: 0 }}>
                  {items.map((item) => (
                    <ExtraRow key={item.id} extra={item} boardId={boardId} />
                  ))}
                </Stack>
              </Box>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ExtraForm({
  boardId,
  draft,
  last,
  clientEmail,
  hasScope,
  onOpenPortal,
  usage,
  onSent,
}: {
  boardId: string;
  draft: ExtraDraft;
  last?: Extra;
  clientEmail: string | null;
  hasScope: boolean;
  onOpenPortal: () => void;
  usage: ExtrasData["usage"];
  onSent: (result: { emailed: boolean }) => void;
}) {
  const client = useQueryClient();
  // After sending, the list grows and the form remounts; don't refill it with
  // the card's title it was just sent for.
  const alreadySent = Boolean(draft.cardId && last?.cardId === draft.cardId);
  const [title, setTitle] = useState(alreadySent ? "" : draft.title || "");
  const [price, setPrice] = useState("");
  const [currency, setCurrency] = useState(last?.currency || "USD");
  const [days, setDays] = useState("");
  const [note, setNote] = useState(alreadySent ? "" : draft.note || "");
  const [message, setMessage] = useState("");
  const scopeCheck = useMutation({
    mutationFn: async () =>
      (
        await api.post<ScopeVerdict>(`/boards/${boardId}/scope/check`, {
          message: message.trim(),
        })
      ).data,
    onSuccess: (result) => {
      if (result.verdict === "inside") return;
      setTitle(result.title);
      setNote(result.note);
    },
  });
  const verdict = scopeCheck.data;
  const [paymentUrl, setPaymentUrl] = useState(last?.paymentUrl || "");
  const amountCents = Math.round(Number(price) * 100);
  const badPrice = price !== "" && !(amountCents >= 100);
  const badLink =
    paymentUrl.trim() !== "" && !/^https:\/\/\S+\.\S+/.test(paymentUrl.trim());
  const send = useMutation({
    mutationFn: () =>
      api.post<{ emailed: boolean }>(`/boards/${boardId}/extras`, {
        title: title.trim(),
        note: note.trim(),
        amountCents,
        currency,
        extraDays: Number(days) || null,
        paymentUrl: paymentUrl.trim() || null,
        cardId: draft.cardId || null,
      }),
    onSuccess: ({ data }) => {
      onSent(data);
      client.invalidateQueries({ queryKey: ["extras", boardId] });
      client.invalidateQueries({ queryKey: ["board-activity", boardId] });
    },
  });
  const limitReached = usage.limit !== null && usage.used >= usage.limit;
  const upgrade =
    limitReached ||
    (axios.isAxiosError(send.error) && send.error.response?.status === 402);

  if (upgrade)
    return (
      <Alert
        severity="info"
        sx={{
          bgcolor: "var(--tint-lime)",
          color: "var(--ink)",
          border: "1px solid var(--tint-lime-line)",
        }}
        action={
          <Button
            component={Link}
            to="/billing"
            size="small"
            variant="contained"
          >
            Upgrade
          </Button>
        }
      >
        You’ve sent your {usage.limit} free extras this month. Pro has no limit.
      </Alert>
    );

  return (
    <Stack
      component="form"
      gap={2}
      pt={1}
      onSubmit={(event) => {
        event.preventDefault();
        send.mutate();
      }}
    >
      {!draft.cardId && (
        <Box
          sx={{
            p: 2,
            borderRadius: 2,
            border: "1px solid var(--line)",
            bgcolor: "var(--surface-2)",
          }}
        >
          <Typography fontWeight={800}>Is this in scope?</Typography>
          {hasScope ? (
            <>
              <Typography variant="body2" color="text.secondary" mb={1.5}>
                Paste what your client asked for, from email, WhatsApp or a
                call note. Danto checks it against what you agreed and writes
                the price for you.
              </Typography>
              <TextField
                label="What your client asked"
                placeholder="“Could you also add a careers page? We’re hiring next month.”"
                multiline
                minRows={2}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                slotProps={{ htmlInput: { maxLength: 4000 } }}
                fullWidth
              />
              <Button
                sx={{ mt: 1.5 }}
                variant="outlined"
                disabled={message.trim().length < 3 || scopeCheck.isPending}
                onClick={() => scopeCheck.mutate()}
              >
                {scopeCheck.isPending ? "Checking…" : "Check it"}
              </Button>
              {scopeCheck.isError && (
                <Alert severity="error" sx={{ mt: 1.5 }}>
                  {errorMessage(scopeCheck.error)}
                </Alert>
              )}
              {verdict && (
                <Box
                  role="status"
                  sx={{
                    mt: 1.5,
                    p: 1.5,
                    borderRadius: 1.5,
                    bgcolor: verdictStyle[verdict.verdict][1],
                  }}
                >
                  <Typography fontWeight={800}>
                    {verdictStyle[verdict.verdict][0]}
                  </Typography>
                  <Typography variant="body2">{verdict.reason}</Typography>
                  {verdict.verdict !== "inside" && (
                    <Typography variant="body2" mt={0.5}>
                      The price below is filled in. Add the amount and send.
                    </Typography>
                  )}
                </Box>
              )}
            </>
          ) : (
            <Stack
              direction="row"
              alignItems="center"
              flexWrap="wrap"
              gap={1}
              mt={0.5}
            >
              <Typography variant="body2" color="text.secondary" flex={1}>
                Write down what this project includes, and Danto will tell you
                when a request goes past it.
              </Typography>
              <Button onClick={onOpenPortal}>Add scope</Button>
            </Stack>
          )}
        </Box>
      )}
      <TextField
        label="What’s the extra work?"
        placeholder="e.g. Online booking page"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        slotProps={{ htmlInput: { maxLength: 180 } }}
        fullWidth
      />
      <Box
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "1fr 104px", sm: "1fr 110px 1fr" },
        }}
      >
        <TextField
          label="Price"
          value={price}
          error={badPrice}
          helperText={badPrice ? "Enter a price of 1 or more" : undefined}
          onChange={(event) =>
            setPrice(event.target.value.replace(/[^\d.]/g, ""))
          }
          slotProps={{ htmlInput: { inputMode: "decimal", maxLength: 10 } }}
        />
        <TextField
          select
          label="Currency"
          value={currency}
          onChange={(event) => setCurrency(event.target.value)}
        >
          {currencies.map((code) => (
            <MenuItem key={code} value={code}>
              {code}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label="Extra days (optional)"
          value={days}
          onChange={(event) =>
            setDays(event.target.value.replace(/\D/g, "").slice(0, 3))
          }
          slotProps={{ htmlInput: { inputMode: "numeric" } }}
          sx={{ gridColumn: { xs: "1 / -1", sm: "auto" } }}
        />
      </Box>
      <TextField
        label="What’s included (optional)"
        multiline
        minRows={2}
        value={note}
        onChange={(event) => setNote(event.target.value)}
        slotProps={{ htmlInput: { maxLength: 2000 } }}
      />
      <TextField
        label="Your payment link (optional)"
        placeholder="https://"
        value={paymentUrl}
        error={badLink}
        helperText={
          badLink
            ? "The link must start with https://"
            : "Stripe, PayPal, Wise or similar. Shown once they accept."
        }
        onChange={(event) => setPaymentUrl(event.target.value)}
        slotProps={{ htmlInput: { maxLength: 500, inputMode: "url" } }}
      />
      {send.isError && (
        <Alert severity="error">{errorMessage(send.error)}</Alert>
      )}
      <Stack
        direction={{ xs: "column", sm: "row" }}
        gap={1.5}
        alignItems={{ sm: "center" }}
      >
        <Button
          type="submit"
          variant="contained"
          sx={{ flexShrink: 0, whiteSpace: "nowrap" }}
          disabled={
            title.trim().length < 3 ||
            !(amountCents >= 100) ||
            badLink ||
            send.isPending
          }
        >
          {send.isPending ? "Sending…" : "Send to client"}
        </Button>
        <Typography variant="body2" color="text.secondary">
          {clientEmail
            ? `Emails ${clientEmail} and shows in their portal.`
            : "Shows in their portal. Send them the portal link yourself."}
          {usage.limit !== null &&
            ` ${usage.limit - usage.used} of ${usage.limit} left this month.`}
        </Typography>
      </Stack>
    </Stack>
  );
}

function ExtraRow({ extra, boardId }: { extra: Extra; boardId: string }) {
  const client = useQueryClient();
  const act = useMutation({
    mutationFn: (action: "withdraw" | "paid" | "unpaid") =>
      action === "withdraw"
        ? api.post(`/extras/${extra.id}/withdraw`)
        : api.post(`/extras/${extra.id}/paid`, { paid: action === "paid" }),
    onSettled: () =>
      client.invalidateQueries({ queryKey: ["extras", boardId] }),
  });
  const [label, tint] = extra.paidAt
    ? ["Paid", "var(--tint-green)"]
    : statusLabel[extra.status];
  return (
    <Box
      component="li"
      sx={{
        py: 2,
        borderTop: "1px solid var(--line)",
        "&:first-of-type": { borderTop: 0 },
      }}
    >
      <Stack direction="row" gap={2} justifyContent="space-between">
        <Typography
          fontWeight={700}
          sx={{ minWidth: 0, overflowWrap: "anywhere" }}
        >
          {extra.title}
        </Typography>
        <Typography
          fontWeight={800}
          sx={{ fontVariantNumeric: "tabular-nums" }}
        >
          {formatCents(extra.amountCents, extra.currency)}
        </Typography>
      </Stack>
      <Stack
        direction="row"
        gap={1.5}
        alignItems="center"
        flexWrap="wrap"
        mt={0.75}
      >
        <Box
          component="span"
          sx={{
            px: 1,
            py: 0.25,
            borderRadius: 1,
            bgcolor: tint,
            fontSize: 13,
            fontWeight: 700,
          }}
        >
          {label}
        </Box>
        <Typography variant="body2" color="text.secondary">
          {extra.respondedBy && extra.respondedAt
            ? `${extra.respondedBy}, ${new Date(extra.respondedAt).toLocaleString()}`
            : `Sent ${new Date(extra.createdAt).toLocaleDateString()}`}
        </Typography>
        <Box flex={1} />
        {extra.status === "sent" && (
          <Button
            size="small"
            disabled={act.isPending}
            onClick={() => act.mutate("withdraw")}
          >
            Withdraw
          </Button>
        )}
        {extra.status === "approved" && (
          <Button
            size="small"
            disabled={act.isPending}
            onClick={() => act.mutate(extra.paidAt ? "unpaid" : "paid")}
          >
            {extra.paidAt ? "Mark as not paid" : "Mark as paid"}
          </Button>
        )}
      </Stack>
      {extra.declineReason && (
        <Typography variant="body2" mt={0.75}>
          “{extra.declineReason}”
        </Typography>
      )}
      {act.isError && (
        <Alert severity="error" sx={{ mt: 1 }}>
          {errorMessage(act.error)}
        </Alert>
      )}
    </Box>
  );
}
