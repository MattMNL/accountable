/* Small SVG line and column charts for the mockups. The app itself will use Recharts.
   Specs from the dataviz rules: 2 px lines, columns at most 24 px wide with 4 px rounded ends,
   hairline solid grid lines, a hover and focus tooltip on every point, no legend for one series. */
(function () {
  const { esc } = window.MOCK;

  function niceStep(raw) {
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const n = raw / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
  }

  function scale(max, count, integer) {
    let step = niceStep(max / count);
    if (integer) step = Math.max(1, Math.round(step));
    const top = Math.ceil(max / step) * step;
    const ticks = [];
    for (let v = 0; v <= top + 1e-9; v += step) ticks.push(v);
    return { top, ticks };
  }

  function frame(el, o) {
    const W = Math.max(el.clientWidth, 240);
    const H = o.height || 220;
    const pad = { l: o.padLeft ?? 48, r: o.padRight ?? 12, t: o.padTop ?? 16, b: 28 };
    const iw = W - pad.l - pad.r;
    const ih = H - pad.t - pad.b;
    const n = o.data.length;
    const val = o.value || (p => p.value);
    const { top, ticks } = scale(Math.max(...o.data.map(val)), o.tickCount || 4, o.integer);
    const bw = iw / n;
    const x = i => pad.l + bw * (i + 0.5);
    const y = v => pad.t + ih - (v / top) * ih;
    let s = `<svg class="chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="group" aria-label="${esc(o.label)}">`;
    ticks.forEach(t => {
      s += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(t)}" y2="${y(t)}" stroke="${o.grid}" stroke-width="1" shape-rendering="crispEdges"/>`;
      if (o.yAxis !== false) s += `<text class="tick" x="${pad.l - 8}" y="${y(t) + 4}" text-anchor="end">${o.fmtTick(t)}</text>`;
    });
    o.data.forEach((p, i) => {
      s += `<text class="tick" x="${x(i)}" y="${H - 8}" text-anchor="middle">${p.label}</text>`;
    });
    return { W, H, pad, iw, ih, n, bw, x, y, val, s };
  }

  function lineChart(el, o) {
    const f = frame(el, o);
    const { pad, ih, n, bw, x, y, val } = f;
    let s = f.s;
    const pts = o.data.map((p, i) => [x(i), y(val(p))]);
    const path = 'M' + pts.map(p => p.map(v => v.toFixed(1)).join(',')).join('L');
    if (o.wash) {
      s += `<path d="${path}L${pts[n - 1][0]},${y(0)}L${pts[0][0]},${y(0)}Z" fill="${o.color}" opacity="${o.washOpacity || 0.1}"/>`;
    }
    s += `<path d="${path}" fill="none" stroke="${o.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    o.data.forEach((p, i) => {
      const [px, py] = pts[i];
      const visible = o.dots === 'all' || (o.dots === 'end' && i === n - 1);
      s += `<g class="pt" tabindex="0" data-tip="${esc(o.tip(p))}" aria-label="${esc(o.tip(p))}">`;
      s += `<rect class="hit" x="${pad.l + bw * i + 1}" y="${pad.t}" width="${bw - 2}" height="${ih}" rx="4" fill="transparent"/>`;
      s += `<line class="xh" x1="${px}" x2="${px}" y1="${pad.t}" y2="${y(0)}" stroke="${o.crosshair}" stroke-width="1"/>`;
      s += `<circle class="anchor ${visible ? '' : 'hov'}" cx="${px}" cy="${py}" r="4.5" fill="${o.color}" stroke="${o.ring}" stroke-width="2"/>`;
      s += '</g>';
    });
    (o.labels || []).forEach(i => {
      const [px, py] = pts[i];
      const last = i === n - 1;
      s += `<text class="endlabel" x="${last ? px + 10 : px}" y="${last ? py + 4 : py - 12}" text-anchor="${last ? 'start' : 'middle'}">${o.fmtLabel(o.data[i])}</text>`;
    });
    el.innerHTML = s + '</svg>';
  }

  function roundedTop(x, y, w, h, r) {
    r = Math.min(r, h, w / 2);
    return `M${x},${y + h}V${y + r}A${r},${r} 0 0 1 ${x + r},${y}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${y + r}V${y + h}Z`;
  }

  function barChart(el, o) {
    const f = frame(el, o);
    const { pad, ih, bw, x, y, val } = f;
    let s = f.s;
    const w = Math.min(o.maxBar || 24, bw * 0.62);
    o.data.forEach((p, i) => {
      const top = y(val(p));
      const color = o.colorFor ? o.colorFor(p, i) : o.color;
      s += `<g class="bar" tabindex="0" data-tip="${esc(o.tip(p))}" aria-label="${esc(o.tip(p))}">`;
      s += `<rect class="hit" x="${pad.l + bw * i + 1}" y="${pad.t}" width="${bw - 2}" height="${ih}" rx="4" fill="transparent"/>`;
      s += `<path class="anchor" d="${roundedTop(x(i) - w / 2, top, w, y(0) - top, 4)}" fill="${color}"/>`;
      if ((o.labels || []).includes(i)) {
        s += `<text class="endlabel" x="${x(i)}" y="${top - 6}" text-anchor="middle">${o.fmtLabel(p)}</text>`;
      }
      s += '</g>';
    });
    el.innerHTML = s + '</svg>';
  }

  window.Charts = { lineChart, barChart };
})();
