// Jueves de Satoshi — Gráficas (Chart.js)
// Lee el JSON de #jdsData, que arman year.php y la portada: locale, símbolo de moneda, series y textos.
// El color de acento se lee del CSS, así que cada instalación pinta con el suyo.
(function () {
  var el = document.getElementById('jdsData');
  if (!el || typeof Chart === 'undefined') return;
  var D;
  try { D = JSON.parse(el.textContent); } catch (e) { return; }
  var charts = [];

  function css(v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim(); }

  function theme() {
    return {
      text: css('--text'),
      soft: css('--text-soft'),
      border: css('--border'),
      accent: css('--accent') || '#F7931A',
      green: css('--green') || '#1FA858',
      red: css('--red') || '#D9483B'
    };
  }

  function num(v, dec) {
    return Number(v).toLocaleString(D.locale, { maximumFractionDigits: dec === undefined ? 0 : dec });
  }
  function money(v) { return D.symbol + num(v) + ' ' + D.currency; }
  function intFmt(v) { return num(v); }

  function baseOpts(t, yFmt) {
    return {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { labels: { color: t.text, usePointStyle: true, boxHeight: 7 } },
        tooltip: {
          backgroundColor: 'rgba(20,18,16,0.93)',
          titleColor: t.accent, bodyColor: '#fff', padding: 12, cornerRadius: 8,
          callbacks: {
            label: function (ctx) { return ' ' + ctx.dataset.label + ': ' + yFmt(ctx.parsed.y); },
            footer: function (items) {
              var i = items[0].dataIndex;
              return (D.urls && D.urls[i]) ? '🔗 ' + D.i18n.clickPost : '';
            }
          }
        }
      },
      onClick: function (evt, els) {
        if (els.length && D.urls && D.urls[els[0].index]) window.open(D.urls[els[0].index], '_blank', 'noopener');
      },
      scales: {
        x: { ticks: { color: t.soft, maxRotation: 45 }, grid: { color: 'transparent' } },
        y: { ticks: { color: t.soft, callback: function (v) { return yFmt(v); } }, grid: { color: t.border } }
      }
    };
  }

  /* ---------- Gráficas en el tiempo (v2.7.0) ----------
     Las gráficas de construcción llevan un punto por compra, parejo. Estas dos
     (después del cierre y todo el recorrido) cubren años, así que el eje X es
     proporcional al tiempo: un año cerrado ocupa su parte real del eje y se va
     compactando solo conforme pasan los años. Es un eje lineal con milisegundos,
     sin adaptador de fechas: la CSP no deja traer uno de un CDN. */

  var DAY = 86400000;
  function ts(d) { var p = d.split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function monthName(ms) { return (D.months || [])[new Date(ms).getUTCMonth() + 1] || ''; }
  function fullDate(ms) { var d = new Date(ms); return d.getUTCDate() + ' ' + monthName(ms) + ' ' + d.getUTCFullYear(); }

  // Marcas del eje: por día si el tramo es corto, por mes si es de meses, por año si es de años
  function timeTicks(min, max, maxTicks) {
    var days = (max - min) / DAY, out = [], d, step;
    if (days <= 75) {
      step = Math.max(1, Math.ceil(days / maxTicks / 7)) * 7 * DAY;
      for (d = min; d <= max; d += step) out.push(d);
      return { values: out, fmt: function (v) { return new Date(v).getUTCDate() + ' ' + monthName(v); } };
    }
    var a = new Date(min), y = a.getUTCFullYear(), m = a.getUTCMonth();
    var months = days / 30.44;
    step = Math.max(1, Math.ceil(months / maxTicks));
    if (step > 6) step = Math.ceil(step / 12) * 12;
    else if (step > 3) step = 6;
    if (step >= 12) { m = 0; }
    for (;; m += step) {
      d = Date.UTC(y, m, 1);
      if (d > max) break;
      if (d >= min) out.push(d);
    }
    return {
      values: out,
      fmt: step >= 12
        ? function (v) { return String(new Date(v).getUTCFullYear()); }
        : function (v) { return monthName(v) + ' ' + String(new Date(v).getUTCFullYear()).slice(2); }
    };
  }

  // Líneas verticales con etiqueta: el cierre de cada año
  var marksPlugin = {
    id: 'jdsMarks',
    afterDatasetsDraw: function (chart, args, opts) {
      var marks = (opts && opts.marks) || [];
      var x = chart.scales.x, area = chart.chartArea, c = chart.ctx;
      marks.forEach(function (mk, i) {
        if (mk.x < x.min || mk.x > x.max) return;
        var px = x.getPixelForValue(mk.x);
        c.save();
        c.strokeStyle = opts.color; c.lineWidth = 1; c.setLineDash([4, 4]);
        c.beginPath(); c.moveTo(px, area.top); c.lineTo(px, area.bottom); c.stroke();
        c.setLineDash([]);
        c.fillStyle = opts.color; c.font = '600 11px ' + (Chart.defaults.font.family || 'sans-serif');
        var w = c.measureText(mk.label).width;
        var left = px - w - 6 >= area.left; // a la izquierda de la línea si cabe
        c.textAlign = left ? 'right' : 'left'; c.textBaseline = 'top';
        c.fillText(mk.label, left ? px - 6 : px + 6, area.top + 2 + (i % 2) * 14);
        c.restore();
      });
    }
  };

  function timeOpts(t, yFmt, min, max, canvas) {
    var tk = timeTicks(min, max, (canvas.parentNode.clientWidth || 600) < 520 ? 4 : 8);
    return {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      layout: { padding: { right: 10 } },
      plugins: {
        legend: { labels: { color: t.text, usePointStyle: true, boxHeight: 7 } },
        tooltip: {
          backgroundColor: 'rgba(20,18,16,0.93)',
          titleColor: t.accent, bodyColor: '#fff', footerColor: '#fff', padding: 12, cornerRadius: 8,
          callbacks: {
            label: function (ctx) { return ' ' + ctx.dataset.label + ': ' + yFmt(ctx.parsed.y); }
          }
        },
        jdsMarks: { marks: [], color: t.soft }
      },
      scales: {
        x: {
          type: 'linear', min: min, max: max,
          grid: { color: 'transparent' },
          ticks: { color: t.soft, maxRotation: 0, autoSkip: false, callback: function (v) { return tk.fmt(v); } },
          afterBuildTicks: function (axis) { axis.ticks = tk.values.map(function (v) { return { value: v }; }); }
        },
        y: { ticks: { color: t.soft, callback: function (v) { return yFmt(v); } }, grid: { color: t.border } }
      }
    };
  }

  function pctLine(val, inv) {
    if (!inv) return '';
    var pnl = val - inv, pct = pnl / inv * 100;
    return (pnl >= 0 ? '+' : '−') + Math.abs(pct).toFixed(2) + '% (' + (pnl >= 0 ? '+' : '−') + money(Math.abs(pnl)) + ')';
  }

  /* Un tono por año, todos del color de acento de la instalación: cambia la
     luminosidad, que es lo que también distingue quien no ve bien los colores.
     La secuencia es fija y va con el año (el 1.º, el 2.º…), no con cuántos haya:
     agregar un año no repinta los anteriores. Los cuatro pasos están revisados
     con el acento del maestro: franjas vecinas con ΔE ≥ 16 también en
     deuteranopía y protanopía. A partir del quinto año los tonos se repiten;
     nunca quedan iguales dos franjas vecinas, y la leyenda, el orden de la pila
     y la tabla de datos dicen cuál es cuál. */
  function hexToHsl(hex) {
    hex = hex.replace('#', '');
    if (hex.length === 3) hex = hex.replace(/(.)/g, '$1$1');
    var r = parseInt(hex.substr(0, 2), 16) / 255, g = parseInt(hex.substr(2, 2), 16) / 255, b = parseInt(hex.substr(4, 2), 16) / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), h = 0, s = 0, l = (mx + mn) / 2, d = mx - mn;
    if (d) {
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h *= 60;
    }
    return [h, s * 100, l * 100];
  }
  var YEAR_STEPS = [0, -17, 11, -24];
  function yearColor(accent, i) {
    var hsl = /^#[0-9a-f]{3,6}$/i.test(accent) ? hexToHsl(accent) : [33, 93, 54];
    var l = Math.max(22, Math.min(80, hsl[2] + YEAR_STEPS[i % YEAR_STEPS.length]));
    return 'hsl(' + hsl[0].toFixed(0) + ',' + hsl[1].toFixed(0) + '%,' + l.toFixed(0) + '%)';
  }

  function grad(ctx, color, h) {
    var g = ctx.createLinearGradient(0, 0, 0, h || 340);
    g.addColorStop(0, color + '55');
    g.addColorStop(1, color + '00');
    return g;
  }

  function build() {
    charts.forEach(function (c) { c.destroy(); });
    charts = [];
    var t = theme();

    // 1) Inversión vs Valor — el valor de cada fecha usa el precio de BTC de ESA fecha
    var el1 = document.getElementById('chartInvValor');
    if (el1 && D.inversion && D.inversion.length) {
      var ctx1 = el1.getContext('2d');
      var opts1 = baseOpts(t, money);
      opts1.plugins.tooltip.callbacks.afterBody = function (items) {
        var i = items[0].dataIndex;
        var inv = D.inversion[i], val = D.valor[i];
        if (!inv) return '';
        var pnl = val - inv, pct = pnl / inv * 100;
        return (pnl >= 0 ? '😎 +' : '😱 ') + pct.toFixed(2) + '% (' + (pnl >= 0 ? '+' : '−') + money(Math.abs(pnl)) + ')';
      };
      charts.push(new Chart(ctx1, {
        type: 'line',
        data: {
          labels: D.labels,
          datasets: [
            {
              label: D.i18n.inv, data: D.inversion,
              borderColor: t.soft, backgroundColor: 'transparent',
              borderWidth: 2, borderDash: [6, 4], pointRadius: 2, tension: 0.25
            },
            {
              label: D.i18n.val, data: D.valor,
              borderColor: t.accent, backgroundColor: grad(ctx1, t.accent),
              borderWidth: 3, fill: true, pointRadius: 3, pointHoverRadius: 6, tension: 0.25
            }
          ]
        },
        options: opts1
      }));
    }

    // 2) Precio de BTC en cada compra
    var el2 = document.getElementById('chartPrecio');
    if (el2 && D.precioBtc && D.precioBtc.length) {
      var ctx2 = el2.getContext('2d');
      charts.push(new Chart(ctx2, {
        type: 'line',
        data: {
          labels: D.labels,
          datasets: [{
            label: D.i18n.price, data: D.precioBtc,
            borderColor: t.accent, backgroundColor: grad(ctx2, t.accent, 260),
            borderWidth: 3, fill: true, pointRadius: 3, pointHoverRadius: 6, tension: 0.3
          }]
        },
        options: baseOpts(t, money)
      }));
    }

    // 2b) Tipo de cambio registrado en cada compra (los sitios en USD no la tienen)
    var el5 = document.getElementById('chartTC');
    if (el5 && D.tipoCambio && D.tipoCambio.length) {
      var ctx5 = el5.getContext('2d');
      // 18.42 MXN se lee con 2 decimales; 0.9213 EUR necesita 4
      var fx = function (v) { return num(v, Math.abs(v) >= 10 ? 2 : 4); };
      var opts5 = baseOpts(t, fx);
      opts5.plugins.legend.display = false;
      opts5.plugins.tooltip.callbacks.label = function (ctx) {
        return ' 1 USD = ' + fx(ctx.parsed.y) + ' ' + D.currency;
      };
      charts.push(new Chart(ctx5, {
        type: 'line',
        data: {
          labels: D.labels,
          datasets: [{
            label: D.i18n.fx, data: D.tipoCambio,
            borderColor: t.text, backgroundColor: grad(ctx5, t.text, 260),
            borderWidth: 2.5, fill: true, pointRadius: 3, pointHoverRadius: 6, tension: 0.3
          }]
        },
        options: opts5
      }));
    }

    // 1b) De dónde viene el rendimiento: Bitcoin en dólares vs. el dólar contra la moneda local
    var el6 = document.getElementById('chartEfectos');
    if (el6 && D.efectoBtc && D.efectoBtc.length) {
      var signed = function (v) { return v === 0 ? money(0) : (v < 0 ? '−' : '+') + money(Math.abs(v)); };
      charts.push(new Chart(el6.getContext('2d'), {
        type: 'line',
        data: {
          labels: D.labels,
          datasets: [
            {
              label: D.i18n.splitBtc, data: D.efectoBtc,
              borderColor: t.accent, backgroundColor: 'transparent',
              borderWidth: 3, pointRadius: 2, pointHoverRadius: 6, tension: 0.25
            },
            {
              label: D.i18n.splitFx, data: D.efectoFx,
              borderColor: t.text, backgroundColor: 'transparent',
              borderWidth: 2.5, pointRadius: 2, pointHoverRadius: 6, tension: 0.25
            },
            {
              label: D.i18n.splitTot,
              data: D.efectoBtc.map(function (v, i) { return v + D.efectoFx[i]; }),
              borderColor: t.soft, backgroundColor: 'transparent',
              borderWidth: 2, borderDash: [6, 4], pointRadius: 0, tension: 0.25
            }
          ]
        },
        options: baseOpts(t, signed)
      }));
    }

    // 3) Sats por compra: cuando el precio baja, el mismo monto compra más
    var el3 = document.getElementById('chartSats');
    if (el3 && D.sats && D.sats.length) {
      var opts3 = baseOpts(t, intFmt);
      opts3.plugins.legend.display = false;
      charts.push(new Chart(el3.getContext('2d'), {
        type: 'bar',
        data: {
          labels: D.labels,
          datasets: [{
            label: D.i18n.sats, data: D.sats,
            backgroundColor: D.sats.map(function (v) {
              var max = Math.max.apply(null, D.sats);
              return v === max ? t.green : t.accent;
            }),
            borderRadius: 4
          }]
        },
        options: opts3
      }));
    }

    // 4) Sats acumulados
    var el4 = document.getElementById('chartSatsAcum');
    if (el4 && D.satsAcum && D.satsAcum.length) {
      var ctx4 = el4.getContext('2d');
      var opts4 = baseOpts(t, intFmt);
      opts4.plugins.legend.display = false;
      charts.push(new Chart(ctx4, {
        type: 'line',
        data: {
          labels: D.labels,
          datasets: [{
            label: D.i18n.satsAcum, data: D.satsAcum,
            borderColor: t.green, backgroundColor: grad(ctx4, t.green, 260),
            borderWidth: 3, fill: true, pointRadius: 2, tension: 0.2
          }]
        },
        options: opts4
      }));
    }

    // 5) Después del cierre: lo aportado ya no cambia y el valor sigue moviéndose
    var el7 = document.getElementById('chartDespues');
    if (el7 && D.after && D.after.pts.length >= 2) {
      var ctx7 = el7.getContext('2d');
      var pts = D.after.pts.map(function (p) { return { x: ts(p[0]), y: p[1], hoy: !!p[2] }; });
      var opts7 = timeOpts(t, money, pts[0].x, pts[pts.length - 1].x, el7);
      opts7.plugins.tooltip.callbacks.title = function (items) {
        var p = pts[items[0].dataIndex];
        return p.hoy ? D.i18n.today + ' · ' + fullDate(p.x) : fullDate(p.x);
      };
      opts7.plugins.tooltip.callbacks.afterBody = function (items) {
        return pctLine(pts[items[0].dataIndex].y, D.after.inv);
      };
      opts7.plugins.jdsMarks.marks = [{ x: pts[0].x, label: D.i18n.closeMark }];
      charts.push(new Chart(ctx7, {
        type: 'line',
        data: {
          datasets: [
            {
              label: D.i18n.contrib, data: pts.map(function (p) { return { x: p.x, y: D.after.inv }; }),
              borderColor: t.soft, backgroundColor: 'transparent',
              borderWidth: 2, borderDash: [6, 4], pointRadius: 0, pointHoverRadius: 4
            },
            {
              label: D.i18n.val, data: pts,
              borderColor: t.accent, backgroundColor: grad(ctx7, t.accent),
              // «monotone»: curva suave que no se pasa de los datos cuando hay meses sin puntos
              borderWidth: 2.5, fill: true, cubicInterpolationMode: 'monotone',
              pointRadius: pts.length > 40 ? 0 : 3, pointHoverRadius: 6
            }
          ]
        },
        options: opts7,
        plugins: [marksPlugin]
      }));
    }

    // 6) Todo el recorrido (portada): una franja por año, apiladas, y lo aportado
    var el8 = document.getElementById('chartRecorrido');
    if (el8 && D.journey && D.journey.dates.length >= 2) {
      var J = D.journey;
      var xs = J.dates.map(ts);
      // El color real de la tarjeta: hay skins con tarjetas transparentes sobre el fondo
      var cardEl = el8.closest ? el8.closest('.chart-card') : null;
      var surface = cardEl ? getComputedStyle(cardEl).backgroundColor : '';
      if (!surface || surface === 'transparent' || /rgba\(0, 0, 0, 0\)/.test(surface)) surface = css('--bg') || '#fff';
      var opts8 = timeOpts(t, money, xs[0], xs[xs.length - 1], el8);
      opts8.scales.y.stacked = true;
      opts8.scales.y.beginAtZero = true;
      opts8.plugins.tooltip.callbacks.title = function (items) {
        var i = items[0].dataIndex;
        return (J.hoy && i === xs.length - 1) ? D.i18n.today + ' · ' + fullDate(xs[i]) : fullDate(xs[i]);
      };
      opts8.plugins.tooltip.filter = function (item) { return item.parsed.y !== 0 || item.dataset.stack === 'inv'; };
      opts8.plugins.tooltip.callbacks.afterBody = function (items) {
        var i = items[0].dataIndex, tot = 0;
        J.years.forEach(function (y) { tot += y.values[i]; });
        return [D.i18n.total + ': ' + money(tot), pctLine(tot, J.inv[i])];
      };
      // En pantallas angostas las etiquetas completas se enciman: ahí va solo el año
      var narrow = (el8.parentNode.clientWidth || 600) < 520;
      opts8.plugins.jdsMarks.marks = J.closes.map(function (c) { return { x: ts(c.fecha), label: narrow ? c.short : c.label }; });
      var sets = J.years.map(function (y, i) {
        var col = yearColor(t.accent, i);
        return {
          label: String(y.year), stack: 'valor',
          data: y.values.map(function (v, k) { return { x: xs[k], y: v }; }),
          // El borde del color de la tarjeta deja 2px de aire entre una franja y la de arriba
          backgroundColor: col, borderColor: surface, borderWidth: 2,
          fill: i === 0 ? 'origin' : '-1', cubicInterpolationMode: 'monotone', pointRadius: 0, pointHoverRadius: 4,
          pointBackgroundColor: col, order: 1
        };
      });
      sets.push({
        label: D.i18n.contrib, stack: 'inv',
        data: J.inv.map(function (v, k) { return { x: xs[k], y: v }; }),
        borderColor: t.text, backgroundColor: 'transparent',
        borderWidth: 2, borderDash: [6, 4], fill: false, pointRadius: 0, pointHoverRadius: 4, tension: 0,
        order: 0 // encima de las franjas: si no, el valor la tapa cuando va arriba de lo aportado
      });
      charts.push(new Chart(el8.getContext('2d'), {
        type: 'line', data: { datasets: sets }, options: opts8, plugins: [marksPlugin]
      }));
    }
  }

  build();
  // El toggle de tema vuelve a pintar: los colores vienen del CSS
  window.jdsRetheme = build;
})();
