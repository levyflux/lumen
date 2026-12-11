// One lazy boundary avoids duplicate transfer/compression overhead for two tiny
// editors. Neither module owns model, persistence, rendering or price decisions.
export {mountIndicatorPicker} from './indicator-picker.mjs';
export {mountWalletFlowControls} from './wallet-flow-controls.mjs';
