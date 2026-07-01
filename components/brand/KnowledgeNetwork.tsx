type KnowledgeNetworkProps = {
  mastered: number;
  growing: number;
  gaps: number;
  percent: number;
};

const clusters = [
  { x: 78, y: 66, color: "var(--hebbian-green)", state: "mastered" },
  { x: 202, y: 126, color: "var(--hebbian-green)", state: "mastered" },
  { x: 318, y: 54, color: "var(--hebbian-yellow)", state: "growing" },
  { x: 418, y: 132, color: "var(--hebbian-yellow)", state: "growing" },
  { x: 500, y: 68, color: "var(--hebbian-dormant)", state: "gap" },
  { x: 160, y: 202, color: "var(--hebbian-dormant)", state: "gap" },
];

const edges = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [1, 5],
] as const;

export function KnowledgeNetwork({
  mastered,
  growing,
  gaps,
  percent,
}: KnowledgeNetworkProps) {
  return (
    <section className="knowledge-network" aria-label="نقشه شبکه دانش">
      <div className="knowledge-network__summary">
        <div>
          <strong>{percent}%</strong>
          <span>شبکه فعال‌شده</span>
        </div>
        <dl>
          <div>
            <dt style={{ color: "var(--hebbian-green)" }}>{mastered}</dt>
            <dd>تسلط</dd>
          </div>
          <div>
            <dt style={{ color: "var(--hebbian-yellow)" }}>{growing}</dt>
            <dd>در حال رشد</dd>
          </div>
          <div>
            <dt style={{ color: "var(--hebbian-dormant)" }}>{gaps}</dt>
            <dd>شکاف</dd>
          </div>
        </dl>
      </div>

      <svg
        viewBox="0 0 580 250"
        role="img"
        aria-label="خوشه‌های نورونی تسلط، یادگیری و شکاف دانش"
        className="knowledge-network__map"
      >
        {edges.map(([from, to]) => {
          const a = clusters[from];
          const b = clusters[to];
          const active = a.state !== "gap" && b.state !== "gap";

          return (
            <line
              key={`${from}-${to}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              className={active ? "network-edge network-edge--active" : "network-edge"}
            />
          );
        })}

        {clusters.map((cluster, index) => (
          <g key={`${cluster.x}-${cluster.y}`} className={`network-node network-node--${cluster.state}`}>
            {[0, 1, 2, 3, 4].map((branch) => {
              const angle = (Math.PI * 2 * branch) / 5 + index * 0.31;
              const x2 = cluster.x + Math.cos(angle) * 25;
              const y2 = cluster.y + Math.sin(angle) * 25;

              return (
                <line
                  key={branch}
                  x1={cluster.x}
                  y1={cluster.y}
                  x2={x2}
                  y2={y2}
                  stroke={cluster.color}
                />
              );
            })}
            <circle cx={cluster.x} cy={cluster.y} r="10" fill={cluster.color} />
            <circle cx={cluster.x} cy={cluster.y} r="3.5" fill="#ffffff" />
          </g>
        ))}
      </svg>

      <div className="knowledge-network__legend" aria-label="راهنمای نقشه">
        <span><i className="legend-dot legend-dot--mastered" />تسلط‌یافته</span>
        <span><i className="legend-dot legend-dot--growing" />در حال یادگیری</span>
        <span><i className="legend-dot legend-dot--gap" />شکاف دانش</span>
      </div>
    </section>
  );
}
