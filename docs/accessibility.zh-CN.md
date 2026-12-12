# 键盘操作与对比度

[English](accessibility.md)

用 Tab、Shift+Tab 遍历工具栏，Enter 打开当前指标选择器、外观设置或绘图工具组。指标页签和目录支持方向键以及 Home、End。绘图菜单按 Esc 返回触发按钮；选定工具后，焦点移至画布以放置绘图。外观设置中的 Tab 在模态窗口内循环。布局弹窗和模拟交易面板支持 Esc 关闭。移动抽屉的把手支持上下方向键调整高度，按 Esc 收起。

图表获得焦点时，按 Ctrl+K 或 ⌘K 打开快速搜索。上下方向键选择结果，回车执行，Esc 关闭。成交结果遵循当前钱包和买卖方向筛选。Alt+Enter 可以暂时收起或恢复副图，保留指标选择。独立图表的历史滑块支持左右方向键，每次移动一根 K 线。

工作区键盘焦点使用 2 CSS px 的强调色轮廓。移动绘图分组与抽屉按钮的高度目标为 44 CSS px。紧凑工具栏、成交标记和绘图锚点仍需在实际宿主尺寸下验证命中区域、间距和焦点轮廓裁切。所有绘图工具能否仅用键盘精确定位仍待验证。

启用减弱动态时，图表效果和数字价格跳过动画，面板抑制过渡，响铃期间标签页标题保持稳定。声音和振动沿用告警设置。行情和尺寸变化仍触发必要的画布重绘。

## 默认颜色对比度

下表涵盖三种工作台风格、明暗模式和两套涨跌配色。明暗模式分别定义面板色和图线色。先把半透明前景合成到表列背景，再计算相对亮度，使用未舍入的比值判定。正文要求 4.5:1，必需图线和识别控件所需的边界要求 3:1。输入区域和带边框的操作按钮使用较强的边界色，面板分隔、工具栏外框和图表网格保留较淡的颜色。

