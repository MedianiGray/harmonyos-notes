// 数据模型：列表和详情页共用一个类型，避免字段各写一遍
export interface StudyItem {
  id: number;      // 唯一 key，ForEach 用来判断复用
  title: string;   // 任务名
  chapter: string; // 章节标签
  desc: string;    // 详情页正文
  minutes: number; // 预计耗时
}
