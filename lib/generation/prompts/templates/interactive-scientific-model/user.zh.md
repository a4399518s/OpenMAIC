请为以下概念执行科学建模。

---

## 概念信息

**学科**: {{subject}}
**概念名称**: {{conceptName}}
**概念概述**: {{conceptOverview}}
**掌握核心要点**: {{keyPoints}}
**设计思路**: {{designIdea}}

---

## 任务

1. 列出涉及的核心公式、定律、概念或逻辑规则
2. 阐明特定的物理/逻辑机制
3. 列出任何模拟必须遵守的约束
4. 列出必须严格禁止的科学错误

直接输出具有以下结构的JSON：

```json
{
  "core_formulas": ["..."],
  "mechanism": ["..."],
  "constraints": ["..."],
  "forbidden_errors": ["..."]
}
```