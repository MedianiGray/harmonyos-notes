// @kit.NetworkKit 的可脚本化替身：不发任何真实网络，响应完全由测试用例编排。
// 用 namespace 同时提供类型（HttpRequest/HttpResponse）与值（createHttp/常量），对齐官方 Kit 的形态。
export interface MockOptions {
  method: string;
  expectDataType: number;
  connectTimeout: number;
  readTimeout: number;
  header: Record<string, string>;
  caData: string;
  extraData: string;
}

export interface MockResponse {
  responseCode: number;
  result: string;
}

export type HttpHandler = (path: string, options: MockOptions, seq: number) => Promise<MockResponse>;

let handler: HttpHandler | null = null;
let seq = 0;

export function setHandler(h: HttpHandler): void {
  handler = h;
  seq = 0;
}

export function callCount(): number {
  return seq;
}

class FakeHttpRequest {
  request(url: string, options: MockOptions): Promise<MockResponse> {
    if (!handler) {
      return Promise.reject(new Error('mock handler 未设置'));
    }
    const path = String(url);
    const n = seq;
    seq += 1;
    return handler(path, options, n);
  }

  destroy(): void {
  }
}

export namespace http {
  export type HttpRequest = FakeHttpRequest;
  export type HttpResponse = MockResponse;

  export function createHttp(): FakeHttpRequest {
    return new FakeHttpRequest();
  }

  export type RequestMethod = string;

  export const RequestMethod = {
    GET: 'GET',
    POST: 'POST',
    PUT: 'PUT',
    DELETE: 'DELETE'
  };

  export const HttpDataType = {
    STRING: 0
  };

  export const ResponseCode = {
    OK: 200,
    UNAUTHORIZED: 401
  };
}
