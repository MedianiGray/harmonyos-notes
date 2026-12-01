// AGC SDK 的 .ets 声明无法被 tsc 直接吃，这里按官方 index.ets / cloud.ts 的真实签名做等价声明。
// 只覆盖本工程用到的接口；权威校验仍是 hvigor 真编译。
declare module '@hw-agconnect/hmcore' {
  export type JsonTypeInfo = {
    agcgw: unknown;
    agcgw_all: unknown;
    client: unknown;
    service: unknown;
    region: string;
    configuration_version: string;
    [key: string]: unknown;
  };
  export function initialize(context: unknown, json: JsonTypeInfo): void;
}

declare module '@hw-agconnect/cloud' {
  export interface FunctionOptions {
    name: string;
    version?: string;
    timeout?: number;
    params?: unknown;
    emulatorUrl?: string;
  }
  export interface FunctionResult {
    getValue(): unknown;
  }
  export interface UploadParam {
    localPath: string;
    cloudPath: string;
  }
  export interface TransResult {
    bytesTransferred: number;
    totalByteCount: number;
  }
  export interface Storage {
    upload(p: UploadParam): Promise<TransResult>;
  }
  export interface Cloud {
    callFunction(options: FunctionOptions): Promise<FunctionResult>;
    storage(options?: unknown): Storage;
  }
  const cloud: Cloud;
  export default cloud;
}