| 前景 / 背景 | 色值 | 风格 / 模式 / 配色 | 要求 | 实测 |
|---|---|---|---:|---:|
| ink / panel | #172334 / #ffffff | a/light/default, a/light/accessible, b/light/default, b/light/accessible, c/light/default, c/light/accessible | 4.5 | 15.832 |
| muted / raised | #46576a / #eef2f7 | a/light/default, a/light/accessible, b/light/default, b/light/accessible, c/light/default, c/light/accessible | 4.5 | 6.596 |
| axis / panel | #46576a / #ffffff | a/light/default, a/light/accessible, b/light/default, b/light/accessible, c/light/default, c/light/accessible | 4.5 | 7.416 |
| up / panel | #00765d / #ffffff | a/light/default, b/light/default, c/light/default | 4.5 | 5.601 |
| down / panel | #b52c3c / #ffffff | a/light/default, b/light/default, c/light/default | 4.5 | 6.194 |
| price-label-ink / up | #ffffff / #00765d | a/light/default, b/light/default, c/light/default | 4.5 | 5.601 |
| price-label-ink / down | #ffffff / #b52c3c | a/light/default, b/light/default, c/light/default | 4.5 | 6.194 |
| accent / panel | #24599d / #ffffff | a/light/default, a/light/accessible, b/light/default, b/light/accessible, c/light/default, c/light/accessible | 3 | 7.021 |
| accent / raised | #24599d / #eef2f7 | a/light/default, a/light/accessible, b/light/default, b/light/accessible, c/light/default, c/light/accessible | 3 | 6.246 |
| line-strong / raised | #768493 / #eef2f7 | a/light/default, a/light/accessible, b/light/default, b/light/accessible, c/light/default, c/light/accessible | 3 | 3.401 |
| line-strong / panel | #768493 / #ffffff | a/light/default, a/light/accessible, b/light/default, b/light/accessible, c/light/default, c/light/accessible | 3 | 3.824 |
| up / panel | #00765d / #ffffff | a/light/default, b/light/default, c/light/default | 3 | 5.601 |
| down / panel | #b52c3c / #ffffff | a/light/default, b/light/default, c/light/default | 3 | 6.194 |
| study-1 / panel | #156598 / #ffffff | a/light/default, a/light/accessible, b/light/default, b/light/accessible, c/light/default, c/light/accessible | 3 | 6.275 |
| study-2 / panel | #625292 / #ffffff | a/light/default, a/light/accessible, b/light/default, b/light/accessible, c/light/default, c/light/accessible | 3 | 6.685 |
| study-3 / panel | #39725e / #ffffff | a/light/default, a/light/accessible, b/light/default, b/light/accessible, c/light/default, c/light/accessible | 3 | 5.611 |
| study-4 / panel | #7a5784 / #ffffff | a/light/default, a/light/accessible | 3 | 5.959 |
| study-5 / panel | #576c11 / #ffffff | a/light/default, a/light/accessible | 3 | 5.902 |
| up / panel | #195c92 / #ffffff | a/light/accessible, b/light/accessible, c/light/accessible | 4.5 | 7.030 |
| down / panel | #854b00 / #ffffff | a/light/accessible, b/light/accessible, c/light/accessible | 4.5 | 6.991 |
| price-label-ink / up | #ffffff / #195c92 | a/light/accessible, b/light/accessible, c/light/accessible | 4.5 | 7.030 |
| price-label-ink / down | #ffffff / #854b00 | a/light/accessible, b/light/accessible, c/light/accessible | 4.5 | 6.991 |
| up / panel | #195c92 / #ffffff | a/light/accessible, b/light/accessible, c/light/accessible | 3 | 7.030 |
| down / panel | #854b00 / #ffffff | a/light/accessible, b/light/accessible, c/light/accessible | 3 | 6.991 |
| ink / panel | #e6ecf5 / #0d111a | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 4.5 | 15.897 |
| muted / raised | #9aa9bf / #202938 | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 4.5 | 6.130 |
| axis / panel | #9aa9bf / #0d111a | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 4.5 | 7.914 |
| up / panel | #22c8a0 / #0d111a | a/dark/default, b/dark/default, c/dark/default | 4.5 | 8.845 |
| down / panel | #ff6679 / #0d111a | a/dark/default, b/dark/default, c/dark/default | 4.5 | 6.679 |
| price-label-ink / up | #0b0e11 / #22c8a0 | a/dark/default, b/dark/default, c/dark/default | 4.5 | 9.066 |
| price-label-ink / down | #0b0e11 / #ff6679 | a/dark/default, b/dark/default, c/dark/default | 4.5 | 6.846 |
| accent / panel | #8bb5ff / #0d111a | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 3 | 9.127 |
| accent / raised | #8bb5ff / #202938 | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 3 | 7.071 |
| line-strong / raised | #ffffff57 / #202938 | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 3 | 3.021 |
| line-strong / panel | #ffffff57 / #0d111a | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 3 | 3.100 |
| up / panel | #22c8a0 / #0d111a | a/dark/default, b/dark/default, c/dark/default | 3 | 8.845 |
| down / panel | #ff6679 / #0d111a | a/dark/default, b/dark/default, c/dark/default | 3 | 6.679 |
| study-1 / panel | #7cc4ff / #0d111a | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 3 | 10.067 |
| study-2 / panel | #a8afe4 / #0d111a | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 3 | 8.917 |
| study-3 / panel | #95c5b7 / #0d111a | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 3 | 9.844 |
| study-4 / panel | #c7a2db / #0d111a | a/dark/default, a/dark/accessible | 3 | 8.649 |
| study-5 / panel | #a6bd77 / #0d111a | a/dark/default, a/dark/accessible | 3 | 9.141 |
| up / panel | #4c9aff / #0d111a | a/dark/accessible, b/dark/accessible, c/dark/accessible | 4.5 | 6.630 |
| down / panel | #f5a524 / #0d111a | a/dark/accessible, b/dark/accessible, c/dark/accessible | 4.5 | 9.252 |
| price-label-ink / up | #0b0e11 / #4c9aff | a/dark/accessible, b/dark/accessible, c/dark/accessible | 4.5 | 6.795 |
| price-label-ink / down | #0b0e11 / #f5a524 | a/dark/accessible, b/dark/accessible, c/dark/accessible | 4.5 | 9.483 |
| up / panel | #4c9aff / #0d111a | a/dark/accessible, b/dark/accessible, c/dark/accessible | 3 | 6.630 |
| down / panel | #f5a524 / #0d111a | a/dark/accessible, b/dark/accessible, c/dark/accessible | 3 | 9.252 |
| study-4 / panel | #8a536f / #ffffff | b/light/default, b/light/accessible | 3 | 5.920 |
| study-5 / panel | #586b14 / #ffffff | b/light/default, b/light/accessible | 3 | 5.952 |
| study-4 / panel | #efaed0 / #0d111a | b/dark/default, b/dark/accessible | 3 | 10.462 |
| study-5 / panel | #cfce78 / #0d111a | b/dark/default, b/dark/accessible | 3 | 11.466 |
| study-4 / panel | #825486 / #ffffff | c/light/default, c/light/accessible | 3 | 5.896 |
| study-5 / panel | #526d1b / #ffffff | c/light/default, c/light/accessible | 3 | 5.895 |
| study-4 / panel | #dda4e8 / #0d111a | c/dark/default, c/dark/accessible | 3 | 9.485 |
| study-5 / panel | #b4d47a / #0d111a | c/dark/default, c/dark/accessible | 3 | 11.364 |

用 `node tools/contrast-report.mjs --table --zh` 重新生成表格。在项目根目录运行 `npm start`，另开终端执行 `node tools/a11y-browser.mjs`，脚本将键盘和减弱动态检查结果写入 `a11y-browser-results.json`。

读屏播报、系统强制色、高倍缩放裁切、用户自选配色和真机触控精度仍需人工复验。令牌测量仅涵盖表列组合。
