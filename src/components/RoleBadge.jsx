export default function RoleBadge({ role }) {
  const roles = {
    batter: { icon: "🏏", color: "#f97316", label: "Batter" },
    bowler: { icon: "⚾", color: "#3b82f6", label: "Bowler" },
    allrounder: { icon: "⭐", color: "#8b5cf6", label: "All-rounder" },
    wk: { icon: "🧤", color: "#16a34a", label: "Wicket Keeper" },
    captain: { icon: "C", color: "#dc2626", label: "Captain" },
  };

  const r = roles[role];
  if (!r) return null;

  return (
    <div title={r.label} style={{
      width: "32px",
      height: "32px",
      borderRadius: "50%",
      backgroundColor: r.color,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      color: "white",
      fontSize: role === "captain" ? "14px" : "16px",
      fontWeight: "700",
      flexShrink: 0,
      boxShadow: "0 2px 6px rgba(0,0,0,0.2)",
      cursor: "default",
    }}>
      {r.icon}
    </div>
  );
}