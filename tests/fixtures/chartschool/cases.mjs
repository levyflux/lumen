// Column mapping into the owner's unchanged ChartSchool cached-value exports.
export const cases=[
 {id:'RSI',name:'rsi',date:2,columns:{close:3},params:{period:14},outputs:{value:10},first:{value:14},tolerance:1e-10},
 {id:'ADX',name:'adx',date:1,columns:{high:2,low:3,close:4},params:{period:14},outputs:{plus:11,minus:12,adx:16},first:{plus:14,minus:14,adx:27},tolerance:1e-10},
 {id:'STOCH',name:'soo',date:2,columns:{high:3,low:4,close:7},params:{},outputs:{k:8},first:{k:13},tolerance:1e-10},
 {id:'WR',name:'percentr',date:2,columns:{high:3,low:4,close:7},params:{period:14},outputs:{value:8},first:{value:13},tolerance:1e-10},
 {id:'CCI',name:'cci',date:2,columns:{open:3,high:4,low:5,close:6},params:{period:20},outputs:{value:10},first:{value:19},tolerance:1e-9},
 {id:'CMF',name:'cmf',date:2,columns:{high:3,low:4,close:5,volume:7},params:{period:20},outputs:{value:9},first:{value:19},tolerance:1e-12},
 {id:'SMA',name:'movavg',date:2,columns:{close:3},params:{period:10},outputs:{value:4},first:{value:9},tolerance:1e-10},
 {id:'EMA',name:'movavg',date:2,columns:{close:3},params:{period:10},outputs:{value:6},first:{value:9},tolerance:1e-10},
 {id:'BOLL',name:'bbands',date:3,columns:{close:4},params:{period:20,deviation:2},outputs:{middle:5,upper:7,lower:8},first:{middle:19,upper:19,lower:19},tolerance:1e-10},
 {id:'BBMETRICS',name:'bbands',date:3,columns:{close:4},params:{period:20,deviation:2},outputs:{bandwidth:9},first:{bandwidth:19},tolerance:1e-10,absoluteWidth:true}
];
