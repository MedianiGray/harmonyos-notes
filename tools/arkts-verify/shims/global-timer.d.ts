// ArkTS 运行时提供全局 setTimeout/clearTimeout，SDK 的 .d.ts 里没导出声明的部分由这里补
// 只补这两个：出现新的全局 API 就按同样方式加，不要放宽整体类型
declare function setTimeout(handler: () => void, timeout?: number): number;
declare function clearTimeout(id: number): void;
