/**
 * Async-context carrier for per-request ThinkingConfig.
 * 每个请求的 ThinkingConfig 的异步上下文载体。
 *
 * callLLM / streamLLM wrap each AI SDK call in thinkingContext.run()
 * so that the custom fetch wrapper in providers.ts can read the
 * current thinking preference and inject vendor-specific body params.
 * callLLM / streamLLM 将每个 AI SDK 调用包装在 thinkingContext.run() 中，
 * 以便 providers.ts 中的自定义 fetch wrapper 可以读取当前的 thinking 偏好
 * 并注入特定于供应商的 body 参数。
 *
 * IMPORTANT: This module uses node:async_hooks which is server-only.
 * providers.ts must NOT import this module directly (it's also used
 * on the client via settings.ts). Instead, providers.ts reads the
 * context via globalThis.__thinkingContext, which is set here at
 * module load time and guaranteed to be available before any fetch
 * wrapper runs.
 * 重要: 此模块使用 node:async_hooks，仅限服务器端。
 * providers.ts 不能直接导入此模块（它也通过 settings.ts 在客户端使用）。
 * 相反，providers.ts 通过 globalThis.__thinkingContext 读取上下文，
 * 此上下文在此处设置（在模块加载时），并在任何 fetch wrapper 运行前保证可用。
 */
import { AsyncLocalStorage } from 'node:async_hooks';
import type { ThinkingConfig } from '@/lib/types/provider';

export const thinkingContext = new AsyncLocalStorage<ThinkingConfig | undefined>();

// Expose on globalThis so providers.ts can access the store without
// importing this module (which would pull node:async_hooks into the
// client bundle via the settings.ts → providers.ts import chain).
// 在 globalThis 上公开，以便 providers.ts 可以访问存储而无需
// 导入此模块（这会将 node:async_hooks 通过 settings.ts → providers.ts
// 导入链打包到客户端 bundle 中）。
(globalThis as Record<string, unknown>).__thinkingContext = thinkingContext;
