import { CircularProgress } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useEffect, type CSSProperties } from "react";
import { Link, useParams } from "react-router-dom";
import { formatCents } from "../../lib/money";
import type { Invoice } from "../../types";
import { publicApi, textOn } from "./portalShared";
import "./portal.css";

type PublicInvoice = Omit<Invoice, "lines"> & {
  lines: Array<{ description: string; quantity: number; unitCents: number }>;
};

type InvoiceData = {
  invoice: PublicInvoice;
  project: string;
  brand: {
    name: string;
    color: string | null;
    logoUrl: string | null;
    showBadge: boolean;
  };
};

function longDate(value: string) {
  return new Date(value).toLocaleDateString("en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** The client's copy of an invoice: readable on a phone, clean when printed. */
export function InvoicePage() {
  const { token = "", invoiceId = "" } = useParams();
  const query = useQuery({
    queryKey: ["portal-invoice", token, invoiceId],
    queryFn: async () =>
      (
        await publicApi.get<InvoiceData>(
          `/portal/${token}/invoices/${invoiceId}`,
        )
      ).data,
    retry: 1,
  });
  const data = query.data;
  useEffect(() => {
    if (data)
      document.title = `${data.invoice.number} · ${data.brand.name}`;
  }, [data]);

  if (query.isLoading)
    return (
      <div className="pp pp-center">
        <CircularProgress size={28} sx={{ color: "#6b6f78" }} />
      </div>
    );
  if (query.isError || !data)
    return (
      <div className="pp pp-center">
        <div className="pp-empty">
          <h1>This invoice isn’t available</h1>
          <p>
            It may have been cancelled, or the project link was replaced. Ask
            your project contact for a new link.
          </p>
        </div>
      </div>
    );

  const { invoice, brand } = data;
  const accent = brand.color || "#1d1f24";
  const paid = invoice.status === "paid";
  const overdue =
    !paid &&
    invoice.dueDate &&
    new Date(invoice.dueDate).getTime() < Date.now() - 86_400_000;

  return (
    <div
      className="pp"
      style={
        { "--accent": accent, "--on-accent": textOn(accent) } as CSSProperties
      }
    >
      <main className="pp-wrap pi">
        <nav className="pi-nav">
          <Link to={`/p/${token}`}>← Back to {data.project}</Link>
          <button
            type="button"
            className="pi-print"
            onClick={() => window.print()}
          >
            Save as PDF
          </button>
        </nav>

        <article className="pi-sheet" aria-labelledby="pi-title">
          <header className="pi-head">
            <div className="pp-brand">
              {brand.logoUrl ? (
                <img src={brand.logoUrl} alt="" className="pp-logo" />
              ) : (
                <span className="pp-mark" aria-hidden>
                  {brand.name.slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="pp-brand-name">{brand.name}</span>
            </div>
            <div className="pi-title-block">
              <h1 id="pi-title">
                {paid ? "Receipt" : "Invoice"} {invoice.number}
              </h1>
              <span
                className={`pp-status ${paid ? "is-approved" : overdue ? "is-changes_requested" : "is-pending"}`}
              >
                {paid
                  ? `Paid ${invoice.paidAt ? longDate(invoice.paidAt) : ""}`
                  : overdue
                    ? "Overdue"
                    : "Unpaid"}
              </span>
            </div>
          </header>

          <dl className="pi-facts">
            <div>
              <dt>Issued</dt>
              <dd>{longDate(invoice.issuedAt)}</dd>
            </div>
            {invoice.dueDate && (
              <div>
                <dt>Due</dt>
                <dd>{longDate(invoice.dueDate)}</dd>
              </div>
            )}
            <div>
              <dt>Project</dt>
              <dd>{data.project}</dd>
            </div>
          </dl>

          <div className="pi-parties">
            <div>
              <h2>From</h2>
              <p>{invoice.fromDetails || brand.name}</p>
            </div>
            {(invoice.toName || invoice.toDetails) && (
              <div>
                <h2>Bill to</h2>
                <p>
                  {[invoice.toName, invoice.toDetails]
                    .filter(Boolean)
                    .join("\n")}
                </p>
              </div>
            )}
          </div>

          <table className="pi-lines">
            <thead>
              <tr>
                <th scope="col">Description</th>
                <th scope="col" className="pi-num">
                  Qty
                </th>
                <th scope="col" className="pi-num">
                  Price
                </th>
                <th scope="col" className="pi-num">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              {invoice.lines.map((line, index) => (
                <tr key={index}>
                  <td>{line.description}</td>
                  <td className="pi-num">{line.quantity}</td>
                  <td className="pi-num">
                    {formatCents(line.unitCents, invoice.currency)}
                  </td>
                  <td className="pi-num">
                    {formatCents(
                      line.unitCents * line.quantity,
                      invoice.currency,
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <dl className="pi-totals">
            {invoice.taxCents > 0 && (
              <>
                <div>
                  <dt>Subtotal</dt>
                  <dd>{formatCents(invoice.subtotalCents, invoice.currency)}</dd>
                </div>
                <div>
                  <dt>
                    {invoice.taxLabel || "Tax"} ({invoice.taxRateBp / 100}%)
                  </dt>
                  <dd>{formatCents(invoice.taxCents, invoice.currency)}</dd>
                </div>
              </>
            )}
            <div className="pi-total">
              <dt>{paid ? "Paid" : "Total due"}</dt>
              <dd>{formatCents(invoice.totalCents, invoice.currency)}</dd>
            </div>
          </dl>

          {!paid && invoice.paymentDetails && (
            <section className="pi-pay">
              <h2>How to pay</h2>
              <p>{invoice.paymentDetails}</p>
              <p className="pi-pay-note">
                Please include {invoice.number} as the payment reference.
              </p>
            </section>
          )}
          {invoice.notes && <p className="pi-notes">{invoice.notes}</p>}
        </article>
      </main>
      {brand.showBadge && (
        <footer className="pp-footer pi-footer">
          <Link to="/?ref=invoice">
            Sent with <strong>danto</strong>
          </Link>
        </footer>
      )}
    </div>
  );
}

/** The project's invoices, listed in the portal. */
export function InvoicesRecord({
  token,
  invoices,
}: {
  token: string;
  invoices: Array<{
    id: string;
    number: string;
    status: string;
    currency: string;
    totalCents: number;
    dueDate: string | null;
    paidAt: string | null;
  }>;
}) {
  if (!invoices.length) return null;
  return (
    <section className="pp-extras" aria-labelledby="pp-invoices-title">
      <div className="pp-work-head">
        <h2 id="pp-invoices-title">Invoices</h2>
      </div>
      <ul className="pp-review-list">
        {invoices.map((invoice) => {
          const paid = invoice.status === "paid";
          const overdue =
            !paid &&
            invoice.dueDate &&
            new Date(invoice.dueDate).getTime() < Date.now() - 86_400_000;
          return (
            <li key={invoice.id} className="pp-review-item">
              <div className="pp-review-text">
                <h3>
                  <Link
                    className="pp-title-button"
                    to={`/p/${token}/invoice/${invoice.id}`}
                  >
                    {invoice.number}
                  </Link>
                </h3>
                <p className="pp-meta">
                  <span className="pp-price">
                    {formatCents(invoice.totalCents, invoice.currency)}
                  </span>
                  <span
                    className={`pp-status ${paid ? "is-approved" : overdue ? "is-changes_requested" : "is-pending"}`}
                  >
                    {paid ? "Paid" : overdue ? "Overdue" : "Unpaid"}
                  </span>
                  {!paid && invoice.dueDate && (
                    <span>Due {longDate(invoice.dueDate)}</span>
                  )}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
