import React from 'react';

export default function SVGLightweightChart({ data = [], title, xKey, yKeys = [] }) {
  // Finds the maximum value in data to scale the chart appropriately
  let maxVal = 100;
  data.forEach(item => {
    yKeys.forEach(key => {
      const val = Number(item[key]) || 0;
      if (val > maxVal) maxVal = val;
    });
  });

  // Chart Dimensions
  const width = 600;
  const height = 280;
  const paddingLeft = 60;
  const paddingRight = 20;
  const paddingTop = 30;
  const paddingBottom = 40;

  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  const barWidth = data.length > 0 ? (chartWidth / data.length) * 0.5 : 0;
  const groupGap = data.length > 0 ? (chartWidth / data.length) : 0;

  // Grid Lines (Horizontal)
  const yTicks = 4;
  const gridLines = [];
  for (let i = 0; i <= yTicks; i++) {
    const ratio = i / yTicks;
    const y = paddingTop + chartHeight - ratio * chartHeight;
    const val = Math.round(ratio * maxVal);
    gridLines.push({ y, val });
  }

  return (
    <div className="chart-container">
      {title && <h3 style={{ marginBottom: '1rem', fontSize: '1.1rem', fontWeight: 600 }}>{title}</h3>}
      {data.length === 0 ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          No chart data available
        </div>
      ) : (
        <svg viewBox={`0 0 ${width} ${height}`} className="chart-svg" style={{ overflow: 'visible' }}>
          <defs>
            <linearGradient id="primaryGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.8" />
              <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0.2" />
            </linearGradient>
            <linearGradient id="successGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-success)" stopOpacity="0.8" />
              <stop offset="100%" stopColor="var(--color-success)" stopOpacity="0.2" />
            </linearGradient>
          </defs>

          {/* Grid lines & Y Axis labels */}
          {gridLines.map((tick, index) => (
            <g key={index}>
              <line 
                x1={paddingLeft} 
                y1={tick.y} 
                x2={width - paddingRight} 
                y2={tick.y} 
                stroke="var(--border-color)" 
                strokeWidth="1"
                strokeDasharray="4 4"
              />
              <text 
                x={paddingLeft - 10} 
                y={tick.y + 4} 
                textAnchor="end" 
                fill="var(--text-secondary)" 
                fontSize="11"
                fontWeight="500"
              >
                {tick.val.toLocaleString('en-IN', { style: 'decimal', maximumFractionDigits: 0 })}
              </text>
            </g>
          ))}

          {/* Bars */}
          {data.map((item, idx) => {
            const xBase = paddingLeft + idx * groupGap + (groupGap - yKeys.length * barWidth) / 2;
            
            return yKeys.map((key, kIdx) => {
              const val = Number(item[key]) || 0;
              const h = maxVal > 0 ? (val / maxVal) * chartHeight : 0;
              const y = paddingTop + chartHeight - h;
              const x = xBase + kIdx * barWidth;
              const grad = key.toLowerCase().includes('actual') || key.toLowerCase().includes('collected') ? 'url(#successGrad)' : 'url(#primaryGrad)';

              return (
                <g key={key}>
                  <rect
                    x={x}
                    y={y}
                    width={barWidth - 4}
                    height={Math.max(2, h)}
                    rx="4"
                    fill={grad}
                    style={{ transition: 'all 0.3s ease' }}
                  />
                  {/* Tooltip hint on hover */}
                  <title>{`${key}: ₹${val.toLocaleString('en-IN')}`}</title>
                </g>
              );
            });
          })}

          {/* X Axis Labels */}
          {data.map((item, idx) => {
            const x = paddingLeft + idx * groupGap + groupGap / 2;
            const y = paddingTop + chartHeight + 20;
            return (
              <text
                key={idx}
                x={x}
                y={y}
                textAnchor="middle"
                fill="var(--text-secondary)"
                fontSize="11"
                fontWeight="500"
              >
                {item[xKey]}
              </text>
            );
          })}
        </svg>
      )}

      {/* Chart Legend */}
      {yKeys.length > 1 && (
        <div style={{ display: 'flex', gap: '1.5rem', justifyContent: 'center', marginTop: '1rem', fontSize: '0.85rem' }}>
          {yKeys.map((key, idx) => {
            const color = key.toLowerCase().includes('actual') || key.toLowerCase().includes('collected') ? 'var(--color-success)' : 'var(--color-primary)';
            // Human readable legend names
            const cleanName = key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
            return (
              <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <div style={{ width: '12px', height: '12px', borderRadius: '3px', backgroundColor: color }} />
                <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>{cleanName}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
