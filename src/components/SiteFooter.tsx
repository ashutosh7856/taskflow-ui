import { Box, Container, IconButton, Typography } from "@mui/material";
import InstagramIcon from "@mui/icons-material/Instagram";
import LinkedInIcon from "@mui/icons-material/LinkedIn";
import XIcon from "@mui/icons-material/X";
import { SOCIALS } from "../content/socials";
import { SupportLink } from "./SupportLink";
import { Link } from "react-router-dom";
import { Brand } from "./Brand";

const ICONS = { X: XIcon, LinkedIn: LinkedInIcon, Instagram: InstagramIcon };

const columns: Array<{ title: string; links: Array<[string, string]> }> = [
  {
    title: "Product",
    links: [
      ["How it works", "/#how"],
      ["Features", "/#features"],
      ["Compare", "/#compare"],
      ["Pricing", "/pricing"],
      ["FAQ", "/#faq"],
    ],
  },
  {
    title: "Resources",
    links: [
      ["All guides", "/guides"],
      [
        "Client update templates",
        "/guides/client-status-update-email-template",
      ],
      ["Client approval process", "/guides/client-approval-process"],
      [
        "Sharing boards with clients",
        "/guides/share-trello-board-with-clients",
      ],
    ],
  },
  {
    title: "Company",
    links: [
      ["About", "/about"],
      ["Contact", "/contact"],
      ["Security", "/security"],
      ["Sign in", "/login"],
      ["Create account", "/login?mode=register"],
    ],
  },
  {
    title: "Legal",
    links: [
      ["Privacy", "/privacy"],
      ["Terms", "/terms"],
      ["Refunds", "/refund-policy"],
      ["Cancellation", "/cancellation-policy"],
      ["Acceptable use", "/acceptable-use"],
      ["Cookies", "/cookies"],
    ],
  },
];

/** Site-wide footer for the landing page and every public page. */
export function SiteFooter() {
  return (
    <Box component="footer" className="site-footer">
      <Container maxWidth="xl">
        <Box className="site-footer-grid">
          <Box className="site-footer-brand">
            <Brand linked />
            <Typography
              color="text.secondary"
              fontSize={14}
              mt={1.5}
              maxWidth={300}
              lineHeight={1.6}
            >
              Priced extras, approvals and a project page your client can
              open, for freelancers and small studios.
            </Typography>
            <Typography
              fontSize={14}
              fontWeight={700}
              sx={{ mt: 2, "& a": { color: "var(--ink)" } }}
            >
              <SupportLink />
            </Typography>
            <Box className="site-footer-socials">
              {SOCIALS.map(({ name, url }) => {
                const Icon = ICONS[name];
                return (
                  <IconButton
                    key={name}
                    component="a"
                    href={url}
                    target="_blank"
                    rel="noopener"
                    aria-label={`Danto on ${name}`}
                    size="small"
                  >
                    <Icon fontSize="small" />
                  </IconButton>
                );
              })}
            </Box>
          </Box>
          {columns.map((column) => (
            <Box component="nav" key={column.title} aria-label={column.title}>
              <Typography fontSize={13} fontWeight={800} mb={1.5}>
                {column.title}
              </Typography>
              {column.links.map(([label, href]) =>
                href.startsWith("/#") ? (
                  <a key={href} href={href} className="site-footer-link">
                    {label}
                  </a>
                ) : (
                  <Link key={href} to={href} className="site-footer-link">
                    {label}
                  </Link>
                ),
              )}
            </Box>
          ))}
        </Box>
        <Typography className="site-footer-legal" color="text.secondary">
          © {new Date().getFullYear()} Danto. Payments are processed securely by
          Dodo Payments, our merchant of record.
        </Typography>
      </Container>
    </Box>
  );
}
