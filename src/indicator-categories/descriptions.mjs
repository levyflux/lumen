export const descriptions={
 RMA:'SMA 预热后使用 Wilder 1/n 平滑；SMMA 为同一算法',MCGINLEY:'以价格比的四次方调整跟随速度，SMA 起始值',ZLEMA:'先补偿半周期滞后，再作 EMA 平滑',TWAP:'UTC 日内按实际经过时间加权，前值保持，不补 K 线',MEDIAN:'价格窗口排序取中位数，不是 HL2 价格源',ALLIGATOR:'HL2 的三条 Wilder 均线，显示向前位移 8/5/3 根',
 CHOPZONE:'归一化 EMA 角度映射为 −4…4 震荡区域',CORREL:'收盘对滞后收盘的 Pearson 相关；可改与时间序号相关',LRSLOPE:'每根观测价格的最小二乘回归斜率',BBTREND:'两套布林带上下轨距离差，按短周期中轨归一化',ER:'净位移 / 绝对路径长度，平盘为 0',VHF:'窗口高低价差 / 绝对收盘路径长度',
 ENVELOPES:'SMA 中线的上下百分比包络',STDERR:'回归端点均值估计标准误差带，非残差标准差通道',CKSTOP:'ATR 初级止损再作高低极值筛选',VSTOP:'ATR 跟踪止损，价格越界时翻转趋势',CHANDELIER:'滚动最高/最低价格减加 ATR 倍数',
 CRSI:'价格 RSI、连续涨跌 RSI、百分比变动排名的均值',COPPOCK:'两条 ROC 相加，再作加权均线平滑',KST:'四组 ROC/SMA 以 1/2/3/4 加权；SMA 信号',STC:'MACD 经两次随机归一化和递归平滑',COG:'Ehlers 价格窗口的负加权重心与前值',SMI:'收盘距高低区间中点的双 EMA 归一化动量',RCI:'价格平均秩与时间秩的 Spearman 相关，正确处理并列',ACCEL:'Awesome Oscillator 减去其 SMA',PMO:'单根百分比 ROC 的两次 2/n 平滑与 EMA 信号',RSIDIV:'只在右侧确认后报告价格/RSI 常规背离，不回填信号',ADRBARS:'当前品种绿柱数 / 红柱数；不代表全市场宽度',
 ADR:'仅已完成观测 UTC 日的平均高低波幅',MASS:'高低振幅 EMA / 双 EMA 的窗口和',RVOLAT:'方向标准差的 EMA 比率，与 Relative Vigor 不同',STDDEV:'完整价格窗口的总体标准差',ULCER:'相对滚动高点的百分比回撤 RMS',CHAIKINV:'高低振幅 EMA 的百分比变化',
 KLINGER:'趋势/累计振幅决定 Volume Force，再作快慢 EMA 差',NETVOL:'按收盘涨跌签名的成交量估算，不是逐笔买卖量',PVO:'成交量快慢 EMA 的百分比差、信号及柱形',PVT:'累计百分比价格变化 × 基础币成交量',ROLLVWAP:'真实时间窗口 (t−窗口,t] 内 HLC3 成交量均价',VWRSI:'以成交量加权涨跌幅，再作 Wilder 强弱平滑',VINDEX:'量缩/量增条件的 NVI/PVI，同一项计数',RVOLTIME:'与前 n 个观测日的同一 UTC 时点成交量比较',
 FRACTALS:'严格左右极值；确认后向左标示，不使用未知未来',AUTOFIB:'最近已确认高低枢轴之间的公开斐波比率',DONCHWIDTH:'唐奇安高低区间宽度 / 区间中点的百分比'
};
