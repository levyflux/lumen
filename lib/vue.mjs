import {defineComponent, h, onBeforeUnmount, onMounted, ref, shallowRef, toRaw, watch} from 'vue';
import {createChartBinding} from './binding.mjs';

// Vue props are reactive proxies; the chart receives the raw arrays and objects.
const raw = props => ({data: toRaw(props.data), title: props.title, trades: toRaw(props.trades), theme: props.theme});

export const LumenChart = defineComponent({
  name: 'LumenChart',
  props: {
    data: Array,
    title: String,
    trades: Array,
    theme: String,
    options: Object,
    height: {type: [Number, String], default: 480}
  },
  emits: ['ready'],
  setup(props, {emit, expose}) {
    const container = ref(null);
    const chart = shallowRef(null);
    let binding = null;
    let live = true;
    expose({chart});

    onMounted(() => {
      // Options and height are read at mount. Change the component key to remount with new ones.
      binding = createChartBinding(container.value, {...raw(props), options: toRaw(props.options), height: props.height});
      chart.value = binding.chart;
      binding.chart.ready.then(ready => { if (live) emit('ready', ready); }, () => {});
    });
    watch(() => [props.data, props.title, props.trades, props.theme], () => binding?.update(raw(props)));
    onBeforeUnmount(() => {
      live = false;
      binding?.destroy();
      binding = null;
      chart.value = null;
    });

    return () => h('div', {ref: container});
  }
});
