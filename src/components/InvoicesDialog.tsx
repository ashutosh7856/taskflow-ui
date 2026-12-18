import AddRounded from "@mui/icons-material/AddRounded";
import CloseRounded from "@mui/icons-material/CloseRounded";
import DeleteOutlineRounded from "@mui/icons-material/DeleteOutlineRounded";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  MenuItem,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../lib/api";
import { formatCents } from "../lib/money";
import type { Extra, Invoice } from "../types";
import { usePortalSettings } from "./ClientPortalDialog";

const currencies = ["USD", "EUR", "GBP", "CAD", "AUD", "NZD", "SGD", "INR"];

type InvoicesData = {
  items: Invoice[];
  unbilledExtras: Extra[];
  usage: { used: number; limit: number | null };
  defaults: {
    fromDetails: string | null;
    paymentDetails: string | null;
    toName: string | null;
    toEmail: string | null;
  };
};

type DraftLine = { key: number; description: string; quantity: string; price: string };

const statusStyle: Record<Invoice["status"], [string, string]> = {
  open: ["Unpaid", "var(--tint-warn)"],
  paid: ["Paid", "var(--tint-green)"],
  void: ["Cancelled", "var(--surface-3)"],
};

function isoDate(daysFromNow: number) {
  const date = new Date(Date.now() + daysFromNow * 86_400_000);
  return date.toISOString().slice(0, 10);
}

function shortDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/** Bill the client: accepted extras and any other work, sent from Danto. */
export function InvoicesDialog({
  boardId,
  open,
  onClose,
  onOpenPortal,
}: {
  boardId: string;
  open: boolean;
  onClose: () => void;
  onOpenPortal: () => void;
}) {
  const [creating, setCreating] = useState(false);
  const [sent, setSent] = useState<{ emailed: boolean; number: string } | null>(
    null,
  );
  const portal = usePortalSettings(boardId, open);
  const invoices = useQuery({
    queryKey: ["invoices", boardId],
    enabled: open,
    queryFn: async () =>
      (await api.get<InvoicesData>(`/boards/${boardId}/invoices`)).data,
  });
  const close = () => {
    setCreating(false);
    setSent(null);
    onClose();
  };
  const data = invoices.data;
  const items = data?.items || [];
  const showForm = creating || (data && items.length === 0);

  return (
    <Dialog
      open={open}
      onClose={close}
      fullWidth
      maxWidth="md"
      PaperProps={{
        sx: {
          bgcolor: "var(--surface)",
          borderRadius: 3,
          boxShadow: "8px 8px 0 #181817",
          m: { xs: 1, sm: 4 },
          width: { xs: "calc(100% - 16px)", sm: undefined },
        },
      }}
    >
      <DialogTitle sx={{ pb: 1, pr: 8 }}>
        <IconButton
          aria-label="Close"
          onClick={close}
          sx={{ position: "absolute", top: 12, right: 12, width: 44, height: 44 }}
        >
          <CloseRounded />
        </IconButton>
        <Typography variant="h5" component="div">
          Invoices
        </Typography>
        <Typography color="text.secondary" mt={0.5}>
          Your client gets the invoice by email and in their project. They pay
          you the way you normally get paid.
        </Typography>
      </DialogTitle>
      <DialogContent>
        {invoices.isError || portal.isError ? (
          <Alert
            severity="error"
            action={
              <Button
                color="inherit"
                onClick={() => {
                  invoices.refetch();
                  portal.refetch();
                }}
              >
                Try again
              </Button>
            }
          >
            We couldn’t load this project’s invoices.
          </Alert>
        ) : !data || !portal.data ? (
          <Stack gap={2} pt={1}>
            <Skeleton variant="rounded" height={56} />
            <Skeleton variant="rounded" height={56} />
            <Skeleton variant="rounded" height={140} />
          </Stack>
        ) : !portal.data.enabled ? (
          <Alert
            severity="info"
            action={
              <Button color="inherit" onClick={onOpenPortal}>
                Set up
              </Button>
            }
          >
            Share this project with your client first, so they have a page to
            open the invoice on.
          </Alert>
        ) : (
          <>
            {sent && (
              <Alert severity="success" sx={{ mb: 2 }}>
                {sent.emailed
                  ? `${sent.number} is sent. ${portal.data.clientEmail} has it by email.`
                  : `${sent.number} is in their project now. No email went out, so send them the project link yourself.`}
              </Alert>
            )}
            {showForm ? (
              <InvoiceForm
                key={items.length}
                boardId={boardId}
                data={data}
                canCancel={items.length > 0}
                onCancel={() => setCreating(false)}
                onSent={(result) => {
                  setSent(result);
                  setCreating(false);
                }}
              />
            ) : (
              <Button
                variant="contained"
                startIcon={<AddRounded />}
                onClick={() => {
                  setSent(null);
                  setCreating(true);
                }}
              >
                New invoice
              </Button>
            )}
            {items.length > 0 && !showForm && (
              <Stack
                component="ul"
                sx={{ listStyle: "none", p: 0, m: 0, mt: 3 }}
              >
                {items.map((invoice) => (
                  <InvoiceRow
                    key={invoice.id}
                    invoice={invoice}
                    boardId={boardId}
                    portalUrl={portal.data?.url || null}
                  />
                ))}
              </Stack>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

let lineKey = 0;
const emptyLine = (): DraftLine => ({
  key: ++lineKey,
  description: "",
  quantity: "1",
  price: "",
});

function InvoiceForm({
  boardId,
  data,
  canCancel,
  onCancel,
  onSent,
}: {
  boardId: string;
  data: InvoicesData;
  canCancel: boolean;
  onCancel: () => void;
  onSent: (result: { emailed: boolean; number: string }) => void;
}) {
  const client = useQueryClient();
  const unbilled = data.unbilledExtras;
  const [currency, setCurrency] = useState(
    unbilled[0]?.currency || data.items[0]?.currency || "USD",
  );
  const [picked, setPicked] = useState<string[]>(
    unbilled.filter((e) => e.currency === currency).map((e) => e.id),
  );
  const [lines, setLines] = useState<DraftLine[]>(
    unbilled.length ? [] : [emptyLine()],
  );
  const [taxRate, setTaxRate] = useState("");
  const [taxLabel, setTaxLabel] = useState("GST");
  const [dueDate, setDueDate] = useState(isoDate(14));
  const [toName, setToName] = useState(data.defaults.toName || "");
  const [toDetails, setToDetails] = useState("");
  const [fromDetails, setFromDetails] = useState(data.defaults.fromDetails || "");
  const [paymentDetails, setPaymentDetails] = useState(
    data.defaults.paymentDetails || "",
  );
  const [notes, setNotes] = useState("");
  const [email, setEmail] = useState(Boolean(data.defaults.toEmail));

  const sameCurrency = unbilled.filter((e) => e.currency === currency);
  const parsedLines = lines.map((line) => ({
    description: line.description.trim(),
    quantity: Math.max(1, Math.floor(Number(line.quantity) || 1)),
    unitCents: Math.round(Number(line.price) * 100),
  }));
  const linesValid = parsedLines.every(
    (line) => line.description && line.unitCents >= 0 && !Number.isNaN(line.unitCents),
  );
  const totals = useMemo(() => {
    const subtotal =
      sameCurrency
        .filter((e) => picked.includes(e.id))
        .reduce((sum, e) => sum + e.amountCents, 0) +
      parsedLines.reduce(
        (sum, line) => sum + (line.unitCents || 0) * line.quantity,
        0,
      );
    const rate = Math.min(100, Math.max(0, Number(taxRate) || 0));
    const tax = Math.round((subtotal * Math.round(rate * 100)) / 10_000);
    return { subtotal, tax, total: subtotal + tax };
  }, [sameCurrency, picked, parsedLines, taxRate]);

  const send = useMutation({
    mutationFn: async () =>
      (
        await api.post<{ invoice: Invoice; emailed: boolean }>(
          `/boards/${boardId}/invoices`,
          {
            currency,
            extraIds: sameCurrency
              .filter((e) => picked.includes(e.id))
              .map((e) => e.id),
            lines: parsedLines,
            taxRate: Number(taxRate) || 0,
            taxLabel: taxLabel.trim() || null,
            dueDate: dueDate || null,
            toName: toName.trim() || null,
            toDetails: toDetails.trim() || null,
            fromDetails: fromDetails.trim() || null,
            paymentDetails: paymentDetails.trim() || null,
            notes: notes.trim() || null,
            email,
          },
        )
      ).data,
    onSuccess: (result) => {
      onSent({ emailed: result.emailed, number: result.invoice.number });
      client.invalidateQueries({ queryKey: ["invoices", boardId] });
      client.invalidateQueries({ queryKey: ["extras", boardId] });
    },
  });
  const limitReached =
    data.usage.limit !== null && data.usage.used >= data.usage.limit;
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
          <Button component={Link} to="/billing" size="small" variant="contained">
            Upgrade
          </Button>
        }
      >
        You’ve sent your {data.usage.limit} free invoices this month. Pro has no
        limit.
      </Alert>
    );

  const canSend =
    totals.total > 0 &&
    linesValid &&
    (lines.length > 0 || picked.length > 0) &&
    !send.isPending;

  return (
    <Stack
      component="form"
      gap={3}
      pt={1}
      onSubmit={(event) => {
        event.preventDefault();
        if (canSend) send.mutate();
      }}
    >
      <Box
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "1fr 1fr", sm: "120px 1fr 1fr" },
        }}
      >
        <TextField
          select
          label="Currency"
          value={currency}
          onChange={(event) => {
            setCurrency(event.target.value);
            setPicked(
              unbilled
                .filter((e) => e.currency === event.target.value)
                .map((e) => e.id),
            );
          }}
        >
          {currencies.map((code) => (
            <MenuItem key={code} value={code}>
              {code}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label="Due date"
          type="date"
          value={dueDate}
          onChange={(event) => setDueDate(event.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <TextField
          label="Bill to"
          value={toName}
          onChange={(event) => setToName(event.target.value)}
          slotProps={{ htmlInput: { maxLength: 160 } }}
          sx={{ gridColumn: { xs: "1 / -1", sm: "auto" } }}
        />
      </Box>

      <Box>
        <Typography fontWeight={800} mb={1}>
          What you’re billing
        </Typography>
        {sameCurrency.length > 0 && (
          <Stack mb={1}>
            {sameCurrency.map((extra) => (
              <FormControlLabel
                key={extra.id}
                sx={{ minHeight: 44, mr: 0 }}
                control={
                  <Checkbox
                    checked={picked.includes(extra.id)}
                    onChange={(event) =>
                      setPicked((current) =>
                        event.target.checked
                          ? [...current, extra.id]
                          : current.filter((id) => id !== extra.id),
                      )
                    }
                  />
                }
                label={
                  <Stack direction="row" gap={1} alignItems="baseline" flexWrap="wrap">
                    <span>{extra.title}</span>
                    <Typography component="span" fontWeight={700}>
                      {formatCents(extra.amountCents, extra.currency)}
                    </Typography>
                    <Typography component="span" variant="caption" color="text.secondary">
                      Accepted extra
                    </Typography>
                  </Stack>
                }
              />
            ))}
          </Stack>
        )}
        <Stack gap={1.5}>
          {lines.map((line, index) => (
            <Box
              key={line.key}
              sx={{
                display: "grid",
                gap: 1,
                gridTemplateColumns: {
                  xs: "1fr 72px 44px",
                  sm: "1fr 80px 140px 44px",
                },
                alignItems: "start",
              }}
            >
              <TextField
                label="Description"
                placeholder="e.g. Website design, phase 1"
                value={line.description}
                onChange={(event) =>
                  setLines((all) =>
                    all.map((l) =>
                      l.key === line.key
                        ? { ...l, description: event.target.value }
                        : l,
                    ),
                  )
                }
                slotProps={{ htmlInput: { maxLength: 300 } }}
                sx={{ gridColumn: { xs: "1 / -1", sm: "auto" } }}
              />
              <TextField
                label="Qty"
                value={line.quantity}
                onChange={(event) =>
                  setLines((all) =>
                    all.map((l) =>
                      l.key === line.key
                        ? { ...l, quantity: event.target.value.replace(/\D/g, "").slice(0, 5) }
                        : l,
                    ),
                  )
                }
                slotProps={{ htmlInput: { inputMode: "numeric" } }}
              />
              <TextField
                label="Price"
                value={line.price}
                onChange={(event) =>
                  setLines((all) =>
                    all.map((l) =>
                      l.key === line.key
                        ? { ...l, price: event.target.value.replace(/[^\d.]/g, "").slice(0, 10) }
                        : l,
                    ),
                  )
                }
                slotProps={{ htmlInput: { inputMode: "decimal" } }}
              />
              <IconButton
                aria-label={`Remove line ${index + 1}`}
                onClick={() =>
                  setLines((all) => all.filter((l) => l.key !== line.key))
                }
                sx={{ width: 44, height: 44, mt: 0.5 }}
              >
                <DeleteOutlineRounded />
              </IconButton>
            </Box>
          ))}
        </Stack>
        <Button
          startIcon={<AddRounded />}
          onClick={() => setLines((all) => [...all, emptyLine()])}
          sx={{ mt: 1 }}
        >
          Add a line
        </Button>
      </Box>

      <Box
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "1fr 1fr", sm: "140px 140px 1fr" },
          alignItems: "center",
        }}
      >
        <TextField
          label="Tax name"
          value={taxLabel}
          onChange={(event) => setTaxLabel(event.target.value)}
          slotProps={{ htmlInput: { maxLength: 40 } }}
        />
        <TextField
          label="Tax %"
          placeholder="0"
          value={taxRate}
          onChange={(event) =>
            setTaxRate(event.target.value.replace(/[^\d.]/g, "").slice(0, 6))
          }
          slotProps={{ htmlInput: { inputMode: "decimal" } }}
        />
        <Box
          sx={{
            gridColumn: { xs: "1 / -1", sm: "auto" },
            textAlign: { sm: "right" },
          }}
        >
          {totals.tax > 0 && (
            <Typography variant="body2" color="text.secondary">
              {formatCents(totals.subtotal, currency)} +{" "}
              {formatCents(totals.tax, currency)} {taxLabel || "tax"}
            </Typography>
          )}
          <Typography variant="h5" component="p" fontWeight={800}>
            {formatCents(totals.total, currency)}
          </Typography>
        </Box>
      </Box>

      <Box
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
        }}
      >
        <TextField
          label="How to pay you"
          placeholder={"UPI: you@okbank\nBank: 1234 5678, IFSC ABCD0001234\nPayPal: paypal.me/you"}
          multiline
          minRows={3}
          value={paymentDetails}
          onChange={(event) => setPaymentDetails(event.target.value)}
          slotProps={{ htmlInput: { maxLength: 2000 } }}
          helperText="Saved for your next invoice."
        />
        <TextField
          label="From (your name, address, tax number)"
          multiline
          minRows={3}
          value={fromDetails}
          onChange={(event) => setFromDetails(event.target.value)}
          slotProps={{ htmlInput: { maxLength: 1000 } }}
          helperText="Saved for your next invoice."
        />
        <TextField
          label="Client address or tax number (optional)"
          multiline
          minRows={2}
          value={toDetails}
          onChange={(event) => setToDetails(event.target.value)}
          slotProps={{ htmlInput: { maxLength: 1000 } }}
        />
        <TextField
          label="Note to the client (optional)"
          placeholder="Thanks for the project!"
          multiline
          minRows={2}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          slotProps={{ htmlInput: { maxLength: 2000 } }}
        />
      </Box>

      {send.isError && <Alert severity="error">{errorMessage(send.error)}</Alert>}

      <Stack
        direction={{ xs: "column-reverse", sm: "row" }}
        gap={1.5}
        alignItems={{ sm: "center" }}
      >
        {data.defaults.toEmail ? (
          <FormControlLabel
            sx={{ flex: 1, minHeight: 44 }}
            control={
              <Checkbox
                checked={email}
                onChange={(event) => setEmail(event.target.checked)}
              />
            }
            label={`Email it to ${data.defaults.toEmail}`}
          />
        ) : (
          <Typography variant="body2" color="text.secondary" flex={1}>
            It will appear in their project. Add their email in the portal
            settings to send it by email too.
          </Typography>
        )}
        {canCancel && <Button onClick={onCancel}>Cancel</Button>}
        <Button
          type="submit"
          variant="contained"
          disabled={!canSend}
          sx={{ whiteSpace: "nowrap" }}
        >
          {send.isPending
            ? "Sending…"
            : `Send invoice · ${formatCents(totals.total, currency)}`}
        </Button>
      </Stack>
    </Stack>
  );
}

function InvoiceRow({
  invoice,
  boardId,
  portalUrl,
}: {
  invoice: Invoice;
  boardId: string;
  portalUrl: string | null;
}) {
  const client = useQueryClient();
  const refresh = () => {
    client.invalidateQueries({ queryKey: ["invoices", boardId] });
    client.invalidateQueries({ queryKey: ["extras", boardId] });
  };
  const paid = useMutation({
    mutationFn: (value: boolean) =>
      api.post(`/invoices/${invoice.id}/paid`, { paid: value }),
    onSuccess: refresh,
  });
  const cancel = useMutation({
    mutationFn: () => api.post(`/invoices/${invoice.id}/void`),
    onSuccess: refresh,
  });
  const remind = useMutation({
    mutationFn: () =>
      api.post<{ emailed: boolean }>(`/invoices/${invoice.id}/remind`),
  });
  const overdue =
    invoice.status === "open" &&
    invoice.dueDate &&
    new Date(invoice.dueDate).getTime() < Date.now() - 86_400_000;
  const [label, bg] = overdue
    ? ["Overdue", "var(--tint-orange)"]
    : statusStyle[invoice.status];
  const error = paid.error || cancel.error || remind.error;

  return (
    <Box
      component="li"
      sx={{ py: 2, borderTop: "1px solid var(--line)" }}
    >
      <Stack
        direction={{ xs: "column", sm: "row" }}
        gap={1.5}
        alignItems={{ sm: "center" }}
      >
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
            <Typography fontWeight={800}>{invoice.number}</Typography>
            <Box
              component="span"
              sx={{
                px: 1,
                py: 0.25,
                borderRadius: 1,
                bgcolor: bg,
                fontSize: 12,
                fontWeight: 800,
              }}
            >
              {label}
            </Box>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {formatCents(invoice.totalCents, invoice.currency)} · sent{" "}
            {shortDate(invoice.issuedAt)}
            {invoice.status === "paid" && invoice.paidAt
              ? ` · paid ${shortDate(invoice.paidAt)}`
              : invoice.dueDate
                ? ` · due ${shortDate(invoice.dueDate)}`
                : ""}
          </Typography>
          {paid.isSuccess && paid.variables && (
            <Typography variant="body2" mt={0.5}>
              {(paid.data?.data as { emailed?: boolean })?.emailed
                ? "Marked paid. Your client got a receipt by email."
                : "Marked paid."}
            </Typography>
          )}
          {remind.isSuccess && (
            <Typography variant="body2" mt={0.5}>
              {remind.data.data.emailed
                ? "Reminder sent."
                : "No email went out. Add their email in the portal settings."}
            </Typography>
          )}
        </Box>
        <Stack direction="row" gap={1} flexWrap="wrap">
          {portalUrl && invoice.status !== "void" && (
            <Button
              component="a"
              href={`${portalUrl}/invoice/${invoice.id}`}
              target="_blank"
              rel="noopener"
            >
              View
            </Button>
          )}
          {invoice.status === "open" && (
            <>
              <Button
                disabled={remind.isPending || remind.isSuccess}
                onClick={() => remind.mutate()}
              >
                Remind
              </Button>
              <Button
                color="inherit"
                disabled={cancel.isPending}
                onClick={() => cancel.mutate()}
              >
                Cancel invoice
              </Button>
              <Button
                variant="contained"
                disabled={paid.isPending}
                onClick={() => paid.mutate(true)}
              >
                Mark paid
              </Button>
            </>
          )}
          {invoice.status === "paid" && (
            <Button
              color="inherit"
              disabled={paid.isPending}
              onClick={() => paid.mutate(false)}
            >
              Mark unpaid
            </Button>
          )}
        </Stack>
      </Stack>
      {error ? (
        <Alert severity="error" sx={{ mt: 1 }}>
          {errorMessage(error)}
        </Alert>
      ) : null}
    </Box>
  );
}
