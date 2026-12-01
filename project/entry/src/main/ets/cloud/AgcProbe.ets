// 探针：只看 AGC 云函数 SDK 能否在本 SDK 下编过
import cloud from '@hw-agconnect/cloud';

export function probe(): string {
  return typeof cloud === 'object' ? 'ok' : 'no';
}
