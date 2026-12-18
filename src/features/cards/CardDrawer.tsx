import AddRounded from "@mui/icons-material/AddRounded";
import { EstimateHoursField } from "../../components/EstimateHoursField";
import { CardStatusPanel } from "../../components/CardStatusPanel";
import CheckCircleOutlineRounded from "@mui/icons-material/CheckCircleOutlineRounded";
import CloseRounded from "@mui/icons-material/CloseRounded";
import DeleteOutlineRounded from "@mui/icons-material/DeleteOutlineRounded";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Divider,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  LinearProgress,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api, errorMessage } from "../../lib/api";
import { useWorkflow, type Workflow } from "../../lib/workflows";
import { useUiStore } from "../../store/ui";
import type {
  Board,
  Card,
  Checklist,
  ClientFeedback,
  Label,
} from "../../types";
import { usePortalSettings } from "../../components/ClientPortalDialog";
import { CardFiles } from "./CardFiles";
import { CardFields } from "./CardFields";

const labelColors = [
  "#dc2626",
  "#ea580c",
  "#ca8a04",
  "#16a34a",
  "#0891b2",
  "#2563eb",
  "#7c3aed",
  "#db2777",
];

function localDateInput(iso: string) {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function CardDrawer({
  board,
  onPriceExtra,
}: {
  board: Board;
  /** Managers only: price this card as work outside the scope. */
  onPriceExtra?: (draft: { cardId: string; title: string }) => void;
}) {
  const cardId = useUiStore((state) => state.selectedCardId);
  const fullScreen = useMediaQuery("(max-width:600px)");
  const close = useUiStore((state) => state.setSelectedCardId);
  const client = useQueryClient();
  const workflow = useWorkflow(board.template, board.lists);
  const [description, setDescription] = useState("");
  const [comment, setComment] = useState("");
  const [labelDialogOpen, setLabelDialogOpen] = useState(false);
  const [labelName, setLabelName] = useState("");
  const [labelColor, setLabelColor] = useState(labelColors[5]);
  const [activeEmptyChecklist, setActiveEmptyChecklist] = useState<
    string | null
  >(null);
  const card = useQuery({
    queryKey: ["card", cardId],
    enabled: !!cardId,
    queryFn: async () => (await api.get<Card>(`/cards/${cardId}`)).data,
  });
  useEffect(
    () => setDescription(card.data?.description || ""),
    [card.data?.description],
  );
  const refresh = () => {
    client.invalidateQueries({ queryKey: ["card", cardId] });
    client.invalidateQueries({ queryKey: ["board", board.id] });
    client.invalidateQueries({ queryKey: ["my-tasks"] });
  };
  const update = useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      api.patch(`/cards/${cardId}`, data),
    onSuccess: refresh,
  });
  const addComment = useMutation({
    mutationFn: () =>
      api.post(`/cards/${cardId}/comments`, { content: comment }),
    onSuccess: () => {
      setComment("");
      refresh();
    },
  });
  const addChecklist = useMutation({
    mutationFn: async () =>
      (
        await api.post<Checklist>(`/cards/${cardId}/checklists`, {
          title: "Checklist",
        })
      ).data,
    onSuccess: (checklist) => {
      setActiveEmptyChecklist(checklist.id);
      refresh();
    },
  });
  const addMember = useMutation({
    mutationFn: (userId: string) =>
      api.post(`/cards/${cardId}/members`, { userId }),
    onSuccess: refresh,
  });
  const addLabel = useMutation({
    mutationFn: (labelId: string) =>
      api.post(`/cards/${cardId}/labels`, { labelId }),
    onSuccess: refresh,
  });
  const removeLabel = useMutation({
    mutationFn: (labelId: string) =>
      api.delete(`/cards/${cardId}/labels/${labelId}`),
    onSuccess: refresh,
  });
  const createLabel = useMutation({
    mutationFn: async () =>
      (
        await api.post<Label>(`/boards/${board.id}/labels`, {
          name: labelName.trim(),
          color: labelColor,
        })
      ).data,
    onSuccess: async (label) => {
      if (cardId) {
        await api.post(`/cards/${cardId}/labels`, { labelId: label.id });
      }
      setLabelDialogOpen(false);
      setLabelName("");
      refresh();
    },
  });
  const portal = usePortalSettings(board.id, !!cardId);
  const approval = useMutation({
    mutationFn: async (action: "request" | "cancel") =>
      (
        await api.post<{ emailed: boolean }>(`/cards/${cardId}/approval`, {
          action,
        })
      ).data,
    onSuccess: () => {
      refresh();
      client.invalidateQueries({ queryKey: ["portal-settings", board.id] });
    },
  });
  const remove = useMutation({
    mutationFn: () => api.delete(`/cards/${cardId}`),
    onSuccess: () => {
      close(null);
      refresh();
    },
  });

  return (
    <Dialog
      open={!!cardId}
      onClose={() => close(null)}
      fullWidth
      fullScreen={fullScreen}
      maxWidth="md"
      PaperProps={{
        sx: {
          minHeight: { sm: "72vh" },
          maxHeight: { xs: "100%", sm: "88vh" },
          borderRadius: { xs: 0, sm: 3 },
          bgcolor: "var(--surface)",
          boxShadow: "8px 8px 0 #181817",
        },
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        sx={{
          px: { xs: 2, sm: 4 },
          py: 2.5,
          borderBottom: "1px solid var(--line)",
          position: "sticky",
          top: 0,
          bgcolor: "var(--panel)",
          color: "#fff",
          zIndex: 2,
        }}
      >
        <Box
          sx={{
            width: 9,
            height: 9,
            borderRadius: "50%",
            bgcolor: "var(--acid)",
            mr: 1.5,
          }}
        />
        <Typography
          variant="h5"
          className="wrap-anywhere"
          sx={{ flex: 1, minWidth: 0, fontSize: { xs: 19, sm: 24 } }}
        >
          {card.data?.title || "Card"}
        </Typography>
        <IconButton
          aria-label="Close card details"
          onClick={() => close(null)}
          sx={{ color: "#fff" }}
        >
          <CloseRounded />
        </IconButton>
      </Stack>
      <DialogContent sx={{ p: { xs: 2, sm: 4 } }}>
        {card.isLoading ? (
          <Box sx={{ display: "grid", placeItems: "center", py: 8 }}>
            <CircularProgress />
          </Box>
        ) : (
          card.data && (
            <Stack spacing={4}>
              <Box
                sx={{
                  p: 2,
                  borderRadius: 2,
                  bgcolor: card.data.isCompleted
                    ? "var(--tint-lime)"
                    : "var(--surface-2)",
                  border: "1px solid var(--line)",
                }}
              >
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={card.data.isCompleted}
                      onChange={(event) =>
                        update.mutate({ isCompleted: event.target.checked })
                      }
                    />
                  }
                  label={
                    <Box>
                      <Typography fontWeight={800}>
                        {card.data.isCompleted
                          ? workflow.completedLabel
                          : workflow.completeLabel}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {card.data.completedAt
                          ? `${workflow.completedLabel} ${new Date(card.data.completedAt).toLocaleString()}`
                          : workflow.doneList
                            ? `Moves this ${workflow.cardNoun} to “${workflow.doneList.name}”. Dragging it there does the same.`
                            : "Tick when this is finished."}
                      </Typography>
                    </Box>
                  }
                />
              </Box>
              <CardStatusPanel
                card={card.data}
                busy={update.isPending}
                onSave={(patch) => update.mutate(patch)}
              />
              <ClientPanel
                card={card.data}
                portalEnabled={!!portal.data?.enabled}
                clientEmail={portal.data?.clientEmail || null}
                feedback={
                  portal.data?.feedback.filter(
                    (entry) => entry.cardId === card.data?.id,
                  ) || []
                }
                onVisibility={(clientVisible) =>
                  update.mutate({ clientVisible })
                }
                approval={approval}
                workflow={workflow}
                revisionLimit={portal.data?.revisionLimit ?? null}
                hasScope={Boolean(portal.data?.scope?.trim())}
                onPriceExtra={onPriceExtra}
              />
              <TextField
                label="Card title"
                fullWidth
                key={`title-${card.data.id}-${card.data.title}`}
                defaultValue={card.data.title}
                inputProps={{ maxLength: 180 }}
                onBlur={(event) => {
                  const title = event.target.value.trim();
                  if (title && title !== card.data?.title)
                    update.mutate({ title });
                }}
              />
              <Stack direction="row" gap={1} flexWrap="wrap">
                {card.data.members?.map(({ user }) => (
                  <Chip
                    key={user.id}
                    avatar={<Avatar>{user.name[0]}</Avatar>}
                    label={user.name}
                  />
                ))}
                {card.data.labels?.map(({ label }) => (
                  <Chip
                    key={label.id}
                    label={label.name}
                    onDelete={() => removeLabel.mutate(label.id)}
                    sx={{ bgcolor: label.color, color: "white" }}
                  />
                ))}
              </Stack>
              <Stack direction="row" flexWrap="wrap" gap={1}>
                <TextField
                  select
                  label="Add member"
                  size="small"
                  sx={{ minWidth: 0, flex: "1 1 190px" }}
                  value=""
                  onChange={(e) => addMember.mutate(e.target.value)}
                >
                  {board.members
                    ?.filter(
                      (member) =>
                        !card.data?.members?.some(
                          (entry) => entry.userId === member.userId,
                        ),
                    )
                    .map((member) => (
                      <MenuItem key={member.userId} value={member.userId}>
                        {member.user?.name || member.userId}
                      </MenuItem>
                    ))}
                </TextField>
                <Button
                  variant="outlined"
                  startIcon={<AddRounded />}
                  onClick={() => setLabelDialogOpen(true)}
                  sx={{ whiteSpace: "nowrap", flex: "0 0 auto" }}
                >
                  New label
                </Button>
                <TextField
                  select
                  label="Add label"
                  size="small"
                  sx={{ minWidth: 0, flex: "1 1 190px" }}
                  value=""
                  onChange={(e) => addLabel.mutate(e.target.value)}
                >
                  {board.labels?.map((label) => {
                    const applied = card.data?.labels?.some(
                      (entry) => entry.labelId === label.id,
                    );
                    return (
                      <MenuItem
                        key={label.id}
                        value={label.id}
                        disabled={applied}
                      >
                        <Box
                          component="span"
                          sx={{
                            width: 10,
                            height: 10,
                            borderRadius: "50%",
                            bgcolor: label.color,
                            mr: 1,
                          }}
                        />
                        {label.name}
                        {applied ? " (applied)" : ""}
                      </MenuItem>
                    );
                  })}
                  {!board.labels?.length && (
                    <MenuItem disabled>No labels yet — create one</MenuItem>
                  )}
                </TextField>
                <TextField
                  select
                  label="Type"
                  size="small"
                  sx={{ minWidth: 0, flex: "1 1 170px" }}
                  value={card.data.category || "task"}
                  onChange={(event) =>
                    update.mutate({ category: event.target.value })
                  }
                >
                  {!workflow.categories.some(
                    (item) => item.value === (card.data?.category || "task"),
                  ) && (
                    <MenuItem value={card.data.category || "task"}>
                      Task
                    </MenuItem>
                  )}
                  {workflow.categories.map((item) => (
                    <MenuItem key={item.value} value={item.value}>
                      {item.label}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  type="date"
                  label={workflow.wording.due}
                  size="small"
                  sx={{ minWidth: 0, flex: "1 1 170px" }}
                  InputLabelProps={{ shrink: true }}
                  // Show and save the date in the viewer's own time zone
                  // (noon avoids it slipping a day either side).
                  value={
                    card.data.dueDate ? localDateInput(card.data.dueDate) : ""
                  }
                  onChange={(e) =>
                    update.mutate({
                      dueDate: e.target.value
                        ? new Date(`${e.target.value}T12:00:00`).toISOString()
                        : null,
                    })
                  }
                />
                <TextField
                  select
                  label="Priority"
                  size="small"
                  sx={{ minWidth: 0, flex: "1 1 150px" }}
                  value={card.data.priority || "medium"}
                  onChange={(event) =>
                    update.mutate({ priority: event.target.value })
                  }
                >
                  {(["low", "medium", "high", "urgent"] as const).map(
                    (value) => (
                      <MenuItem
                        key={value}
                        value={value}
                        sx={{ textTransform: "capitalize" }}
                      >
                        {value}
                      </MenuItem>
                    ),
                  )}
                </TextField>
                <EstimateHoursField
                  size="small"
                  sx={{ minWidth: 0, flex: "1 1 170px" }}
                  minutes={card.data.estimateMinutes}
                  onCommit={(estimateMinutes) =>
                    update.mutate({ estimateMinutes })
                  }
                />
              </Stack>
              <CardFields
                workflow={workflow}
                values={card.data.fields}
                onSave={(fields) => update.mutate({ fields })}
              />
              <Box>
                <Typography fontWeight={700} mb={1}>
                  Description
                </Typography>
                <TextField
                  multiline
                  minRows={4}
                  fullWidth
                  placeholder="Add details, links, or acceptance criteria..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  onBlur={() => {
                    if (description !== (card.data?.description || ""))
                      update.mutate({ description });
                  }}
                />
              </Box>
              <CardFiles cardId={card.data.id} />
              <Box>
                <Stack direction="row" alignItems="center" mb={1}>
                  <CheckCircleOutlineRounded sx={{ mr: 1 }} />
                  <Typography fontWeight={700}>Checklists</Typography>
                  <Box sx={{ flex: 1 }} />
                  <Button
                    startIcon={<AddRounded />}
                    onClick={() => addChecklist.mutate()}
                  >
                    Add
                  </Button>
                </Stack>
                {card.data.checklists
                  ?.filter(
                    (checklist) =>
                      checklist.items.length > 0 ||
                      checklist.id === activeEmptyChecklist,
                  )
                  .map((checklist) => (
                    <ChecklistView
                      key={checklist.id}
                      checklist={checklist}
                      refresh={refresh}
                    />
                  ))}
              </Box>
              <Box>
                <Typography fontWeight={700} mb={1}>
                  Comments
                </Typography>
                <Stack direction="row" gap={1}>
                  <TextField
                    fullWidth
                    size="small"
                    placeholder="Write a comment..."
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                  />
                  <Button
                    variant="contained"
                    disabled={!comment.trim()}
                    onClick={() => addComment.mutate()}
                  >
                    Send
                  </Button>
                </Stack>
                <Stack spacing={1.5} mt={2}>
                  {card.data.comments?.map((entry) => (
                    <Box key={entry.id}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Avatar sx={{ width: 28, height: 28 }}>
                          {entry.user.name[0]}
                        </Avatar>
                        <Typography fontWeight={650}>
                          {entry.user.name}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {new Date(entry.createdAt).toLocaleString()}
                        </Typography>
                      </Stack>
                      <Typography sx={{ ml: 4.5 }}>{entry.content}</Typography>
                    </Box>
                  ))}
                </Stack>
              </Box>
              <Divider />
              <Button
                color="error"
                startIcon={<DeleteOutlineRounded />}
                onClick={() => {
                  if (confirm("Delete this card?")) remove.mutate();
                }}
              >
                Delete card
              </Button>
            </Stack>
          )
        )}
      </DialogContent>
      <Dialog
        open={labelDialogOpen}
        onClose={() => setLabelDialogOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Create label</DialogTitle>
        <DialogContent sx={{ pt: "12px !important" }}>
          <TextField
            autoFocus
            fullWidth
            label="Label name"
            value={labelName}
            onChange={(event) => setLabelName(event.target.value)}
          />
          <Typography variant="body2" fontWeight={700} mt={3} mb={1.5}>
            Color
          </Typography>
          <Stack direction="row" gap={1} flexWrap="wrap">
            {labelColors.map((color) => (
              <Box
                component="button"
                type="button"
                key={color}
                aria-label={`Select ${color}`}
                onClick={() => setLabelColor(color)}
                sx={{
                  width: 38,
                  height: 38,
                  borderRadius: 2,
                  border:
                    labelColor === color
                      ? "3px solid var(--ink)"
                      : "3px solid transparent",
                  bgcolor: color,
                  cursor: "pointer",
                  boxShadow:
                    labelColor === color ? "0 0 0 2px white inset" : "none",
                }}
              />
            ))}
          </Stack>
          <Box
            sx={{ mt: 3, p: 2, borderRadius: 2, bgcolor: "var(--surface-2)" }}
          >
            <Typography variant="caption" color="text.secondary">
              Preview
            </Typography>
            <Box mt={1}>
              <Chip
                label={labelName || "Label name"}
                sx={{ bgcolor: labelColor, color: "white", fontWeight: 700 }}
              />
            </Box>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setLabelDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!labelName.trim() || createLabel.isPending}
            onClick={() => createLabel.mutate()}
          >
            Create and apply
          </Button>
        </DialogActions>
      </Dialog>
    </Dialog>
  );
}

function ChecklistView({
  checklist,
  refresh,
}: {
  checklist: Checklist;
  refresh: () => void;
}) {
  const [title, setTitle] = useState("");
  const done = checklist.items.filter((item) => item.isDone).length;
  const progress = checklist.items.length
    ? (done / checklist.items.length) * 100
    : 0;
  const toggle = useMutation({
    mutationFn: ({ id, isDone }: { id: string; isDone: boolean }) =>
      api.patch(`/checklist-items/${id}`, { isDone }),
    onSuccess: refresh,
  });
  const add = useMutation({
    mutationFn: () =>
      api.post(`/checklists/${checklist.id}/items`, {
        title,
        position: checklist.items.length,
      }),
    onSuccess: () => {
      setTitle("");
      refresh();
    },
  });
  return (
    <Box
      sx={{
        mb: 2,
        bgcolor: "var(--surface-2)",
        border: "1px solid var(--line)",
        borderRadius: 2,
        p: 2,
      }}
    >
      <Typography fontWeight={650}>{checklist.title}</Typography>
      <Stack direction="row" alignItems="center" gap={1} my={1}>
        <LinearProgress
          variant="determinate"
          value={progress}
          sx={{ flex: 1, height: 7, borderRadius: 4 }}
        />
        <Typography variant="caption">{Math.round(progress)}%</Typography>
      </Stack>
      {checklist.items.map((item) => (
        <FormControlLabel
          key={item.id}
          control={
            <Checkbox
              size="small"
              checked={item.isDone}
              onChange={() =>
                toggle.mutate({ id: item.id, isDone: !item.isDone })
              }
            />
          }
          label={
            <Typography
              sx={{ textDecoration: item.isDone ? "line-through" : "none" }}
            >
              {item.title}
            </Typography>
          }
        />
      ))}
      <Stack direction="row" gap={1} mt={1}>
        <TextField
          size="small"
          fullWidth
          placeholder="Add an item"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <Button disabled={!title.trim()} onClick={() => add.mutate()}>
          Add
        </Button>
      </Stack>
    </Box>
  );
}

function ClientPanel({
  card,
  portalEnabled,
  clientEmail,
  feedback,
  onVisibility,
  approval,
  workflow,
  revisionLimit,
  hasScope,
  onPriceExtra,
}: {
  revisionLimit: number | null;
  hasScope: boolean;
  onPriceExtra?: (draft: { cardId: string; title: string }) => void;
  workflow: Workflow;
  card: Card;
  portalEnabled: boolean;
  clientEmail: string | null;
  feedback: ClientFeedback[];
  onVisibility: (visible: boolean) => void;
  approval: {
    mutate: (action: "request" | "cancel") => void;
    isPending: boolean;
    data?: { emailed: boolean };
    error: unknown;
    isSuccess: boolean;
    variables?: "request" | "cancel";
  };
}) {
  const client = useQueryClient();
  const scopeCheck = useMutation({
    mutationFn: () => api.post(`/cards/${card.id}/scope-check`),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: ["card", card.id] }),
  });
  const outsideScope = card.scopeCheck === "outside";
  const status = card.approvalStatus || "none";
  const overLimit =
    revisionLimit !== null && (card.revisionRound || 0) > revisionLimit;
  const statusText = {
    none: "Not sent for approval",
    pending: "Waiting for client approval",
    approved: "Approved by client",
    changes_requested: "Client requested changes",
  }[status];
  const statusBg = {
    none: "var(--surface-2)",
    pending: "var(--tint-warn)",
    approved: "var(--tint-green)",
    changes_requested: "var(--tint-orange)",
  }[status];
  return (
    <Box
      sx={{
        p: 2,
        borderRadius: 2,
        bgcolor: statusBg,
        border: "1px solid var(--line)",
      }}
    >
      <Stack
        direction={{ xs: "column", sm: "row" }}
        gap={1.5}
        alignItems={{ sm: "center" }}
      >
        <Box sx={{ flex: 1 }}>
          <Typography className="eyebrow">Client</Typography>
          <Typography fontWeight={800}>{statusText}</Typography>
          {!!card.revisionRound && (
            <Typography variant="body2" color="text.secondary">
              Revision round {card.revisionRound}
              {overLimit && `, ${revisionLimit} included`}
            </Typography>
          )}
          {!portalEnabled && (
            <Typography variant="body2" color="text.secondary">
              Publish this board’s client portal to collect approvals.
            </Typography>
          )}
        </Box>
        <FormControlLabel
          control={
            <Switch
              checked={card.clientVisible !== false}
              onChange={(event) => onVisibility(event.target.checked)}
            />
          }
          label="Visible to client"
        />
        {status === "pending" ? (
          <Button
            variant="outlined"
            disabled={approval.isPending}
            onClick={() => approval.mutate("cancel")}
          >
            Withdraw request
          </Button>
        ) : (
          <Button
            variant="contained"
            disabled={approval.isPending || !portalEnabled}
            onClick={() => approval.mutate("request")}
          >
            {status === "none" ? workflow.wording.requestApproval : "Ask again"}
          </Button>
        )}
      </Stack>
      {onPriceExtra && portalEnabled && !card.isCompleted && (
        <Stack
          direction="row"
          alignItems="center"
          flexWrap="wrap"
          gap={1}
          mt={1.5}
        >
          <Typography variant="body2" sx={{ flex: 1, minWidth: 180 }}>
            {outsideScope ? (
              <>
                <b>Outside your scope.</b> {card.scopeReason}
              </>
            ) : card.scopeCheck === "inside" ? (
              <>
                <b>Included in your scope.</b> {card.scopeReason}
              </>
            ) : card.scopeCheck === "unclear" ? (
              <>
                <b>Your scope doesn’t cover this either way.</b>{" "}
                {card.scopeReason}
              </>
            ) : overLimit ? (
              "This round is past what the project includes."
            ) : (
              "Not part of the original project?"
            )}
          </Typography>
          {hasScope && !card.scopeCheck && (
            <Button
              variant="text"
              disabled={scopeCheck.isPending}
              onClick={() => scopeCheck.mutate()}
            >
              {scopeCheck.isPending ? "Checking…" : "Check against scope"}
            </Button>
          )}
          <Button
            variant={overLimit || outsideScope ? "contained" : "text"}
            onClick={() =>
              onPriceExtra({
                cardId: card.id,
                title: overLimit
                  ? `Extra revision round: ${card.title}`.slice(0, 180)
                  : card.title,
              })
            }
          >
            {overLimit
              ? "Price this round"
              : outsideScope
                ? "Price it before you start"
                : "Price as an extra"}
          </Button>
        </Stack>
      )}
      {scopeCheck.isError && (
        <Alert severity="error" sx={{ mt: 1 }}>
          {errorMessage(scopeCheck.error)}
        </Alert>
      )}
      {approval.isSuccess && approval.variables === "request" && (
        <Typography variant="body2" mt={1}>
          {approval.data?.emailed
            ? `Emailed ${clientEmail} a one-click approval link.`
            : "Marked as awaiting approval in the portal. Add a client email in the portal settings to notify them automatically."}
        </Typography>
      )}
      {approval.error ? (
        <Alert severity="error" sx={{ mt: 1 }}>
          {errorMessage(approval.error)}
        </Alert>
      ) : null}
      {feedback.length > 0 && (
        <Stack gap={1} mt={1.5}>
          {feedback.map((entry) => (
            <Box
              key={entry.id}
              sx={{
                p: 1.25,
                borderRadius: 1.5,
                bgcolor: "color-mix(in srgb, var(--surface) 70%, transparent)",
              }}
            >
              <Typography variant="body2" fontWeight={800}>
                {entry.authorName} ·{" "}
                {entry.kind === "approved"
                  ? "approved"
                  : entry.kind === "changes_requested"
                    ? "requested changes"
                    : entry.kind === "request"
                      ? "requested this"
                      : "commented"}{" "}
                <Box
                  component="span"
                  sx={{ fontWeight: 500, color: "var(--muted-2)" }}
                >
                  {new Date(entry.createdAt).toLocaleString()}
                </Box>
              </Typography>
              {entry.kind !== "approved" && (
                <Typography variant="body2" sx={{ whiteSpace: "pre-line" }}>
                  {entry.message}
                </Typography>
              )}
            </Box>
          ))}
        </Stack>
      )}
    </Box>
  );
}
