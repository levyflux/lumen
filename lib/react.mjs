import {createElement, forwardRef, useEffect, useImperativeHandle, useRef, useState} from 'react';
import {createChartBinding} from './binding.mjs';

export const LumenChart = forwardRef(function LumenChart(props, ref) {
  const {data, title, trades, theme, options, height = 480, onReady, className, style} = props;
  const container = useRef(null);
  const binding = useRef(null);
  const onReadyRef = useRef(onReady);
  const [chart, setChart] = useState(null);
  onReadyRef.current = onReady;
  useImperativeHandle(ref, () => chart, [chart]);

  useEffect(() => {
    const instance = createChartBinding(container.current, {data, title, trades, theme, options, height});
    let live = true;
    binding.current = instance;
    setChart(instance.chart);
    instance.chart.ready.then(ready => { if (live) onReadyRef.current?.(ready); }, () => {});
    return () => {
      live = false;
      binding.current = null;
      instance.destroy();
    };
    // Options and height are read at mount. Change the component key to remount with new ones.
  }, []);

  useEffect(() => {
    binding.current?.update({data, title, trades, theme});
  }, [data, title, trades, theme]);

  return createElement('div', {ref: container, className, style});
});
