import { useEffect, useRef, useState } from 'react';
import * as echarts from 'echarts/core';
import { LineChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import { SVGRenderer } from 'echarts/renderers';

echarts.use([LineChart, GridComponent, TooltipComponent, SVGRenderer]);
const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const samples = {
  Instagram: [1200, 1800, 1500, 2700, 2400, 3300, 4100],
  YouTube: [800, 1300, 1100, 2000, 1700, 2600, 3200],
};

export default function AudiencePreview() {
  const element = useRef(null);
  const instance = useRef(null);
  const [platform, setPlatform] = useState('Instagram');
  const values = samples[platform];
  const total = values.reduce((sum, value) => sum + value, 0);

  useEffect(() => {
    const chart = echarts.init(element.current, null, { renderer: 'svg' });
    instance.current = chart;
    const resize = new ResizeObserver(() => chart.resize());
    resize.observe(element.current);
    return () => { resize.disconnect(); chart.dispose(); instance.current = null; };
  }, []);
  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => instance.current?.setOption({
      animation: !preference.matches,
      animationDuration: 450, animationDurationUpdate: 250,
      color: ['#69445a'],
      grid: { left: 38, right: 16, top: 16, bottom: 28 },
      tooltip: { trigger: 'axis', renderMode: 'richText', valueFormatter: value => value.toLocaleString() + ' views' },
      xAxis: { type: 'category', data: days, boundaryGap: false, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: '#645e63', fontSize: 12, margin: 12 } },
      yAxis: { type: 'value', min: 0, max: 5000, interval: 2500, axisLabel: { color: '#645e63', fontSize: 12, formatter: value => value === 0 ? '0' : value / 1000 + 'k' }, splitLine: { lineStyle: { color: '#eee9ec' } } },
      series: [{ type: 'line', data: samples[platform], smooth: .3, symbol: 'circle', symbolSize: 7, showSymbol: false, lineStyle: { width: 3 }, areaStyle: { color: '#f1e9ee', opacity: 1 } }],
    });
    update();
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, [platform]);

  return <div className="ob-dashboard" data-ui>
    <div className="ob-preview-top"><span>OgisBack / Creator insights</span><span>Sample data</span></div>
    <div className="ob-preview-heading"><h3>See the bigger picture.</h3><span>Last 7 days</span></div>
    <div className="ob-platforms" role="group" aria-label="Preview platform">
      {Object.keys(samples).map(name => <button key={name} type="button" aria-pressed={name === platform} onClick={() => setPlatform(name)}>{name}</button>)}
    </div>
    <div className="ob-preview-stat" aria-live="polite"><strong>{total.toLocaleString()}</strong><span>Sample {platform} views</span></div>
    <div ref={element} className="ob-chart" role="img" aria-label={platform + ' sample views by day. Full values are available in View sample data below.'} />
    <details className="ob-chart-data"><summary>View sample data</summary>
      <table><caption>{platform} sample views — last 7 days</caption><thead><tr><th scope="col">Day</th><th scope="col">Views</th></tr></thead><tbody>{days.map((day, index) => <tr key={day}><th scope="row">{day}</th><td>{values[index].toLocaleString()}</td></tr>)}</tbody></table>
    </details>
  </div>;
}
