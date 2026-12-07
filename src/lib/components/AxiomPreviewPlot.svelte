<script lang="ts">
  let { blend }: { blend: number } = $props();

  const clipId = $props.id();
  const xTicks = [-2, -1, 0, 1, 2, 3, 4, 5, 6];
  const yTicks = [-3, -2, -1, 0, 1, 2, 3, 4, 5, 6];
  const left = 29;
  const right = 285;
  const top = 12;
  const bottom = 192;

  function plotX(value: number) {
    return left + (value + 2) * 32;
  }

  function plotY(value: number) {
    return bottom - (value + 3) * 20;
  }

  // Both equations have their vertex at x = 2. Interpolate curvature and vertex height.
  const curvature = $derived(1 - 2 * blend);
  const height = $derived(-1 + 4 * blend);
  const edgeY = $derived(plotY(height + 16 * curvature));
  const controlY = $derived(plotY(height - 16 * curvature));
  const vertexX = plotX(2);
  const vertexY = $derived(plotY(height));
  const axisY = plotY(0);
  const axisX = plotX(0);
</script>

<svg viewBox="0 0 309 208" aria-hidden="true">
  <defs>
    <clipPath id={clipId}>
      <rect x={left} y={top} width={right - left} height={bottom - top} />
    </clipPath>
  </defs>

  <g class="grid">
    {#each xTicks as value (value)}
      <line x1={plotX(value)} y1={top} x2={plotX(value)} y2={bottom} />
    {/each}
    {#each yTicks as value (value)}
      <line x1={left} y1={plotY(value)} x2={right} y2={plotY(value)} />
    {/each}
  </g>

  <g class="axes">
    <line x1={left} y1={axisY} x2={right + 4} y2={axisY} />
    <line x1={axisX} y1={top - 4} x2={axisX} y2={bottom} />
  </g>

  {#each xTicks.filter((value) => value !== 0) as value (value)}
    <text x={plotX(value)} y={axisY + 12} text-anchor="middle">{value}</text>
  {/each}
  {#each yTicks.filter((value) => value !== 0) as value (value)}
    <text x={axisX - 5} y={plotY(value) + 3} text-anchor="end">{value}</text>
  {/each}
  <text x={right + 10} y={axisY + 3}>x</text>
  <text x={axisX + 5} y={top - 4}>y</text>

  <g clip-path={`url(#${clipId})`}>
    <line class="guide" x1={vertexX} y1={axisY} x2={vertexX} y2={vertexY} />
    <path class="parabola" d={`M ${left} ${edgeY} Q ${vertexX} ${controlY} ${right} ${edgeY}`} />
    <circle cx={vertexX} cy={vertexY} r="4" />
  </g>
</svg>

<style>
  svg {
    display: block;
    width: 100%;
  }

  .grid {
    stroke: #eae7f4;
  }

  .axes {
    stroke: #9e98b5;
  }

  text {
    fill: #605a79;
    font-size: 10px;
    font-variant-numeric: tabular-nums;
    paint-order: stroke;
    stroke: white;
    stroke-width: 2px;
  }

  .parabola {
    fill: none;
    stroke: #6249d9;
    stroke-width: 3;
    stroke-linecap: round;
  }

  .guide {
    stroke: #8e7ae3;
    stroke-dasharray: 3 3;
  }

  circle {
    fill: #6249d9;
    stroke: white;
    stroke-width: 1.25;
  }

  @container (max-width: 420px) {
    text {
      font-size: 12px;
    }
  }
</style>
