import { ImageResponse } from "next/og";

// The preview card shown when the link is shared (LinkedIn, Slack, X, WhatsApp...).
// Rendered once at build time. ImageResponse supports a subset of CSS: flexbox, no grid,
// and every element with several children needs display: flex.
export const alt = "Daybrief: async daily standups for teams";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const TEAL = { 50: "#f0fdfa", 600: "#0d9488", 700: "#0f766e", 900: "#134e4a" };

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          padding: 72,
          color: "white",
          background: `radial-gradient(circle at 15% 10%, #2dd4bf 0%, transparent 55%), radial-gradient(circle at 90% 95%, #22d3ee 0%, transparent 50%), ${TEAL[700]}`,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 620 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 36, fontWeight: 600 }}>
            <Mark />
            Daybrief
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ fontSize: 68, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>Standups that don&apos;t need a meeting.</div>
            <div style={{ fontSize: 28, color: TEAL[50], opacity: 0.9 }}>Yesterday · Today · Blockers, async.</div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 24, marginLeft: "auto", justifyContent: "center" }}>
          <Card name="Priya Sharma" initials="PS" today="Finishing the CSV export for billing." blocker="Waiting on prod read access." rotate={-2} />
          <Card name="Jordan Lee" initials="JL" today="E2E tests, then the notifications revamp." rotate={1.5} />
        </div>
      </div>
    ),
    size,
  );
}

function Mark() {
  return (
    <div style={{ display: "flex", width: 56, height: 56, borderRadius: 14, background: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" }}>
      <svg width="32" height="32" viewBox="0 0 16 16">
        <rect x="3" y="3.5" width="10" height="2" rx="1" fill="white" />
        <rect x="3" y="7" width="7" height="2" rx="1" fill="white" opacity=".8" />
        <rect x="3" y="10.5" width="4" height="2" rx="1" fill="white" opacity=".6" />
      </svg>
    </div>
  );
}

function Card(props: { name: string; initials: string; today: string; blocker?: string; rotate: number }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: 400,
        padding: 24,
        borderRadius: 20,
        background: "white",
        color: "#18181b",
        boxShadow: `0 24px 48px ${TEAL[900]}80`,
        transform: `rotate(${props.rotate}deg)`,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 22, fontWeight: 600 }}>
        <div style={{ display: "flex", width: 36, height: 36, borderRadius: 18, background: "#ccfbf1", color: TEAL[700], fontSize: 15, alignItems: "center", justifyContent: "center" }}>
          {props.initials}
        </div>
        {props.name}
      </div>
      <div style={{ display: "flex", marginTop: 16, fontSize: 14, fontWeight: 700, letterSpacing: 1.5, color: "#a1a1aa" }}>TODAY</div>
      <div style={{ display: "flex", marginTop: 4, fontSize: 21, color: "#3f3f46" }}>{props.today}</div>
      {props.blocker && (
        <div style={{ display: "flex", marginTop: 16, padding: "10px 14px", borderRadius: 10, background: "#fffbeb", color: "#92400e", fontSize: 18 }}>
          ⚠ {props.blocker}
        </div>
      )}
    </div>
  );
}
