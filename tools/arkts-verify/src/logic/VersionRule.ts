// 版本号规则的唯一出处：服务端/客户端/构建工具都按这里的编码走
export interface VersionParts {
  major: number;
  minor: number;
  patch: number;
}

export function parseVersion(name: string): VersionParts {
  const parts: string[] = name.split('.');
  if (parts.length !== 3) {
    throw new Error('版本号必须是 主.次.补 三段：' + name);
  }
  const nums: number[] = [];
  for (let i = 0; i < 3; i++) {
    if (!/^\d+$/.test(parts[i])) {
      throw new Error('版本号每段必须是数字：' + name);
    }
    const n: number = Number(parts[i]);
    if (!Number.isSafeInteger(n)) {
      throw new Error('版本号段超出安全整数：' + parts[i]);
    }
    nums.push(n);
  }
  return { major: nums[0], minor: nums[1], patch: nums[2] };
}

// 编码：主*1000000 + 次*10000 + 补*100。每段留两位/两位的增长空间
export function encodeVersionCode(name: string): number {
  const p: VersionParts = parseVersion(name);
  return p.major * 1000000 + p.minor * 10000 + p.patch * 100;
}
