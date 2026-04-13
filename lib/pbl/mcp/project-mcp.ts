/**
 * Project MCP - Manages project info (title + description) during PBL generation.
 * 项目MCP - 在PBL生成过程中管理项目信息（标题+描述）。
 *
 * Migrated from PBL-Nano. No HTML rendering, no list_tools().
 * 从PBL-Nano迁移。无HTML渲染，无list_tools()。
 * Operates directly on a shared PBLProjectConfig.
 * 直接在共享的PBLProjectConfig上操作。
 */

import type { PBLProjectConfig, PBLToolResult } from '../types';

export class ProjectMCP {
  private config: PBLProjectConfig;

  constructor(config: PBLProjectConfig) {
    this.config = config;
  }

  getProjectInfo(): PBLToolResult {
    return {
      success: true,
      title: this.config.projectInfo.title,
      description: this.config.projectInfo.description,
    };
  }

  updateTitle(title: string): PBLToolResult {
    if (!title?.trim()) {
      return { success: false, error: 'Title cannot be empty.' };
    }
    this.config.projectInfo.title = title;
    return { success: true, message: 'Title updated successfully.' };
  }

  updateDescription(description: string): PBLToolResult {
    if (description === null || description === undefined) {
      return { success: false, error: 'Description cannot be null.' };
    }
    this.config.projectInfo.description = description;
    return { success: true, message: 'Description updated successfully.' };
  }
}
