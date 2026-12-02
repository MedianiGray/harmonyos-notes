// @kit.BasicServicesKit 的最小替身：只提供 CloudClient 真正用到的那两个名字。
export class BusinessError extends Error {
  code: number = 0;
}

let uptimeMs = 0;
export function __setUptime(v: number): void { uptimeMs = v; }
export function __getUptime(): number { return uptimeMs; }

export const systemDateTime = {
  TimeType: { STARTUP: 0, ACTIVE: 1 },
  getUptime: (_type: number, _ns?: boolean): number => uptimeMs
};
