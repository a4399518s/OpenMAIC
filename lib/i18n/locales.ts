export type LocaleEntry = {
  code: string;
  /** Native name shown in dropdown, e.g. '简体中文' */
  // 下拉框中显示的原生名称，例如：'简体中文'
  label: string;
  /** Short label shown on the toggle button, e.g. 'CN' */
  // 切换按钮上显示的短标签，例如：'CN'
  shortLabel: string;
};

/**
 * Supported locales registry.
 * 支持的语言环境注册表
 *
 * To add a new language:
 * 添加新语言的方法：
 *   1. Create `lib/i18n/locales/<code>.json` (copy an existing file as template)
 *      创建 `lib/i18n/locales/<code>.json`（复制现有文件作为模板）
 *   2. Add an entry here
 *      在此处添加条目
 */
export const supportedLocales = [
  { code: 'zh-CN', label: '简体中文', shortLabel: 'CN' },
  { code: 'en-US', label: 'English', shortLabel: 'EN' },
  { code: 'ja-JP', label: '日本語', shortLabel: 'JA' },
  { code: 'ru-RU', label: 'Русский', shortLabel: 'RU' },
] as const satisfies readonly LocaleEntry[];
